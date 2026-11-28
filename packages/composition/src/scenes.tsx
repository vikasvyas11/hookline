import React from "react";
import { AbsoluteFill, Easing, OffthreadVideo, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { Scene } from "@hookline/schema";
import { Captions } from "./Captions";
import { estimateWords, tokenize, type CaptionWord } from "./captionTiming";
import { Backdrop, WordStack, body, cardStyle, charW, fitText, head, resolveSrc, shade, useHookline, useLayout } from "./ui";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// ───────── scene-level slow drift (everything breathes) ─────────
const Drift: React.FC<{ children: React.ReactNode; amount?: number }> = ({ children, amount = 0.035 }) => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const s = 1 + amount * (f / durationInFrames);
  return <AbsoluteFill style={{ transform: `scale(${s})` }}>{children}</AbsoluteFill>;
};

// ───────── hook_card ─────────
export const HookCard: React.FC<{ scene: Scene }> = ({ scene }) => {
  const { theme: t, prospectLogo } = useHookline();
  const { u, boxW, boxH, padX, safeTop, safeBottom, height } = useLayout();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const text = scene.text ?? "";
  const size = fitText(text, boxW, boxH * 0.55, { maxSize: 250 * u, minSize: 60, charW: charW(t) });
  const chip = spring({ frame: f - 2, fps, config: { damping: 14, stiffness: 160 } });
  const sub = spring({ frame: f - 16, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill>
      <Backdrop />
      <Drift amount={0.05}>
        <div style={{ position: "absolute", left: padX, right: padX, top: safeTop, bottom: safeBottom, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 56 * u }}>
          {prospectLogo && (
            <div style={{ background: "#fff", borderRadius: 28 * u, padding: `${14 * u}px ${34 * u}px`, boxShadow: "0 18px 40px rgba(0,0,0,.35)", transform: `scale(${chip})`, opacity: chip }}>
              <img src={resolveSrc(prospectLogo)} style={{ height: 96 * u, maxWidth: boxW * 0.6, objectFit: "contain", display: "block" }} />
            </div>
          )}
          <div style={{
            ...body(t), fontWeight: 800, fontSize: 38 * u, letterSpacing: "0.14em", textTransform: "uppercase",
            background: t.accent, color: t.onAccent, padding: `${14 * u}px ${34 * u}px`, borderRadius: t.backdrop === "paper" ? 4 : 99,
            transform: `scale(${chip}) rotate(${-2 * (1 - chip)}deg)`, opacity: chip,
          }}>
            {scene.subtext ? "▶  Watch this" : "▶  Quick one"}
          </div>
          <WordStack text={text} size={size} stagger={3} tilt maxWidth={boxW} />
          {scene.subtext && (
            <div style={{
              ...body(t), fontWeight: 700, fontSize: 48 * u, color: t.muted, textAlign: "center", maxWidth: boxW * 0.9, lineHeight: 1.25,
              opacity: sub, transform: `translateY(${(1 - sub) * 24}px)`,
            }}>{scene.subtext}</div>
          )}
        </div>
      </Drift>
    </AbsoluteFill>
  );
};

// ───────── kinetic_text ─────────
export const KineticText: React.FC<{ scene: Scene }> = ({ scene }) => {
  const { theme: t } = useHookline();
  const { u, boxW, boxH, padX, safeTop, safeBottom } = useLayout();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const text = scene.text ?? "";
  const n = tokenize(text).length;
  const size = fitText(text, boxW, boxH * 0.7, { maxSize: 230 * u, minSize: 64, charW: charW(t) });
  // reveal all words within the first ~60% of the scene
  const stagger = Math.max(3, Math.min(10, Math.floor((scene.durationSec * fps * 0.5) / Math.max(1, n))));
  return (
    <AbsoluteFill>
      <Backdrop variant="alt" />
      <Drift amount={0.06}>
        <div style={{ position: "absolute", left: padX, right: padX, top: safeTop, bottom: safeBottom, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 48 * u }}>
          <WordStack text={text} size={size} stagger={stagger} tilt maxWidth={boxW} />
          {scene.subtext && (
            <div style={{ ...body(t), fontWeight: 700, fontSize: 44 * u, color: t.muted, textAlign: "center", opacity: interpolate(f, [n * stagger + 6, n * stagger + 18], [0, 1], clamp) }}>
              {scene.subtext}
            </div>
          )}
        </div>
      </Drift>
    </AbsoluteFill>
  );
};

// ───────── stat ─────────
function animatedValue(value: string, p: number) {
  const m = value.match(/^([^0-9-]*)(-?[0-9][0-9,]*\.?[0-9]*)(.*)$/);
  if (!m) return value;
  const [, pre, numStr, post] = m;
  const target = parseFloat(numStr.replace(/,/g, ""));
  const decimals = (numStr.split(".")[1] ?? "").length;
  const cur = target * p;
  const txt = numStr.includes(",") ? Math.round(cur).toLocaleString("en-US") : cur.toFixed(decimals);
  return `${pre}${txt}${post}`;
}

export const Stat: React.FC<{ scene: Scene }> = ({ scene }) => {
  const { theme: t } = useHookline();
  const { u, boxW, boxH, padX, safeTop, safeBottom, portrait } = useLayout();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const st = scene.stat ?? { value: "0", label: "" };
  const p = interpolate(f, [4, 4 + fps * 1.1], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const pop = spring({ frame: f - 2, fps, config: { damping: 12, stiffness: 150 } });
  const label = spring({ frame: f - 22, fps, config: { damping: 200 } });
  const size = fitText(st.value, boxW, boxH * 0.4, { maxSize: 420 * u, minSize: 100, charW: t.headCase === "uppercase" ? 0.5 : 0.62 });
  return (
    <AbsoluteFill>
      <Backdrop />
      <Drift amount={0.04}>
        <div style={{ position: "absolute", left: padX, right: padX, top: safeTop, bottom: safeBottom, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 36 * u, textAlign: "center" }}>
          {scene.text && (
            <div style={{ ...body(t), fontWeight: 800, fontSize: 46 * u, letterSpacing: "0.12em", textTransform: "uppercase", color: t.muted, opacity: label }}>{scene.text}</div>
          )}
          <div style={{
            ...head(t), fontSize: size, color: t.accent, transform: `scale(${0.7 + 0.3 * pop})`, lineHeight: 1,
            textShadow: t.id === "bold_creator" ? `0 ${size * 0.04}px 0 rgba(0,0,0,.6), 0 0 ${size * 0.25}px ${t.accent}55` : t.backdrop === "glow" ? `0 0 ${size * 0.3}px ${t.accent}88` : t.backdrop === "paper" ? "none" : `0 ${size * 0.03}px ${size * 0.15}px ${t.accent}33`,
            fontVariantNumeric: "tabular-nums",
          }}>
            {animatedValue(st.value, p)}
          </div>
          <div style={{ width: 420 * u * pop, height: 12 * u, borderRadius: 99, background: `linear-gradient(90deg, ${t.accent}, ${t.accent2})` }} />
          <div style={{
            ...head(t), fontSize: (portrait ? 84 : 66) * u, color: t.fg, maxWidth: boxW * 0.92, opacity: label,
            transform: `translateY(${(1 - label) * 30}px)`, lineHeight: 1.1,
          }}>{st.label}</div>
          {scene.subtext && <div style={{ ...body(t), fontWeight: 600, fontSize: 40 * u, color: t.muted, opacity: label, maxWidth: boxW * 0.9 }}>{scene.subtext}</div>}
        </div>
      </Drift>
    </AbsoluteFill>
  );
};

// ───────── bullets ─────────
export const Bullets: React.FC<{ scene: Scene }> = ({ scene }) => {
  const { theme: t } = useHookline();
  const { u, boxW, boxH, padX, safeTop, safeBottom, portrait } = useLayout();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const items = scene.items ?? [];
  const title = scene.text ?? "";
  const tsize = fitText(title, boxW, boxH * 0.22, { maxSize: 150 * u, minSize: 56, charW: charW(t) });
  const isize = (portrait ? 64 : 52) * u;
  return (
    <AbsoluteFill>
      <Backdrop variant="alt" />
      <Drift amount={0.03}>
        <div style={{ position: "absolute", left: padX, right: padX, top: safeTop, bottom: safeBottom, display: "flex", flexDirection: "column", justifyContent: "center", gap: 64 * u }}>
          {title && <WordStack text={title} size={tsize} stagger={2} align="left" maxWidth={boxW} />}
          <div style={{ display: "flex", flexDirection: "column", gap: 34 * u }}>
            {items.map((it, i) => {
              const p = spring({ frame: f - 12 - i * 9, fps, config: { damping: 14, stiffness: 140, mass: 0.8 } });
              return (
                <div key={i} style={{
                  display: "flex", alignItems: "center", gap: 36 * u, padding: `${34 * u}px ${40 * u}px`,
                  ...cardStyle(t, u),
                  opacity: p, transform: `translateX(${(1 - p) * 120}px) scale(${0.94 + 0.06 * p})`,
                }}>
                  <div style={{
                    ...head(t), flex: "none", width: 112 * u, height: 112 * u, borderRadius: t.radius * u * 0.8,
                    background: t.accent, color: t.onAccent, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 72 * u, fontWeight: t.headWeight,
                  }}>{i + 1}</div>
                  <div style={{ ...body(t), fontWeight: 800, fontSize: isize, lineHeight: 1.12, color: t.fg }}>
                    {tokenize(it).map((k, j) => <span key={j} style={{ color: k.emph ? t.accent : undefined }}>{k.w}{" "}</span>)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Drift>
    </AbsoluteFill>
  );
};

// ───────── talking_head (full / circle_pip / split) ─────────
function useBeats(scene: Scene) {
  const d = scene.durationSec;
  if (scene.emphasis?.length) return scene.emphasis;
  const out: number[] = [];
  for (let b = 1.4; b < d - 1; b += 2.3) out.push(b);
  return out;
}

const Video: React.FC<{ scene: Scene; zoom: number; style?: React.CSSProperties }> = ({ scene, zoom, style }) => {
  const { assets } = useHookline();
  const { fps } = useVideoConfig();
  const m = scene.media!;
  const a = assets.find((x) => x.id === m.assetId);
  if (!a) return <AbsoluteFill style={{ background: "#222" }} />;
  const trimOut = m.trimOut ?? m.trimIn + scene.durationSec;
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", ...style }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${zoom})`, transformOrigin: `${a.focusX * 100}% ${a.focusY * 100}%` }}>
        <OffthreadVideo
          src={resolveSrc(a.url)}
          trimBefore={Math.round(m.trimIn * fps)}
          trimAfter={Math.round(trimOut * fps)}
          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${a.focusX * 100}% ${a.focusY * 100}%` }}
        />
      </div>
    </div>
  );
};

function useZoom(scene: Scene) {
  const f = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const beats = useBeats(scene);
  const drift = 1 + 0.06 * (f / durationInFrames);
  let prev = 1, level = 1, start = -1;
  beats.forEach((b, k) => {
    const bf = Math.round(b * fps);
    if (f >= bf) { prev = level; level = k % 2 === 0 ? 1.16 : 1.0; start = bf; }
  });
  const p = start < 0 ? 1 : spring({ frame: f - start, fps, config: { damping: 18, stiffness: 190, mass: 0.6 } });
  return drift * (prev + (level - prev) * p);
}

export const TalkingHead: React.FC<{ scene: Scene }> = ({ scene }) => {
  const { theme: t, assets } = useHookline();
  const L = useLayout();
  const { u, width, height, padX, safeTop, safeBottom, boxW } = L;
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const zoom = useZoom(scene);
  const layout = scene.media?.layout ?? "full";
  const a = assets.find((x) => x.id === scene.media?.assetId);

  const words: CaptionWord[] = React.useMemo(() => {
    const m = scene.media;
    if (a?.transcriptWords?.length && m) {
      const lo = m.trimIn, hi = m.trimOut ?? m.trimIn + scene.durationSec;
      return a.transcriptWords.filter((w) => w.s >= lo && w.e <= hi).map((w) => ({ ...w, s: w.s - lo, e: w.e - lo }));
    }
    return scene.text ? estimateWords(scene.text, scene.durationSec) : [];
  }, [a, scene]);

  const enter = spring({ frame: f, fps, config: { damping: 200 } });

  if (layout === "circle_pip") {
    const d = Math.min(width * 0.74, height * 0.4);
    const cy = L.portrait ? safeTop + (height - safeTop - safeBottom) * 0.3 : height * 0.5;
    const pop = spring({ frame: f - 3, fps, config: { damping: 13, stiffness: 130 } });
    return (
      <AbsoluteFill>
        <Backdrop />
        <div style={{ position: "absolute", left: "50%", top: L.portrait ? cy : "50%", width: d, height: d, transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * pop})`, opacity: pop }}>
          <div style={{ position: "absolute", inset: -22 * u, borderRadius: "50%", background: `conic-gradient(from ${f * 2}deg, ${t.accent}, ${t.accent2}, ${t.accent})` }} />
          <div style={{ position: "absolute", inset: -8 * u, borderRadius: "50%", background: t.bg }} />
          <div style={{ position: "absolute", inset: 0, borderRadius: "50%", overflow: "hidden", boxShadow: "0 30px 70px rgba(0,0,0,.45)" }}>
            <Video scene={scene} zoom={zoom} />
          </div>
        </div>
        {scene.subtext && (
          <div style={{ position: "absolute", left: padX, right: padX, top: cy + d / 2 + 70 * u, textAlign: "center", ...head(t), fontSize: 86 * u, color: t.fg, opacity: enter }}>
            <WordStack text={scene.subtext} size={86 * u} stagger={2} maxWidth={boxW} />
          </div>
        )}
        <Captions words={words} />
      </AbsoluteFill>
    );
  }

  if (layout === "split_top" || layout === "split_bottom") {
    const top = layout === "split_top";
    const vh = (height - safeTop - safeBottom) * 0.52;
    const vy = top ? safeTop + 40 * u : height - safeBottom - vh - 20 * u;
    return (
      <AbsoluteFill>
        <Backdrop />
        <div style={{ position: "absolute", left: padX, right: padX, top: vy, height: vh, overflow: "hidden", borderRadius: t.radius * u * 1.4,
          boxShadow: "0 30px 70px rgba(0,0,0,.45)", border: `${6 * u}px solid ${t.accent}` }}>
          <Video scene={scene} zoom={zoom} />
          {scene.subtext && (
            <div style={{
              position: "absolute", left: 28 * u, top: 28 * u, background: t.accent, color: t.onAccent, ...body(t), fontWeight: 800, fontSize: 44 * u,
              padding: `${14 * u}px ${30 * u}px`, borderRadius: t.radius * u, opacity: enter, transform: `translateX(${(1 - enter) * -80}px)`,
            }}>{scene.subtext}</div>
          )}
        </div>
        <Captions words={words} {...(top ? { top: vy + vh + 70 * u } : { top: vy - 330 * u })} />
      </AbsoluteFill>
    );
  }

  // full-bleed
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Video scene={scene} zoom={zoom} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,.35) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 55%, rgba(0,0,0,.65) 100%)" }} />
      {scene.subtext && (
        <div style={{
          position: "absolute", left: padX, top: safeTop + 60 * u, background: t.accent, color: t.onAccent, ...body(t), fontWeight: 800, fontSize: 44 * u,
          padding: `${16 * u}px ${34 * u}px`, borderRadius: t.radius * u, opacity: enter, transform: `translateX(${(1 - enter) * -80}px)`,
        }}>{scene.subtext}</div>
      )}
      <Captions words={words} />
    </AbsoluteFill>
  );
};

// ───────── cta ─────────
export const Cta: React.FC<{ scene: Scene }> = ({ scene }) => {
  const { theme: t, assets } = useHookline();
  const { u, boxW, boxH, width, height, padX, safeTop, safeBottom, portrait } = useLayout();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cta = scene.cta ?? { label: "Learn more", url: "" };
  const hasFace = !!scene.media && assets.some((a) => a.id === scene.media!.assetId);
  const pulse = 1 + 0.035 * Math.sin((f / fps) * Math.PI * 2.2);
  const btn = spring({ frame: f - 14, fps, config: { damping: 10, stiffness: 140 } });
  const url = spring({ frame: f - 26, fps, config: { damping: 200 } });
  const zoom = useZoom(scene);
  const d = Math.min(width * 0.4, height * 0.22);
  const size = fitText(scene.text ?? "", boxW, boxH * 0.3, { maxSize: 170 * u, minSize: 56, charW: charW(t) });
  const pop = spring({ frame: f - 2, fps, config: { damping: 13, stiffness: 130 } });
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: padX, right: padX, top: safeTop, bottom: safeBottom, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 52 * u }}>
        {hasFace && (
          <div style={{ position: "relative", width: d, height: d, transform: `scale(${0.6 + 0.4 * pop})`, opacity: pop }}>
            <div style={{ position: "absolute", inset: -14 * u, borderRadius: "50%", background: `conic-gradient(from ${f * 2}deg, ${t.accent}, ${t.accent2}, ${t.accent})` }} />
            <div style={{ position: "absolute", inset: -5 * u, borderRadius: "50%", background: t.bg }} />
            <div style={{ position: "absolute", inset: 0, borderRadius: "50%", overflow: "hidden" }}>
              <Video scene={scene} zoom={zoom} />
            </div>
          </div>
        )}
        <WordStack text={scene.text ?? ""} size={size} stagger={3} maxWidth={boxW} />
        <div style={{
          ...body(t), fontWeight: 900, fontSize: Math.min((portrait ? 66 : 54) * u, (boxW - 180 * u) / ((cta.label.length + 3) * 0.56)), whiteSpace: "nowrap", background: t.accent, color: t.onAccent,
          padding: `${40 * u}px ${80 * u}px`, borderRadius: 999, transform: `scale(${btn * pulse})`, opacity: btn,
          boxShadow: `0 ${16 * u}px 0 ${shade(t.accent, 0.28)}, 0 ${30 * u}px ${70 * u}px ${t.accent}55`,
          textAlign: "center", maxWidth: boxW,
        }}>
          {cta.label}  →
        </div>
        <div style={{ ...body(t), fontWeight: 800, fontSize: 46 * u, color: t.fg, opacity: url, letterSpacing: "0.01em", textAlign: "center",
          borderBottom: `${4 * u}px solid ${t.accent2}`, paddingBottom: 6 * u }}>{cta.url}</div>
        {scene.subtext && <div style={{ ...body(t), fontWeight: 600, fontSize: 38 * u, color: t.muted, opacity: url }}>{scene.subtext}</div>}
      </div>
    </AbsoluteFill>
  );
};
