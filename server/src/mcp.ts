import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { RESOURCE_MIME_TYPE, registerAppResource, registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { Hookline, UserError } from "./core.js";
import { INSTRUCTIONS, playbook } from "./playbook.js";
import { APP_ORIGIN } from "./storage.js";
import type { Db } from "./db.js";

export const UI_URI = "ui://hookline/studio.html";
const here = dirname(fileURLToPath(import.meta.url));
const appHtml = () => {
  const f = resolve(here, "../../mcp-app/dist/mcp-app.html");
  return existsSync(f) ? readFileSync(f, "utf8") : "<!doctype html><body>MCP App not built. Run: npm run build -w @hookline/mcp-app</body>";
};

const Format = z.enum(["outbound", "intro", "explainer", "founder_pitch"]);
const Op = z.object({ op: z.enum(["add", "remove", "replace", "move", "copy", "test"]), path: z.string(), value: z.any().optional(), from: z.string().optional() });
const RowS = z.object({ first_name: z.string(), company: z.string(), role: z.string().optional(), logoUrl: z.string().optional(), customHook: z.string().optional() });

const ok = (data: any, meta?: any) => ({ content: [{ type: "text" as const, text: JSON.stringify(data) }], structuredContent: undefined, ...(meta ? { _meta: meta } : {}) });
const fail = (e: any) => {
  const body = e instanceof UserError ? { error: e.message, details: e.details, hint: "Fix the listed problems and call the tool again." } : { error: String(e?.message ?? e) };
  return { isError: true, content: [{ type: "text" as const, text: JSON.stringify(body) }] };
};
const wrap = <A,>(fn: (a: A) => Promise<any>) => async (a: A) => { try { return await fn(a); } catch (e) { return fail(e); } };

export function buildServer(db: Db, ws: string) {
  const hl = new Hookline(db, ws);
  const server = new McpServer({ name: "hookline", version: "0.1.0" }, { instructions: INSTRUCTIONS });
  const ui = { ui: { resourceUri: UI_URI } };
  const withView = async (pid: string, data: any) => {
    let storyboard = null;
    try { storyboard = await hl.resolved(pid); } catch { /* no storyboard yet */ }
    return ok(data, { hookline: { projectId: pid, storyboard, ...hl.urls(pid) } });
  };

  registerAppResource(server, "Hookline Studio", UI_URI, { description: "Live 9:16 preview and quick edits" }, async () => ({
    contents: [{
      uri: UI_URI, mimeType: RESOURCE_MIME_TYPE, text: appHtml(),
      _meta: { ui: { csp: { resourceDomains: [APP_ORIGIN(), "https://fonts.googleapis.com", "https://fonts.gstatic.com", ...(process.env.SUPABASE_URL ? [process.env.SUPABASE_URL] : [])], connectDomains: [APP_ORIGIN(), ...(process.env.SUPABASE_URL ? [process.env.SUPABASE_URL] : [])] } } },
    }],
  }));

  server.registerTool("get_playbook", {
    description: "ALWAYS call first. Returns the brief questions, hook library, scene grammar, validation rules, mandatory conversation flow, storyboard JSON Schema and a worked example.",
    inputSchema: { format: Format.optional() },
    annotations: { readOnlyHint: true },
  }, wrap(async ({ format }) => ok(playbook(format))));

  server.registerTool("start_project", {
    description: "Create a project from a brief. If the brief is incomplete it returns status 'needs_answers' with the exact questions: ASK THE USER, then call again with all fields. Required: goal, audience, offer, cta{label,url}, format.",
    inputSchema: {
      name: z.string().optional(), projectId: z.string().optional().describe("pass to update an existing project's brief"),
      goal: z.string().optional(), audience: z.string().optional(), offer: z.string().optional(),
      prospect: z.object({ name: z.string().optional(), company: z.string().optional(), role: z.string().optional() }).optional(),
      proof: z.array(z.string()).optional(), cta: z.object({ label: z.string(), url: z.string() }).optional(),
      format: Format.optional(), durationSec: z.number().optional(), aspect: z.enum(["9:16", "1:1", "16:9"]).optional(),
      tone: z.enum(["confident", "friendly", "bold_creator", "formal"]).optional(), voice: z.string().optional(),
      theme: z.enum(["bold_creator", "clean_saas", "neon_night", "editorial", "brand"]).optional(), captions: z.enum(["karaoke", "pop_word", "line", "off"]).optional(),
      useBrandKit: z.boolean().optional(),
    },
  }, wrap(async (a) => ok(await hl.startProject(a))));

  server.registerTool("get_upload_url", {
    description: "Get a short-lived PUT upload URL for a file (source_video, logo, screenshot, doc, audio, render). Then upload with the returned curlExample and call register_asset.",
    inputSchema: { projectId: z.string(), kind: z.enum(["source_video", "logo", "screenshot", "doc", "audio", "render"]), filename: z.string(), contentType: z.string() },
  }, wrap(async (a) => ok(await hl.getUploadUrl(a))));

  server.registerTool("register_asset", {
    description: "Register an uploaded asset with metadata (duration, size, face focus, optional word-level transcriptWords [{w,s,e}] from local transcription).",
    inputSchema: {
      projectId: z.string(), assetId: z.string(),
      meta: z.object({
        durationSec: z.number().optional(), width: z.number().optional(), height: z.number().optional(),
        focusX: z.number().optional(), focusY: z.number().optional(),
        transcriptWords: z.array(z.object({ w: z.string(), s: z.number(), e: z.number() })).optional(),
      }),
    },
  }, wrap(async (a) => ok(await hl.registerAsset(a))));

  registerAppTool(server, "save_script", {
    description: "Save the script: exactly 3 hook variants (different patterns, <=9 words each), chosenHook id, and sections with startSec/endSec/vo (about 2.5 words per second).",
    inputSchema: { projectId: z.string(), script: z.any().describe("Script JSON; see get_playbook") },
    _meta: ui,
  }, wrap(async ({ projectId, script }: any) => withView(projectId, await hl.saveScript(projectId, script))));

  registerAppTool(server, "save_storyboard", {
    description: "Save the storyboard (scenes, theme, captions). Server validates: hook <=3s with text <=9 words, scene length limits, total duration within the format preset, a final cta scene, known assetIds. Errors are precise; fix and resend.",
    inputSchema: { projectId: z.string(), storyboard: z.any().describe("Storyboard JSON; see get_playbook storyboard_json_schema") },
    _meta: ui,
  }, wrap(async ({ projectId, storyboard }: any) => withView(projectId, await hl.saveStoryboard(projectId, storyboard))));

  registerAppTool(server, "patch_project", {
    description: "TOKEN SAVER: apply RFC 6902 JSON Patch ops to {brief, script, storyboard}, e.g. replace /storyboard/scenes/0/text. Prefer this over re-sending a storyboard.",
    inputSchema: { projectId: z.string(), ops: z.array(Op).min(1) },
    _meta: ui,
  }, wrap(async ({ projectId, ops }: any) => withView(projectId, await hl.patch(projectId, ops))));

  registerAppTool(server, "get_project", {
    description: "Read a project. view 'summary' (default) is compact: scene ids and texts only. Use 'full' only if you need the whole storyboard.",
    inputSchema: { projectId: z.string(), view: z.enum(["summary", "full"]).optional() },
    _meta: ui, annotations: { readOnlyHint: true },
  }, wrap(async ({ projectId, view }: any) => withView(projectId, await hl.getProject(projectId, view))));

  server.registerTool("personalize_batch", {
    description: "One master video -> up to 200 personalised share links. {{first_name}}, {{company}}, {{role}} tokens are substituted deterministically; customHook (written by you) replaces the first scene's text for that prospect; logoUrl (prospect logo) appears on the hook card.",
    inputSchema: { projectId: z.string(), rows: z.array(RowS).min(1).max(200) },
  }, wrap(async ({ projectId, rows }: any) => ok(await hl.personalize(projectId, rows))));

  server.registerTool("save_brand_kit", {
    description: "Save (merge) the workspace brand kit: colours, fonts, logo URL, default CTA/voice, sign-off. Call with no fields to just read the current kit. Then start_project({ useBrandKit: true }) and theme 'brand' use it.",
    inputSchema: {
      name: z.string().optional(), primary: z.string().optional().describe("hex like #FF4F00"), secondary: z.string().optional(), background: z.string().optional(), text: z.string().optional(),
      fontHead: z.string().optional(), fontBody: z.string().optional(), logoUrl: z.string().optional(), signoff: z.string().optional(),
      defaultCta: z.object({ label: z.string(), url: z.string() }).optional(), defaultVoice: z.string().optional(), useBrandTheme: z.boolean().optional(),
    },
  }, wrap(async (a: any) => {
    if (!Object.keys(a ?? {}).length) return ok({ brandKit: await hl.getBrandKit() });
    return ok(await hl.saveBrandKit(a));
  }));

  server.registerTool("publish", {
    description: "Publish: sets the CTA url, creates the share link, returns shareUrl, thumbnailUrl, an email HTML snippet and a LinkedIn DM line.",
    inputSchema: { projectId: z.string(), ctaUrl: z.string(), variantIds: z.array(z.string()).optional() },
  }, wrap(async ({ projectId, ctaUrl, variantIds }: any) => ok(await hl.publish(projectId, ctaUrl, variantIds))));

  server.registerTool("get_analytics", {
    description: "Per share link: views, unique viewers, average watch %, completion rate, CTA clicks and click rate, last viewed. Keeps counting after the chat ends.",
    inputSchema: { projectId: z.string().optional() },
    annotations: { readOnlyHint: true },
  }, wrap(async ({ projectId }: any) => ok(await hl.analytics(projectId))));

  // app-only helper (hidden from the model)
  registerAppTool(server, "ui_approve_stage", {
    description: "Approve a pipeline stage from the studio view.",
    inputSchema: { projectId: z.string(), stage: z.string() },
    _meta: { ui: { resourceUri: UI_URI, visibility: ["app"] } },
  }, wrap(async ({ projectId, stage }: any) => ok(await hl.approveStage(projectId, stage))));

  // prompts
  const flow = (fmt: string, extra: string) => ({
    messages: [{ role: "user" as const, content: { type: "text" as const, text: `Use the Hookline MCP server. First call get_playbook(format="${fmt}"). Then ask me the brief questions in at most 3 short groups (offer defaults) BEFORE generating anything. ${extra} Then: start_project -> upload my assets (get_upload_url, curl PUT, register_asset) -> save_script with 3 hook variants and wait for my pick -> save_storyboard -> patch_project for any edits -> publish (and personalize_batch for lists). Show me editorUrl/previewUrl/shareUrl as you go.` } }],
  });
  server.registerPrompt("make_intro_video", { description: "Turn a video of me talking into production-grade marketing material", argsSchema: { video_path: z.string().optional(), about_me: z.string().optional() } },
    ({ video_path, about_me }) => flow("intro", `I have this video of me talking${video_path ? ` (${video_path})` : ""}, convert it into production-grade marketing material.${about_me ? ` About me: ${about_me}` : ""}`));
  server.registerPrompt("outbound_pitch", { description: "Hook-first outbound video for a prospect list", argsSchema: { product: z.string(), prospect_list: z.string().optional() } },
    ({ product, prospect_list }) => flow("outbound", `Product: ${product}.${prospect_list ? ` Prospects: ${prospect_list}. Use personalize_batch.` : ""}`));
  server.registerPrompt("doc_to_explainer", { description: "Turn a PDF/PPTX/DOCX into a vertical explainer", argsSchema: { file_path: z.string() } },
    ({ file_path }) => flow("explainer", `Read ${file_path} yourself, extract <=6 key points and one number for the stat scene (export slide images locally if useful).`));
  server.registerPrompt("founder_pitch_5min", { description: "Make the 5-minute founder pitch with Hookline", argsSchema: { notes: z.string().optional() } },
    ({ notes }) => flow("founder_pitch", `Use the 5-section structure (who I am 45s, best work 30s, why it wins 1m, demo 2m, the money 45s) with title cards.${notes ? ` Notes: ${notes}` : ""}`));

  return server;
}
