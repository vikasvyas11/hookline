// Deterministic audio plan: when to duck the music, which SFX to fire. Pure functions, no AI, no I/O.
import type { Storyboard } from "@hookline/schema";

export const DUCK_DB = -18;
export const DUCK_GAIN = Math.pow(10, DUCK_DB / 20); // 0.1259
export const BED_SECONDS = 16; // bundled beds are exactly 16 s and loop seamlessly

export type VoiceRange = [number, number];

/** Frame ranges in which recorded voice is audible: talking_head (and cta with a face) whose media asset is a source_video. */
export function voiceRanges(sb: Storyboard): VoiceRange[] {
  const out: VoiceRange[] = [];
  let at = 0;
  for (const s of sb.scenes) {
    const n = Math.max(1, Math.round(s.durationSec * sb.fps));
    const a = s.media && sb.assets.find((x) => x.id === s.media!.assetId);
    if ((s.type === "talking_head" || s.type === "cta") && a && a.kind === "source_video") out.push([at, at + n]);
    at += n;
  }
  return out;
}

/** 0..1 how "ducked" we are at frame f: 8-frame attack that starts 6 frames before the voice, 12-frame release. */
export function duckAmount(f: number, ranges: VoiceRange[]) {
  let m = 0;
  for (const [a, b] of ranges) {
    const up = Math.min(1, Math.max(0, (f - (a - 6)) / 8));
    const down = Math.min(1, Math.max(0, (b + 12 - f) / 12));
    m = Math.max(m, Math.min(up, down));
  }
  return m;
}

export function musicGain(f: number, o: { base: number; ranges: VoiceRange[]; duck: boolean; fps: number; total: number }) {
  const fadeIn = Math.min(1, f / (o.fps * 0.6));
  const fadeOut = Math.min(1, Math.max(0, (o.total - f) / (o.fps * 1.2)));
  const d = o.duck ? duckAmount(f, o.ranges) : 0;
  return o.base * fadeIn * fadeOut * (1 + (DUCK_GAIN - 1) * d);
}

export function sfxCues(sb: Storyboard) {
  const out: { frame: number; sfx: "whoosh" | "pop" | "ding" }[] = [];
  let at = 0;
  for (const s of sb.scenes) {
    if (s.sfx !== "none") out.push({ frame: at, sfx: s.sfx });
    at += Math.max(1, Math.round(s.durationSec * sb.fps));
  }
  return out;
}
