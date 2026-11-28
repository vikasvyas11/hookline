// Local compose step: fetch storyboard -> remotion render -> upload (MCP get_upload_url + PUT) -> register_asset(kind render).
// Usage: node scripts/render-local.mjs <projectId> [variantId]
// Env: BASE (http://localhost:3101), WORKSPACE (demo), PASSWORD (hookline-demo dev default)
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const [pid, variant] = process.argv.slice(2);
if (!pid) { console.error("usage: node scripts/render-local.mjs <projectId> [variantId]"); process.exit(1); }
const BASE = process.env.BASE ?? "http://localhost:3101";
const WS = process.env.WORKSPACE ?? "demo";
const PW = process.env.PASSWORD ?? "hookline-demo";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const comp = resolve(root, "packages/composition");
const win = process.platform === "win32";

// 1. login + storyboard
const lr = await fetch(`${BASE}/api/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspace: WS, password: PW }) });
if (!lr.ok) throw new Error("login failed: " + (await lr.text()));
const cookie = lr.headers.get("set-cookie").split(";")[0];
const sr = await fetch(`${BASE}/api/projects/${pid}/storyboard.json${variant ? `?variant=${variant}` : ""}`, { headers: { cookie } });
if (!sr.ok) throw new Error("storyboard fetch failed: " + (await sr.text()));
const { storyboard, origin } = await sr.json();
// make relative asset urls absolute (we render locally, so use BASE)
for (const a of storyboard.assets ?? []) if (typeof a.url === "string" && a.url.startsWith("/")) a.url = BASE + a.url;

// 2. render (relative paths: remotion calls break on spaces with shell:true)
const outDir = resolve(root, "out/renders");
mkdirSync(outDir, { recursive: true });
const name = variant ? `${pid}-${variant}` : pid;
const propsRel = `../../out/renders/${name}.props.json`;
writeFileSync(resolve(comp, propsRel), JSON.stringify({ storyboard }));
const outRel = `../../out/renders/${name}.mp4`;
execFileSync(win ? "npx.cmd" : "npx", ["remotion", "render", "src/entry.ts", "Hookline", outRel, `--props=${propsRel}`, "--config=../../scripts/remotion-render.config.ts"], { cwd: comp, stdio: "inherit", shell: win });
const mp4 = resolve(root, "out/renders", `${name}.mp4`);
if (!existsSync(mp4)) throw new Error("render produced no file");

// 3. probe
const probe = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", mp4]).toString();
const pj = JSON.parse(probe);
const meta = { durationSec: Math.round(Number(pj.format.duration) * 100) / 100, width: pj.streams[0].width, height: pj.streams[0].height };

// 4. upload via MCP
const client = new Client({ name: "render-local", version: "0" });
await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/mcp/${WS}`)));
const call = async (n, args) => {
  const r = await client.callTool({ name: n, arguments: args });
  const t = r.content?.[0]?.text ?? "";
  if (r.isError) throw new Error(`${n}: ${t}`);
  return JSON.parse(t);
};
const up = await call("get_upload_url", { projectId: pid, kind: "render", filename: `${name}.mp4`, contentType: "video/mp4" });
const put = await fetch(up.uploadUrl, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: readFileSync(mp4) });
if (!put.ok) throw new Error("PUT failed: " + (await put.text()));
await call("register_asset", { projectId: pid, assetId: up.assetId, meta });
await client.close();
console.log(JSON.stringify({ ok: true, file: mp4, bytes: statSync(mp4).size, assetId: up.assetId, publicUrl: up.publicUrl, ...meta }));
