import { z } from "zod";

// ───────── Enums ─────────
export const Format = z.enum(["outbound", "intro", "explainer", "founder_pitch"]);
export const Aspect = z.enum(["9:16", "1:1", "16:9"]);
export const ThemeId = z.enum(["bold_creator", "clean_saas", "neon_night", "editorial", "brand"]);
export const CaptionStyle = z.enum(["karaoke", "pop_word", "line", "off"]);
export const CaptionPosition = z.enum(["lower", "center", "upper"]);
export const Tone = z.enum(["confident", "friendly", "bold_creator", "formal"]);
export const Voice = z.string().describe("my_recording | piper:<voice> | music_only");
export const Motion = z.enum(["punch_in", "slide", "pop", "typewriter", "none"]);
export const Sfx = z.enum(["whoosh", "pop", "ding", "none"]);
export const SceneType = z.enum([
  "hook_card", "talking_head", "kinetic_text", "stat", "bullets", "cta",
  "screenshot_zoom", "logo_wall", "before_after", "title", "quote",
]);
export const MusicTrack = z.enum(["soft_pad", "warm_pulse", "bright_arp"]);
export const MUSIC_TRACKS: Record<z.infer<typeof MusicTrack>, string> = {
  soft_pad: "calm Am(add9) synth pad",
  warm_pulse: "Fmaj7 pad with a pulsing sub bass at 120 bpm",
  bright_arp: "plucked arpeggio over a light pad",
};
export const TalkingLayout = z.enum(["full", "circle_pip", "split_top", "split_bottom"]);
export const AssetKind = z.enum(["source_video", "logo", "screenshot", "doc", "audio", "render"]);

export const ASPECT_DIMS: Record<z.infer<typeof Aspect>, { width: number; height: number }> = {
  "9:16": { width: 1080, height: 1920 },
  "1:1": { width: 1080, height: 1080 },
  "16:9": { width: 1920, height: 1080 },
};

export const FORMAT_DURATION: Record<z.infer<typeof Format>, [number, number]> = {
  outbound: [20, 30],
  intro: [60, 180],
  explainer: [45, 90],
  founder_pitch: [60, 300],
};

// ───────── Word timings ─────────
export const Word = z.object({ w: z.string(), s: z.number(), e: z.number() });
export type Word = z.infer<typeof Word>;

// ───────── Asset ─────────
export const Asset = z.object({
  id: z.string(),
  kind: AssetKind,
  url: z.string().describe("public URL, or a staticFile() name in local fixtures"),
  filename: z.string().optional(),
  durationSec: z.number().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
  focusX: z.number().min(0).max(1).default(0.5).describe("face centre x, 0..1"),
  focusY: z.number().min(0).max(1).default(0.35).describe("face centre y, 0..1"),
  transcriptWords: z.array(Word).optional(),
});
export type Asset = z.infer<typeof Asset>;

// ───────── Theme ─────────
export const Theme = z.object({
  id: z.string(),
  bg: z.string(),
  bg2: z.string(),
  fg: z.string(),
  muted: z.string(),
  accent: z.string(),
  accent2: z.string(),
  onAccent: z.string(),
  fontHead: z.string(),
  fontBody: z.string(),
  captionBg: z.string(),
  captionFg: z.string(),
  radius: z.number(),
  headWeight: z.number(),
  headCase: z.enum(["none", "uppercase"]),
  dark: z.boolean(),
  backdrop: z.enum(["stripes", "dots", "glow", "paper"]),
});
export type Theme = z.infer<typeof Theme>;

export const THEMES: Record<z.infer<typeof ThemeId>, Theme> = {
  bold_creator: {
    id: "bold_creator", bg: "#0B0B0B", bg2: "#1A1A1A", fg: "#FFFFFF", muted: "#B8B8B8",
    accent: "#FFE600", accent2: "#FF3D71", onAccent: "#0B0B0B",
    fontHead: "Anton", fontBody: "Inter", captionBg: "rgba(0,0,0,0)", captionFg: "#FFFFFF",
    radius: 20, headWeight: 400, headCase: "uppercase", dark: true, backdrop: "stripes",
  },
  clean_saas: {
    id: "clean_saas", bg: "#F7F8FC", bg2: "#FFFFFF", fg: "#0F1226", muted: "#5B6078",
    accent: "#4F46E5", accent2: "#06B6D4", onAccent: "#FFFFFF",
    fontHead: "Inter", fontBody: "Inter", captionBg: "rgba(15,18,38,0.88)", captionFg: "#FFFFFF",
    radius: 32, headWeight: 800, headCase: "none", dark: false, backdrop: "dots",
  },
  neon_night: {
    id: "neon_night", bg: "#07051A", bg2: "#120B33", fg: "#F4F1FF", muted: "#A79FD6",
    accent: "#25F4EE", accent2: "#FF2D95", onAccent: "#07051A",
    fontHead: "Space Grotesk", fontBody: "Inter", captionBg: "rgba(7,5,26,0.0)", captionFg: "#F4F1FF",
    radius: 28, headWeight: 700, headCase: "none", dark: true, backdrop: "glow",
  },
  editorial: {
    id: "editorial", bg: "#F3EEE3", bg2: "#FBF8F1", fg: "#1B1A17", muted: "#6B665B",
    accent: "#B3261E", accent2: "#1B1A17", onAccent: "#FBF8F1",
    fontHead: "Playfair Display", fontBody: "Inter", captionBg: "rgba(27,26,23,0.9)", captionFg: "#FBF8F1",
    radius: 6, headWeight: 800, headCase: "none", dark: false, backdrop: "paper",
  },
  // placeholder tokens; real colours/font/logo come from the workspace brand kit via resolveTheme()
  brand: {
    id: "brand", bg: "#0F172A", bg2: "#1E293B", fg: "#FFFFFF", muted: "#A9B4C8",
    accent: "#FF4F00", accent2: "#FFB703", onAccent: "#FFFFFF",
    fontHead: "Space Grotesk", fontBody: "Inter", captionBg: "rgba(15,23,42,0.0)", captionFg: "#FFFFFF",
    radius: 24, headWeight: 700, headCase: "none", dark: true, backdrop: "glow",
  },
};

export const FONT_CHOICES = ["Inter", "Anton", "Space Grotesk", "Playfair Display", "Poppins", "DM Sans"] as const;

// ───────── Brand kit (per workspace) ─────────
const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "use a 6-digit hex colour like #FF4F00");
export const BrandKit = z.object({
  name: z.string().default("My brand"),
  primary: Hex.default("#FF4F00"),
  secondary: Hex.default("#FFB703"),
  background: Hex.default("#0F172A"),
  text: Hex.optional().describe("defaults to white on dark backgrounds, near-black on light ones"),
  fontHead: z.string().default("Space Grotesk").describe("one of: " + FONT_CHOICES.join(", ")),
  fontBody: z.string().default("Inter"),
  logoUrl: z.string().optional().describe("URL (or /media/... path) of the logo image"),
  signoff: z.string().optional(),
  defaultCta: z.object({ label: z.string(), url: z.string() }).optional(),
  defaultVoice: z.string().optional(),
  useBrandTheme: z.boolean().default(true).describe("start_project({useBrandKit:true}) picks theme 'brand' unless the brief says otherwise"),
});
export type BrandKit = z.infer<typeof BrandKit>;
export const BrandRef = z.object({ name: z.string(), primary: z.string(), secondary: z.string(), background: z.string(), text: z.string().optional(), fontHead: z.string(), fontBody: z.string(), logoUrl: z.string().optional(), signoff: z.string().optional() });

const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const mix = (a: string, b: string, t: number) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); const ch = (s: number) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t); return "#" + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, "0")).join(""); };

/** Deterministic theme resolution. Only 'brand' is affected by storyboard.brand. */
export function resolveTheme(sb: { theme: z.infer<typeof ThemeId>; brand?: z.infer<typeof BrandRef> }): Theme {
  const base = THEMES[sb.theme];
  if (sb.theme !== "brand" || !sb.brand) return base;
  const b = sb.brand;
  const dark = lum(b.background) < 0.4;
  const fg = b.text ?? (dark ? "#FFFFFF" : "#14161F");
  return {
    ...base, bg: b.background, bg2: mix(b.background, dark ? "#FFFFFF" : "#000000", 0.08), fg, muted: mix(fg, b.background, 0.38),
    accent: b.primary, accent2: b.secondary, onAccent: lum(b.primary) > 0.45 ? "#14161F" : "#FFFFFF",
    fontHead: b.fontHead, fontBody: b.fontBody, captionFg: dark ? fg : "#FFFFFF", captionBg: dark ? "rgba(0,0,0,0)" : "rgba(20,22,31,0.88)",
    dark, backdrop: dark ? "glow" : "dots", headWeight: b.fontHead === "Anton" ? 400 : 800, headCase: b.fontHead === "Anton" ? "uppercase" : "none",
  };
}

// ───────── Scene ─────────
export const SceneMedia = z.object({
  assetId: z.string(),
  trimIn: z.number().min(0).default(0),
  trimOut: z.number().optional(),
  layout: TalkingLayout.default("full"),
});

export const Scene = z.object({
  id: z.string(),
  type: SceneType,
  durationSec: z.number().positive(),
  text: z.string().optional().describe("main text; wrap emphasis words in *asterisks*"),
  subtext: z.string().optional(),
  items: z.array(z.string()).max(3).optional().describe("bullets (<=3)"),
  stat: z.object({ value: z.string(), label: z.string() }).optional(),
  cta: z.object({ label: z.string(), url: z.string() }).optional(),
  media: SceneMedia.optional(),
  logos: z.array(z.object({ name: z.string(), assetId: z.string().optional() })).max(9).optional().describe("logo_wall tiles; assetId = a registered logo asset, else the name is set as text"),
  compare: z.object({
    beforeLabel: z.string().default("Before"), beforeText: z.string(),
    afterLabel: z.string().default("After"), afterText: z.string(),
    beforeAssetId: z.string().optional(), afterAssetId: z.string().optional(),
  }).optional().describe("before_after panels"),
  section: z.object({ number: z.number().int().min(1), timer: z.string().describe("e.g. '0:00 - 0:45'"), of: z.number().int().min(1).default(5) }).optional().describe("title card: section number + timer label"),
  highlight: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), w: z.number().min(0.02).max(1), h: z.number().min(0.02).max(1) }).optional()
    .describe("screenshot_zoom highlight box as fractions of the visible image frame; the Ken Burns move zooms toward it"),
  motion: Motion.default("punch_in"),
  sfx: Sfx.default("none"),
  emphasis: z.array(z.number()).optional().describe("seconds (scene-relative) for punch-in beats"),
});
export type Scene = z.infer<typeof Scene>;

// ───────── Storyboard ─────────
export const Captions = z.object({
  style: CaptionStyle.default("karaoke"),
  position: CaptionPosition.default("lower"),
  size: z.number().default(1),
});

export const Storyboard = z.object({
  version: z.literal(1).default(1),
  format: Format,
  aspect: Aspect.default("9:16"),
  fps: z.number().default(30),
  theme: ThemeId.default("bold_creator"),
  captions: Captions.default({ style: "karaoke", position: "lower", size: 1 }),
  progressBar: z.boolean().default(true),
  safeZones: z.boolean().default(false).describe("draw safe-zone guides (debug)"),
  watermark: z.string().optional(),
  scenes: z.array(Scene).min(1),
  assets: z.array(Asset).default([]),
  brand: BrandRef.optional().describe("filled in by the server from the workspace brand kit when theme is 'brand'; never author this"),
  prospectLogo: z.string().optional().describe("filled in by personalize_batch from row.logoUrl"),
  music: z.object({
    track: MusicTrack.optional().describe("bundled bed"),
    assetId: z.string().optional().describe("an uploaded audio asset; overrides track"),
    volume: z.number().min(0).max(1).default(0.3),
    duck: z.boolean().default(true).describe("drop the bed by ~18 dB while a talking_head with audio plays"),
    sfxVolume: z.number().min(0).max(1).default(0.6),
  }).optional(),
});
export type Storyboard = z.infer<typeof Storyboard>;
export type StoryboardInput = z.input<typeof Storyboard>;

// ───────── Script ─────────
export const ScriptSection = z.object({
  id: z.string(),
  label: z.string(),
  startSec: z.number(),
  endSec: z.number(),
  vo: z.string(),
  onScreen: z.string().optional(),
});
export const HookVariant = z.object({
  id: z.string(),
  pattern: z.string(),
  text: z.string().describe("<= 9 words"),
  spoken: z.string().optional(),
});
export const Script = z.object({
  hooks: z.array(HookVariant).length(3),
  chosenHook: z.string(),
  sections: z.array(ScriptSection).min(1),
});
export type Script = z.infer<typeof Script>;

// ───────── Brief ─────────
export const Brief = z.object({
  goal: z.string(),
  audience: z.string(),
  prospect: z.object({ name: z.string().optional(), company: z.string().optional(), role: z.string().optional() }).optional(),
  offer: z.string(),
  proof: z.array(z.string()).default([]),
  cta: z.object({ label: z.string(), url: z.string() }),
  format: Format,
  durationSec: z.number().optional(),
  aspect: Aspect.default("9:16"),
  tone: Tone.default("confident"),
  voice: Voice.default("my_recording"),
  theme: ThemeId.default("bold_creator"),
  captions: CaptionStyle.default("karaoke"),
});
export type Brief = z.infer<typeof Brief>;

export const schemas = { Brief, Script, Storyboard, Scene, Theme, Asset };
export * from "./fixtures.js";
