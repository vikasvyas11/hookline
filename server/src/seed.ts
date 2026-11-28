import { readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { founder_pitch, outbound } from "@hookline/schema";
import { Hookline, applyTokens, hashPw } from "./core.js";
import type { Db } from "./db.js";
import { ensureMedia } from "./storage.js";

const here = dirname(fileURLToPath(import.meta.url));

/** Seed media (committed in seed/): placeholder clip + generated SVGs -> storage (local data/media or the Supabase bucket). Idempotent. Needs no ffmpeg. */
let URLS: Record<string, string> = {};
async function copySeedMedia() {
  const seedDir = resolve(here, "../../seed");
  const put = async (name: string, file: string, type: string) => { const u = await ensureMedia(name, file, type); if (u) URLS[name] = u; };
  await put("seed-placeholder.mp4", resolve(seedDir, "placeholder-talk.mp4"), "video/mp4");
  const imgs = resolve(seedDir, "img");
  try { for (const f of readdirSync(imgs)) await put("seed-" + f, resolve(imgs, f), "image/svg+xml"); } catch { /* no images */ }
}
const url = (n: string) => URLS[n] ?? "/media/" + n;

/** Second demo project: PITCH_SCRIPT.md as a storyboard (5 sections, 45/30/60/120/45 s). [BRACKETS] stay visible for the founder to fill in. */
async function seedFounder(db: Db, hl: Hookline) {
  const started: any = await hl.startProject({
    projectId: "pfounder", name: "Founder pitch (5 min): edit me",
    goal: "Present my 5-minute founder pitch", audience: "Volopay Product & Tech assessment reviewers",
    offer: "Hookline: your Claude writes the pitch, Hookline turns it into a vertical video, keeps it live and tracks who watched",
    proof: ["Built in 24 hours", "No AI inside the product"], cta: { label: "Try Hookline", url: "https://hookline.vikasvyas.work" },
    format: "founder_pitch", aspect: "9:16", tone: "confident", voice: "my_recording", theme: "bold_creator", captions: "karaoke",
  });
  if (started.status !== "created") throw new Error("founder seed brief invalid " + JSON.stringify(started));
  const asset = (id: string, kind: string, url: string, extra: object) => db.put("assets", { id, projectId: "pfounder", ws: "demo", doc: { id, kind, url, uploaded: true, focusX: 0.5, focusY: 0.35, ...extra } });
  await asset("fv", "source_video", url("seed-placeholder.mp4"), { filename: "placeholder-talk.mp4", durationSec: 20, width: 720, height: 1280 });
  await asset("fs", "screenshot", url("seed-slide-dashboard.svg"), { filename: "slide-dashboard.svg", width: 1600, height: 1000, focusY: 0.5 });
  await hl.saveScript("pfounder", {
    hooks: [
      { id: "A", pattern: "contrarian", text: "Made by my Claude. Not an AI company." },
      { id: "B", pattern: "curiosity_gap", text: "This pitch video edited itself. Here's how." },
      { id: "C", pattern: "stat_shock", text: "Zero editors. Zero AI cost. One Claude." },
    ],
    chosenHook: "A",
    sections: [
      { id: "who", label: "1 Who you are", startSec: 0, endSec: 45, vo: "Hi, I'm Vikas Vyas, founder of Hookline. [Your role, years, domain.] I'm obsessed with one problem: good people send great offers that nobody opens." },
      { id: "work", label: "2 Your best work", startSec: 45, endSec: 75, vo: "The work I'm proudest of: [project]. The result: [number 1], [number 2], shipped in [time]." },
      { id: "wins", label: "3 Why this business will win", startSec: 75, endSec: 135, vo: "Founders, SDRs, agencies and freelancers. Cold email is dead. Claude does the thinking, Hookline renders, hosts and tracks. No AI inside." },
      { id: "demo", label: "4 Demo", startSec: 135, endSec: 255, vo: "Claude Code with the Hookline connector. Prompt, questions, hooks, edit in the browser, personalise, publish, analytics." },
      { id: "money", label: "5 The money", startSec: 255, endSec: 300, vo: "[$0.05-0.20] per customer per month. Free, Pro $19, Team $49. 1,000 users in year one, about $3M ARR in year three." },
    ],
  });
  const sb: any = structuredClone(founder_pitch);
  sb.assets = [];
  await hl.saveStoryboard("pfounder", sb);
  await hl.publish("pfounder", "https://hookline.vikasvyas.work");
  const links = await db.find("share_links", { projectId: "pfounder" });
  await db.delete("share_links", links[0].id);
  await db.put("share_links", { id: "founder", slug: "founder", projectId: "pfounder", ws: "demo", doc: { label: "main" } });
  console.log("seeded founder pitch project pfounder");
}

export async function ensureSeed(db: Db) {
  const dev = process.env.NODE_ENV !== "production";
  const pw = process.env.DEMO_PASSWORD ?? (dev ? "hookline-demo" : "");
  if (!pw) { console.warn("DEMO_PASSWORD not set: demo workspace not seeded"); return; }
  if (!(await db.get("workspaces", "demo"))) {
    await db.put("workspaces", { id: "demo", slug: "demo", doc: { name: "demo", key: "demo", passHash: hashPw(pw) } });
  }
  const hl = new Hookline(db, "demo");
  await copySeedMedia();
  if (!(await hl.getBrandKit())) {
    await hl.saveBrandKit({
      name: "Hookline", primary: "#FF4F00", secondary: "#FFB703", background: "#0F172A", fontHead: "Space Grotesk", fontBody: "Inter",
      logoUrl: url("seed-logo-hookline.svg"), signoff: "Made with Hookline", defaultCta: { label: "Book 15 minutes", url: "https://cal.com/vikas/15" }, defaultVoice: "my_recording", useBrandTheme: true,
    });
    console.log("seeded demo brand kit");
  }
  if (!(await db.get("projects", "pfounder"))) await seedFounder(db, hl);
  if (await db.get("projects", "pdemo")) return;
  const brief = {
    goal: "Book a 15-minute call", audience: "Head of Finance at mid-size companies", offer: "Auto-matched receipts and real-time policy checks so books close in a day",
    prospect: { name: "Priya Shah", company: "Acme", role: "Head of Finance" }, proof: ["37 hours of finance time saved per month"],
    cta: { label: "Book 15 minutes", url: "https://cal.com/vikas/15" }, format: "outbound", aspect: "9:16", tone: "confident", voice: "my_recording", theme: "bold_creator", captions: "karaoke",
  };
  const started: any = await hl.startProject({ ...brief, projectId: "pdemo", name: "Demo: Acme outbound (25s)" });
  if (started.status !== "created") throw new Error("seed brief invalid " + JSON.stringify(started));
  await db.put("assets", { id: "a1", projectId: "pdemo", ws: "demo", doc: { id: "a1", kind: "source_video", url: url("seed-placeholder.mp4"), filename: "placeholder-talk.mp4", durationSec: 20, width: 720, height: 1280, focusX: 0.5, focusY: 0.35, uploaded: true } });
  const sb = applyTokens(structuredClone(outbound), {}) as any;
  sb.scenes[0].text = "{{first_name}}, {{company}} is still *reconciling* 4,000 cards by hand?";
  sb.scenes[5].text = "Let's *talk*, {{first_name}}";
  sb.assets = [];
  await hl.saveScript("pdemo", {
    hooks: [
      { id: "A", pattern: "name_drop", text: "Priya, Acme is still reconciling 4,000 cards by hand?" },
      { id: "B", pattern: "stat_shock", text: "37 hours. That's your month-end." },
      { id: "C", pattern: "contrarian", text: "Stop reconciling cards by hand." },
    ],
    chosenHook: "A",
    sections: [{ id: "s1", label: "Hook", startSec: 0, endSec: 3, vo: "Priya, is Acme still reconciling cards by hand?" }],
  });
  await hl.saveStoryboard("pdemo", sb);
  await hl.publish("pdemo", "https://cal.com/vikas/15");
  const links = await db.find("share_links", { projectId: "pdemo" });
  // stable demo slug
  await db.delete("share_links", links[0].id);
  await db.put("share_links", { id: "demo", slug: "demo", projectId: "pdemo", ws: "demo", doc: { label: "main" } });
  console.log("seeded demo workspace + project pdemo");
}
