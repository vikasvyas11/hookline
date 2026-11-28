# Publish Director - Outbound Pitch Pipeline

## When to Use
Render attached and the user approved. Publish the share link.

## Canonical artifact lives in Hookline
The canonical artifact for this stage lives in Hookline, not on disk. Read it with the `hookline` MCP tool `get_project`, write it with `save_*` / `patch_project`. Local files are scratch only. Connect once: `claude mcp add --transport http hookline http://localhost:3101/mcp/<workspace>` (or the hosted URL).

## Hard rules
- Budget cap is 0 USD. Paid providers (ElevenLabs, OpenAI, fal, Suno, etc.) are forbidden. Leave all paid keys empty.
- No AI runs inside Hookline's hosted app. All transcription, TTS and rendering happens here, locally.
- Do not copy OpenMontage code into the Hookline repo (AGPL).

## Process
1. `publish({projectId, ctaUrl})` (add UTM params to ctaUrl). Returns shareUrl, thumbnail and an email snippet.
2. For many prospects, call `personalize_batch({projectId, rows:[{first_name, company, customHook?}]})` first, then publish.
3. Human gate: user confirms the share URL opens and the CTA is right. Use `get_analytics` later to report views.

## Done when
`publish` returned a share URL the user verified.
