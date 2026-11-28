// End-to-end MCP flow via the official SDK client. Usage: BASE=http://localhost:3101 npx tsx scripts/flow-test.ts
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { outbound } from "@hookline/schema";

const BASE = process.env.BASE ?? "http://localhost:3101";
const client = new Client({ name: "flow-test", version: "0" });
await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/mcp/demo`)));

const call = async (name: string, args: any = {}) => {
  const r: any = await client.callTool({ name, arguments: args });
  const text = r.content?.[0]?.text ?? "";
  let json: any; try { json = JSON.parse(text); } catch { json = text; }
  console.log(`\n== ${name}${r.isError ? "  [ERROR]" : ""}\n${JSON.stringify(json).slice(0, 600)}`);
  return { json, isError: !!r.isError, raw: r };
};

const tools = await client.listTools();
console.log("TOOLS:", tools.tools.map((t) => t.name + (t._meta?.ui ? "*" : "")).join(", "));
console.log("UI tool meta:", JSON.stringify(tools.tools.find((t) => t.name === "save_storyboard")?._meta));
console.log("PROMPTS:", (await client.listPrompts()).prompts.map((p) => p.name).join(", "));
const res = await client.readResource({ uri: "ui://hookline/studio.html" });
const c: any = res.contents[0];
console.log("RESOURCE:", c.mimeType, `${c.text.length} bytes`, JSON.stringify(c._meta));
console.log("instructions:", client.getInstructions()?.slice(0, 80));

const pb = await call("get_playbook", { format: "outbound" });
console.log("playbook keys:", Object.keys(pb.json).join(","));
const inc = await call("start_project", { goal: "book a call", format: "outbound" });
if (inc.json.status !== "needs_answers") throw new Error("expected needs_answers");
const ok = await call("start_project", {
  name: "Flow test", goal: "Book a call", audience: "Head of Finance", offer: "Close books in a day",
  prospect: { name: "Priya Shah", company: "Acme" }, cta: { label: "Book 15 minutes", url: "https://example.com/book" }, format: "outbound",
});
const pid = ok.json.projectId;
const up = await call("get_upload_url", { projectId: pid, kind: "source_video", filename: "placeholder-talk.mp4", contentType: "video/mp4" });
const file = resolve(import.meta.dirname, "../../packages/composition/public/placeholder-talk.mp4");
console.log("curl PUT ->", execFileSync("curl", ["-s", "-X", "PUT", "-H", "Content-Type: video/mp4", "--data-binary", `@${file}`, up.json.uploadUrl]).toString());
console.log("HEAD media ->", execFileSync("curl", ["-sI", up.json.publicUrl]).toString().split("\r\n").slice(0, 3).join(" | "));
await call("register_asset", { projectId: pid, assetId: up.json.assetId, meta: { durationSec: 20, width: 1080, height: 1920 } });

await call("save_script", { projectId: pid, script: { hooks: [{ id: "A", pattern: "name_drop", text: "Priya, Acme is reconciling cards by hand?" }, { id: "B", pattern: "name_drop", text: "x" }, { id: "C", pattern: "name_drop", text: "y" }], chosenHook: "Z", sections: [{ id: "s1", label: "hook", startSec: 0, endSec: 1, vo: "one two three four five six seven eight nine ten" }] } });
await call("save_script", { projectId: pid, script: { hooks: [{ id: "A", pattern: "name_drop", text: "Priya, Acme is reconciling cards by hand?" }, { id: "B", pattern: "stat_shock", text: "37 hours of month-end" }, { id: "C", pattern: "contrarian", text: "Stop reconciling by hand" }], chosenHook: "A", sections: [{ id: "s1", label: "hook", startSec: 0, endSec: 3, vo: "Priya, is Acme still reconciling cards by hand?" }] } });

const sb: any = structuredClone(outbound);
sb.scenes[0].text = "{{first_name}}, {{company}} reconciles *cards* by hand?";
sb.scenes[0].durationSec = 5; // invalid on purpose
sb.scenes.forEach((s: any) => s.media && (s.media.assetId = up.json.assetId));
const bad = await call("save_storyboard", { projectId: pid, storyboard: sb });
if (!bad.isError) throw new Error("expected validation error");
sb.scenes[0].durationSec = 3;
await call("save_storyboard", { projectId: pid, storyboard: sb });
await call("patch_project", { projectId: pid, ops: [{ op: "replace", path: "/storyboard/theme", value: "clean_saas" }, { op: "replace", path: "/storyboard/scenes/0/text", value: "{{first_name}}, month-end shouldn't take *37 hours*" }] });
await call("patch_project", { projectId: pid, ops: [{ op: "replace", path: "/storyboard/scenes/99/text", value: "x" }] });
await call("get_project", { projectId: pid });
const pz = await call("personalize_batch", { projectId: pid, rows: [{ first_name: "Priya", company: "Acme" }, { first_name: "Sam", company: "Globex", customHook: "Sam, Globex pays 3 people to match receipts?" }, { first_name: "Lee", company: "Initech" }] });
const pub = await call("publish", { projectId: pid, ctaUrl: "https://example.com/book?src=hookline" });
const shares = pz.json.variants.map((v: any) => v.shareUrl);
for (const u of shares) {
  const slug = u.split("/v/")[1];
  const d: any = await (await fetch(`${BASE}/api/share/${slug}`)).json();
  console.log("share", slug, "hook =", d.storyboard.scenes[0].text);
  await fetch(`${BASE}/api/share/${slug}/event`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "view", viewer: "t1" }) });
  await fetch(`${BASE}/api/share/${slug}/event`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "progress", pct: 0.95, viewer: "t1" }) });
}
await fetch(`${BASE}/api/share/${shares[0].split("/v/")[1]}/event`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "cta", viewer: "t1" }) });
await call("get_analytics", { projectId: pid });
console.log("\nresult text contains editorUrl+previewUrl:", /editorUrl/.test(JSON.stringify(pub.json)) && /previewUrl/.test(JSON.stringify(pub.json)));
await client.close();
console.log("FLOW OK");
