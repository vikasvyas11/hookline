import { z } from "zod";
import { Storyboard, FORMAT_DURATION, MUSIC_TRACKS, FONT_CHOICES } from "@hookline/schema";
import { outbound } from "@hookline/schema";

export const INSTRUCTIONS = `Hookline turns a script + the user's own footage into a hook-first, captioned vertical video, hosts it on a link, and tracks views. Hookline contains NO AI: you (Claude) do all the writing.
Rules: (1) Always call get_playbook first. (2) Never generate a video before asking the brief questions (start_project returns needs_answers until the brief is complete). (3) Prefer patch_project (RFC 6902) over re-sending a full storyboard. (4) Every result includes editorUrl and previewUrl: show them to the user.`;

export const BRIEF_QUESTIONS = [
  { id: "goal", group: "a", ask: "What is the goal of the video (book a call, get a reply, try the product, intro)?", required: true },
  { id: "audience", group: "a", ask: "Who is it for (role/industry)? Is there a specific prospect (name, company, role)?", required: true },
  { id: "offer", group: "a", ask: "What are you offering, in one sentence? Any proof points (numbers, customers)?", required: true },
  { id: "cta", group: "a", ask: "What should the viewer do next? Give a button label and a URL.", required: true },
  { id: "format", group: "b", ask: "Format: outbound (20-30s), intro (60-180s), explainer (45-90s) or founder_pitch (up to 300s)?", required: true, options: Object.keys(FORMAT_DURATION) },
  { id: "aspect", group: "b", ask: "Aspect: 9:16 (default), 1:1 or 16:9?", options: ["9:16", "1:1", "16:9"], default: "9:16" },
  { id: "theme", group: "b", ask: "Style: bold_creator (yellow/black, huge captions), clean_saas (white, indigo), neon_night (dark, gradient glow), editorial (paper, serif) or brand (the workspace brand kit's colours, font and logo)?", options: ["bold_creator", "clean_saas", "neon_night", "editorial", "brand"], default: "bold_creator" },
  { id: "captions", group: "b", ask: "Captions: karaoke, pop_word, line or off?", options: ["karaoke", "pop_word", "line", "off"], default: "karaoke" },
  { id: "voice", group: "b", ask: "Voice: my_recording (the user's own audio, default), piper:<voice> (local TTS) or music_only?", default: "my_recording" },
  { id: "tone", group: "b", ask: "Tone: confident, friendly, bold_creator or formal?", options: ["confident", "friendly", "bold_creator", "formal"], default: "confident" },
  { id: "assets", group: "c", ask: "Do you have a video of you talking, a deck/PDF, a logo? (Offer defaults: user can just say 'defaults'.)" },
];

export const HOOKS = [
  { id: "name_drop", template: "{{first_name}}, {surprising observation about their company}", example: "Priya, Acme is still reconciling 4,000 cards by hand?" },
  { id: "stat_shock", template: "Big number card, then 'that's what {pain} costs {role}s every month'", example: "37 hours. That's your finance team's month-end." },
  { id: "contrarian", template: "Stop {common practice}. Here's why.", example: "Stop sending cold emails. Nobody reads them." },
  { id: "curiosity_gap", template: "I found one thing on {company}'s site that {consequence}...", example: "" },
  { id: "before_after", template: "Split screen: messy -> clean", example: "" },
  { id: "question", template: "What if {desired outcome} took {tiny effort}?", example: "" },
  { id: "pov", template: "POV: you're a {role} and {relatable pain}", example: "" },
  { id: "proof_first", template: "Result/testimonial card first, then who you are", example: "" },
];

export const SCENE_GRAMMAR = {
  implemented: ["hook_card", "talking_head", "kinetic_text", "stat", "bullets", "cta", "screenshot_zoom", "logo_wall", "before_after", "title", "quote"],
  planned: ["chart_bar"],
  talking_head_layouts: ["full", "circle_pip", "split_top", "split_bottom"],
  fields: "Scene: { id, type, durationSec, text?, subtext?, items?: string[<=3], stat?: {value,label}, cta?: {label,url}, media?: {assetId, trimIn, trimOut?, layout}, logos?, compare?, section?, highlight?, motion, sfx: 'whoosh'|'pop'|'ding'|'none', emphasis?: number[] }. Wrap emphasis words in *asterisks*. For talking_head, scene.text is the spoken line (used for karaoke captions when the asset has no word timings).",
  scene_types: {
    hook_card: "text (<=9 words, the hook), subtext?. First scene, <=3 s. Personalised rows add the prospect logo above it.",
    talking_head: "media {assetId (source_video), trimIn, trimOut?, layout}, text = spoken line (captions), subtext = small label chip.",
    kinetic_text: "text (a punchy line, words animate in), subtext?.",
    stat: "stat {value,label} (numbers count up), text = small kicker above.",
    bullets: "text = title, items (1-3).",
    screenshot_zoom: "media {assetId} of a screenshot/slide image asset (upload with kind 'screenshot'); text = headline above the browser frame; subtext = caption chip. Optional highlight {x,y,w,h} (0..1 fractions of the visible image): a pulsing box appears and the Ken Burns move zooms toward it. 4-8 s.",
    logo_wall: "text = headline ('Trusted by ...'), logos [{name, assetId?}] up to 9 (assetId = uploaded logo; without it the name is typeset), subtext?. 3-5 s.",
    before_after: "compare {beforeLabel, beforeText, afterLabel, afterText, beforeAssetId?, afterAssetId?}. An animated divider sweeps from 'before' to 'after'. 4-8 s. No text/subtext needed.",
    title: "text = section name, subtext?, section {number, timer: '0:45 - 1:15', of: 5}. Section title card, 3 s, for founder_pitch.",
    quote: "text = the quote (<=30 words), subtext = 'Name, Role' (initials avatar is generated). 4-6 s.",
    cta: "text, cta {label,url}, optional media (face) and subtext. Must be last.",
  },
  structures: {
    outbound: "hook (<=3s) -> problem (4-6) -> proof (4-6) -> offer/how (5-8) -> CTA (3-4). Total 20-30s. Use logo_wall or quote for proof, before_after for the 'fix'.",
    intro: "hook -> who I am -> best result (number) -> who I help -> how -> proof -> CTA. 60-180s.",
    explainer: "hook -> 3-6 key points (screenshot_zoom of the actual slide where useful) -> summary -> CTA. 45-90s.",
    founder_pitch: "5 sections, each opens with a 'title' scene (3 s). Timings are exact: 45 / 30 / 60 / 120 / 45 s = 300 s. Scenes up to 25 s are allowed for talking_head and screenshot_zoom in this format (screen-recording stand-ins).",
  },
};

export const AUDIO = {
  music: { field: "storyboard.music { track?, assetId?, volume (0..1, default 0.15), duck (default true), sfxVolume (0..1, default 0.6) }", tracks: MUSIC_TRACKS, note: "Beds are procedurally generated (no licensed music). assetId = an uploaded 'audio' asset, overrides track. While a talking_head (or cta with a face) plays recorded voice, the bed ducks by 18 dB automatically." },
  sfx: "Per scene: sfx 'whoosh' (use on section/scene changes), 'pop' (hooks, stats), 'ding' (CTA). Fires at the scene cut. Do not put an sfx on every scene.",
};

export const BRAND_KIT = {
  what: "Per-workspace saved identity: name, primary/secondary/background colours, text colour, fontHead/fontBody, logoUrl, signoff, defaultCta, defaultVoice. Editable in the dashboard or via save_brand_kit.",
  use: "start_project({ useBrandKit: true, goal, audience, offer, format, ... }) pre-fills cta, voice and theme 'brand' from the kit (anything you pass explicitly wins). The 'brand' theme then renders in the kit's colours/font with the logo badge.",
  fonts: FONT_CHOICES,
  ask: "If the user wants their own look and no kit exists, ask for: brand name, 2 hex colours, background colour, font (one of the listed), logo (upload as 'logo' asset, then pass its URL as logoUrl) and default CTA, then call save_brand_kit once.",
};

export const FLOW = [
  "1. Call get_playbook(format).",
  "2. Ask the brief questions BEFORE generating anything, in at most 3 short groups (a: goal/audience/prospect/CTA; b: voice/style/length/aspect; c: assets). Offer defaults.",
  "3. Docs/PPTX/PDF: read them yourself, extract <=6 key points + one number for the stat scene. Export slide images locally if useful and upload as 'screenshot' assets.",
  "4. Video: transcribe locally (OpenMontage/WhisperX) or use ffprobe for duration; choose the best takes; get_upload_url + curl PUT; register_asset with word timings if you have them.",
  "5. save_script with 3 hook variants -> show user -> approve.",
  "6. save_storyboard -> user previews (previewUrl / MCP App view).",
  "7. Edits -> patch_project only.",
  "8. publish (and personalize_batch for lists) -> give shareUrl + emailHtmlSnippet.",
  "9. Optional MP4: render locally (npx remotion render) and upload with get_upload_url(kind:'render').",
];

export const HOOK_RULES = [
  "Pattern interrupt in frame 1 (motion or a bold text card before any logo).",
  "On-screen text by 0.5s (most people watch muted).",
  "Name the viewer. Open a loop. One idea per shot. A visual change every 1.5-3s.",
  "No intro/logo bumper. Payoff before 80% then CTA. End on a loop-able frame.",
  "Hook text <= 9 words; hook spoken line <= 3s; write 3 variants with different pattern ids.",
];

export function playbook(format?: string) {
  return {
    note: "Hookline has no AI. You do the thinking; Hookline validates, renders in the browser, hosts and tracks.",
    format: format ?? null,
    duration_presets_sec: FORMAT_DURATION,
    mandatory_flow: FLOW,
    brief_questions: BRIEF_QUESTIONS,
    hook_rules: HOOK_RULES,
    hook_library: HOOKS,
    scene_grammar: SCENE_GRAMMAR,
    audio: AUDIO,
    brand_kit: BRAND_KIT,
    styles: { themes: ["bold_creator", "clean_saas", "neon_night", "editorial", "brand"], captions: ["karaoke", "pop_word", "line", "off"], aspects: ["9:16", "1:1", "16:9"], voices: ["my_recording", "piper:<voice>", "music_only"] },
    validation_rules: [
      "First scene must be hook_card (or have text) with durationSec <= 3 and text <= 9 words.",
      "Each scene <= 8s (outbound: <= 6s except talking_head <= 8s); total within the format preset.",
      "A cta scene (with cta.label + cta.url) is required and should be last.",
      "bullets <= 3 items; every media.assetId / logos[].assetId / compare.*AssetId / music.assetId must be registered; script VO ~2.5 words/s.",
      "screenshot_zoom needs media; logo_wall needs logos; before_after needs compare; title needs text + section; quote needs text (<=30 words).",
      "founder_pitch: scenes <= 12 s (talking_head / screenshot_zoom <= 25 s), total <= 300 s.",
    ],
    storyboard_json_schema: z.toJSONSchema(Storyboard, { io: "input" }),
    worked_example: outbound,
    patch_example: [
      { op: "replace", path: "/storyboard/scenes/0/text", value: "Priya, month-end shouldn't take *37 hours*" },
      { op: "replace", path: "/storyboard/theme", value: "clean_saas" },
    ],
  };
}
