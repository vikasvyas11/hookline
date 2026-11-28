# Hookline

**Your Claude writes the pitch. Hookline turns it into a scroll-stopping vertical video, keeps it live, and tells you who watched.**

You talk to Claude (Claude Code, Claude Desktop or claude.ai). Claude asks the brief questions, writes three hook variants, the script and a storyboard, and saves them to Hookline over MCP. Hookline validates the storyboard, plays it in the browser as a captioned, motion-designed video (9:16, 1:1 or 16:9), hosts it on a share link, personalises it for lists of prospects, and counts views, watch time and CTA clicks.

The "avatar" is you: your own recording, auto-framed (full, circle, split) with kinetic captions and punch-in zooms. Not a synthetic face.

## No AI inside

Hookline contains **no AI**: no model, no AI SDK, no API key. All thinking is done by the customer's own Claude. Transcription and text-to-speech are optional and run on the customer's machine through OpenMontage, never on the server. The server only validates, stores, renders in the viewer's browser, serves and tracks.

```
grep -rniE "openai|anthropic|elevenlabs|heygen|genai|fal_key|whisper" server/src packages/*/src web/src mcp-app/src scripts render.yaml package.json .env.example
```

The only hit is one playbook sentence telling Claude to transcribe locally. Production dependencies are `remotion` and `@remotion/player` (`npm ls --omit=dev`).

## Run it locally

Needs Node 22+ (tested on 24) and ffmpeg on PATH (only for regenerating the bundled audio and the local test video).

```bash
npm install
npm run build                    # web editor + single-file MCP App view
node scripts/start-local.mjs     # http://localhost:3101  (PORT=... to change)
```

Local mode stores data in `data/hookline.db` (SQLite) and uploads in `data/media/`. A demo workspace and two demo projects are seeded on first start.

| What | URL |
|---|---|
| Sign in / dashboard (with brand kit) | http://localhost:3101/login |
| Demo editor (25 s outbound) | http://localhost:3101/p/pdemo |
| Founder pitch editor (5 min, PITCH_SCRIPT.md as a storyboard) | http://localhost:3101/p/pfounder |
| Share page | http://localhost:3101/v/demo and /v/founder |
| Explainer | http://localhost:3101/about |
| MCP endpoint | http://localhost:3101/mcp/demo |

Production placeholder: `https://hookline.vikasvyas.work` (same paths).

### Demo login

Workspace `demo`, password `hookline-demo` (the local default). In production the password comes from `DEMO_PASSWORD`. The workspace key for MCP is the workspace name, so the demo MCP URL ends in `/mcp/demo`.

## Connect your Claude (about 60 seconds)

Replace the host with `https://hookline.vikasvyas.work` once deployed; `<key>` is the workspace key (`demo`).

**Claude Code**

```bash
claude mcp add --transport http hookline https://hookline.vikasvyas.work/mcp/<key>
claude mcp list
# local:  claude mcp add --transport http hookline http://localhost:3101/mcp/demo
```

**claude.ai**: Settings, Connectors, **Add custom connector**, paste `https://hookline.vikasvyas.work/mcp/<key>`. The URL must be public HTTPS (use a tunnel such as `npx cloudflared tunnel --url http://localhost:3101` for a local server).

**Claude Desktop**: Settings, Connectors, Add custom connector, same URL. If your version only reads a config file, bridge it with `mcp-remote`:

```json
{ "mcpServers": { "hookline": { "command": "npx", "args": ["-y", "mcp-remote", "https://hookline.vikasvyas.work/mcp/<key>"] } } }
```

### First prompt

> I have this video of me talking, convert it into production grade marketing material.

Claude calls `get_playbook`, asks the brief questions (goal, audience, CTA, voice, style, length), then creates the project and returns an editor link and a preview link. Prompts `make_intro_video`, `outbound_pitch`, `doc_to_explainer` and `founder_pitch_5min` are also exposed.

## What is in the box

- **12 MCP tools**: `get_playbook`, `start_project`, `get_upload_url`, `register_asset`, `save_script`, `save_storyboard`, `patch_project`, `get_project`, `personalize_batch`, `save_brand_kit`, `publish`, `get_analytics` (plus a hidden app-only `ui_approve_stage`).
- **11 scenes**: hook_card, talking_head, kinetic_text, stat, bullets, screenshot_zoom, logo_wall, before_after, quote, title, cta.
- **5 themes**: bold_creator, clean_saas, neon_night, editorial, brand (from the workspace brand kit: colours, font, logo; `start_project({ useBrandKit: true })`).
- **Audio**: 3 music beds and 3 sound effects generated with ffmpeg (`node scripts/gen-audio.mjs`, no licensed music), selectable in the editor; the bed ducks 18 dB under recorded voice; per-scene SFX on cuts.
- **Editor** at `/p/<id>`: live preview, hook A/B/C, theme and caption chips, per-scene controls, add or remove scenes, music, CTA, undo via checkpoints.
- **Batch and tracking**: `personalize_batch` (up to 200 rows, optional prospect logo and custom hook), share links, email HTML and plain-text snippets, analytics.

## Layout

```
packages/schema        zod schemas, themes, fixtures (single source of truth)
packages/composition   Remotion composition: scenes, captions, audio plan
server                 Express + MCP (Streamable HTTP) + REST + share/preview
web                    Vite + React: dashboard, editor, share page
mcp-app                single-file MCP App view (ui://hookline/studio.html)
seed                   music beds, SFX, placeholder SVG images
docs/explainer.html    the standalone explainer (also served at /about)
openmontage-addon      pipeline definition for the customer's local OpenMontage
```

## Tests and QA

```bash
cd server
BASE=http://localhost:3101 npx tsx scripts/flow-test.ts     # full MCP flow, prints FLOW OK
BASE=http://localhost:3101 npx tsx scripts/p7-test.ts       # new scenes, brand kit, batch, thumbnail, prints P7 OK
BASE=http://localhost:3101 npx tsx scripts/token-economy.ts # patch vs full storyboard sizes
cd ../packages/composition
npx tsx scripts/render-check.mjs                            # QA stills of every new scene in every theme -> out/check/
npx remotion render src/entry.ts FounderPitch ../../out/founder.mp4   # local MP4
```

## Status

Verified locally: MCP flow, editor, share page, analytics, new scenes and themes, audio render. Written but not yet tested against real hosts: the Supabase storage driver, the public deployment, and the MCP App preview inside Claude's apps.

Remotion is free for individuals and companies of up to three people. OpenMontage is AGPL-3.0, so none of its code is in the hosted app.
