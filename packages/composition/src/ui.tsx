import React, { createContext, useContext } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, staticFile } from "remotion";
import type { Asset, Theme } from "@hookline/schema";
import { FONT_STACK } from "./fonts";
import { tokenize } from "./captionTiming";

// ───────── context ─────────
export type Ctx = { theme: Theme; assets: Asset[]; captions: { style: string; position: string; size: number }; prospectLogo?: string };
export const HooklineCtx = createContext<Ctx>(null as unknown as Ctx);
export const useHookline = () => useContext(HooklineCtx);

export function useLayout() {
  const { width, height } = useVideoConfig();
  const portrait = height > width * 1.3;
  const u = Math.min(width, height) / 1080; // unit scale
  const safeTop = portrait ? height * 0.1 : height * 0.06;
  const safeBottom = portrait ? height * 0.18 : height * 0.07;
  const padX = portrait ? width * 0.075 : width * 0.09;
  return { width, height, portrait, u, safeTop, safeBottom, padX, boxW: width - padX * 2, boxH: height - safeTop - safeBottom };
}

export const head = (t: Theme): React.CSSProperties => ({
  fontFamily: FONT_STACK[t.fontHead] ?? t.fontHead,
  fontWeight: t.headWeight,
  textTransform: t.headCase,
  letterSpacing: t.headCase === "uppercase" ? "0.01em" : "-0.02em",
  lineHeight: 1.02,
});
export const body = (t: Theme): React.CSSProperties => ({ fontFamily: FONT_STACK[t.fontBody] ?? t.fontBody });

export const resolveSrc = (url: string) => (/^https?:/.test(url) || url.startsWith("//") || url.startsWith("data:") || url.startsWith("/") ? url : staticFile(url));

// ───────── text fitting ─────────
export function fitText(
  text: string, boxW: number, boxH: number,
  o: { maxSize: number; minSize?: number; charW: number; lh?: number },
) {
  const words = tokenize(text).map((t) => t.w);
  const lh = o.lh ?? 1.04;
  for (let size = o.maxSize; size >= (o.minSize ?? 24); size -= 4) {
    let lines = 1, cur = 0;
    const space = size * o.charW * 0.5;
    let widest = 0;
    for (const w of words) {
      const ww = w.length * size * o.charW;
      if (cur > 0 && cur + space + ww > boxW) { lines++; widest = Math.max(widest, cur); cur = ww; }
      else cur += (cur > 0 ? space : 0) + ww;
      if (ww > boxW) { lines = 999; break; }
    }
    if (lines * size * lh <= boxH) return size;
  }
  return o.minSize ?? 24;
}
export const charW = (t: Theme) => (t.headCase === "uppercase" ? 0.5 : t.fontHead === "Playfair Display" ? 0.64 : 0.6);

// ───────── small colour helpers ─────────
export const shade = (hex: string, t: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (s: number) => Math.round(((n >> s) & 255) * (1 - t)).toString(16).padStart(2, "0");
  return "#" + c(16) + c(8) + c(0);
};
export const cardStyle = (t: Theme, u: number): React.CSSProperties => ({
  background: t.bg2, borderRadius: t.radius * u,
  border: `${(t.backdrop === "paper" ? 4 : 3) * u}px solid ${t.backdrop === "paper" ? t.fg : t.dark ? "#ffffff22" : "#E4E6F2"}`,
  boxShadow: t.backdrop === "paper" ? `${10 * u}px ${10 * u}px 0 ${t.fg}` : t.backdrop === "glow" ? `0 0 ${60 * u}px ${t.accent}33, 0 ${20 * u}px ${40 * u}px rgba(0,0,0,.4)`
    : t.dark ? "0 14px 0 rgba(0,0,0,.45)" : `0 18px 40px ${t.accent}1f`,
});

// ───────── backdrop ─────────
export const Backdrop: React.FC<{ variant?: "base" | "alt" }> = ({ variant = "base" }) => {
  const { theme: t } = useHookline();
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const gx = 50 + Math.sin(f / 70) * 18, gy = 30 + Math.cos(f / 90) * 10;
  const bg = variant === "alt" ? t.bg2 : t.bg;
  const k = width / 1080;
  return (
    <AbsoluteFill style={{ background: bg }}>
      {t.backdrop === "glow" && (
        <>
          <AbsoluteFill style={{ background: `radial-gradient(60% 40% at ${gx}% ${gy}%, ${t.accent}40, transparent 70%), radial-gradient(60% 42% at ${100 - gx}% ${95 - gy / 4}%, ${t.accent2}38, transparent 70%)` }} />
          <AbsoluteFill style={{ opacity: 0.12, backgroundImage: `linear-gradient(${t.fg}55 1px, transparent 1px), linear-gradient(90deg, ${t.fg}55 1px, transparent 1px)`, backgroundSize: `${90 * k}px ${90 * k}px`, backgroundPosition: `0 ${f * 0.5}px`, maskImage: "linear-gradient(180deg, transparent, #000 45%, transparent)" }} />
        </>
      )}
      {t.backdrop === "stripes" && (
        <>
          <AbsoluteFill style={{ background: `radial-gradient(70% 45% at ${gx}% ${gy}%, ${t.accent}26, transparent 70%), radial-gradient(60% 40% at ${100 - gx}% 95%, ${t.accent2}22, transparent 70%)` }} />
          <AbsoluteFill style={{ opacity: 0.05, backgroundImage: "repeating-linear-gradient(-45deg, #fff 0 2px, transparent 2px 28px)", backgroundPosition: `${f * 0.4}px 0` }} />
        </>
      )}
      {t.backdrop === "dots" && (
        <>
          <AbsoluteFill style={{ background: `radial-gradient(65% 42% at ${gx}% ${gy}%, ${t.accent}26, transparent 70%), radial-gradient(55% 38% at ${100 - gx}% 95%, ${t.accent2}26, transparent 70%)` }} />
          <AbsoluteFill style={{ opacity: 0.5, backgroundImage: `radial-gradient(${t.muted}33 2px, transparent 2px)`, backgroundSize: `${54 * k}px ${54 * k}px`, maskImage: `linear-gradient(180deg, transparent, #000 40%, transparent ${height}px)` }} />
        </>
      )}
      {t.backdrop === "paper" && (
        <>
          <AbsoluteFill style={{ background: "radial-gradient(90% 60% at 50% 40%, #ffffff66, transparent 70%), radial-gradient(120% 90% at 50% 50%, transparent 55%, #00000014)" }} />
          <AbsoluteFill style={{ opacity: 0.5, backgroundImage: `repeating-linear-gradient(0deg, ${t.fg}0d 0 1px, transparent 1px ${44 * k}px)` }} />
          <div style={{ position: "absolute", left: 36 * k, right: 36 * k, top: 36 * k, bottom: 36 * k, border: `${3 * k}px solid ${t.fg}`, opacity: 0.85 }} />
          <div style={{ position: "absolute", left: 48 * k, right: 48 * k, top: 48 * k, bottom: 48 * k, border: `${1 * k}px solid ${t.fg}`, opacity: 0.5 }} />
        </>
      )}
    </AbsoluteFill>
  );
};

// ───────── word stack (hook / kinetic) ─────────
export const WordStack: React.FC<{
  text: string; size: number; stagger?: number; delay?: number; align?: "center" | "left";
  color?: string; emphColor?: string; tilt?: boolean; maxWidth: number;
}> = ({ text, size, stagger = 3, delay = 0, align = "center", color, emphColor, tilt, maxWidth }) => {
  const { theme: t } = useHookline();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const toks = tokenize(text);
  return (
    <div style={{
      display: "flex", flexWrap: "wrap", justifyContent: align === "center" ? "center" : "flex-start",
      gap: `${size * 0.11}px ${size * 0.26}px`, maxWidth, ...head(t), fontSize: size, color: color ?? t.fg,
    }}>
      {toks.map((k, i) => {
        const p = spring({ frame: f - delay - i * stagger, fps, config: { damping: 12, stiffness: 170, mass: 0.7 } });
        const rot = tilt ? (i % 2 ? 2.2 : -2.2) * (1 - p) : 0;
        const bar = spring({ frame: f - delay - i * stagger - 6, fps, config: { damping: 200 } });
        return (
          <span key={i} style={{
            position: "relative", display: "inline-block",
            transform: `translateY(${(1 - p) * size * 0.5}px) scale(${0.6 + 0.4 * p}) rotate(${rot}deg)`,
            opacity: interpolate(p, [0, 0.4], [0, 1], { extrapolateRight: "clamp" }),
            color: k.emph ? emphColor ?? t.accent : undefined,
            textShadow: t.id === "bold_creator" ? `0 ${size * 0.045}px 0 rgba(0,0,0,0.55)` : t.backdrop === "glow" ? `0 0 ${size * 0.28}px ${t.accent}66` : "none",
          }}>
            {k.w}
            {k.emph && (
              <span style={{
                position: "absolute", left: 0, right: 0, bottom: -size * 0.04, height: size * 0.07,
                background: t.accent2, borderRadius: t.backdrop === "paper" ? 0 : 99,
                transform: `scaleX(${bar})`, transformOrigin: "left",
              }} />
            )}
          </span>
        );
      })}
    </div>
  );
};

// ───────── progress bar / safe zones / watermark ─────────
export const ProgressBar: React.FC<{ total: number }> = ({ total }) => {
  const f = useCurrentFrame();
  const { theme: t } = useHookline();
  const { u, safeTop, padX, width } = useLayout();
  const h = 10 * u;
  return (
    <div style={{ position: "absolute", left: padX, right: padX, top: safeTop * 0.55, height: h, borderRadius: h, background: `${t.fg}26`, overflow: "hidden" }}>
      <div style={{ width: `${Math.min(1, f / total) * 100}%`, height: "100%", borderRadius: h, background: `linear-gradient(90deg, ${t.accent}, ${t.accent2})` }} />
    </div>
  );
};

export const SafeZones: React.FC = () => {
  const { safeTop, safeBottom, padX } = useLayout();
  const line = "2px dashed rgba(255,0,80,0.8)";
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: safeTop, borderTop: line }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: safeBottom, borderTop: line }} />
      <div style={{ position: "absolute", top: 0, bottom: 0, left: padX, borderLeft: line }} />
      <div style={{ position: "absolute", top: 0, bottom: 0, right: padX, borderLeft: line }} />
    </AbsoluteFill>
  );
};

export const Watermark: React.FC<{ text: string }> = ({ text }) => {
  const { theme: t } = useHookline();
  const { u, padX, safeBottom } = useLayout();
  return (
    <div style={{
      position: "absolute", right: padX, bottom: safeBottom * 0.35, ...body(t), fontWeight: 700,
      fontSize: 26 * u, color: t.fg, opacity: 0.55,
    }}>{text}</div>
  );
};
