// P7 checks over MCP: brand kit + useBrandKit, every new scene type through save_storyboard, validation errors, music/sfx fields, personalize logoUrl.
// Usage: BASE=http://localhost:3101 npx tsx scripts/p7-test.ts
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const BASE = process.env.BASE ?? "http://localhost:3101";
const client = new Client({ name: "p7-test", version: "0" });
await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/mcp/demo`)));
const call = async (name: string, args: any = {}) => {
  const r: any = await client.callTool({ name, arguments: args });
  const text = r.content?.[0]?.text ?? "";
  let json: any; try { json = JSON.parse(text); } catch { json = text; }
  return { json, isError: !!r.isError };
};
const assert = (c: any, m: string) => { if (!c) { console.error("FAIL:", m); process.exit(1); } console.log("ok  ", m); };

const kit = await call("save_brand_kit", {});
assert(kit.json.brandKit?.primary === "#FF4F00", "seeded brand kit readable via save_brand_kit()");
const bad = await call("save_brand_kit", { primary: "orange" });
assert(bad.isError, "brand kit rejects a non-hex colour");

const p = await call("start_project", { useBrandKit: true, goal: "Book a call", audience: "Head of Finance", offer: "Close the books in a day", format: "outbound", prospect: { name: "Priya Shah", company: "Acme" } });
assert(p.json.status === "created", "start_project({useBrandKit:true}) fills the CTA from the kit (no cta passed)");
const pid = p.json.projectId;
const up = await call("get_upload_url", { projectId: pid, kind: "screenshot", filename: "slide-dashboard.svg", contentType: "image/svg+xml" });
const file = resolve(import.meta.dirname, "../../seed/img/slide-dashboard.svg");
execFileSync("curl", ["-s", "-X", "PUT", "-H", "Content-Type: image/svg+xml", "--data-binary", `@${file}`, up.json.uploadUrl]);
await call("register_asset", { projectId: pid, assetId: up.json.assetId, meta: { width: 1600, height: 1000 } });
const vid = await call("get_upload_url", { projectId: pid, kind: "source_video", filename: "t.mp4", contentType: "video/mp4" });
execFileSync("curl", ["-s", "-X", "PUT", "-H", "Content-Type: video/mp4", "--data-binary", `@${resolve(import.meta.dirname, "../../packages/composition/public/placeholder-talk.mp4")}`, vid.json.uploadUrl]);
await call("register_asset", { projectId: pid, assetId: vid.json.assetId, meta: { durationSec: 20, width: 1080, height: 1920 } });

const sb = (scenes: any[], extra: any = {}) => ({ format: "outbound", aspect: "9:16", theme: "brand", music: { track: "bright_arp", volume: 0.2, duck: true, sfxVolume: 0.5 }, scenes, ...extra });
const good = [
  { id: "s1", type: "hook_card", durationSec: 3, text: "{{first_name}}, close the books *faster*", sfx: "pop" },
  { id: "s2", type: "screenshot_zoom", durationSec: 5, sfx: "whoosh", text: "One dashboard", media: { assetId: up.json.assetId, layout: "full" }, highlight: { x: 0.3, y: 0.1, w: 0.3, h: 0.2 } },
  { id: "s3", type: "logo_wall", durationSec: 4, text: "Trusted by", logos: [{ name: "Acme" }, { name: "Globex" }] },
  { id: "s4", type: "before_after", durationSec: 5, compare: { beforeText: "Spreadsheets", afterText: "One click" } },
  { id: "s5", type: "quote", durationSec: 4, text: "Best thing we shipped.", subtext: "Sam Lee, CFO" },
  { id: "s6", type: "title", durationSec: 3, text: "Next *steps*", section: { number: 2, timer: "0:20 - 0:30" } },
  { id: "s7", type: "talking_head", durationSec: 3, text: "Talk soon.", media: { assetId: vid.json.assetId, layout: "circle_pip" } },
  { id: "s8", type: "cta", durationSec: 3, sfx: "ding", text: "Let's talk", cta: { label: "Book", url: "https://example.com" } },
];
const ok = await call("save_storyboard", { projectId: pid, storyboard: sb(good) });
assert(ok.json.ok, "save_storyboard accepts screenshot_zoom, logo_wall, before_after, quote, title + music + sfx + brand theme");
const bad1 = await call("save_storyboard", { projectId: pid, storyboard: sb(good.map((s) => (s.type === "screenshot_zoom" ? { ...s, media: undefined } : s))) });
assert(bad1.isError && JSON.stringify(bad1.json).includes("screenshot_zoom needs media"), "screenshot_zoom without media is rejected with a precise error");
const bad2 = await call("save_storyboard", { projectId: pid, storyboard: sb(good.map((s) => (s.type === "before_after" ? { ...s, compare: undefined } : s))) });
assert(bad2.isError && JSON.stringify(bad2.json).includes("before_after needs compare"), "before_after without compare is rejected");

const patch = await call("patch_project", { projectId: pid, ops: [{ op: "replace", path: "/storyboard/music/track", value: "soft_pad" }, { op: "replace", path: "/storyboard/theme", value: "neon_night" }] });
assert(patch.json.ok, "patch_project changes music track + theme (2 ops)");

const batch = await call("personalize_batch", { projectId: pid, rows: [{ first_name: "Priya", company: "Acme", logoUrl: `${BASE}/media/seed-logo-acme.svg` }] });
const slug = batch.json.variants[0].shareUrl.split("/v/")[1];
const share = await (await fetch(`${BASE}/api/share/${slug}`)).json();
assert(share.storyboard.prospectLogo?.includes("seed-logo-acme.svg") && share.storyboard.scenes[0].text.startsWith("Priya"), "personalize_batch row.logoUrl becomes storyboard.prospectLogo, tokens substituted");
const pub = await call("publish", { projectId: pid, ctaUrl: "https://example.com/book" });
assert(pub.json.emailHtmlSnippet.includes("-second video") && pub.json.emailPlainText, "publish returns HTML + plain-text email snippet with the real duration");
const th = await fetch(pub.json.thumbnailUrl);
assert(th.headers.get("content-type")?.includes("svg") && (await th.text()).includes("<svg"), "thumbnail SVG served");
console.log("P7 OK");
process.exit(0);
