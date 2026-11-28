# Script Director - Outbound Pitch Pipeline

## When to Use
Brief is created. Write the script artifact.

## Canonical artifact lives in Hookline
The canonical artifact for this stage lives in Hookline, not on disk. Read it with the `hookline` MCP tool `get_project`, write it with `save_*` / `patch_project`. Local files are scratch only. Connect once: `claude mcp add --transport http hookline http://localhost:3101/mcp/<workspace>` (or the hosted URL).

## Hard rules
- Budget cap is 0 USD. Paid providers (ElevenLabs, OpenAI, fal, Suno, etc.) are forbidden. Leave all paid keys empty.
- No AI runs inside Hookline's hosted app. All transcription, TTS and rendering happens here, locally.
- Do not copy OpenMontage code into the Hookline repo (AGPL).

## Process
1. `get_project({projectId})` to read the brief and playbook hints.
2. Write 3 hook variants with different patterns (name_drop, stat_shock, contrarian, ...). Hook under 3 s when spoken. Wrap emphasis words in `*asterisks*`.
3. Write sections with `startSec`/`endSec`, `vo` lines and on-screen text totalling the target duration. Use `{{first_name}}` and `{{company}}` tokens for personalization.
4. `save_script({projectId, script})`. Fix every validation error the server returns and retry.
5. Human gate: user approves in the MCP App view or the web editor.

## Done when
`save_script` returns ok and the user approved a chosen hook.
