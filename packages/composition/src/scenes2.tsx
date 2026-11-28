import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { Scene } from "@hookline/schema";
import { tokenize } from "./captionTiming";
import { Backdrop, WordStack, body, cardStyle, charW, fitText, head, resolveSrc, shade, useHookline, useLayout } from "./ui";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const frame = (u: number, portrait: boolean, safeTop: number, safeBottom: number, padX: number, height: number): React.CSSProperties => ({
  position: "absolute", left: padX, right: padX, top: safeTop, bottom: safeBottom, display: "flex", flexDirection: "column",
  justifyContent: "center", alignItems: "center", gap: 44 * u,
});

// ───────── title: section card for founder_pitch ─────────
export const TitleCard: React.FC<{ scene: Scene }> = ({ scene }) => {
  const { theme: t } = useHookline();
  const { u, boxW, boxH, padX, safeTop, safeBottom, portrait, height } = useLayout();
  const f = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const sec = scene.section ?? { number: 1, timer: "", of: 5 };
  const num = String(sec.number).padStart(2, "0");
  const numP = spring({ frame: f - 1, fps, config: { damping: 14, stiffness: 120, mass: 0.9 } });
  const rule = spring({ frame: f - 8, fps, config: { damping: 200 } });
  const sub = spring({ frame: f - 18, fps, config: { damping: 200 } });
  const pill = spring({ frame: f - 14, fps, config: { damping: 14, stiffness: 150 } });
  const numSize = (portrait ? 430 : 330) * u;
  const size = fitText(scene.text ?? "", boxW, boxH * 0.26, { maxSize: 170 * u, minSize: 56, charW: charW(t) });
  const prog = interpolate(f, [0, durationInFrames], [0, 1], clamp);
  const dots = Array.from({ length: sec.of }, (_, i) => i + 1);
  return (
    <AbsoluteFill>
      <Backdrop variant="alt" />
      <div style={{ ...frame(u, portrait, safeTop, safeBottom, padX, height), alignItems: "flex-start", gap: 30 * u }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 * u, opacity: rule }}>
          <span style={{ ...body(t), fontWeight: 800, fontSize: 34 * u, letterSpacing: "0.22em", textTransform: "uppercase", color: t.muted }}>Section</span>
          <div style={{ display: "flex", gap: 12 * u, alignItems: "center" }}>
            {dots.map((d) => (
              <div key={d} style={{ height: 20 * u, width: (d === sec.number ? 64 : 20) * u, borderRadius: 99, background: d <= sec.number ? t.accent : `${t.fg}30` }} />
            ))}
          </div>
        </div>
        <div style={{ position: "relative", lineHeight: 0.85, height: numSize * 0.97, overflow: "hidden" }}>
          <div style={{
            ...head(t), fontSize: numSize, lineHeight: 0.9, color: t.accent, fontVariantNumeric: "tabular-nums",
            transform: `translateY(${(1 - numP) * numSize * 0.7}px)`, opacity: Math.min(1, numP * 1.6),
            textShadow: t.id === "bold_creator" ? `0 ${numSize * 0.03}px 0 rgba(0,0,0,.6)` : t.backdrop === "glow" ? `0 0 ${numSize * 0.18}px ${t.accent}77` : "none",
          }}>{num}</div>
        </div>
        <div style={{ width: boxW * rule, height: 12 * u, borderRadius: 99, background: `linear-gradient(90deg, ${t.accent}, ${t.accent2})` }} />
        <WordStack text={scene.text ?? ""} size={size} stagger={3} delay={6} align="left" maxWidth={boxW} />
        {scene.subtext && (
          <div style={{ ...body(t), fontWeight: 700, fontSize: 44 * u, color: t.muted, opacity: sub, transform: `translateY(${(1 - sub) * 20}px)`, maxWidth: boxW }}>{scene.subtext}</div>
        )}
        {sec.timer && (
          <div style={{ marginTop: 10 * u, opacity: pill, transform: `scale(${0.85 + 0.15 * pill})`, transformOrigin: "left center" }}>
            <div style={{
              ...body(t), display: "inline-flex", alignItems: "center", gap: 18 * u, fontWeight: 800, fontSize: 46 * u, color: t.fg,
              padding: `${18 * u}px ${34 * u}px`, ...cardStyle(t, u), borderRadius: t.backdrop === "paper" ? t.radius * u : 999,
            }}>
              <svg width={44 * u} height={44 * u} viewBox="0 0 24 24" fill="none" stroke={t.accent} strokeWidth={2.6} strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
              <span style={{ fontVariantNumeric: "tabular-nums" }}>{sec.timer}</span>
            </div>
            <div style={{ marginTop: 18 * u, height: 8 * u, width: 520 * u, borderRadius: 99, background: `${t.fg}22`, overflow: "hidden" }}>
              <div style={{ width: `${prog * 100}%`, height: "100%", background: t.accent2 }} />
            </div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

// ───────── screenshot_zoom: Ken Burns over an image asset with an optional highlight ─────────
export const ScreenshotZoom: React.FC<{ scene: Scene }> = ({ scene }) => {
  const { theme: t, assets } = useHookline();
  const L = useLayout();
  const { u, boxW, boxH, padX, safeTop, safeBottom, portrait, height } = L;
  const f = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const a = assets.find((x) => x.id === scene.media?.assetId);
  const aspect = a?.width && a?.height ? a.width / a.height : 1.6;
  const hl = scene.highlight;

  // card geometry
  const textH = portrait ? boxH * 0.2 : 0;
  const cardW = portrait ? boxW : Math.min(boxW * 0.62, (boxH * 0.7) * aspect);
  const barH = 46 * u;
  const imgH = Math.min(cardW / aspect, portrait ? boxH * 0.5 : boxH * 0.7);
  const imgW = imgH * aspect < cardW ? imgH * aspect : cardW;
  const cardWidth = Math.max(imgW, portrait ? cardW : imgW);

  // Ken Burns: scale about the origin and translate so the highlight (or the focus point) drifts to the centre of the frame
  const p = interpolate(f, [4, durationInFrames - 4], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const cx = hl ? hl.x + hl.w / 2 : a?.focusX ?? 0.5, cy = hl ? hl.y + hl.h / 2 : a?.focusY ?? 0.45;
  const S = hl ? Math.min(2.1, Math.max(1.35, 0.62 / Math.max(hl.w, (hl.h * imgW) / imgH))) : 1.2;
  const s = 1 + (S - 1) * p;
  const txT = Math.min(0, Math.max(imgW * (1 - S), imgW * (0.5 - cx * S)));
  const tyT = Math.min(0, Math.max(imgH * (1 - S), imgH * (0.5 - cy * S)));
  const tx = txT * p, ty = tyT * p;

  const enter = spring({ frame: f, fps, config: { damping: 18, stiffness: 120 } });
  const boxIn = spring({ frame: f - 14, fps, config: { damping: 11, stiffness: 150 } });
  const pulse = 0.5 + 0.5 * Math.sin(f / 5);
  const sub = spring({ frame: f - 20, fps, config: { damping: 200 } });
  const titleSize = fitText(scene.text ?? "", portrait ? boxW : boxW * 0.34, portrait ? textH : boxH * 0.5, { maxSize: 112 * u, minSize: 44, charW: charW(t) });

  const card = (
    <div style={{
      width: cardWidth, borderRadius: Math.min(t.radius, 28) * u, overflow: "hidden", background: t.bg2,
      boxShadow: "0 40px 90px rgba(0,0,0,.4)", border: `${(t.backdrop === "paper" ? 4 : 3) * u}px solid ${t.backdrop === "paper" ? t.fg : t.dark ? "#ffffff2a" : "#d9dcec"}`,
      transform: `translateY(${(1 - enter) * 70}px) scale(${0.94 + 0.06 * enter})`, opacity: enter,
    }}>
      <div style={{ height: barH, display: "flex", alignItems: "center", gap: 10 * u, padding: `0 ${18 * u}px`, background: t.dark ? "#00000066" : "#EEF0F6" }}>
        {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <i key={c} style={{ width: 14 * u, height: 14 * u, borderRadius: 99, background: c, display: "block" }} />)}
        <div style={{ marginLeft: 14 * u, flex: 1, height: 22 * u, borderRadius: 99, background: t.dark ? "#ffffff1a" : "#fff" }} />
      </div>
      <div style={{ position: "relative", width: cardWidth, height: imgH, overflow: "hidden", background: "#fff" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: imgW, height: imgH, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${s})`, willChange: "transform" }}>
          {a ? <Img src={resolveSrc(a.url)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <div style={{ width: "100%", height: "100%", background: `linear-gradient(135deg, ${t.accent}33, ${t.accent2}33)` }} />}
          {hl && (
            <div style={{
              position: "absolute", left: `${hl.x * 100}%`, top: `${hl.y * 100}%`, width: `${hl.w * 100}%`, height: `${hl.h * 100}%`,
              border: `${(6 * u) / s}px solid ${t.accent}`, borderRadius: (16 * u) / s, opacity: Math.min(1, boxIn * 1.4),
              transform: `scale(${1.25 - 0.25 * boxIn})`,
              boxShadow: `0 0 0 ${4000}px rgba(0,0,0,${0.42 * boxIn}), 0 0 ${(24 + 26 * pulse) * u / s}px ${t.accent}`,
            }} />
          )}
        </div>
      </div>
    </div>
  );

  const title = scene.text ? (
    <div style={{ opacity: enter }}><WordStack text={scene.text} size={titleSize} stagger={2} align={portrait ? "center" : "left"} maxWidth={portrait ? boxW : boxW * 0.34} /></div>
  ) : null;
  const chip = scene.subtext ? (
    <div style={{ ...body(t), fontWeight: 800, fontSize: 40 * u, background: t.accent, color: t.onAccent, padding: `${14 * u}px ${34 * u}px`, borderRadius: t.backdrop === "paper" ? 4 : 99,
      opacity: sub, transform: `translateY(${(1 - sub) * 24}px)`, textAlign: "center", maxWidth: boxW * (portrait ? 1 : 0.4) }}>{scene.subtext}</div>
  ) : null;

  return (
    <AbsoluteFill>
      <Backdrop />
      {portrait ? (
        <div style={{ ...frame(u, portrait, safeTop, safeBottom, padX, height), gap: 48 * u }}>{title}{card}{chip}</div>
      ) : (
        <div style={{ position: "absolute", left: padX, right: padX, top: safeTop, bottom: safeBottom, display: "flex", alignItems: "center", gap: 64 * u }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 40 * u, alignItems: "flex-start" }}>{title}{chip}</div>
          {card}
        </div>
      )}
    </AbsoluteFill>
  );
};

// ───────── logo_wall ─────────
export const LogoWall: React.FC<{ scene: Scene }> = ({ scene }) => {
  const { theme: t, assets } = useHookline();
  const { u, boxW, boxH, padX, safeTop, safeBottom, portrait, height } = useLayout();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logos = scene.logos ?? [];
  const cols = portrait ? 2 : logos.length > 6 ? 4 : 3;
  const gap = 28 * u;
  const tw = (boxW - gap * (cols - 1)) / cols;
  const th = Math.min(tw / 2.1, portrait ? boxH * 0.13 : boxH * 0.22);
  const size = fitText(scene.text ?? "", boxW, boxH * 0.18, { maxSize: 100 * u, minSize: 44, charW: charW(t) });
  const sub = spring({ frame: f - 10 - logos.length * 5, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill>
      <Backdrop variant="alt" />
      <div style={{ ...frame(u, portrait, safeTop, safeBottom, padX, height), gap: 56 * u }}>
        {scene.text && <WordStack text={scene.text} size={size} stagger={2} maxWidth={boxW} />}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap, width: boxW }}>
          {logos.map((l, i) => {
            const a = l.assetId ? assets.find((x) => x.id === l.assetId) : undefined;
            const p = spring({ frame: f - 6 - i * 5, fps, config: { damping: 12, stiffness: 150, mass: 0.7 } });
            const bob = Math.sin((f + i * 17) / 24) * 4 * u;
            return (
              <div key={i} style={{
                width: tw, height: th, display: "flex", alignItems: "center", justifyContent: "center", background: "#FFFFFF", borderRadius: Math.min(t.radius, 30) * u,
                border: `${3 * u}px solid ${t.dark ? "#ffffff33" : "#E4E6F2"}`, boxShadow: t.backdrop === "paper" ? `${8 * u}px ${8 * u}px 0 ${t.fg}` : `0 ${14 * u}px ${34 * u}px rgba(0,0,0,${t.dark ? 0.4 : 0.1})`,
                opacity: p, transform: `translateY(${(1 - p) * 60 + bob}px) scale(${0.8 + 0.2 * p})`,
              }}>
                {a ? <Img src={resolveSrc(a.url)} style={{ maxWidth: "86%", maxHeight: "78%", objectFit: "contain" }} />
                  : <span style={{ ...head(t), color: "#1A1D3A", fontSize: th * 0.42, fontWeight: 800, textTransform: "none", letterSpacing: "-0.01em", whiteSpace: "nowrap" }}>{l.name}</span>}
              </div>
            );
          })}
        </div>
        {scene.subtext && <div style={{ ...body(t), fontWeight: 700, fontSize: 40 * u, color: t.muted, opacity: sub, textAlign: "center", maxWidth: boxW }}>{scene.subtext}</div>}
      </div>
    </AbsoluteFill>
  );
};

// ───────── before_after: split with animated divider ─────────
export const BeforeAfter: React.FC<{ scene: Scene }> = ({ scene }) => {
  const { theme: t, assets } = useHookline();
  const { u, width, height, padX, safeTop, safeBottom, portrait } = useLayout();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const c = scene.compare ?? { beforeLabel: "Before", beforeText: "", afterLabel: "After", afterText: "" };
  // divider fraction (share of the frame given to "before"): the after side is hidden at first, then swept in
  const sweep = interpolate(f, [12, 44], [1, 0.5], { ...clamp, easing: Easing.bezier(0.2, 0.9, 0.2, 1) });
  const settle = interpolate(f, [44, 70], [0, 1], clamp);
  const pos = sweep + Math.sin(f / 16) * 0.012 * settle;
  const pop = spring({ frame: f - 40, fps, config: { damping: 11, stiffness: 150 } });

  // panel content area (always laid out as if divider were at 50%)
  const zoneW = portrait ? width - padX * 2 : width / 2 - padX * 1.4;
  const zoneH = portrait ? (height - safeTop - safeBottom) / 2 - 70 * u : height - safeTop - safeBottom;
  const sizeFor = (txt: string) => fitText(txt, zoneW, zoneH * 0.52, { maxSize: 120 * u, minSize: 40, charW: charW(t) });
  const boxFor = (side: "before" | "after"): React.CSSProperties =>
    portrait
      ? { position: "absolute", left: padX, width: zoneW, top: side === "before" ? safeTop : height / 2 + 40 * u, height: side === "before" ? zoneH + 30 * u : height / 2 - 40 * u - safeBottom * 0.5 }
      : { position: "absolute", top: safeTop, height: zoneH, width: zoneW, left: side === "before" ? padX : width / 2 + padX * 0.4 };

  const asset = (id?: string) => assets.find((x) => x.id === id);
  const textIn = (delay: number) => spring({ frame: f - delay, fps, config: { damping: 16, stiffness: 120 } });
  const bIn = textIn(2), aIn = textIn(34);

  const panel = (side: "before" | "after") => {
    const before = side === "before";
    const txt = before ? c.beforeText : c.afterText;
    const label = before ? c.beforeLabel : c.afterLabel;
    const img = asset(before ? c.beforeAssetId : c.afterAssetId);
    const fg = before ? t.muted : t.onAccent;
    const k = before ? bIn : aIn;
    return (
      <AbsoluteFill style={{ background: before ? (t.dark ? shade(t.bg2, 0.25) : shade(t.bg, 0.07)) : t.accent }}>
        {img && <Img src={resolveSrc(img.url)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: before ? 0.28 : 0.22, filter: before ? "grayscale(1)" : "none" }} />}
        {before ? (
          <AbsoluteFill style={{ opacity: 0.35, backgroundImage: `repeating-linear-gradient(0deg, ${t.fg}12 0 2px, transparent 2px 9px)` }} />
        ) : (
          <AbsoluteFill style={{ background: `linear-gradient(115deg, transparent 30%, ${t.onAccent}14 45%, transparent 60%)`, transform: `translateX(${interpolate((f - 40) % 120, [0, 120], [-60, 60])}%)` }} />
        )}
        <div style={{ ...boxFor(side), display: "flex", flexDirection: "column", justifyContent: "center", alignItems: portrait ? "center" : "flex-start", gap: 28 * u, textAlign: portrait ? "center" : "left", opacity: k, transform: `translateX(${(1 - k) * (before ? -60 : 60)}px)` }}>
          <div style={{
            ...body(t), fontWeight: 900, fontSize: 36 * u, letterSpacing: "0.16em", textTransform: "uppercase", display: "inline-flex", alignItems: "center", gap: 14 * u,
            padding: `${12 * u}px ${28 * u}px`, borderRadius: t.backdrop === "paper" ? 4 : 99,
            background: before ? `${t.fg}1c` : t.onAccent, color: before ? t.muted : t.accent,
          }}>
            <span style={{ fontSize: 38 * u, lineHeight: 1 }}>{before ? "✕" : "✓"}</span>{label}
          </div>
          <div style={{ ...head(t), fontSize: sizeFor(txt), color: fg, textShadow: before ? "none" : t.id === "bold_creator" ? `0 ${6 * u}px 0 rgba(0,0,0,.18)` : "none", fontWeight: head(t).fontWeight, textDecoration: "none" }}>
            {tokenize(txt).map((w, i) => <span key={i} style={{ marginRight: "0.26em", display: "inline-block", color: w.emph ? (before ? t.fg : t.onAccent) : undefined, opacity: before ? 0.85 : 1 }}>{w.w}</span>)}
          </div>
        </div>
      </AbsoluteFill>
    );
  };

  const clip = portrait ? `inset(${pos * 100}% 0 0 0)` : `inset(0 0 0 ${pos * 100}%)`;
  const hSize = 104 * u;
  return (
    <AbsoluteFill style={{ background: t.bg }}>
      {panel("before")}
      <AbsoluteFill style={{ clipPath: clip }}>{panel("after")}</AbsoluteFill>
      {/* divider */}
      <div style={portrait
        ? { position: "absolute", left: 0, right: 0, top: `calc(${pos * 100}% - ${7 * u}px)`, height: 14 * u, background: t.fg, boxShadow: `0 0 ${40 * u}px ${t.accent2}` }
        : { position: "absolute", top: 0, bottom: 0, left: `calc(${pos * 100}% - ${7 * u}px)`, width: 14 * u, background: t.fg, boxShadow: `0 0 ${40 * u}px ${t.accent2}` }} />
      <div style={{
        position: "absolute", width: hSize, height: hSize, borderRadius: "50%", background: t.fg, color: t.bg, display: "grid", placeItems: "center",
        ...(portrait ? { left: `calc(50% - ${hSize / 2}px)`, top: `calc(${pos * 100}% - ${hSize / 2}px)` } : { top: `calc(50% - ${hSize / 2}px)`, left: `calc(${pos * 100}% - ${hSize / 2}px)` }),
        boxShadow: "0 12px 30px rgba(0,0,0,.4)", transform: `scale(${0.85 + 0.15 * pop})`,
      }}>
        <svg width={hSize * 0.6} height={hSize * 0.6} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" style={{ transform: portrait ? "rotate(90deg)" : "none" }}>
          <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// ───────── quote ─────────
export const Quote: React.FC<{ scene: Scene }> = ({ scene }) => {
  const { theme: t } = useHookline();
  const { u, boxW, boxH, padX, safeTop, safeBottom, portrait, height } = useLayout();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const text = scene.text ?? "";
  const n = tokenize(text).length;
  const barW = 14 * u, indent = 52 * u;
  const tw = boxW - barW - indent;
  const size = fitText(text, tw, boxH * 0.46, { maxSize: 126 * u, minSize: 44, charW: charW(t), lh: 1.14 });
  const stagger = Math.max(2, Math.min(5, Math.floor((scene.durationSec * fps * 0.4) / Math.max(1, n))));
  const bar = spring({ frame: f - 2, fps, config: { damping: 200 } });
  const mark = spring({ frame: f - 1, fps, config: { damping: 11, stiffness: 120 } });
  const who = spring({ frame: f - 8 - n * stagger, fps, config: { damping: 200 } });
  const [name, ...rest] = (scene.subtext ?? "").split(",");
  const role = rest.join(",").trim();
  const initials = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <AbsoluteFill>
      <Backdrop variant="alt" />
      <div style={{ ...frame(u, portrait, safeTop, safeBottom, padX, height), alignItems: "stretch", gap: 36 * u }}>
        <div style={{ ...head(t), fontFamily: `"Playfair Display", Georgia, serif`, fontWeight: 900, textTransform: "none", fontSize: 330 * u, lineHeight: 0.6, height: 150 * u, color: t.accent, opacity: mark, transform: `translateY(${(1 - mark) * 40}px) scale(${0.7 + 0.3 * mark})`, transformOrigin: "left bottom", marginLeft: indent }}>&ldquo;</div>
        <div style={{ display: "flex", gap: indent * 0.6 }}>
          <div style={{ width: barW, borderRadius: 99, background: `linear-gradient(180deg, ${t.accent}, ${t.accent2})`, transform: `scaleY(${bar})`, transformOrigin: "top" }} />
          <div style={{ fontStyle: t.backdrop === "paper" ? "italic" : "normal", flex: 1 }}>
            <WordStack text={text} size={size} stagger={stagger} delay={4} align="left" maxWidth={tw} />
          </div>
        </div>
        {scene.subtext && (
          <div style={{ display: "flex", alignItems: "center", gap: 28 * u, marginLeft: barW + indent * 0.6, opacity: who, transform: `translateY(${(1 - who) * 24}px)` }}>
            <div style={{ ...head(t), width: 112 * u, height: 112 * u, borderRadius: "50%", background: t.accent, color: t.onAccent, display: "grid", placeItems: "center", fontSize: 46 * u, flex: "none", fontWeight: t.headWeight }}>{initials}</div>
            <div>
              <div style={{ ...body(t), fontWeight: 900, fontSize: 48 * u, color: t.fg }}>{name.trim()}</div>
              {role && <div style={{ ...body(t), fontWeight: 600, fontSize: 38 * u, color: t.muted }}>{role}</div>}
            </div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
