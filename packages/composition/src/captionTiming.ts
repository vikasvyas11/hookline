import type { Word } from "@hookline/schema";

/** Rough English syllable counter (deterministic, no ML). */
export function countSyllables(raw: string): number {
  const w = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!w) return 1;
  if (/^\d+$/.test(w)) return Math.max(1, Math.ceil(w.length / 2) + 1); // numbers are spoken long
  let s = w.replace(/e$/, "").replace(/(?:[^laeiouy]es|ed)$/, "");
  const groups = s.match(/[aeiouy]+/g);
  return Math.max(1, groups ? groups.length : 1);
}

export type CaptionWord = Word & { emph?: boolean };

/** Strip *emphasis* markers and return tokens with an emphasis flag. */
export function tokenize(text: string): { w: string; emph: boolean }[] {
  const out: { w: string; emph: boolean }[] = [];
  let emph = false;
  let glue = false; // previous part ended without whitespace (e.g. "*talk*," keeps the comma attached)
  for (const part of text.split(/(\*)/)) {
    if (part === "*") { emph = !emph; continue; }
    const pieces = part.split(/(\s+)/).filter((x) => x !== "");
    pieces.forEach((p, i) => {
      if (/^\s+$/.test(p)) { glue = false; return; }
      if (i === 0 && glue && out.length) out[out.length - 1].w += p;
      else out.push({ w: p, emph });
      glue = true;
    });
  }
  return out;
}

/**
 * Fallback caption timing (§8): distribute the script words over `durationSec`,
 * weighted by syllables, leaving pauses after punctuation. Deterministic.
 */
export function estimateWords(text: string, durationSec: number, startSec = 0, tailSec = 0.25): CaptionWord[] {
  const toks = tokenize(text);
  if (!toks.length) return [];
  const pauseOf = (w: string) => (/[.!?…]$/.test(w) ? 1.3 : /[,;:—–-]$/.test(w) ? 0.6 : 0);
  const weights = toks.map((t) => countSyllables(t.w) + 0.25);
  const pauses: number[] = toks.map((t, i) => (i === toks.length - 1 ? 0 : pauseOf(t.w)));
  const total = weights.reduce((a, b) => a + b, 0) + pauses.reduce((a, b) => a + b, 0);
  const avail = Math.max(0.3, durationSec - tailSec);
  const unit = avail / total;
  let t = startSec;
  return toks.map((tok, i) => {
    const s = t;
    const e = s + weights[i] * unit;
    t = e + pauses[i] * unit;
    return { w: tok.w, s, e, emph: tok.emph };
  });
}

/** Group words into display chunks: max `maxWords`, break after sentence/clause punctuation. */
export function chunkWords(words: CaptionWord[], maxWords = 5): CaptionWord[][] {
  const chunks: CaptionWord[][] = [];
  let cur: CaptionWord[] = [];
  for (const w of words) {
    cur.push(w);
    const hard = /[.!?…]$/.test(w.w);
    const soft = /[,;:]$/.test(w.w) && cur.length >= 3;
    if (cur.length >= maxWords || hard || soft) { chunks.push(cur); cur = []; }
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}
