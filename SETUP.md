# Putting Mandate on your website

You need three things, all free to set up:

1. **An Anthropic API key.** This is the AI behind the game engine. You pay only for what players use.
2. **A Cloudflare account.** It runs the small `worker.js` file that keeps your key secret.
3. **Somewhere to host the game files.** Cloudflare Pages with GitHub is recommended; any web host works.

It takes about 20 minutes. You don't need to write any code. Button names on these sites change from time to time, so if one doesn't match exactly, look for the closest one.

---

## Step 1: Get an Anthropic API key

1. Go to **console.anthropic.com** and sign up.
2. Open **Billing** and add some credit. A small amount is enough to start.
3. Open **Limits** and set a monthly spend limit, so costs can never surprise you.
4. Open **API keys** and click **Create key**. Copy the key, which starts with `sk-ant-`. Keep it private: don't paste it into the game file or share it.

## Step 2: Create the Worker

1. Go to **dash.cloudflare.com** and sign up.
2. In the left menu, open **Workers & Pages** (it may be under **Compute**), then click **Create application**.
3. Choose **Start with Hello World!** (on some screens it is called **Create Worker**). Name it, for example `mandate-engine`, and click **Deploy**.
4. Click **Edit code**. Delete everything in the editor, paste in the whole of `worker.js`, and click **Deploy**.
5. Copy the Worker's address, which looks like `https://mandate-engine.yourname.workers.dev`.
6. Open that address in your browser. You should see `{"ok":true,"name":"Mandate engine"}`.

## Step 3: Give the Worker your key

In your Worker, open **Settings** → **Variables and Secrets** and add:

| Name | Type | Value |
|---|---|---|
| `ANTHROPIC_API_KEY` | **Secret** | your `sk-ant-…` key |
| `ALLOWED_ORIGIN` | Text | your website's address, e.g. `https://www.mygame.com` (no slash at the end). For several addresses, separate them with commas. |
| `DAILY_LIMIT` | Text (optional) | engine requests per player per day. The default is `300`. |

Save, then deploy again if Cloudflare asks you to.

`ALLOWED_ORIGIN` stops other websites from using your engine and your money. Set it as soon as you know your site's address.

## Step 4: Turn on the daily limit per player (recommended)

1. In the left menu, open **Storage & Databases** → **KV** → **Create**. Name it `mandate-limits`.
2. Go back to your Worker → **Settings** → **Bindings** → **Add** → **KV namespace**.
3. Set the variable name to exactly `LIMITS` and pick `mandate-limits`. Save and deploy.

Mandate is online only. Once a player reaches the limit, the game pauses with a "Daily limit reached" screen until the next day (counted in UTC). Their game stays saved.

## Step 5: Connect the game (required)

Mandate is online only: without `ENGINE_URL` the game will not start.

Your settings live in **`config.js`**, not in `index.html`. That way, when the game is updated you replace `index.html` and your settings stay as they are.

1. Open `config.js` in a text editor such as Notepad, TextEdit or VS Code.
2. Put your Worker's address between the quotes:
   ```
   ENGINE_URL: "https://mandate-engine.yourname.workers.dev",
   ```
3. Fill in `CREATOR` with your name and add your social links if you have them. Save the file.

## Step 6: Put the game online

Your site needs four files side by side: `index.html`, `config.js`, `version.json` and `mandate-logo.svg`.

The easiest set-up that also makes updates painless is **GitHub + Cloudflare Pages**:

1. Create a free account at **github.com** and make a new repository, for example `mandate`.
2. Click **Add file** → **Upload files**, upload the four files, then click **Commit changes**.
3. In Cloudflare, open **Workers & Pages** → **Create application** → the **Pages** tab → **Connect to Git** (or **Import an existing Git repository**), and pick the `mandate` repository. Leave the build settings empty and click **Save and Deploy**.
4. After a minute your game is live at `https://mandate.pages.dev` (or similar). You can add your own domain under **Custom domains**.
5. Put that address into `ALLOWED_ORIGIN` from Step 3, for example `https://mandate.pages.dev`.

From now on, every time a file changes in the GitHub repository, Cloudflare publishes it automatically within a minute.

GitHub Pages or any other web host works too: just upload the same four files.

## Updating the game

When a new version of Mandate is ready:

1. Replace **`index.html`** and **`version.json`** in your repository (or on your host) with the new ones. **Never replace `config.js`**: it holds your settings.
2. That's it. Players who have the game open see a bar saying **"A new version of Mandate is ready"** within a few minutes. They click **Update now**, the page reloads, and they carry on with the same game.

**Saved games are kept.** Saves stay in each player's browser, and each new version upgrades older saves automatically when they load. A player can also download a save file from **Settings** as a backup and load it again later. Settings also shows the version number and a **Check for updates** button.

If you connect your GitHub repository to Claude, updates can be pushed to it directly, so the live game updates without you uploading anything.

## Check it works

Start a new game and pick a country other than the US, Canada, Germany, India or Brazil, for example France. If the country card fills in with its leader, system and regime, the engine is working.

If the menu says "No connection" and Start new game stays greyed out:

- **Typo in the address:** check that `ENGINE_URL` matches the Worker's address exactly.
- **Site not allowed:** check that `ALLOWED_ORIGIN` matches your site exactly, with `https://` and no slash at the end.
- **Key or credit:** in Cloudflare, open the Worker → **Logs** to see errors. A `401` from Anthropic means the key is wrong; `400` with "credit" in the message means you need to add credit.

## Good to know

- **Models:** quick tasks such as news use Claude Haiku 5.5, and detailed tasks such as country data and policy assessments use Claude Sonnet 5.5. You can change this in `MODELS` near the top of `worker.js`.
- **Costs:** these grow with how many people play. Watch **Usage** in the Anthropic console for the first few days.
- **Saves:** they stay in each player's own browser.
- **Google sign-in:** create an OAuth client ID in Google Cloud Console for your site's address, then paste it into `GOOGLE_CLIENT_ID` in `config.js`.
- **Testing on claude.ai:** the game still uses the built-in engine there. `ENGINE_URL` only matters on your own site.
