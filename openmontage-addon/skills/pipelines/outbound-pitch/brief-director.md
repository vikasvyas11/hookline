# Brief Director - Outbound Pitch Pipeline

## When to Use
Start of an outbound pitch. Turn the user's intent into a complete Hookline brief.

## Canonical artifact lives in Hookline
The canonical artifact for this stage lives in Hookline, not on disk. Read it with the `hookline` MCP tool `get_project`, write it with `save_*` / `patch_project`. Local files are scratch only. Connect once: `claude mcp add --transport http hookline http://localhost:3101/mcp/<workspace>` (or the hosted URL).

## Hard rules
- Budget cap is 0 USD. Paid providers (ElevenLabs, OpenAI, fal, Suno, etc.) are forbidden. Leave all paid keys empty.
- No AI runs inside Hookline's hosted app. All transcription, TTS and rendering happens here, locally.
- Do not copy OpenMontage code into the Hookline repo (AGPL).

## Process
1. Call `get_playbook({format:"outbound"})` and follow it.
2. Ask the user for anything missing: goal, audience, offer, prospect (name, company, role), proof point, CTA (label + url), duration, aspect, tone, voice, style.
3. Call `start_project` with the answers. If it returns `status: "needs_answers"`, ask exactly those questions and retry. Never invent answers.
4. Human gate: confirm the answers with the user in chat before moving on.

## Done when
`start_project` returned `status: "created"` with a `projectId`. Record the projectId in your checkpoint.
