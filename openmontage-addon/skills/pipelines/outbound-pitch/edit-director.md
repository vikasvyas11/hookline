# Edit Director - Outbound Pitch Pipeline

## When to Use
Assets registered. Fine-tune the storyboard cheaply.

## Canonical artifact lives in Hookline
The canonical artifact for this stage lives in Hookline, not on disk. Read it with the `hookline` MCP tool `get_project`, write it with `save_*` / `patch_project`. Local files are scratch only. Connect once: `claude mcp add --transport http hookline http://localhost:3101/mcp/<workspace>` (or the hosted URL).

## Hard rules
- Budget cap is 0 USD. Paid providers (ElevenLabs, OpenAI, fal, Suno, etc.) are forbidden. Leave all paid keys empty.
- No AI runs inside Hookline's hosted app. All transcription, TTS and rendering happens here, locally.
- Do not copy OpenMontage code into the Hookline repo (AGPL).

## Process
1. `get_project` and review scenes against the assets.
2. Apply trims, emphasis, theme, caption style and focus-point changes with `patch_project({projectId, ops:[{op:"replace", path:"/storyboard/scenes/0/text", value:"..."}]})`. Paths are validated; fix errors and retry. Each patch writes a checkpoint (undo in the editor).
3. The human may instead edit in the Hookline web editor; re-read with `get_project` before touching anything.

## Done when
Storyboard matches the approved script and the user is happy with the player preview.
