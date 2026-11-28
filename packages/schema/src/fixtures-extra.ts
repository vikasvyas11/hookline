import type { StoryboardInput } from "./index.js";

// ───────── showcase: one of every new scene, used for stills ─────────
const showAssets: StoryboardInput["assets"] = [
  { id: "img1", kind: "screenshot", url: "slide-dashboard.svg", width: 1600, height: 1000, focusX: 0.5, focusY: 0.5 },
  ...["acme", "globex", "orbit", "kestrel", "nimbus", "vertex"].map((n) => ({ id: "logo_" + n, kind: "logo" as const, url: `logo-${n}.svg`, width: 640, height: 240, focusX: 0.5, focusY: 0.35 })),
  { id: "a1", kind: "source_video", url: "placeholder-talk.mp4", durationSec: 20, width: 1080, height: 1920, focusX: 0.5, focusY: 0.35 },
];
export const showcase: StoryboardInput = {
  format: "explainer", aspect: "9:16", theme: "bold_creator",
  captions: { style: "karaoke", position: "lower", size: 1 },
  music: { track: "warm_pulse", volume: 0.3, duck: true, sfxVolume: 0.6 },
  assets: showAssets,
  scenes: [
    { id: "s1", type: "hook_card", durationSec: 3, text: "Made by my Claude. *Not* an AI company.", subtext: "Watch it happen", sfx: "pop" },
    { id: "s2", type: "title", durationSec: 4, sfx: "whoosh", text: "Why this business *wins*", subtext: "The problem, the product and the proof", section: { number: 3, timer: "1:15 - 2:15", of: 5 } },
    { id: "s3", type: "screenshot_zoom", durationSec: 5, sfx: "whoosh", text: "Close the books in *one day*", subtext: "37 hours saved per month", media: { assetId: "img1", trimIn: 0, layout: "full" }, highlight: { x: 0.34, y: 0.12, w: 0.31, h: 0.17 } },
    { id: "s4", type: "logo_wall", durationSec: 4, sfx: "pop", text: "Trusted by *finance teams* at", subtext: "[Replace with your real customers]", logos: [{ name: "Acme", assetId: "logo_acme" }, { name: "Globex", assetId: "logo_globex" }, { name: "Orbit", assetId: "logo_orbit" }, { name: "Kestrel", assetId: "logo_kestrel" }, { name: "Nimbus", assetId: "logo_nimbus" }, { name: "Vertex", assetId: "logo_vertex" }] },
    { id: "s5", type: "before_after", durationSec: 5, sfx: "whoosh", compare: { beforeLabel: "Before", beforeText: "Template email, Canva graphic, 2% replies", afterLabel: "After", afterText: "A short video with their name on it" } },
    { id: "s6", type: "quote", durationSec: 5, sfx: "pop", text: "I watched the whole thing. Then I booked the call.", subtext: "Priya Shah, Head of Finance at Acme" },
    { id: "s7", type: "cta", durationSec: 4, sfx: "ding", text: "Let's *talk*", cta: { label: "Book 15 minutes", url: "hookline.vikasvyas.work" } },
  ],
};

// ───────── founder_pitch: PITCH_SCRIPT.md as a storyboard. Section timings are exact: 45 / 30 / 60 / 120 / 45 = 300 s. [BRACKETS] are the founder's to fill in. ─────────
const fAssets: StoryboardInput["assets"] = [
  { id: "fv", kind: "source_video", url: "placeholder-talk.mp4", durationSec: 20, width: 1080, height: 1920, focusX: 0.5, focusY: 0.35 },
  { id: "fs", kind: "screenshot", url: "slide-dashboard.svg", width: 1600, height: 1000, focusX: 0.5, focusY: 0.5 },
];
const T = (id: string, n: number, title: string, timer: string, sub?: string) =>
  ({ id, type: "title" as const, durationSec: 3, sfx: "whoosh" as const, text: title, subtext: sub, section: { number: n, timer, of: 5 } });
const SZ = (id: string, d: number, text: string, subtext: string, hl: { x: number; y: number; w: number; h: number }, sfx: "whoosh" | "pop" | "none" = "none") =>
  ({ id, type: "screenshot_zoom" as const, durationSec: d, sfx, text, subtext, media: { assetId: "fs", trimIn: 0, layout: "full" as const }, highlight: hl });

export const founder_pitch: StoryboardInput = {
  format: "founder_pitch", aspect: "9:16", theme: "bold_creator",
  captions: { style: "karaoke", position: "lower", size: 1 },
  watermark: "Made with Hookline",
  music: { track: "soft_pad", volume: 0.28, duck: true, sfxVolume: 0.55 },
  assets: fAssets,
  scenes: [
    // 1 · Who you are (45 s)
    { id: "s1", type: "hook_card", durationSec: 3, sfx: "pop", text: "Made by my Claude. *Not* an AI company.", subtext: "Watch it happen" },
    T("t1", 1, "Who I *am*", "0:00 - 0:45"),
    { id: "s2", type: "talking_head", durationSec: 10, subtext: "Vikas Vyas, founder", media: { assetId: "fv", trimIn: 0, layout: "circle_pip" },
      text: "Hi, I'm Vikas Vyas, founder of Hookline. I'm a [data scientist / your role] with [X years] in [domain]." },
    { id: "s3", type: "talking_head", durationSec: 12, subtext: "Background", media: { assetId: "fv", trimIn: 5, layout: "split_top" },
      text: "I've spent my career [one line, e.g. turning messy data into decisions people actually act on]. Most recently I [current or last role, company]." },
    { id: "s4", type: "bullets", durationSec: 8, sfx: "whoosh", text: "Who I *am*", items: ["[Role, X years]", "[Domain you know cold]", "[Most recent: company]"] },
    { id: "s5", type: "talking_head", durationSec: 9, subtext: "One problem", media: { assetId: "fv", trimIn: 9, layout: "full" },
      text: "I'm obsessed with one problem: good people send great offers that nobody opens. So I built the thing I wanted for myself." },
    // 2 · Your best work (30 s)
    T("t2", 2, "My best *work*", "0:45 - 1:15"),
    { id: "s6", type: "talking_head", durationSec: 9, subtext: "[Project name]", media: { assetId: "fv", trimIn: 2, layout: "circle_pip" },
      text: "The work I'm proudest of: [project]. The problem was [problem in one line]. I [what you did]." },
    { id: "s7", type: "stat", durationSec: 6, sfx: "pop", text: "The result", stat: { value: "[X%]", label: "[hard number #1, e.g. cut processing time 40%]" } },
    { id: "s8", type: "stat", durationSec: 6, sfx: "pop", text: "And", stat: { value: "[$Z]", label: "[hard number #2, e.g. saved $Z a year / N users]" } },
    SZ("s9", 6, "Proof: [link, award or testimonial]", "Small, shipped, measurable. Same as Hookline in 24 hours.", { x: 0.34, y: 0.12, w: 0.31, h: 0.17 }, "whoosh"),
    // 3 · Why this business will win (60 s)
    T("t3", 3, "Why we *win*", "1:15 - 2:15"),
    { id: "s10", type: "talking_head", durationSec: 9, subtext: "Who it's for", media: { assetId: "fv", trimIn: 4, layout: "full" },
      text: "Who is it for? Founders, SDRs, agencies and freelancers. Anyone whose pipeline depends on a stranger replying." },
    { id: "s11", type: "kinetic_text", durationSec: 6, sfx: "pop", text: "POV: your *40th* cold email today", subtext: "Reply rates: low single digits (industry estimate)" },
    { id: "s12", type: "before_after", durationSec: 8, sfx: "whoosh", compare: { beforeLabel: "Cold email", beforeText: "Same template, Canva graphic, ignored", afterLabel: "Hookline", afterText: "A short personal video with their name on it" } },
    { id: "s13", type: "talking_head", durationSec: 12, subtext: "How it works", media: { assetId: "fv", trimIn: 7, layout: "split_top" },
      text: "Hookline fixes that. You talk to Claude: here's a video of me, here's my deck, pitch Acme's CFO. Claude asks the right questions and writes the hook and the script." },
    { id: "s14", type: "bullets", durationSec: 8, sfx: "whoosh", text: "Who does *what*", items: ["Claude: thinks, asks, writes", "Hookline: renders, hosts, tracks", "No AI inside the product"] },
    { id: "s15", type: "talking_head", durationSec: 8, subtext: "Why not just Claude?", media: { assetId: "fv", trimIn: 11, layout: "circle_pip" },
      text: "Claude can write. It can't render a branded video, host it, track views, or remember your brand kit." },
    { id: "s16", type: "kinetic_text", durationSec: 6, sfx: "pop", text: "*No AI inside.* About $0 per video." },
    // 4 · Demo (120 s): placeholders for the screen recording
    T("t4", 4, "The *demo*", "2:15 - 4:15", "[Screen recording goes here]"),
    SZ("s17", 7, "Claude Code + the Hookline connector", "[SCREEN RECORDING] claude mcp list shows hookline", { x: 0.03, y: 0.02, w: 0.3, h: 0.07 }, "whoosh"),
    SZ("s18", 15, "I give it my raw take and who it's for", "[SCREEN RECORDING] prompt + video path", { x: 0.03, y: 0.18, w: 0.94, h: 0.2 }),
    { id: "s19", type: "talking_head", durationSec: 20, sfx: "whoosh", subtext: "[SCREEN RECORDING] the questions", media: { assetId: "fv", trimIn: 0, layout: "split_top" },
      text: "It doesn't just generate. It asks what a good producer would ask: goal, CTA, voice, style, length." },
    SZ("s20", 20, "Three hooks. One storyboard. Live in Hookline.", "[SCREEN RECORDING] save_script, save_storyboard", { x: 0.03, y: 0.35, w: 0.47, h: 0.6 }, "whoosh"),
    SZ("s21", 25, "Edit it like a human. No timeline, no re-render.", "[SCREEN RECORDING] web editor: hook B, theme, caption, CTA", { x: 0.52, y: 0.35, w: 0.45, h: 0.6 }, "whoosh"),
    { id: "s22", type: "talking_head", durationSec: 15, sfx: "whoosh", subtext: "[SCREEN RECORDING] personalize_batch", media: { assetId: "fv", trimIn: 6, layout: "full" },
      text: "One video, three personal versions, each opening with the prospect's name and logo." },
    SZ("s23", 15, "It's live, and it keeps working after the chat ends.", "[SCREEN RECORDING] share link + analytics counter", { x: 0.03, y: 0.12, w: 0.94, h: 0.16 }, "pop"),
    // 5 · The money (45 s)
    T("t5", 5, "The *money*", "4:15 - 5:00"),
    { id: "s24", type: "stat", durationSec: 6, sfx: "pop", text: "Cost per customer", stat: { value: "[$0.05-0.20]", label: "per customer per month: hosting and storage only" } },
    { id: "s25", type: "bullets", durationSec: 9, sfx: "whoosh", text: "Three *plans*", items: ["Free: 3 videos, watermark", "Pro $19/mo: unlimited, brand kit, analytics", "Team $49/seat: CRM export, batch"] },
    { id: "s26", type: "kinetic_text", durationSec: 6, sfx: "pop", text: "First 100: *Made with Hookline* on every free video", subtext: "The Loom loop" },
    { id: "s27", type: "stat", durationSec: 7, sfx: "pop", text: "Year one", stat: { value: "1,000", label: "paying users, about $20k MRR" } },
    { id: "s28", type: "stat", durationSec: 6, sfx: "pop", text: "Year three", stat: { value: "$3M", label: "ARR via HubSpot, Apollo and Outreach" } },
    { id: "s29", type: "cta", durationSec: 8, sfx: "ding", text: "My Claude made *this*", subtext: "Connect your Claude in 60 seconds", media: { assetId: "fv", trimIn: 12, layout: "full" }, cta: { label: "Try Hookline", url: "hookline.vikasvyas.work" } },
  ],
};
