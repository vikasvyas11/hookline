import React from "react";
import { AbsoluteFill, Html5Audio, Sequence, Series, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Storyboard, resolveTheme, type StoryboardInput } from "@hookline/schema";
import "./fonts";
import { BED_SECONDS, musicGain, sfxCues, voiceRanges } from "./audio";
import { Bullets, Cta, HookCard, KineticText, Stat, TalkingHead } from "./scenes";
import { BeforeAfter, LogoWall, Quote, ScreenshotZoom, TitleCard } from "./scenes2";
import { HooklineCtx, ProgressBar, SafeZones, Watermark, resolveSrc, useLayout } from "./ui";

export type HooklineVideoProps = { storyboard: StoryboardInput };

const SceneSwitch: React.FC<{ scene: Storyboard["scenes"][number] }> = ({ scene }) => {
  switch (scene.type) {
    case "hook_card": return <HookCard scene={scene} />;
    case "talking_head": return <TalkingHead scene={scene} />;
    case "kinetic_text": return <KineticText scene={scene} />;
    case "stat": return <Stat scene={scene} />;
    case "bullets": return <Bullets scene={scene} />;
    case "cta": return <Cta scene={scene} />;
    case "screenshot_zoom": return <ScreenshotZoom scene={scene} />;
    case "logo_wall": return <LogoWall scene={scene} />;
    case "before_after": return <BeforeAfter scene={scene} />;
    case "title": return <TitleCard scene={scene} />;
    case "quote": return <Quote scene={scene} />;
  }
};

/** Accent wipe that clears the frame in the first 8 frames of a scene (cut transition). */
const Wipe: React.FC<{ color: string }> = ({ color }) => {
  const f = useCurrentFrame();
  const x = interpolate(f, [0, 8], [0, 105], { extrapolateRight: "clamp" });
  if (f > 9) return null;
  return <AbsoluteFill style={{ background: color, transform: `translateX(${x}%) skewX(-8deg)` }} />;
};

const BrandBadge: React.FC<{ logo: string }> = ({ logo }) => {
  const { u, padX, safeTop } = useLayout();
  return (
    <div style={{ position: "absolute", right: padX, top: safeTop * 0.55 + 34 * u, height: 84 * u, width: 84 * u, borderRadius: 22 * u, overflow: "hidden", background: "#fff", boxShadow: "0 8px 22px rgba(0,0,0,.35)" }}>
      <img src={resolveSrc(logo)} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
    </div>
  );
};

const sfxSrc = (n: string) => staticFile(`sfx/${n}.mp3`);
const musicSrc = (n: string) => staticFile(`music/${n}.mp3`);

/** Music bed (looped in 16 s blocks, ducked -18 dB under recorded voice) + SFX on scene cuts. */
const AudioTrack: React.FC<{ sb: Storyboard; total: number }> = ({ sb, total }) => {
  const { fps } = useVideoConfig();
  const m = sb.music;
  const ranges = React.useMemo(() => voiceRanges(sb), [sb]);
  const cues = React.useMemo(() => sfxCues(sb), [sb]);
  const asset = m?.assetId ? sb.assets.find((a) => a.id === m.assetId) : undefined;
  const src = asset ? resolveSrc(asset.url) : m?.track ? musicSrc(m.track) : null;
  const block = Math.round((asset?.durationSec ?? BED_SECONDS) * fps);
  const blocks = src ? Math.ceil(total / block) : 0;
  const sfxVol = m?.sfxVolume ?? 0.6;
  return (
    <>
      {src && m && Array.from({ length: blocks }, (_, k) => (
        <Sequence key={k} from={k * block} durationInFrames={Math.min(block, total - k * block)} layout="none">
          <Html5Audio src={src} volume={(f) => musicGain(f + k * block, { base: m.volume, ranges, duck: m.duck, fps, total })} />
        </Sequence>
      ))}
      {cues.map((c, i) => (
        <Sequence key={i} from={c.frame} durationInFrames={Math.round(fps * 1.2)} layout="none">
          <Html5Audio src={sfxSrc(c.sfx)} volume={sfxVol} />
        </Sequence>
      ))}
    </>
  );
};

export const HooklineVideo: React.FC<HooklineVideoProps> = ({ storyboard }) => {
  const sb = React.useMemo(() => Storyboard.parse(storyboard), [storyboard]);
  const { fps } = useVideoConfig();
  const theme = resolveTheme(sb);
  const total = sb.scenes.reduce((a, s) => a + Math.round(s.durationSec * fps), 0);
  return (
    <HooklineCtx.Provider value={{ theme, assets: sb.assets, captions: sb.captions, prospectLogo: sb.prospectLogo }}>
      <AbsoluteFill style={{ background: theme.bg }}>
        <Series>
          {sb.scenes.map((s, i) => (
            <Series.Sequence key={s.id} durationInFrames={Math.max(1, Math.round(s.durationSec * fps))} layout="none" name={`${i + 1}. ${s.type}`}>
              <AbsoluteFill>
                <SceneSwitch scene={s} />
                {i > 0 && <Wipe color={theme.accent} />}
              </AbsoluteFill>
            </Series.Sequence>
          ))}
        </Series>
        {sb.progressBar && <ProgressBar total={total} />}
        {sb.theme === "brand" && sb.brand?.logoUrl && <BrandBadge logo={sb.brand.logoUrl} />}
        {sb.watermark && <Watermark text={sb.watermark} />}
        {sb.safeZones && <SafeZones />}
        <AudioTrack sb={sb} total={total} />
      </AbsoluteFill>
    </HooklineCtx.Provider>
  );
};
