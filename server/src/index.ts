import "./env.js";
import express, { type NextFunction, type Request, type Response } from "express";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHmac } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { resolveTheme } from "@hookline/schema";
import { Hookline, UserError, checkPw, fmtIssues } from "./core.js";
import { createDb, DRIVER } from "./db.js";
import { buildServer } from "./mcp.js";
import { ensureSeed } from "./seed.js";
import { MEDIA_DIR, SECRET, ensureBucket, saveLocal, verify, sign, APP_ORIGIN, safeName } from "./storage.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const db = await createDb();
await ensureBucket();
await ensureSeed(db);

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1); // behind Render proxy: correct protocol and IP
app.get("/health", (_req, res) => res.json({ ok: true, service: "hookline", driver: DRIVER }));

// ───────── cookies / sessions ─────────
const sig = (s: string) => createHmac("sha256", SECRET).update(s).digest("base64url");
const cookie = (req: Request, name: string) => req.headers.cookie?.split(";").map((c) => c.trim().split("=")).find(([k]) => k === name)?.[1];
const session = (req: Request): string | null => {
  const v = cookie(req, "hl");
  if (!v) return null;
  const [ws, exp, s] = v.split(".");
  return s && Number(exp) > Date.now() / 1000 && sig(`${ws}.${exp}`) === s ? ws : null;
};
const auth = (req: Request, res: Response, next: NextFunction) => {
  const ws = session(req);
  if (!ws) return void res.status(401).json({ error: "not logged in" });
  (req as any).hl = new Hookline(db, ws);
  next();
};
const H = (req: Request) => (req as any).hl as Hookline;
const route = (fn: (req: Request, res: Response) => Promise<any>) => (req: Request, res: Response) =>
  fn(req, res).catch((e) => {
    if (e instanceof UserError) return res.status(400).json({ error: e.message, details: e.details });
    console.error(e);
    res.status(500).json({ error: String(e?.message ?? e) });
  });

// ───────── media + uploads ─────────
app.use("/media", express.static(MEDIA_DIR, { maxAge: "1h", setHeaders: (r) => r.setHeader("Access-Control-Allow-Origin", "*") }));
// bundled, procedurally generated music beds + SFX (see scripts/gen-audio.mjs); the composition plays them at /music/<id>.mp3 and /sfx/<id>.mp3
app.use("/music", express.static(resolve(root, "seed/music"), { maxAge: "1d" }));
app.use("/sfx", express.static(resolve(root, "seed/sfx"), { maxAge: "1d" }));
app.put("/api/upload/:assetId", express.raw({ type: () => true, limit: "600mb" }), route(async (req, res) => {
  const { assetId } = req.params as any;
  if (!verify(assetId, String(req.query.token ?? ""))) return void res.status(403).json({ error: "invalid or expired upload token" });
  const a = await db.get("assets", assetId);
  if (!a) return void res.status(404).json({ error: "unknown asset" });
  saveLocal(String(req.query.name), req.body as Buffer);
  await db.put("assets", { ...a, doc: { ...a.doc, uploaded: true, bytes: (req.body as Buffer).length } });
  res.json({ ok: true, bytes: (req.body as Buffer).length });
}));

// ───────── MCP (stateless streamable HTTP) ─────────
app.post("/mcp/:key", express.json({ limit: "10mb" }), async (req, res) => {
  const ws = (await db.find("workspaces", { slug: req.params.key }))[0];
  if (!ws) return void res.status(404).json({ jsonrpc: "2.0", error: { code: -32001, message: "unknown workspace key" }, id: null });
  const server = buildServer(db, ws.id);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => { transport.close(); server.close(); });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (e: any) {
    console.error(e);
    if (!res.headersSent) res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: null });
  }
});
app.all("/mcp/:key", (_req, res) => res.status(405).json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed (stateless server: use POST)" }, id: null }));

app.use(express.json({ limit: "5mb" }));

// ───────── auth ─────────
app.post("/api/login", route(async (req, res) => {
  const { workspace, password } = req.body ?? {};
  const w = await db.get("workspaces", String(workspace ?? ""));
  if (!w || !checkPw(String(password ?? ""), w.doc.passHash)) return void res.status(401).json({ error: "wrong workspace or password" });
  const exp = Math.floor(Date.now() / 1000) + 7 * 86400;
  res.setHeader("Set-Cookie", `hl=${w.id}.${exp}.${sig(`${w.id}.${exp}`)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${7 * 86400}${APP_ORIGIN().startsWith("https") ? "; Secure" : ""}`);
  res.json({ ok: true, workspace: w.id });
}));
app.post("/api/logout", (_req, res) => { res.setHeader("Set-Cookie", `hl=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${APP_ORIGIN().startsWith("https") ? "; Secure" : ""}`); res.json({ ok: true }); });
app.get("/api/me", (req, res) => { const ws = session(req); ws ? res.json({ workspace: ws }) : res.status(401).json({ error: "not logged in" }); });

// ───────── brand kit (per workspace) ─────────
app.get("/api/brand-kit", auth, route(async (req, res) => res.json({ brandKit: await H(req).getBrandKit() })));
app.put("/api/brand-kit", auth, route(async (req, res) => res.json(await H(req).saveBrandKit(req.body))));
app.put("/api/brand-kit/logo", auth, express.raw({ type: () => true, limit: "5mb" }), route(async (req, res) => {
  const ct = String(req.headers["content-type"] ?? "");
  if (!/^image\/(png|jpe?g|svg\+xml|webp)/.test(ct)) throw new UserError("logo must be a png, jpg, webp or svg image");
  const ext = ct.includes("svg") ? "svg" : ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
  const name = safeName(`logo-${H(req).ws}-${Date.now()}.${ext}`);
  saveLocal(name, req.body as Buffer);
  const url = `/media/${name}`;
  res.json(await H(req).saveBrandKit({ logoUrl: url }));
}));

// ───────── editor REST (same core as MCP) ─────────
app.get("/api/projects", auth, route(async (req, res) => res.json(await H(req).listProjects())));
app.get("/api/projects/:id", auth, route(async (req, res) => {
  const h = H(req), pid = String(req.params.id);
  const full: any = await h.getProject(pid, "full");
  res.json({ ...full, checkpoints: await h.checkpoints(pid), mcpUrl: `${APP_ORIGIN()}/mcp/${h.ws}` });
}));
// Read-only: fully resolved storyboard (assets embedded, tokens applied) for local renders (OpenMontage addon).
app.get("/api/projects/:id/storyboard.json", auth, route(async (req, res) => {
  const v = req.query.variant ? String(req.query.variant) : null;
  res.json({ storyboard: await H(req).resolved(String(req.params.id), v), origin: APP_ORIGIN() });
}));
app.put("/api/projects/:id/storyboard", auth, route(async (req, res) => res.json(await H(req).saveStoryboard(String(req.params.id), req.body.storyboard))));
app.post("/api/projects/:id/patch", auth, route(async (req, res) => res.json(await H(req).patch(String(req.params.id), req.body.ops, req.body.label ?? "edit"))));
app.post("/api/projects/:id/undo", auth, route(async (req, res) => res.json(await H(req).undo(String(req.params.id)))));
app.post("/api/projects/:id/publish", auth, route(async (req, res) => res.json(await H(req).publish(String(req.params.id), req.body.ctaUrl))));
app.get("/api/projects/:id/analytics", auth, route(async (req, res) => res.json(await H(req).analytics(String(req.params.id)))));
app.get("/api/projects/:id/variants.csv", route(async (req, res) => {
  const pid = String(req.params.id);
  if (!verify("csv:" + pid, String(req.query.t ?? ""))) return void res.status(403).send("invalid token");
  const rows = await db.find("variants", { projectId: pid });
  const links = await db.find("share_links", { projectId: pid });
  const esc = (s: any) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  res.type("text/csv").send(["first_name,company,role,customHook,shareUrl", ...rows.map((v) => {
    const l = links.find((x) => x.doc.variantId === v.id);
    return [v.doc.row.first_name, v.doc.row.company, v.doc.row.role, v.doc.row.customHook, l ? `${APP_ORIGIN()}/v/${l.slug}` : ""].map(esc).join(",");
  })].join("\n"));
}));

// ───────── public: preview + share + beacons ─────────
const publicPayload = async (pid: string, ws: string, variantId?: string | null) => {
  const h = new Hookline(db, ws);
  const p = await h.project(pid);
  return { name: p.name, storyboard: await h.resolved(pid, variantId), cta: p.brief.cta };
};
app.get("/api/preview/:id", route(async (req, res) => {
  const pid = String(req.params.id);
  if (!verify("preview:" + pid, String(req.query.t ?? ""))) return void res.status(403).json({ error: "invalid preview token" });
  const r = await db.get("projects", pid);
  if (!r) return void res.status(404).json({ error: "not found" });
  res.json(await publicPayload(pid, r.ws!));
}));
const loadShare = async (slug: string) => {
  const l = await db.get("share_links", slug);
  if (!l) return null;
  const pr = await db.get("projects", l.projectId!);
  return pr ? { l, ws: pr.ws! } : null;
};
app.get("/api/share/:slug", route(async (req, res) => {
  const s = await loadShare(String(req.params.slug));
  if (!s) return void res.status(404).json({ error: "link not found" });
  res.json({ ...(await publicPayload(s.l.projectId!, s.ws, s.l.doc.variantId)), slug: s.l.slug });
}));
app.post("/api/share/:slug/event", route(async (req, res) => {
  const s = await loadShare(String(req.params.slug));
  if (!s) return void res.status(404).json({ error: "link not found" });
  const { type, pct, viewer } = req.body ?? {};
  if (!["view", "progress", "cta"].includes(type)) return void res.status(400).json({ error: "bad type" });
  await db.put("events", { id: `e${Date.now()}${Math.random().toString(36).slice(2, 6)}`, slug: s.l.slug, projectId: s.l.projectId, ws: s.ws, doc: { type, pct: Math.max(0, Math.min(1, Number(pct) || 0)), viewer: String(viewer ?? "anon").slice(0, 40) } });
  res.json({ ok: true });
}));
const xml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;
function thumbSvg(sb: any, forName?: string) {
  const t = resolveTheme(sb);
  const up = t.headCase === "uppercase";
  const raw = String(sb.scenes[0].text ?? "");
  const toks = raw.split(/(\*[^*]+\*)/).flatMap((p) => (p.startsWith("*") && p.endsWith("*") && p.length > 2 ? p.slice(1, -1).split(/\s+/).filter(Boolean).map((w) => ({ w, e: true })) : p.split(/\s+/).filter(Boolean).map((w) => ({ w, e: false }))));
  const maxCh = up ? 17 : 21;
  const lines: { w: string; e: boolean }[][] = []; let cur: { w: string; e: boolean }[] = [], len = 0;
  for (const k of toks) { if (len && len + 1 + k.w.length > maxCh) { lines.push(cur); cur = []; len = 0; } cur.push(k); len += (len ? 1 : 0) + k.w.length; }
  if (cur.length) lines.push(cur);
  const L = lines.slice(0, 5);
  const fs = up ? (L.length > 4 ? 38 : L.length > 3 ? 46 : 56) : (L.length > 4 ? 30 : L.length > 3 ? 36 : 42);
  const lh = fs * 1.08, y0 = 200 - (L.length * lh) / 2 + fs * 0.85;
  const family = up ? "Impact, Anton, 'Arial Narrow Bold', sans-serif" : t.fontHead === "Playfair Display" ? "Georgia, 'Times New Roman', serif" : "'Segoe UI', Helvetica, Arial, sans-serif";
  const text = L.map((ln, i) => `<text x="44" y="${(y0 + i * lh).toFixed(1)}" font-family="${family}" font-size="${fs}" font-weight="${up ? 400 : 800}" fill="${t.fg}">${ln.map((k, j) => `<tspan fill="${k.e ? t.accent : t.fg}">${xml(up ? k.w.toUpperCase() : k.w)}${j < ln.length - 1 ? " " : ""}</tspan>`).join("")}</text>`).join("");
  const dur = sb.scenes.reduce((a: number, x: any) => a + x.durationSec, 0);
  const ink = t.dark ? t.fg : t.fg;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360" role="img" aria-label="${xml(raw.replace(/\*/g, ""))} (video)">
<defs>
<radialGradient id="g1" cx="0.2" cy="0.1" r="0.8"><stop offset="0" stop-color="${t.accent}" stop-opacity="0.35"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>
<radialGradient id="g2" cx="0.9" cy="1" r="0.7"><stop offset="0" stop-color="${t.accent2}" stop-opacity="0.35"/><stop offset="1" stop-color="${t.accent2}" stop-opacity="0"/></radialGradient>
<linearGradient id="ph" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg2}"/><stop offset="1" stop-color="${t.bg}"/></linearGradient>
<filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity="0.35"/></filter>
<clipPath id="r"><rect width="640" height="360" rx="22"/></clipPath>
</defs>
<g clip-path="url(#r)">
<rect width="640" height="360" fill="${t.bg}"/><rect width="640" height="360" fill="url(#g1)"/><rect width="640" height="360" fill="url(#g2)"/>
<rect width="640" height="8" fill="${t.accent}"/>
<g transform="translate(44 34)"><rect width="${forName ? 232 : 152}" height="30" rx="15" fill="${t.accent}"/><path d="M16 8 L16 22 L28 15 Z" fill="${t.onAccent}"/><text x="38" y="21" font-family="'Segoe UI', Arial, sans-serif" font-size="13" font-weight="800" letter-spacing="1.2" fill="${t.onAccent}">${forName ? "A VIDEO FOR " + xml(forName.toUpperCase().slice(0, 14)) : "WATCH THIS"}</text></g>
${text}
<text x="44" y="334" font-family="'Segoe UI', Arial, sans-serif" font-size="13" font-weight="700" fill="${t.muted}">${mmss(dur)} · Made with Hookline</text>
<g transform="translate(446 38)" filter="url(#sh)"><rect width="150" height="284" rx="26" fill="url(#ph)" stroke="${t.fg}" stroke-opacity="0.22" stroke-width="2"/>
<rect x="18" y="26" width="114" height="8" rx="4" fill="${t.fg}" fill-opacity="0.18"/><rect x="18" y="26" width="42" height="8" rx="4" fill="${t.accent}"/>
<rect x="18" y="58" width="96" height="14" rx="4" fill="${t.fg}" fill-opacity="0.9"/><rect x="18" y="80" width="70" height="14" rx="4" fill="${t.accent}"/><rect x="18" y="102" width="82" height="14" rx="4" fill="${t.fg}" fill-opacity="0.9"/>
<circle cx="75" cy="190" r="34" fill="${t.accent}"/><path d="M66 172 L66 208 L96 190 Z" fill="${t.onAccent}"/>
<rect x="18" y="248" width="114" height="18" rx="9" fill="${t.fg}" fill-opacity="0.16"/><rect x="38" y="253" width="74" height="8" rx="4" fill="${t.fg}" fill-opacity="0.6"/></g>
</g></svg>`;
}
app.get("/thumb/:slug.svg", route(async (req, res) => {
  const s = await loadShare(String(req.params.slug));
  if (!s) return void res.status(404).end();
  const pl = await publicPayload(s.l.projectId!, s.ws, s.l.doc.variantId);
  const row = s.l.doc.variantId ? (await db.get("variants", s.l.doc.variantId))?.doc.row : null;
  res.setHeader("Cache-Control", "public, max-age=300");
  res.type("image/svg+xml").send(thumbSvg(pl.storyboard, row?.first_name));
}));

// ───────── static web, /about ─────────
const web = resolve(root, "web/dist");
app.get("/about", (_req, res) => {
  const f = resolve(root, "docs/explainer.html");
  existsSync(f) ? res.sendFile(f) : res.type("html").send("<!doctype html><title>About Hookline</title><body style='font-family:system-ui;max-width:40rem;margin:4rem auto'><h1>Hookline</h1><p>Your Claude writes the pitch. Hookline turns it into a scroll-stopping vertical video, keeps it live, and tells you who watched.</p><p>The full explainer is coming here.</p>");
});
app.use(express.static(web, { index: false }));
app.get(/^\/(?!api|mcp|media|thumb).*/, (_req, res) => {
  const f = resolve(web, "index.html");
  existsSync(f) ? res.sendFile(f) : res.status(503).type("text").send("web app not built: npm run build -w @hookline/web");
});

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => console.log(`hookline on :${port}  driver=${DRIVER}  mcp=${APP_ORIGIN()}/mcp/demo`));
void sign; void fmtIssues;
