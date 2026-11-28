# Deploy Hookline (Supabase + Render + custom domain)

Everything here is free tier. Time: about 30 minutes, most of it waiting for DNS. Nothing in this repo contains a secret; you paste secrets into `.env` (local) and the Render dashboard.

## 0. Push the code to GitHub

Done: https://github.com/vikasvyas11/hookline (public, branch `main`). For later changes: `git add -A`, `git commit`, `git push`. Render redeploys on every push.

## 1. Supabase (database and file storage)

1. supabase.com, **New project**. Pick a name, a database password (save it, you will not need it again) and the region closest to you. Wait for the project to finish provisioning.
2. Left menu **SQL Editor**, **New query**. Open `server/supabase.sql`, paste the whole file, click **Run**. You should see "Success. No rows returned". It is safe to run again.
3. Get the URL and key (current Supabase dashboard, new API keys):
   - **Project URL:** click **Connect** at the top of the project, or use the Data API URL and **remove the trailing `/rest/v1`**. It must look exactly like `https://abcdefgh.supabase.co`.
   - **Key:** go to **Project Settings → API Keys → Publishable and secret API keys**. Under **Secret keys**, copy the `default` key (starts with `sb_secret_`). Click **Create new secret key** if there's none.
     - Don't use the **Publishable key** (`sb_publishable_…`). It's for browsers and RLS blocks it.
     - The secret key replaces the old `service_role` key and bypasses RLS. Hookline only uses it on the server, never in a browser.
     - Older projects show a "Legacy API keys" tab, where the `service_role` key also works, but prefer `sb_secret_`.
4. In `hookline/` copy `.env.example` to `.env` and fill:
   ```
   STORAGE_DRIVER=supabase
   SUPABASE_URL=<Project URL, no /rest/v1>
   SUPABASE_SERVICE_KEY=<sb_secret_… key>
   DEMO_PASSWORD=<a password for the demo login>
   APP_ORIGIN=http://localhost:3001
   SESSION_SECRET=<any long random string>
   ```
   `.env` is git-ignored. Never commit it, never paste the secret key into chat or a screenshot.
5. Run `npm install` (once), then `npm run supabase:check`. It checks the tables, writes and reads a test row, checks the `media` bucket, uploads a tiny file through a signed URL, fetches it from its public URL and cleans up. You want the last line to say `SUPABASE OK`. Each failure line says what to fix.
6. Optional full local test against Supabase: `npm run build`, then `npm start` and open http://localhost:3001/login. The first boot uploads the demo video and images to the bucket and seeds the demo projects.

## 2. Render (the web service)

1. render.com, sign in with GitHub.
2. **New**, **Blueprint**, choose the `hookline` repository, **Connect**. Render reads `render.yaml` and proposes a free web service named `hookline`.
3. It asks for the three secret values. Enter:
   - `SUPABASE_URL`: the Project URL from step 1
   - `SUPABASE_SERVICE_KEY`: the `sb_secret_…` key
   - `DEMO_PASSWORD`: the demo login password (this is the password you give the reviewers)
   `SESSION_SECRET` is generated for you. `APP_ORIGIN`, `STORAGE_DRIVER` and `NODE_VERSION` are already set in the file.
4. **Apply** / **Deploy Blueprint**. The first build takes a few minutes (`npm ci && npm run build && npm prune --omit=dev`). When the log shows `hookline on :10000 ...`, open `https://<service>.onrender.com/health`: it should return `{"ok":true,...,"driver":"supabase"}`.
5. Open `https://<service>.onrender.com/login` and sign in with workspace `demo` and your `DEMO_PASSWORD`.

Note: the free plan sleeps after 15 minutes without traffic and takes about 50 seconds to wake. Step 4 fixes that.

## 3. Custom domain: hookline.vikasvyas.work

1. Render, your service, **Settings**, **Custom Domains**, **Add Custom Domain**, enter `hookline.vikasvyas.work`, **Save**. Render shows the target, `<service>.onrender.com`.
2. At the DNS provider for `vikasvyas.work` (the registrar's DNS page), add a record:
   - Type `CNAME`, Name/Host `hookline`, Value/Target `<service>.onrender.com`, TTL automatic or 300.
   (InfinityFree cannot host this app. If `vikasvyas.work` DNS is managed there, only add the CNAME.)
3. Back in Render click **Verify**. DNS can take from a few minutes to a few hours. Render issues the HTTPS certificate automatically.
4. Check `https://hookline.vikasvyas.work/health`. `APP_ORIGIN` already equals this URL, so links, cookies (Secure) and the MCP App security policy use it. If you used a different domain, change `APP_ORIGIN` in Render, **Environment**, and redeploy.

## 4. Keep it awake (UptimeRobot)

1. uptimerobot.com, free account, **Add New Monitor**.
2. Type **HTTP(s)**, name `Hookline`, URL `https://hookline.vikasvyas.work/health`, interval **5 minutes**, **Create Monitor**.

## 5. Connect Claude

**Claude Code**
```
claude mcp add --transport http hookline https://hookline.vikasvyas.work/mcp/demo
claude mcp list
```
Then start `claude` and say: "I have this video of me talking, convert it into production grade marketing material."

**claude.ai and Claude Desktop**: Settings, **Connectors**, **Add custom connector**, name `Hookline`, URL `https://hookline.vikasvyas.work/mcp/demo`, **Add**. Open a new chat, enable the Hookline connector from the tools menu and use the same prompt.

## 6. Final checks

- [ ] `/health` shows `"driver":"supabase"`
- [ ] Sign in at `/login` (workspace `demo`), open `/p/pdemo` and `/p/pfounder`, both play
- [ ] `/v/demo` plays on your phone and the CTA works
- [ ] Supabase, **Storage**, `media` bucket contains `seed-placeholder.mp4`
- [ ] Run the flow test against production: `cd server && BASE=https://hookline.vikasvyas.work npx tsx scripts/flow-test.ts` prints `FLOW OK`
- [ ] Change nothing in the repo that contains a key; `git status` shows no `.env`

## Troubleshooting

- Build fails on `node:sqlite`: set `NODE_VERSION` to 22.13 or newer (the file pins 24.19.0).
- `/health` is fine but pages 503: the web build is missing; check the build log for `npm run build`.
- Logins loop: `APP_ORIGIN` must match the URL in the browser exactly (https, no trailing slash).
- Uploads fail with 403: the signed upload URL expires after 15 minutes; ask Claude for a new one.
