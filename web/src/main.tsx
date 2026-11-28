import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Player, type PlayerRef } from "@remotion/player";
import { HooklineVideo } from "@hookline/composition";
import { ASPECT_DIMS, Storyboard } from "@hookline/schema";
import { ApiError, api, tokens } from "./api";
import { ADDABLE, BrandKitPanel, Field, MusicPanel, SceneEditor, THEME_IDS, newScene } from "./SceneEditor";
import "./styles.css";

// ───────── tiny router ─────────
const nav = (to: string) => { history.pushState({}, "", to); window.dispatchEvent(new Event("popstate")); };
const useRoute = () => {
  const [p, setP] = useState(location.pathname + location.search);
  useEffect(() => { const f = () => setP(location.pathname + location.search); addEventListener("popstate", f); return () => removeEventListener("popstate", f); }, []);
  return p;
};
const Link: React.FC<{ to: string; children: React.ReactNode; className?: string }> = ({ to, children, className }) => (
  <a href={to} className={className} onClick={(e) => { e.preventDefault(); nav(to); }}>{children}</a>
);

const Brand: React.FC = () => (
  <Link to="/" className="brand"><span className="brand-mark" aria-hidden>▶</span>Hookline</Link>
);

// ───────── video player wrapper ─────────
const defaultVars = (brief: any) => ({ first_name: (brief?.prospect?.name ?? "").split(" ")[0] || "there", company: brief?.prospect?.company ?? "your team", role: brief?.prospect?.role ?? "" });

const Video: React.FC<{ storyboard: any; playerRef?: React.Ref<PlayerRef>; autoPlay?: boolean; className?: string }> = ({ storyboard, playerRef, autoPlay, className }) => {
  const sb = useMemo(() => Storyboard.parse(storyboard), [storyboard]);
  const dims = ASPECT_DIMS[sb.aspect];
  const frames = Math.max(1, sb.scenes.reduce((a, s) => a + Math.round(s.durationSec * sb.fps), 0));
  return (
    <div className={"player " + (className ?? "")} style={{ aspectRatio: `${dims.width} / ${dims.height}` }}>
      <Player ref={playerRef} component={HooklineVideo as any} inputProps={{ storyboard }} durationInFrames={frames} fps={sb.fps}
        compositionWidth={dims.width} compositionHeight={dims.height} controls autoPlay={autoPlay} initialFrame={autoPlay ? 0 : 28} loop initiallyMuted={autoPlay}
        style={{ width: "100%", height: "100%" }} acknowledgeRemotionLicense />
    </div>
  );
};

// ───────── login ─────────
const Login: React.FC = () => {
  const [workspace, setWs] = useState("demo");
  const [password, setPw] = useState("");
  const [err, setErr] = useState("");
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api("/api/login", { body: { workspace, password } }); nav("/"); } catch (x: any) { setErr(x.message); }
  };
  return (
    <main className="login">
      <div className="login-card">
        <Brand />
        <h1>Your Claude writes the pitch.</h1>
        <p className="lede">Hookline turns it into a scroll-stopping vertical video, keeps it live, and tells you who watched.</p>
        <form onSubmit={go}>
          <label>Workspace<input value={workspace} onChange={(e) => setWs(e.target.value)} autoComplete="username" /></label>
          <label>Password<input type="password" value={password} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" autoFocus /></label>
          {err && <div className="err" role="alert">{err}</div>}
          <button className="btn primary" type="submit">Sign in</button>
        </form>
        <p className="fine"><Link to="/about">How it works</Link> · no AI runs on our servers</p>
      </div>
    </main>
  );
};

// ───────── dashboard ─────────
const Dashboard: React.FC = () => {
  const [projects, setProjects] = useState<any[] | null>(null);
  const [mcp, setMcp] = useState("");
  const [kit, setKit] = useState<any>(null);
  useEffect(() => {
    api("/api/brand-kit").then((r) => setKit(r.brandKit ?? { name: "My brand", primary: "#FF4F00", secondary: "#FFB703", background: "#0F172A", fontHead: "Space Grotesk", fontBody: "Inter", useBrandTheme: true })).catch(() => {});
  }, []);
  const saveKit = async (k: any) => { const r = await api("/api/brand-kit", { method: "PUT", body: k }); setKit(r.brandKit); };
  const uploadLogo = async (file: File) => {
    const r = await fetch("/api/brand-kit/logo", { method: "PUT", headers: { "content-type": file.type }, body: file, credentials: "same-origin" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? "upload failed");
    setKit(j.brandKit);
  };
  useEffect(() => {
    api("/api/projects").then(setProjects).catch((e) => e.status === 401 ? nav("/login") : setProjects([]));
    setMcp(`${location.origin}/mcp/demo`);
  }, []);
  const logout = async () => { await api("/api/logout", { method: "POST", body: {} }); nav("/login"); };
  return (
    <div className="shell">
      <header className="top"><Brand /><nav><Link to="/about">About</Link><button className="linklike" onClick={logout}>Sign out</button></nav></header>
      <main className="wrap">
        <h1 className="h-xl">Your videos</h1>
        <section className="connect">
          <div><strong>Connect your Claude</strong><span>Add this MCP server, then ask Claude for a video.</span></div>
          <code>claude mcp add --transport http hookline {mcp}</code>
        </section>
        {!projects && <p className="muted">Loading…</p>}
        {projects && !projects.length && <p className="muted">No projects yet. Ask your Claude to make one.</p>}
        <ul className="cards">
          {projects?.map((p) => (
            <li key={p.id}>
              <Link to={`/p/${p.id}`} className="card">
                <span className={"pill " + p.stage}>{p.stage.replace("_", " ")}</span>
                <h3>{p.name}</h3>
                <span className="muted">{p.format} · updated {new Date(p.updatedAt).toLocaleString()}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div style={{ height: 36 }} />
        <BrandKitPanel kit={kit} onSave={saveKit} onLogo={uploadLogo} />
      </main>
    </div>
  );
};

// ───────── editor ─────────
const STAGES = ["brief", "script", "scene_plan", "assets", "edit", "compose", "published"];
const Editor: React.FC<{ id: string }> = ({ id }) => {
  const [proj, setProj] = useState<any>(null);
  const [sb, setSb] = useState<any>(null);
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "saved" | "error"; msg?: string; details?: string[] }>({ kind: "idle" });
  const [analytics, setAnalytics] = useState<any[]>([]);
  const timer = useRef<any>(null);
  const dirty = useRef(false);

  const load = useCallback(async () => {
    try {
      const p = await api(`/api/projects/${id}`);
      setProj(p); setSb(p.storyboard); dirty.current = false;
      api(`/api/projects/${id}/analytics`).then((a) => setAnalytics(a.links)).catch(() => {});
    } catch (e: any) { if (e.status === 401) nav("/login"); else setStatus({ kind: "error", msg: e.message }); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const save = useCallback(async (next: any) => {
    setStatus({ kind: "saving" });
    try {
      await api(`/api/projects/${id}/storyboard`, { method: "PUT", body: { storyboard: next } });
      setStatus({ kind: "saved" });
      api(`/api/projects/${id}`).then((p) => setProj(p));
    } catch (e: any) { setStatus({ kind: "error", msg: e.message, details: (e as ApiError).details }); }
  }, [id]);

  const edit = (fn: (draft: any) => void) => {
    const next = structuredClone(sb); fn(next); setSb(next); dirty.current = true;
    clearTimeout(timer.current); timer.current = setTimeout(() => save(next), 700);
  };
  const patch = async (ops: any[], label: string) => {
    setStatus({ kind: "saving" });
    try { await api(`/api/projects/${id}/patch`, { body: { ops, label } }); await load(); setStatus({ kind: "saved" }); }
    catch (e: any) { setStatus({ kind: "error", msg: e.message, details: e.details }); }
  };
  const undo = async () => {
    try { const r = await api(`/api/projects/${id}/undo`, { body: {} }); await load(); setStatus({ kind: "saved", msg: `Restored: ${r.restored}` }); }
    catch (e: any) { setStatus({ kind: "error", msg: e.message }); }
  };

  if (!proj || !sb) return <div className="shell"><header className="top"><Brand /></header><main className="wrap"><p className="muted">{status.msg ?? "Loading…"}</p></main></div>;
  const vars = defaultVars(proj.brief);
  const preview = tokens(sb, vars);
  const hooks = proj.script?.hooks ?? [];
  const chosen = proj.script?.chosenHook;
  const cta = sb.scenes.find((s: any) => s.type === "cta");
  const ctaIdx = sb.scenes.findIndex((s: any) => s.type === "cta");
  const total = sb.scenes.reduce((a: number, s: any) => a + s.durationSec, 0);

  return (
    <div className="shell">
      <header className="top">
        <Brand />
        <nav>
          <Link to="/">All videos</Link>
          <a href={`/v/${proj.shareLinks?.[0]?.split("/v/")[1] ?? ""}`} target="_blank" rel="noreferrer" className={proj.shareLinks?.length ? "" : "hidden"}>Share page ↗</a>
        </nav>
      </header>
      <main className="editor">
        <section className="stage">
          <div className="sticky">
            <Video storyboard={preview} />
            <div className={"status " + status.kind}>
              {status.kind === "saving" && "Saving…"}
              {status.kind === "saved" && (status.msg ?? "Saved. The share link is already updated.")}
              {status.kind === "idle" && "Edits save automatically."}
              {status.kind === "error" && <>Not saved: {status.msg}{status.details && <ul>{status.details.map((d, i) => <li key={i}>{d}</li>)}</ul>}</>}
            </div>
          </div>
        </section>
        <section className="panel">
          <div className="titlebar">
            <div><h1 className="h-lg">{proj.name}</h1><span className="muted">{total.toFixed(0)}s · {sb.format} · {sb.aspect}</span></div>
            <button className="btn" onClick={undo} title="Restore the previous checkpoint">↶ Undo</button>
          </div>
          <ol className="stages">{STAGES.map((s) => <li key={s} className={s === proj.stage ? "on" : STAGES.indexOf(s) < STAGES.indexOf(proj.stage) ? "done" : ""}>{s.replace("_", " ")}</li>)}</ol>

          {hooks.length > 0 && (
            <div className="block">
              <h2>Hook</h2>
              <div className="hooks">
                {hooks.map((h: any) => (
                  <button key={h.id} className={"hook " + (h.id === chosen ? "on" : "")}
                    onClick={() => patch([{ op: "replace", path: "/script/chosenHook", value: h.id }, { op: "replace", path: "/storyboard/scenes/0/text", value: h.text }], `hook ${h.id}`)}>
                    <b>{h.id}</b><span>{h.text}</span><i>{h.pattern}</i>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="block">
            <h2>Style</h2>
            <div className="row"><span className="lab">Theme</span>
              {THEME_IDS.map((t) => <button key={t} className={"chip " + (sb.theme === t ? "on" : "")} onClick={() => edit((d) => { d.theme = t; })}>{t.replace("_", " ")}</button>)}</div>
            <div className="row"><span className="lab">Captions</span>
              {["karaoke", "pop_word", "line", "off"].map((t) => <button key={t} className={"chip " + (sb.captions.style === t ? "on" : "")} onClick={() => edit((d) => { d.captions.style = t; })}>{t.replace("_", " ")}</button>)}</div>
            <div className="row"><span className="lab">Voice</span>
              {["my_recording", "music_only"].map((v) => <button key={v} className={"chip " + (proj.brief.voice === v ? "on" : "")} onClick={() => patch([{ op: "replace", path: "/brief/voice", value: v }], `voice ${v}`)}>{v.replace("_", " ")}</button>)}</div>
            <div className="row"><span className="lab">Progress bar</span>
              <button className={"chip " + (sb.progressBar ? "on" : "")} onClick={() => edit((d) => { d.progressBar = !d.progressBar; })}>{sb.progressBar ? "on" : "off"}</button></div>
          </div>

          <MusicPanel sb={sb} assets={proj.assets ?? []} edit={edit} />

          {cta && (
            <div className="block">
              <h2>Call to action</h2>
              <Field label="Button label" value={cta.cta?.label ?? ""} onChange={(v) => edit((d) => { d.scenes[ctaIdx].cta.label = v; })} />
              <Field label="Button link" value={cta.cta?.url ?? ""} onChange={(v) => edit((d) => { d.scenes[ctaIdx].cta.url = v; })} />
            </div>
          )}

          <div className="block">
            <h2>Scenes</h2>
            <ol className="scenes">
              {sb.scenes.map((s: any, i: number) => (
                <SceneEditor key={s.id} s={s} i={i} edit={edit} assets={proj.assets ?? []} format={sb.format}
                  onRemove={() => edit((dr) => { dr.scenes.splice(i, 1); })} />
              ))}
            </ol>
            <div className="row addscene">
              <label className="f inline">Add a scene
                <select aria-label="Add a scene" value="" onChange={(e) => {
                  const t = e.target.value; if (!t) return;
                  const r = newScene(t, proj.assets ?? [], sb.scenes.length);
                  if (r.error) { setStatus({ kind: "error", msg: r.error }); return; }
                  edit((dr) => { const at = dr.scenes.findIndex((x: any) => x.type === "cta"); dr.scenes.splice(at < 0 ? dr.scenes.length : at, 0, r.scene); });
                }}>
                  <option value="">choose a type...</option>
                  {ADDABLE.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}
                </select>
              </label>
            </div>
          </div>

          <div className="block">
            <h2>History</h2>
            <ul className="hist">{proj.checkpoints.slice(0, 6).map((c: any) => <li key={c.id}>{c.label}<span>{new Date(c.at).toLocaleTimeString()}</span></li>)}</ul>
          </div>

          <div className="block">
            <h2>Links & views</h2>
            {analytics.length === 0 && <p className="muted">Publish from Claude (or the publish tool) to create a share link.</p>}
            {analytics.map((a) => (
              <div key={a.link} className="an"><a href={a.link} target="_blank" rel="noreferrer">{a.link.replace(/^https?:\/\//, "")}</a><span>{a.label}</span><b>{a.views} views</b><span>{a.avgWatchPct}% avg watch</span><span>{a.ctaClicks} clicks</span></div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};

// ───────── share + preview ─────────
const viewerId = () => { try { let v = localStorage.getItem("hl_viewer"); if (!v) { v = Math.random().toString(36).slice(2, 10); localStorage.setItem("hl_viewer", v); } return v; } catch { return "anon"; } };

const Watch: React.FC<{ slug?: string; previewId?: string; token?: string }> = ({ slug, previewId, token }) => {
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const ref = useRef<PlayerRef>(null);
  const maxPct = useRef(0);
  const sent = useRef(0);

  useEffect(() => {
    const url = slug ? `/api/share/${slug}` : `/api/preview/${previewId}?t=${encodeURIComponent(token ?? "")}`;
    api(url).then((d) => { setData(d); document.title = d.name; }).catch((e) => setErr(e.message));
  }, [slug, previewId, token]);

  const beacon = useCallback((type: string, pct = 0) => {
    if (!slug) return;
    const body = JSON.stringify({ type, pct, viewer: viewerId() });
    if (navigator.sendBeacon) navigator.sendBeacon(`/api/share/${slug}/event`, new Blob([body], { type: "application/json" }));
    else fetch(`/api/share/${slug}/event`, { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true });
  }, [slug]);

  useEffect(() => {
    if (!data || !slug) return;
    beacon("view");
    const p = ref.current; if (!p) return;
    const frames = Math.max(1, data.storyboard.scenes.reduce((a: number, s: any) => a + Math.round(s.durationSec * (data.storyboard.fps ?? 30)), 0));
    const onFrame = (e: any) => {
      maxPct.current = Math.max(maxPct.current, Math.min(1, e.detail.frame / (frames - 1)));
      if (maxPct.current - sent.current >= 0.1 || (maxPct.current >= 0.97 && sent.current < 0.97)) { sent.current = maxPct.current; beacon("progress", maxPct.current); }
    };
    p.addEventListener("frameupdate", onFrame);
    const bye = () => { if (maxPct.current > sent.current) beacon("progress", maxPct.current); };
    addEventListener("pagehide", bye);
    return () => { p.removeEventListener("frameupdate", onFrame); removeEventListener("pagehide", bye); };
  }, [data, slug, beacon]);

  if (err) return <main className="watch"><p className="muted center">This link isn't available. ({err})</p></main>;
  if (!data) return <main className="watch"><p className="muted center">Loading…</p></main>;
  const cta = data.storyboard.scenes.find((s: any) => s.type === "cta")?.cta ?? data.cta;
  const aspect = data.storyboard.aspect;
  return (
    <main className="watch">
      <div className={"watch-stage a" + aspect.replace(":", "x")}>
        <Video storyboard={data.storyboard} playerRef={ref} autoPlay className="watch-player" />
      </div>
      <div className="watch-cta">
        <a className="btn primary big" href={cta.url} target="_blank" rel="noreferrer" onClick={() => beacon("cta", maxPct.current)}>{cta.label} →</a>
        <p className="fine">{previewId ? "Preview: not counted in analytics. " : ""}Made with <Link to="/about">Hookline</Link></p>
      </div>
    </main>
  );
};

// ───────── app ─────────
const App: React.FC = () => {
  const path = useRoute();
  const url = new URL(path, location.origin);
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] === "login") return <Login />;
  if (parts[0] === "p" && parts[1]) return <Editor id={parts[1]} />;
  if (parts[0] === "v" && parts[1]) return <Watch slug={parts[1]} />;
  if (parts[0] === "preview" && parts[1]) return <Watch previewId={parts[1]} token={url.searchParams.get("t") ?? ""} />;
  return <Dashboard />;
};

createRoot(document.getElementById("root")!).render(<App />);
