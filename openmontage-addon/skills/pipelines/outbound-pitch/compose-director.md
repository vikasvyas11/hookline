# Compose Director - Outbound Pitch Pipeline

## When to Use
Edit is done. Render a final MP4 locally with Hookline's Remotion composition and attach it to the project.

## Canonical artifact lives in Hookline
The canonical artifact for this stage lives in Hookline, not on disk. Read it with the `hookline` MCP tool `get_project`, write it with `save_*` / `patch_project`. Local files are scratch only. Connect once: `claude mcp add --transport http hookline http://localhost:3101/mcp/<workspace>` (or the hosted URL).

## Hard rules
- Budget cap is 0 USD. Paid providers (ElevenLabs, OpenAI, fal, Suno, etc.) are forbidden. Leave all paid keys empty.
- No AI runs inside Hookline's hosted app. All transcription, TTS and rendering happens here, locally.
- Do not copy OpenMontage code into the Hookline repo (AGPL).

## Fast path (one command)
From the Hookline repo: `node scripts/render-local.mjs <projectId> [variantId]`. It does everything below and prints the asset id. Env: `BASE` (default http://localhost:3101), `WORKSPACE` (default demo), `PASSWORD` (default dev password).

## What it does (do by hand if you must)
1. Log in, then `GET {BASE}/api/projects/<projectId>/storyboard.json[?variant=<id>]` which returns `{storyboard, origin}`. Assets are embedded; relative asset urls (`/media/...`) must be made absolute with `origin` so Remotion can fetch them.
2. In `hookline/packages/composition` run `npx remotion render src/entry.ts Hookline <out>.mp4 --props=<props.json>` where props.json is `{"storyboard": <storyboard>}`. Composition `Hookline` derives size and duration from the storyboard. Output: `hookline/out/renders/<projectId>.mp4` (mirror to `projects/<id>/renders/final.mp4` in the OpenMontage tree if you track it there).
3. QA: `ffprobe` the MP4 (duration within 0.5 s of the storyboard sum; 1080x1920 for 9:16); optionally `visual_qa` frame samples; check caption sync.
4. `get_upload_url({projectId, kind:"render", filename:"final.mp4", contentType:"video/mp4"})`, PUT the file, then `register_asset({projectId, assetId, meta:{durationSec, width, height}})`.

## Done when
A kind `render` asset is registered (`get_project` lists it with uploaded true).

## Render runtime
`render_runtime` is fixed to `remotion` for this pipeline: Hookline's composition (`hookline/packages/composition`) is a Remotion project and the storyboard schema is its props contract. HyperFrames is not used here because the canonical storyboard has no HyperFrames mapping; if the user asks for HyperFrames, tell them it is unsupported for outbound-pitch rather than silently picking another runtime.
