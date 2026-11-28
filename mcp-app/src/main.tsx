import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Player } from "@remotion/player";
import { useApp } from "@modelcontextprotocol/ext-apps/react";
import { HooklineVideo } from "@hookline/composition";
import { ASPECT_DIMS, Storyboard } from "@hookline/schema";
import "./style.css";

type View = { projectId: string; storyboard: any | null; editorUrl: string; previewUrl: string };
const STAGES = ["brief", "script", "scene plan", "assets", "edit", "compose", "published"];

const parse = (r: any): { view?: View; data?: any } => {
  try {
    const data = JSON.parse(r?.content?.[0]?.text ?? "{}");
    const view = r?._meta?.hookline as View | undefined;
    return { view, data };
  } catch { return {}; }
};

function Studio() {
  const [view, setView] = useState<View | null>(null);
  const [stage, setStage] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const { app, error, isConnected } = useApp({
    appInfo: { name: "hookline-studio", version: "0.1.0" },
    capabilities: {},
    onAppCreated: (a) => {
      a.ontoolresult = (r: any) => {
        const { view: v, data } = parse(r);
        if (v) setView(v);
        if (data?.stage) setStage(data.stage);
        if (r?.isError) setNote(data?.error ?? "Tool error");
      };
    },
  });

  const sb = useMemo(() => (view?.storyboard ? Storyboard.parse(view.storyboard) : null), [view]);
  if (error) return <div className="pad">Error: {error.message}</div>;
  if (!isConnected) return <div className="pad">Connecting…</div>;
  if (!view || !sb) return <div className="pad">Waiting for a storyboard. Ask Claude to save one.</div>;

  const dims = ASPECT_DIMS[sb.aspect];
  const frames = sb.scenes.reduce((a, s) => a + Math.round(s.durationSec * sb.fps), 0);

  const patch = async (ops: any[], label: string) => {
    if (!app) return;
    setBusy(label); setNote("");
    try {
      const r: any = await app.callServerTool({ name: "patch_project", arguments: { projectId: view.projectId, ops } });
      const { view: v, data } = parse(r);
      if (r.isError) setNote(`${data?.error}: ${(data?.details ?? []).join("; ")}`);
      else {
        if (v) setView(v);
        if (data?.stage) setStage(data.stage);
        await app.updateModelContext({ content: [{ type: "text", text: `User edited in Hookline Studio: ${label}. Ops: ${JSON.stringify(ops).slice(0, 500)}` }] });
      }
    } catch (e: any) { setNote(String(e?.message ?? e)); }
    setBusy("");
  };
  const approve = async () => {
    if (!app) return;
    setBusy("approve");
    const r: any = await app.callServerTool({ name: "ui_approve_stage", arguments: { projectId: view.projectId, stage: (stage || "scene_plan").replace(" ", "_") } });
    setNote(r.isError ? "Could not approve" : `Approved ${stage || "scene_plan"}. Tell Claude to continue.`);
    await app.sendMessage({ role: "user", content: [{ type: "text", text: `I approved the ${stage || "scene plan"} stage in Hookline Studio. Continue.` }] });
    setBusy("");
  };

  return (
    <div className="studio">
      <header>
        <b>▶ Hookline</b>
        <ol>{STAGES.map((s) => <li key={s} className={s.replace(" ", "_") === stage ? "on" : ""}>{s}</li>)}</ol>
      </header>
      <div className="grid">
        <div className="pl" style={{ aspectRatio: `${dims.width}/${dims.height}` }}>
          <Player component={HooklineVideo as any} inputProps={{ storyboard: view.storyboard }} durationInFrames={Math.max(1, frames)} fps={sb.fps}
            compositionWidth={dims.width} compositionHeight={dims.height} controls loop initialFrame={25} style={{ width: "100%", height: "100%" }} acknowledgeRemotionLicense />
        </div>
        <div className="side">
          <div className="chips"><span>Theme</span>{["bold_creator", "clean_saas", "neon_night", "editorial", "brand"].map((t) => <button key={t} className={sb.theme === t ? "on" : ""} disabled={!!busy} onClick={() => patch([{ op: "replace", path: "/storyboard/theme", value: t }], `theme ${t}`)}>{t.replace("_", " ")}</button>)}</div>
          <div className="chips"><span>Captions</span>{["karaoke", "pop_word", "line", "off"].map((t) => <button key={t} className={sb.captions.style === t ? "on" : ""} disabled={!!busy} onClick={() => patch([{ op: "replace", path: "/storyboard/captions/style", value: t }], `captions ${t}`)}>{t.replace("_", " ")}</button>)}</div>
          <ol className="scenes">
            {sb.scenes.map((s, i) => (
              <li key={s.id}>
                <div><i>{i + 1}</i> {s.type.replace("_", " ")} <small>{s.durationSec}s</small>
                  <button className="mini" onClick={() => app?.sendMessage({ role: "user", content: [{ type: "text", text: `Rewrite scene ${s.id} (${s.type}) to be punchier. Current text: ${s.text ?? s.subtext ?? ""}. Use patch_project.` }] })}>Ask Claude to rewrite</button></div>
                {s.text !== undefined && <textarea rows={2} defaultValue={s.text} key={s.id + s.text} onBlur={(e) => e.target.value !== s.text && patch([{ op: "replace", path: `/storyboard/scenes/${i}/text`, value: e.target.value }], `scene ${s.id} text`)} />}
              </li>
            ))}
          </ol>
          {note && <p className="note">{note}</p>}
          <div className="actions">
            <button className="primary" disabled={!!busy} onClick={approve}>Approve stage</button>
            <button disabled={!!busy} onClick={() => app?.openLink({ url: view.editorUrl })}>Open full editor</button>
          </div>
        </div>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Studio />);
