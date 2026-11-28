# Assets Director - Outbound Pitch Pipeline

## When to Use
Storyboard saved. Create and upload every local asset (source clip, narration WAV, transcript words, music).

## Canonical artifact lives in Hookline
The canonical artifact for this stage lives in Hookline, not on disk. Read it with the `hookline` MCP tool `get_project`, write it with `save_*` / `patch_project`. Local files are scratch only. Connect once: `claude mcp add --transport http hookline http://localhost:3101/mcp/<workspace>` (or the hosted URL).

## Hard rules
- Budget cap is 0 USD. Paid providers (ElevenLabs, OpenAI, fal, Suno, etc.) are forbidden. Leave all paid keys empty.
- No AI runs inside Hookline's hosted app. All transcription, TTS and rendering happens here, locally.
- Do not copy OpenMontage code into the Hookline repo (AGPL).

## Upload pattern (every file)
1. `get_upload_url({projectId, kind, filename, contentType})` returns `{assetId, uploadUrl, publicUrl}`. Kinds: source_video, audio, render, logo, screenshot, music.
2. `curl -X PUT -H "Content-Type: <type>" --data-binary @file "<uploadUrl>"` (token valid 15 min).
3. `register_asset({projectId, assetId, meta:{durationSec, width, height}})`. Get durations with `ffprobe -v error -show_entries format=duration -of csv=p=0 file`.

## Trims and loudness (ffmpeg, local)
- Trim: `ffmpeg -ss <in> -to <out> -i raw.mp4 -c:v libx264 -g 15 -bf 0 -pix_fmt yuv420p -c:a aac trimmed.mp4`. The `-g 15 -bf 0` settings are required: Remotion fails with "No frame found at position" on long-GOP clips.
- Loudness: `ffmpeg -i in.mp4 -af loudnorm=I=-16:TP=-1.5:LRA=11 -c:v copy out.mp4` (or the `audio_mixer` tool).

## Word timings (local transcription)
- Preferred: OpenMontage `transcriber` tool (faster-whisper / WhisperX; model_size `tiny` or `base`; word timestamps on) run on the source clip or narration WAV. Write the words into the project with `patch_project` (the `transcriptWords` field Hookline accepts).
- If the tool is not installed or there is no speech: take the duration with ffprobe, register it, and leave transcriptWords empty. Hookline's deterministic fallback estimator spreads script words over the audio duration (syllable weighted, pauses at punctuation).

## Narration without a camera (Piper TTS, local, free)
- Use OpenMontage `piper_tts`, or `python -m piper -m en_US-lessac-medium -f narration.wav -- "text"`. Small voices only (about 60 MB).
- Normalise with loudnorm, upload as kind `audio` (audio/wav), register with durationSec, then reference it from the storyboard via `patch_project`.

## Done when
Every file is uploaded and `register_asset` succeeded; `get_project` lists them as uploaded with durations.
