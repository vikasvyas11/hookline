import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { chunkWords, type CaptionWord } from "./captionTiming";
import { body, head, useHookline, useLayout } from "./ui";

/** Karaoke / pop_word / line captions. Words are scene-relative seconds. */
export const Captions: React.FC<{ words: CaptionWord[]; bottom?: number; top?: number }> = ({ words, bottom, top }) => {
  const { theme: t, captions } = useHookline();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, portrait, safeBottom, safeTop, padX, height } = useLayout();
  if (captions.style === "off" || !words.length) return null;

  const now = f / fps;
  const chunks = chunkWords(words, portrait ? 4 : 6);
  // active chunk: last whose first word started (hold through short gaps)
  let ci = -1;
  for (let i = 0; i < chunks.length; i++) if (now >= chunks[i][0].s - 0.05) ci = i;
  if (ci < 0) return null;
  const chunk = chunks[ci];
  const lastEnd = chunk[chunk.length - 1].e;
  const nextStart = chunks[ci + 1]?.[0].s ?? Infinity;
  if (now > lastEnd + 0.35 && nextStart > now) return null; // hide in long gaps

  const size = (portrait ? 92 : 64) * u * captions.size;
  const dark = t.dark;
  const chunkStartF = Math.round(chunk[0].s * fps);
  const pop = spring({ frame: f - chunkStartF, fps, config: { damping: 14, stiffness: 220, mass: 0.6 } });

  const pos: React.CSSProperties =
    top !== undefined ? { top }
    : bottom !== undefined ? { bottom }
    : captions.position === "upper" ? { top: safeTop + 120 * u }
    : captions.position === "center" ? { top: height / 2 - size }
    : { bottom: safeBottom + 56 * u };

  const wordStyle = (w: CaptionWord, active: boolean, spoken: boolean): React.CSSProperties => {
    const base: React.CSSProperties = dark
      ? { color: w.emph || active ? t.accent : "#fff", WebkitTextStroke: `${size * 0.09}px #000`, paintOrder: "stroke fill", textShadow: `0 ${size * 0.07}px 0 rgba(0,0,0,.6)` }
      : { color: w.emph || active ? "#fff" : "#fff", opacity: spoken || active ? 1 : 0.62 };
    return base;
  };

  if (captions.style === "pop_word") {
    const aw = [...chunk].reverse().find((w) => now >= w.s - 0.02) ?? chunk[0];
    const wf = Math.round(aw.s * fps);
    const p = spring({ frame: f - wf, fps, config: { damping: 11, stiffness: 260, mass: 0.55 } });
    return (
      <div style={{ position: "absolute", left: padX, right: padX, display: "flex", justifyContent: "center", ...pos }}>
        <span style={{ ...head(t), fontSize: size * 1.5, transform: `scale(${0.5 + 0.5 * p})`, display: "inline-block", ...wordStyle(aw, true, true), color: aw.emph ? t.accent : dark ? "#fff" : "#fff",
          ...(dark ? {} : { background: t.captionBg, padding: `${size * 0.12}px ${size * 0.3}px`, borderRadius: t.radius, color: "#fff" }) }}>
          {aw.w}
        </span>
      </div>
    );
  }

  const row = (
    <div style={{
      display: "flex", flexWrap: "wrap", justifyContent: "center", gap: `${size * 0.04}px ${size * 0.24}px`,
      ...head(t), fontSize: size, lineHeight: 1.12,
      ...(dark ? {} : { background: t.captionBg, padding: `${size * 0.26}px ${size * 0.4}px`, borderRadius: t.radius, fontWeight: 800 }),
    }}>
      {chunk.map((w, i) => {
        const active = now >= w.s && now < w.e + 0.05;
        const spoken = now >= w.e;
        const karaoke = captions.style === "karaoke";
        const wp = spring({ frame: f - Math.round(w.s * fps), fps, config: { damping: 12, stiffness: 300, mass: 0.5 } });
        const sc = karaoke && active ? 1 + 0.12 * wp : 1;
        const st = wordStyle(w, karaoke ? active : true, karaoke ? spoken : true);
        return (
          <span key={i} style={{ display: "inline-block", transform: `scale(${sc})`, ...st,
            ...(!karaoke && !dark ? { opacity: 1 } : {}) }}>
            {w.w}
          </span>
        );
      })}
    </div>
  );
  return (
    <div style={{
      position: "absolute", left: padX, right: padX, display: "flex", justifyContent: "center", ...pos,
      transform: `scale(${interpolate(pop, [0, 1], [0.92, 1])})`, opacity: interpolate(pop, [0, 0.5], [0, 1], { extrapolateRight: "clamp" }),
      ...body(t),
    }}>
      {row}
    </div>
  );
};
