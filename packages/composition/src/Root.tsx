import React from "react";
import { Composition, type CalculateMetadataFunction } from "remotion";
import { ASPECT_DIMS, Storyboard, explainer, founder_pitch, intro, outbound, showcase } from "@hookline/schema";
import { HooklineVideo, type HooklineVideoProps } from "./HooklineVideo";

const calculateMetadata: CalculateMetadataFunction<HooklineVideoProps> = ({ props }) => {
  const sb = Storyboard.parse(props.storyboard);
  const { width, height } = ASPECT_DIMS[sb.aspect];
  const frames = sb.scenes.reduce((a, s) => a + Math.round(s.durationSec * sb.fps), 0);
  return { durationInFrames: frames, fps: sb.fps, width, height };
};

const reg = (id: string, storyboard: HooklineVideoProps["storyboard"]) => (
  <Composition
    key={id}
    id={id}
    component={HooklineVideo}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={900}
    defaultProps={{ storyboard }}
    calculateMetadata={calculateMetadata}
  />
);

export const Root: React.FC = () => (
  <>
    {reg("Outbound", outbound)}
    {reg("Intro", intro)}
    {reg("Explainer", explainer)}
    {reg("OutboundSquare", { ...outbound, aspect: "1:1" })}
    {reg("OutboundWide", { ...outbound, aspect: "16:9" })}
    {reg("OutboundCleanSaas", { ...outbound, theme: "clean_saas" })}
    {reg("Showcase", showcase)}
    {reg("ShowcaseWide", { ...showcase, aspect: "16:9" })}
    {reg("FounderPitch", founder_pitch)}
    {reg("Hookline", outbound)}
  </>
);
