import type { StoryboardInput } from "./index.js";

const assets: StoryboardInput["assets"] = [
  { id: "a1", kind: "source_video", url: "placeholder-talk.mp4", durationSec: 20, width: 1080, height: 1920, focusX: 0.5, focusY: 0.35 },
];

export const outbound: StoryboardInput = {
  format: "outbound", aspect: "9:16", theme: "bold_creator",
  captions: { style: "karaoke", position: "lower", size: 1 },
  watermark: "Made with Hookline",
  assets,
  music: { track: "soft_pad", volume: 0.3, duck: true, sfxVolume: 0.6 },
  scenes: [
    { id: "s1", type: "hook_card", durationSec: 3, text: "Priya, Acme is still *reconciling* 4,000 cards by hand?", subtext: "Here's the fix in 25 seconds", sfx: "pop" },
    { id: "s2", type: "talking_head", durationSec: 5, subtext: "The problem", media: { assetId: "a1", trimIn: 0, layout: "full" },
      text: "Every month-end, your *finance team* burns days matching receipts to card swipes." },
    { id: "s3", type: "stat", durationSec: 4, sfx: "whoosh", text: "That costs you", stat: { value: "37 hrs", label: "of finance time, every single month" } },
    { id: "s4", type: "bullets", durationSec: 5, sfx: "whoosh", text: "How we *fix* it", items: ["Receipts auto-matched", "Policy checks in real time", "Books closed in *1 day*"] },
    { id: "s5", type: "talking_head", durationSec: 4, subtext: "Worth 15 minutes?", media: { assetId: "a1", trimIn: 6, layout: "circle_pip" },
      text: "Teams like yours closed *twice as fast*. Want to see how?" },
    { id: "s6", type: "cta", durationSec: 4, sfx: "ding", text: "Let's *talk*, Priya", media: { assetId: "a1", trimIn: 10, layout: "full" },
      cta: { label: "Book 15 minutes", url: "cal.com/vikas/15" } },
  ],
};

export const intro: StoryboardInput = {
  format: "intro", aspect: "9:16", theme: "bold_creator",
  captions: { style: "karaoke", position: "lower", size: 1 },
  watermark: "Made with Hookline",
  assets,
  scenes: [
    { id: "s1", type: "hook_card", durationSec: 3, text: "I build things in *24 hours*", subtext: "And they actually ship" },
    { id: "s2", type: "talking_head", durationSec: 8, subtext: "Hi, I'm Vikas", media: { assetId: "a1", trimIn: 0, layout: "full" },
      text: "I'm a data scientist turning messy data into decisions that people actually act on." },
    { id: "s3", type: "kinetic_text", durationSec: 5, text: "Small. *Shipped.* Measurable.", subtext: "That's how I work" },
    { id: "s4", type: "stat", durationSec: 5, text: "Best result", stat: { value: "40%", label: "faster processing, shipped in six weeks" } },
    { id: "s5", type: "talking_head", durationSec: 10, subtext: "Who I help", media: { assetId: "a1", trimIn: 2, layout: "circle_pip" },
      text: "I help founders and sales teams, anyone whose pipeline depends on a stranger replying, turn raw ideas into work that *gets noticed*." },
    { id: "s6", type: "bullets", durationSec: 7, text: "How I *work*", items: ["Listen first, build second", "Ship a thin slice in a day", "Measure what moved"] },
    { id: "s7", type: "talking_head", durationSec: 8, subtext: "Proof", media: { assetId: "a1", trimIn: 8, layout: "split_top" },
      text: "Every project has a number attached, because *opinions are cheap* and results are not." },
    { id: "s8", type: "kinetic_text", durationSec: 4, text: "Your turn. *Let's build.*" },
    { id: "s9", type: "stat", durationSec: 4, text: "Built so far", stat: { value: "12+", label: "products shipped end to end" } },
    { id: "s10", type: "cta", durationSec: 6, text: "Let's *work* together", media: { assetId: "a1", trimIn: 12, layout: "full" },
      cta: { label: "Say hello", url: "hookline.vikasvyas.work" }, subtext: "Reply to this link anytime" },
  ],
};

export const explainer: StoryboardInput = {
  format: "explainer", aspect: "9:16", theme: "clean_saas",
  captions: { style: "karaoke", position: "lower", size: 1 },
  watermark: "Made with Hookline",
  assets,
  scenes: [
    { id: "s1", type: "hook_card", durationSec: 3, text: "Cold email is *dead.* Do this instead.", subtext: "A 45-second explainer" },
    { id: "s2", type: "kinetic_text", durationSec: 5, text: "Reply rates sit in the *low single digits*", subtext: "Everyone sends the same template" },
    { id: "s3", type: "bullets", durationSec: 7, text: "Why video *wins*", items: ["It shows a real human", "It names the viewer", "It is hard to ignore"] },
    { id: "s4", type: "stat", durationSec: 5, text: "Typical cold email reply rate", stat: { value: "1-5%", label: "industry estimate, varies by list" } },
    { id: "s5", type: "bullets", durationSec: 7, text: "How *Hookline* works", items: ["Claude writes the script", "Hookline renders and hosts it", "You see who watched"] },
    { id: "s6", type: "talking_head", durationSec: 8, subtext: "No AI inside", media: { assetId: "a1", trimIn: 0, layout: "circle_pip" },
      text: "It is your own footage, framed and captioned. *Real you*, not a deepfake." },
    { id: "s7", type: "stat", durationSec: 5, text: "Cost per video", stat: { value: "$0", label: "AI cost on our side" } },
    { id: "s8", type: "cta", durationSec: 5, text: "Try it with *your* Claude", cta: { label: "Connect in 60 seconds", url: "hookline.vikasvyas.work" } },
  ],
};


import { showcase, founder_pitch } from "./fixtures-extra.js";
export { showcase, founder_pitch };
export const fixtures = { Outbound: outbound, Intro: intro, Explainer: explainer, Showcase: showcase, FounderPitch: founder_pitch };
