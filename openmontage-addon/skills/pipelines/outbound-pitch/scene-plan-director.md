# Scene Plan Director - Outbound Pitch Pipeline

## When to Use
Script approved. Write the storyboard.

## Canonical artifact lives in Hookline
The canonical artifact for this stage lives in Hookline, not on disk. Read it with the `hookline` MCP tool `get_project`, write it with `save_*` / `patch_project`. Local files are scratch only. Connect once: `claude mcp add --transport http hookline http://localhost:3101/mcp/<workspace>` (or the hosted URL).

## Hard rules
- Budget cap is 0 USD. Paid providers (ElevenLabs, OpenAI, fal, Suno, etc.) are forbidden. Leave all paid keys empty.
- No AI runs inside Hookline's hosted app. All transcription, TTS and rendering happens here, locally.
- Do not copy OpenMontage code into the Hookline repo (AGPL).

## Process
1. `get_project({projectId, view:"full"})` for script, assets and the scene grammar.
2. Build scenes (hook_card, talking_head, kinetic_text, stat, bullets, cta, ...) following the playbook. Server limits: outbound scenes max 6 s, talking_head 8 s.
3. Optional local analysis on the source video: `frame_sampler` to pick a representative frame, `face_tracker` to set `focusX/focusY` for talking-head crops. Apply results with `patch_project`.
4. `save_storyboard({projectId, storyboard})`; fix validation errors exactly as reported (they include JSON paths).
5. Human gate: user previews in the Hookline player.

## Done when
`save_storyboard` returns ok and the user approved the preview.
