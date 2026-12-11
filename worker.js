// Mandate game engine: a Cloudflare Worker that passes the game's requests to Claude.
// Your Anthropic API key lives in the Worker's settings, never in the game page.
//
// Settings (Worker > Settings > Variables and Secrets):
//   ANTHROPIC_API_KEY  (Secret, required)  your key from console.anthropic.com
//   ALLOWED_ORIGIN     (Text, recommended) your site's address, e.g. https://www.mygame.com
//                                          (several: separate with commas)
//   DAILY_LIMIT        (Text, optional)    engine requests allowed per player per day, default 300
// Optional KV binding named LIMITS turns the daily limit on (see SETUP.md).

const MODELS = { quick: "claude-haiku-5-5", default: "claude-sonnet-5-5" };
const MAX_PROMPT = 40000;

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGIN || "").split(",").map(s => s.trim().replace(/\/$/, "")).filter(Boolean);
    const okOrigin = !allowed.length || allowed.includes(origin);
    const cors = {
      "Access-Control-Allow-Origin": okOrigin && origin ? origin : allowed[0] || "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "content-type",
      "Vary": "Origin",
    };
    const reply = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, "content-type": "application/json" } });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") return reply({ ok: true, name: "Mandate engine" });
    if (request.method !== "POST" || url.pathname !== "/engine") return reply({ error: "Not found" }, 404);
    if (!okOrigin) return reply({ error: "This site is not allowed to use the engine" }, 403);
    if (!env.ANTHROPIC_API_KEY) return reply({ error: "The engine has no API key set" }, 500);

    let body;
    try { body = await request.json(); } catch { return reply({ error: "Bad request" }, 400); }
    const prompt = String(body.prompt || "");
    if (!prompt || prompt.length > MAX_PROMPT) return reply({ error: "Bad request" }, 400);
    const model = MODELS[body.tier] || MODELS.default;

    // daily limit per player (needs the LIMITS KV binding)
    if (env.LIMITS) {
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const who = String(body.player || "").slice(0, 40) + ":" + ip;
      const day = new Date().toISOString().slice(0, 10);
      const key = `${day}:${who}`;
      const used = parseInt((await env.LIMITS.get(key)) || "0", 10);
      const limit = parseInt(env.DAILY_LIMIT || "300", 10);
      if (used >= limit) return reply({ error: "Daily engine limit reached. Come back tomorrow to carry on." }, 429);
      await env.LIMITS.put(key, String(used + 1), { expirationTtl: 60 * 60 * 26 });
    }

    const ask = m => fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: m,
        max_tokens: 16000,
        system: "You are the simulation engine of a political strategy game. Reply with one valid JSON value only: no prose, no markdown fences.",
        messages: [{ role: "user", content: prompt }],
      }),
    });
    let res = await ask(model);
    // if the main model is unavailable on this account, fall back to the quick one
    if (!res.ok && model !== MODELS.quick && [400, 403, 404, 529].includes(res.status)) res = await ask(MODELS.quick);
    if (!res.ok) {
      const t = await res.text();
      return reply({ error: "Engine unavailable (" + res.status + ")", detail: t.slice(0, 300) }, 502);
    }
    const data = await res.json();
    const text = (data.content || []).filter(c => c.type === "text").map(c => c.text).join("");
    const result = parseJson(text);
    if (result === undefined) return reply({ error: "The engine returned something unreadable" }, 502);
    return reply({ result });
  },
};

function parseJson(text) {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  try { return JSON.parse(t); } catch {}
  const a = t.search(/[\[{]/), b = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch {} }
  return undefined;
}
