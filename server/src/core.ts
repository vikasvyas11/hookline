// Domain logic shared by MCP tools and REST. No AI anywhere in here.
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import jsonpatch from "fast-json-patch";
import { z } from "zod";
import { Asset as AssetSchema, BrandKit, Brief, FORMAT_DURATION, Script, Storyboard, THEMES, type StoryboardInput } from "@hookline/schema";
import type { Db } from "./db.js";
import { BRIEF_QUESTIONS } from "./playbook.js";
import { APP_ORIGIN, createUpload, sign, verify } from "./storage.js";

export class UserError extends Error {
  constructor(msg: string, public details?: unknown) { super(msg); }
}

export const id = (n = 6) => randomBytes(n).toString("base64url").replace(/[-_]/g, "x").slice(0, n * 4 / 3 | 0 || n);
export const slugId = () => randomBytes(6).toString("base64url").replace(/[-_]/g, "x").toLowerCase().slice(0, 8);

export const STAGES = ["brief", "script", "scene_plan", "assets", "edit", "compose", "published"] as const;

export const hashPw = (pw: string) => {
  const salt = randomBytes(8).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 32).toString("hex")}`;
};
export const checkPw = (pw: string, stored: string) => {
  const [salt, h] = stored.split(":");
  const got = scryptSync(pw, salt, 32);
  const want = Buffer.from(h, "hex");
  return got.length === want.length && timingSafeEqual(got, want);
};

export const fmtIssues = (e: z.ZodError) =>
  e.issues.map((i) => `${i.path.join("/") || "(root)"}: ${i.message}`);

const words = (s?: string) => (s ?? "").replace(/\*/g, "").split(/\s+/).filter(Boolean).length;

// ───────── validation ─────────
export function validateStoryboard(sb: Storyboard, assetIds: Set<string>): string[] {
  const errs: string[] = [];
  const [lo, hi] = FORMAT_DURATION[sb.format];
  const total = sb.scenes.reduce((a, s) => a + s.durationSec, 0);
  if (total < lo || total > hi) errs.push(`total duration ${total.toFixed(1)}s is outside the ${sb.format} preset ${lo}-${hi}s (adjust scene durationSec)`);
  const first = sb.scenes[0];
  if (first.durationSec > 3) errs.push(`scenes/0: hook must be <= 3s (is ${first.durationSec}s)`);
  if (!first.text || first.type === "talking_head" && !first.text) errs.push("scenes/0: first scene needs on-screen text (visible by 0.5s)");
  if (first.text && words(first.text) > 9) errs.push(`scenes/0: hook text is ${words(first.text)} words, max 9`);
  const maxScene = sb.format === "outbound" ? 6 : 12;
  sb.scenes.forEach((s, i) => {
    const longOk = s.type === "talking_head" || s.type === "screenshot_zoom";
    const lim = longOk && sb.format === "outbound" ? 8 : longOk && sb.format === "founder_pitch" ? 25 : maxScene;
    if (i > 0 && s.durationSec > lim) errs.push(`scenes/${i} (${s.id}): ${s.durationSec}s exceeds max ${lim}s for ${sb.format}; split it or add a cut`);
    if (s.type === "talking_head" && !s.media) errs.push(`scenes/${i} (${s.id}): talking_head needs media {assetId}`);
    if (s.compare) for (const k of ["beforeAssetId", "afterAssetId"] as const) if (s.compare[k] && !assetIds.has(s.compare[k]!)) errs.push(`scenes/${i} (${s.id}): compare.${k} '${s.compare[k]}' is not a registered asset`);
    if (s.media && !assetIds.has(s.media.assetId)) errs.push(`scenes/${i} (${s.id}): media.assetId '${s.media.assetId}' is not a registered asset (call get_upload_url + register_asset first)`);
    if (s.type === "screenshot_zoom" && !s.media) errs.push(`scenes/${i} (${s.id}): screenshot_zoom needs media {assetId} pointing at a screenshot/logo image asset`);
    if (s.type === "logo_wall" && !(s.logos?.length)) errs.push(`scenes/${i} (${s.id}): logo_wall needs logos [{name, assetId?}] (1-9)`);
    s.logos?.forEach((l) => { if (l.assetId && !assetIds.has(l.assetId)) errs.push(`scenes/${i} (${s.id}): logo asset '${l.assetId}' is not a registered asset`); });
    if (s.type === "before_after" && !s.compare) errs.push(`scenes/${i} (${s.id}): before_after needs compare {beforeText, afterText, beforeLabel?, afterLabel?}`);
    if (s.type === "title" && !s.text) errs.push(`scenes/${i} (${s.id}): title needs text (the section name) and section {number, timer}`);
    if (s.type === "title" && !s.section) errs.push(`scenes/${i} (${s.id}): title needs section {number, timer}`);
    if (s.type === "quote" && !s.text) errs.push(`scenes/${i} (${s.id}): quote needs text (the quote) and subtext ("Name, Role")`);
    if (s.type === "quote" && s.text && words(s.text) > 30) errs.push(`scenes/${i} (${s.id}): quote is ${words(s.text)} words, keep it <= 30`);
    if (s.type === "stat" && !s.stat) errs.push(`scenes/${i} (${s.id}): stat scene needs stat {value,label}`);
    if (s.type === "bullets" && !(s.items?.length)) errs.push(`scenes/${i} (${s.id}): bullets scene needs items (1-3)`);
    if (s.type === "talking_head" && s.text) {
      for (const sent of s.text.split(/(?<=[.!?])\s+/)) if (words(sent) > 24) errs.push(`scenes/${i} (${s.id}): a spoken sentence has ${words(sent)} words; captions work best with <= 24 (<= 6 words per caption line is applied automatically)`);
    }
  });
  const ids = sb.scenes.map((s) => s.id);
  if (new Set(ids).size !== ids.length) errs.push("scene ids must be unique");
  const cta = sb.scenes.find((s) => s.type === "cta");
  if (sb.music?.assetId && !assetIds.has(sb.music.assetId)) errs.push(`music.assetId '${sb.music.assetId}' is not a registered asset`);
  if (!cta) errs.push("a cta scene is required (type 'cta' with cta {label,url})");
  else if (!cta.cta?.label || !cta.cta?.url) errs.push(`cta scene ${cta.id}: needs cta {label,url}`);
  else if (sb.scenes[sb.scenes.length - 1].type !== "cta") errs.push("the cta scene should be the last scene");
  return errs;
}

export function validateScript(sc: Script): string[] {
  const errs: string[] = [];
  const ids = sc.hooks.map((h) => h.id);
  if (!ids.includes(sc.chosenHook)) errs.push(`chosenHook '${sc.chosenHook}' must be one of hook ids: ${ids.join(", ")}`);
  if (new Set(sc.hooks.map((h) => h.pattern)).size < 2) errs.push("the 3 hook variants should use different patterns (name_drop, stat_shock, contrarian, ...)");
  sc.hooks.forEach((h, i) => { if (words(h.text) > 9) errs.push(`hooks/${i}: text is ${words(h.text)} words, max 9`); });
  sc.sections.forEach((s, i) => {
    const dur = s.endSec - s.startSec;
    if (dur <= 0) errs.push(`sections/${i} (${s.id}): endSec must be > startSec`);
    else if (words(s.vo) > dur * 3.3) errs.push(`sections/${i} (${s.id}): ${words(s.vo)} words cannot be spoken in ${dur.toFixed(1)}s (~2.5 words/s, max ${Math.floor(dur * 3.3)})`);
  });
  return errs;
}

// ───────── tokens ─────────
export type Row = { first_name?: string; company?: string; role?: string; logoUrl?: string; customHook?: string };
export function applyTokens<T>(v: T, vars: Record<string, string>): T {
  if (typeof v === "string") return v.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => vars[k] ?? m) as T;
  if (Array.isArray(v)) return v.map((x) => applyTokens(x, vars)) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, applyTokens(x, vars)])) as T;
  return v;
}

/** Brief defaults taken from a workspace brand kit (explicit start_project fields always win). */
export function brandKitBrief(kit?: any) {
  if (!kit) return {};
  const o: Record<string, unknown> = {};
  if (kit.defaultCta) o.cta = kit.defaultCta;
  if (kit.defaultVoice) o.voice = kit.defaultVoice;
  if (kit.useBrandTheme !== false) o.theme = "brand";
  return o;
}

/** brand / prospectLogo are derived at read time (brand kit, personalize row); never persist them in the project. */
const stripDerived = <T extends object>(sb: T): T => { const c: any = { ...sb }; delete c.brand; delete c.prospectLogo; return c; };

const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export class Hookline {
  constructor(public db: Db, public ws: string) {}

  // ── workspace / projects
  async project(pid: string) {
    const r = await this.db.get("projects", pid);
    if (!r || r.ws !== this.ws) throw new UserError(`project '${pid}' not found in this workspace`);
    return r.doc as ProjectDoc;
  }
  async listProjects() {
    const rows = await this.db.find("projects", { ws: this.ws }, { order: "desc" });
    return rows.map((r) => ({ id: r.id, ...(r.doc as ProjectDoc) })).map((p) => ({ id: p.id, name: p.name, stage: p.stage, format: p.brief?.format, updatedAt: p.updatedAt, published: !!p.published }));
  }
  private async save(pid: string, p: ProjectDoc, label: string, checkpoint = true) {
    p.updatedAt = Date.now();
    await this.db.put("projects", { id: pid, ws: this.ws, doc: p });
    if (checkpoint) await this.db.put("checkpoints", { id: `${pid}-${Date.now()}-${id(3)}`, projectId: pid, ws: this.ws, doc: { stage: p.stage, label, snapshot: { brief: p.brief, script: p.script ?? null, storyboard: p.storyboard ?? null }, at: Date.now() } });
  }
  urls(pid: string) {
    return {
      editorUrl: `${APP_ORIGIN()}/p/${pid}`,
      previewUrl: `${APP_ORIGIN()}/preview/${pid}?t=${sign("preview:" + pid, 7 * 86400)}`,
    };
  }

  // ── brand kit (stored on the workspace doc)
  async getBrandKit() {
    const w = await this.db.get("workspaces", this.ws);
    return (w?.doc.brandKit ?? null) as BrandKit | null;
  }
  async saveBrandKit(input: unknown) {
    const w = await this.db.get("workspaces", this.ws);
    if (!w) throw new UserError("workspace not found");
    const v = BrandKit.safeParse({ ...(w.doc.brandKit ?? {}), ...(input as object) });
    if (!v.success) throw new UserError("brand kit failed validation", fmtIssues(v.error));
    await this.db.put("workspaces", { ...w, doc: { ...w.doc, brandKit: v.data } });
    return { ok: true, brandKit: v.data, next: "start_project({ useBrandKit: true, ... }) now pre-fills the CTA, voice and the 'brand' theme." };
  }
  /** Adds the workspace brand kit to a storyboard when it uses the 'brand' theme (never persisted in the project). */
  private async withBrand<T extends { theme?: string }>(sb: T): Promise<T> {
    if (sb.theme !== "brand") return sb;
    const kit = await this.getBrandKit();
    if (!kit) return sb;
    const abs = (u?: string) => (u && u.startsWith("/") ? APP_ORIGIN() + u : u);
    return { ...sb, brand: { name: kit.name, primary: kit.primary, secondary: kit.secondary, background: kit.background, text: kit.text, fontHead: kit.fontHead, fontBody: kit.fontBody, logoUrl: abs(kit.logoUrl), signoff: kit.signoff } };
  }

  // ── tools
  async startProject(input: Record<string, any>) {
    const wsDoc = (await this.db.get("workspaces", this.ws))!.doc;
    let merged: any = { ...(input.useBrandKit ? brandKitBrief(wsDoc.brandKit) : {}), ...input };
    delete merged.useBrandKit; delete merged.projectId; delete merged.name;
    if (typeof merged.cta === "string") merged.cta = { label: "Learn more", url: merged.cta };
    const parsed = Brief.safeParse(merged);
    if (!parsed.success) {
      const bad = new Set(parsed.error.issues.map((i) => String(i.path[0])));
      const questions = BRIEF_QUESTIONS.filter((q) => bad.has(q.id) || (q.id === "cta" && bad.has("cta")));
      return {
        status: "needs_answers" as const,
        message: "The brief is incomplete. Ask the user these questions (at most 3 short groups), then call start_project again with ALL fields.",
        needs_answers: questions.length ? questions : BRIEF_QUESTIONS.filter((q) => q.required),
        issues: fmtIssues(parsed.error),
        received: merged,
      };
    }
    const brief = parsed.data;
    const [lo, hi] = FORMAT_DURATION[brief.format];
    const pid = input.projectId ?? "p" + slugId();
    let p: ProjectDoc | null = null;
    if (input.projectId) { const ex = await this.db.get("projects", input.projectId); if (ex) { if (ex.ws !== this.ws) throw new UserError("project not found in this workspace"); p = ex.doc as ProjectDoc; } }
    p = { ...(p ?? {}), name: input.name ?? p?.name ?? `${brief.prospect?.company ?? brief.audience} - ${brief.format}`, stage: "brief", brief, createdAt: p?.createdAt ?? Date.now(), updatedAt: Date.now(), approved: p?.approved ?? [] } as ProjectDoc;
    await this.save(pid, p, "brief");
    return {
      status: "created" as const, projectId: pid, ...this.urls(pid), stage: "brief",
      target_duration_sec: [lo, hi],
      next: "Call get_upload_url for the user's footage (if any), then save_script with 3 hook variants.",
    };
  }

  async getUploadUrl(a: { projectId: string; kind: string; filename: string; contentType: string }) {
    await this.project(a.projectId);
    const aid = "a" + slugId();
    const t = await createUpload(aid, a.filename, a.contentType);
    await this.db.put("assets", { id: aid, projectId: a.projectId, ws: this.ws, doc: { id: aid, kind: a.kind, url: t.publicUrl.startsWith(APP_ORIGIN()) ? t.publicUrl.slice(APP_ORIGIN().length) : t.publicUrl, filename: a.filename, contentType: a.contentType, focusX: 0.5, focusY: 0.35, uploaded: false } });
    return { assetId: aid, uploadUrl: t.uploadUrl, publicUrl: t.publicUrl, expiresInSec: 900, curlExample: `curl -X PUT -H "Content-Type: ${a.contentType}" --data-binary @"${a.filename}" "${t.uploadUrl}"`, ...this.urls(a.projectId) };
  }

  async registerAsset(a: { projectId: string; assetId: string; meta: any }) {
    await this.project(a.projectId);
    const r = await this.db.get("assets", a.assetId);
    if (!r || r.projectId !== a.projectId) throw new UserError(`asset '${a.assetId}' not found in project ${a.projectId}; call get_upload_url first`);
    const doc = { ...r.doc, ...a.meta, uploaded: true };
    const v = AssetSchema.safeParse(doc);
    if (!v.success) throw new UserError("invalid asset meta", fmtIssues(v.error));
    await this.db.put("assets", { ...r, doc: { ...doc, ...v.data } });
    return { asset: { ...doc, transcriptWords: doc.transcriptWords ? `${doc.transcriptWords.length} words` : undefined }, ...this.urls(a.projectId) };
  }

  async assets(pid: string) {
    return (await this.db.find("assets", { projectId: pid })).map((r) => ({ ...r.doc, url: String(r.doc.url).startsWith("/") ? APP_ORIGIN() + r.doc.url : r.doc.url }));
  }

  async saveScript(pid: string, script: unknown) {
    const p = await this.project(pid);
    const v = Script.safeParse(script);
    if (!v.success) throw new UserError("script failed validation", fmtIssues(v.error));
    const errs = validateScript(v.data);
    if (errs.length) throw new UserError("script failed validation", errs);
    p.script = v.data; p.stage = "script";
    await this.save(pid, p, "script saved");
    return { ok: true, stage: "script", checkpoint: "script saved", next: "Show the 3 hook variants to the user, then save_storyboard.", ...this.urls(pid) };
  }

  async saveStoryboard(pid: string, storyboard: unknown) {
    const p = await this.project(pid);
    const assets = await this.assets(pid);
    const v = Storyboard.safeParse({ ...(storyboard as object), assets });
    if (!v.success) throw new UserError("storyboard failed validation", fmtIssues(v.error));
    const errs = validateStoryboard(v.data, new Set(assets.map((a: any) => a.id)));
    if (errs.length) throw new UserError("storyboard failed validation", errs);
    p.storyboard = stripDerived(v.data) as unknown as StoryboardInput;
    p.stage = p.stage === "edit" || p.stage === "compose" || p.stage === "published" ? p.stage : "scene_plan";
    await this.save(pid, p, "storyboard saved");
    return { ok: true, stage: p.stage, totalSec: v.data.scenes.reduce((a, s) => a + s.durationSec, 0), scenes: v.data.scenes.length, ...this.urls(pid) };
  }

  async patch(pid: string, ops: any[], label = "patch") {
    const p = await this.project(pid);
    const doc = { brief: p.brief, script: p.script ?? null, storyboard: p.storyboard ?? null };
    let next: any;
    try {
      const err = jsonpatch.validate(ops, doc);
      if (err) throw new UserError(`patch op ${err.index} (${ops[err.index ?? 0]?.op} ${ops[err.index ?? 0]?.path}) failed: ${err.name}. Paths are rooted at {brief, script, storyboard}, e.g. /storyboard/scenes/0/text; the path or index does not exist.`);
      next = jsonpatch.applyPatch(structuredClone(doc), ops, true).newDocument;
    } catch (e: any) {
      if (e instanceof UserError) throw e;
      throw new UserError(`patch failed: ${e.message ?? e}. Paths are rooted at {brief, script, storyboard}, e.g. /storyboard/scenes/0/text`);
    }
    const b = Brief.safeParse(next.brief);
    if (!b.success) throw new UserError("patch produces an invalid brief", fmtIssues(b.error));
    next.brief = b.data;
    if (next.script) {
      const s = Script.safeParse(next.script);
      if (!s.success) throw new UserError("patch produces an invalid script", fmtIssues(s.error));
      const e = validateScript(s.data);
      if (e.length) throw new UserError("patch produces an invalid script", e);
      next.script = s.data;
    }
    if (next.storyboard) {
      const assets = await this.assets(pid);
      const s = Storyboard.safeParse({ ...next.storyboard, assets });
      if (!s.success) throw new UserError("patch produces an invalid storyboard", fmtIssues(s.error));
      const e = validateStoryboard(s.data, new Set(assets.map((a: any) => a.id)));
      if (e.length) throw new UserError("patch produces an invalid storyboard", e);
      next.storyboard = stripDerived(s.data);
    }
    p.brief = next.brief; p.script = next.script ?? undefined; p.storyboard = next.storyboard ?? undefined;
    if (p.storyboard && p.stage !== "published") p.stage = "edit";
    await this.save(pid, p, label);
    return { ok: true, applied: ops.length, stage: p.stage, ...this.urls(pid) };
  }

  async undo(pid: string) {
    const p = await this.project(pid);
    const cps = await this.db.find("checkpoints", { projectId: pid }, { order: "desc" });
    if (cps.length < 2) throw new UserError("nothing to undo");
    await this.db.delete("checkpoints", cps[0].id);
    const snap = cps[1].doc.snapshot;
    p.brief = snap.brief; p.script = snap.script ?? undefined; p.storyboard = snap.storyboard ?? undefined;
    p.updatedAt = Date.now();
    await this.db.put("projects", { id: pid, ws: this.ws, doc: p });
    return { ok: true, restored: cps[1].doc.label, remaining: cps.length - 1 };
  }

  async checkpoints(pid: string) {
    await this.project(pid);
    return (await this.db.find("checkpoints", { projectId: pid }, { order: "desc" })).map((c) => ({ id: c.id, label: c.doc.label, at: c.doc.at }));
  }

  async approveStage(pid: string, stage: string) {
    const p = await this.project(pid);
    if (!STAGES.includes(stage as any)) throw new UserError(`unknown stage '${stage}'`);
    p.approved = [...new Set([...(p.approved ?? []), stage])];
    await this.save(pid, p, `approved ${stage}`, false);
    return { ok: true, approved: p.approved };
  }

  async resolved(pid: string, variantId?: string | null) {
    const p = await this.project(pid);
    if (!p.storyboard) throw new UserError("project has no storyboard yet; call save_storyboard");
    const assets = await this.assets(pid);
    let sb: any = { ...p.storyboard, assets };
    const prospect = p.brief.prospect ?? {};
    const vars: Record<string, string> = { first_name: (prospect.name ?? "").split(" ")[0] || "there", company: prospect.company ?? "your team", role: prospect.role ?? "" };
    if (variantId) {
      const v = await this.db.get("variants", variantId);
      if (v) {
        const row: Row = v.doc.row;
        Object.assign(vars, Object.fromEntries(Object.entries(row).filter(([, x]) => typeof x === "string" && x) as [string, string][]));
        if (row.customHook) sb = { ...sb, scenes: sb.scenes.map((s: any, i: number) => (i === 0 ? { ...s, text: row.customHook } : s)) };
        if (row.logoUrl) sb = { ...sb, prospectLogo: row.logoUrl };
      }
    }
    return Storyboard.parse(applyTokens(await this.withBrand(sb), vars));
  }

  async getProject(pid: string, view: "summary" | "full" = "summary") {
    const p = await this.project(pid);
    const assets = await this.assets(pid);
    const links = await this.db.find("share_links", { projectId: pid });
    const base: any = {
      projectId: pid, name: p.name, stage: p.stage, approved: p.approved ?? [], brief: p.brief, ...this.urls(pid),
      assets: assets.map((a: any) => ({ id: a.id, kind: a.kind, filename: a.filename, uploaded: a.uploaded, durationSec: a.durationSec, url: a.url })),
      shareLinks: links.map((l) => `${APP_ORIGIN()}/v/${l.slug}`),
    };
    if (view === "full") return { ...base, script: p.script ?? null, storyboard: p.storyboard ? await this.withBrand({ ...p.storyboard, assets }) : null };
    return {
      ...base,
      hooks: p.script?.hooks?.map((h) => `${h.id} [${h.pattern}]: ${h.text}`) ?? null, chosenHook: p.script?.chosenHook,
      scenes: p.storyboard?.scenes.map((s: any) => ({ id: s.id, type: s.type, durationSec: s.durationSec, text: s.text, subtext: s.subtext, items: s.items, stat: s.stat, cta: s.cta, layout: s.media?.layout, logos: s.logos?.map((l: any) => l.name), compare: s.compare, section: s.section, highlight: s.highlight, sfx: s.sfx !== "none" ? s.sfx : undefined })) ?? null,
      theme: p.storyboard?.theme, captions: p.storyboard?.captions?.style, aspect: p.storyboard?.aspect, music: p.storyboard?.music,
    };
  }

  async personalize(pid: string, rows: Row[]) {
    const p = await this.project(pid);
    if (!p.storyboard) throw new UserError("save_storyboard first");
    if (rows.length > 200) throw new UserError("max 200 rows");
    const out: { row: Row; variantId: string; shareUrl: string; slug: string }[] = [];
    for (const row of rows) {
      const vid = "v" + slugId(), slug = slugId();
      await this.db.put("variants", { id: vid, projectId: pid, ws: this.ws, doc: { row } });
      await this.db.put("share_links", { id: slug, slug, projectId: pid, ws: this.ws, doc: { variantId: vid, label: row.first_name ?? slug } });
      out.push({ row, variantId: vid, slug, shareUrl: `${APP_ORIGIN()}/v/${slug}` });
    }
    return { variants: out.map(({ row, variantId, shareUrl }) => ({ row, variantId, shareUrl })), csvUrl: `${APP_ORIGIN()}/api/projects/${pid}/variants.csv?t=${sign("csv:" + pid, 3600)}`, ...this.urls(pid) };
  }

  async publish(pid: string, ctaUrl: string, variantIds?: string[]) {
    const p = await this.project(pid);
    if (!p.storyboard) throw new UserError("save_storyboard first");
    const sb: any = p.storyboard;
    sb.scenes = sb.scenes.map((s: any) => (s.type === "cta" ? { ...s, cta: { label: s.cta?.label ?? "Learn more", url: ctaUrl } } : s));
    p.brief = { ...p.brief, cta: { ...p.brief.cta, url: ctaUrl } };
    p.storyboard = sb; p.published = true; p.stage = "published";
    await this.save(pid, p, "published");
    let links = await this.db.find("share_links", { projectId: pid });
    let base = links.find((l) => !l.doc.variantId);
    if (!base) {
      const slug = slugId();
      await this.db.put("share_links", { id: slug, slug, projectId: pid, ws: this.ws, doc: { label: "main" } });
      base = { id: slug, slug, doc: {} } as any;
    }
    const shareUrl = `${APP_ORIGIN()}/v/${base!.slug}`;
    const thumbnailUrl = `${APP_ORIGIN()}/thumb/${base!.slug}.svg`;
    const resolved = await this.resolved(pid);
    const hook = (resolved.scenes[0].text ?? "").replace(/\*/g, "");
    const secs = Math.round(resolved.scenes.reduce((a, x) => a + x.durationSec, 0));
    const len = secs >= 90 ? `${Math.round(secs / 60)}-minute` : `${secs}-second`;
    const perVariant = variantIds?.length ? links.filter((l) => variantIds.includes(l.doc.variantId)).map((l) => `${APP_ORIGIN()}/v/${l.slug}`) : undefined;
    return {
      shareUrl, thumbnailUrl, variantUrls: perVariant,
      emailHtmlSnippet: `<a href="${shareUrl}" style="text-decoration:none"><img src="${thumbnailUrl}" alt="${esc(hook)} (play video)" width="480" style="display:block;border:0;border-radius:12px;max-width:100%;height:auto"></a><p style="margin:8px 0 0;font:14px/1.4 Arial,sans-serif"><a href="${shareUrl}">Watch the ${len} video</a></p>`,
      emailPlainText: `${hook}
Watch the ${len} video: ${shareUrl}`,
      emailNote: "Some email clients block SVG images: if the thumbnail does not show, paste the plain-text line instead (or use the link as the button).",
      linkedinDm: `${hook} I recorded a ${len} video for you: ${shareUrl}`,
      ...this.urls(pid),
    };
  }

  async analytics(pid?: string) {
    const projects = pid ? [pid] : (await this.db.find("projects", { ws: this.ws })).map((r) => r.id);
    const out: any[] = [];
    for (const projectId of projects) {
      const p = await this.project(projectId);
      for (const l of await this.db.find("share_links", { projectId })) {
        const ev = await this.db.find("events", { slug: l.slug ?? undefined });
        const views = ev.filter((e) => e.doc.type === "view");
        const maxPct = new Map<string, number>();
        for (const e of ev.filter((e) => e.doc.type === "progress")) maxPct.set(e.doc.viewer, Math.max(maxPct.get(e.doc.viewer) ?? 0, e.doc.pct));
        const pcts = views.map((v) => maxPct.get(v.doc.viewer) ?? 0);
        out.push({
          project: p.name, projectId, link: `${APP_ORIGIN()}/v/${l.slug}`, label: l.doc.label, views: views.length,
          avgWatchPct: pcts.length ? Math.round((pcts.reduce((a, b) => a + b, 0) / pcts.length) * 100) : 0,
          completionRate: pcts.length ? Math.round((pcts.filter((x) => x >= 0.9).length / pcts.length) * 100) : 0,
          uniqueViewers: new Set(views.map((v) => v.doc.viewer)).size,
          ctaClicks: ev.filter((e) => e.doc.type === "cta").length,
          ctaClickRate: views.length ? Math.round((ev.filter((e) => e.doc.type === "cta").length / views.length) * 100) : 0,
          lastViewed: views.length ? new Date(Math.max(...views.map((v) => v.createdAt ?? 0))).toISOString() : null,
        });
      }
    }
    return { links: out };
  }

  async setTheme(pid: string, theme: keyof typeof THEMES) { return this.patch(pid, [{ op: "replace", path: "/storyboard/theme", value: theme }], `theme ${theme}`); }
}

export type ProjectDoc = {
  name: string; stage: (typeof STAGES)[number]; brief: Brief; script?: Script; storyboard?: StoryboardInput;
  createdAt: number; updatedAt: number; approved?: string[]; published?: boolean;
};

export { verify };
