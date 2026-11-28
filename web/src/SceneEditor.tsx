import React from "react";

export const THEME_IDS = ["bold_creator", "clean_saas", "neon_night", "editorial", "brand"] as const;
export const MUSIC_TRACKS = ["soft_pad", "warm_pulse", "bright_arp"] as const;
export const SFX = ["none", "whoosh", "pop", "ding"] as const;
export const ADDABLE = ["kinetic_text", "stat", "bullets", "screenshot_zoom", "logo_wall", "before_after", "quote", "title", "talking_head"] as const;

export const Field: React.FC<{ label: string; value: string; onChange: (v: string) => void; area?: boolean; type?: string }> = ({ label, value, onChange, area, type }) => (
  <label className="f">{label}{area ? <textarea rows={2} value={value} onChange={(e) => onChange(e.target.value)} /> : <input type={type} value={value} onChange={(e) => onChange(e.target.value)} />}</label>
);

const Range: React.FC<{ label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }> = ({ label, value, min, max, step, onChange }) => (
  <label className="f">{label} <b className="val">{value.toFixed(2)}</b>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
  </label>
);

type Edit = (fn: (draft: any) => void) => void;
type Asset = { id: string; kind: string; filename?: string };

const LABELS: Record<string, [string, string]> = {
  hook_card: ["Hook text", "Subtext"], talking_head: ["Spoken line (captions)", "Label chip"], title: ["Section name", "Subtext"],
  quote: ["Quote", "Attribution (Name, Role)"], screenshot_zoom: ["Headline", "Caption chip"], logo_wall: ["Headline", "Footnote"],
};

export const SceneEditor: React.FC<{ s: any; i: number; edit: Edit; assets: Asset[]; format: string; onRemove: () => void }> = ({ s, i, edit, assets, format, onRemove }) => {
  const [tl, sl] = LABELS[s.type] ?? ["Text", "Subtext"];
  const images = assets.filter((a) => a.kind === "screenshot" || a.kind === "logo");
  const videos = assets.filter((a) => a.kind === "source_video");
  const showText = s.type !== "before_after" && (s.type !== "stat" && s.type !== "bullets" || s.text !== undefined);
  const showSub = s.subtext !== undefined || ["quote", "title", "screenshot_zoom", "logo_wall", "hook_card", "kinetic_text"].includes(s.type);
  const maxDur = format === "founder_pitch" ? 30 : 12;
  return (
    <li className="scene" data-type={s.type}>
      <div className="scene-h">
        <span className="n">{i + 1}</span><b>{s.type.replace(/_/g, " ")}</b>
        <label className="dur">{s.durationSec}s<input type="range" min={1} max={Math.max(maxDur, s.durationSec)} step={0.5} value={s.durationSec} onChange={(e) => edit((d) => { d.scenes[i].durationSec = Number(e.target.value); })} /></label>
        {s.type !== "cta" && i > 0 && <button className="icon" title="Remove scene" aria-label={`Remove scene ${i + 1}`} onClick={onRemove}>✕</button>}
      </div>
      {showText && <Field label={tl} area value={s.text ?? ""} onChange={(v) => edit((d) => { d.scenes[i].text = v; })} />}
      {showSub && <Field label={sl} value={s.subtext ?? ""} onChange={(v) => edit((d) => { d.scenes[i].subtext = v || undefined; })} />}

      {s.stat && <div className="two"><Field label="Number" value={s.stat.value} onChange={(v) => edit((d) => { d.scenes[i].stat.value = v; })} /><Field label="Label" value={s.stat.label} onChange={(v) => edit((d) => { d.scenes[i].stat.label = v; })} /></div>}
      {s.items?.map((it: string, j: number) => <Field key={j} label={`Bullet ${j + 1}`} value={it} onChange={(v) => edit((d) => { d.scenes[i].items[j] = v; })} />)}

      {s.type === "title" && s.section && (
        <div className="two">
          <Field label="Section number" type="number" value={String(s.section.number)} onChange={(v) => edit((d) => { d.scenes[i].section.number = Math.max(1, Math.round(Number(v) || 1)); })} />
          <Field label="Timer label" value={s.section.timer} onChange={(v) => edit((d) => { d.scenes[i].section.timer = v; })} />
        </div>
      )}

      {s.type === "screenshot_zoom" && (
        <>
          <label className="f">Image
            <select value={s.media?.assetId ?? ""} onChange={(e) => edit((d) => { d.scenes[i].media = { assetId: e.target.value, trimIn: 0, layout: "full" }; })}>
              {images.map((a) => <option key={a.id} value={a.id}>{a.filename ?? a.id}</option>)}
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={!!s.highlight} onChange={(e) => edit((d) => { d.scenes[i].highlight = e.target.checked ? { x: 0.3, y: 0.2, w: 0.35, h: 0.2 } : undefined; })} /> Highlight box (the zoom moves toward it)</label>
          {s.highlight && (
            <div className="two">
              {(["x", "y", "w", "h"] as const).map((k) => (
                <Range key={k} label={{ x: "Left", y: "Top", w: "Width", h: "Height" }[k]} value={s.highlight[k]} min={k === "w" || k === "h" ? 0.05 : 0} max={1} step={0.01}
                  onChange={(v) => edit((d) => { d.scenes[i].highlight[k] = v; })} />
              ))}
            </div>
          )}
        </>
      )}

      {s.type === "logo_wall" && (
        <div className="logos">
          {(s.logos ?? []).map((l: any, j: number) => (
            <div className="logo-row" key={j}>
              <input aria-label={`Logo ${j + 1} name`} value={l.name} onChange={(e) => edit((d) => { d.scenes[i].logos[j].name = e.target.value; })} />
              <select aria-label={`Logo ${j + 1} image`} value={l.assetId ?? ""} onChange={(e) => edit((d) => { d.scenes[i].logos[j].assetId = e.target.value || undefined; })}>
                <option value="">(name as text)</option>
                {assets.filter((a) => a.kind === "logo").map((a) => <option key={a.id} value={a.id}>{a.filename ?? a.id}</option>)}
              </select>
              <button className="icon" aria-label={`Remove logo ${j + 1}`} onClick={() => edit((d) => { d.scenes[i].logos.splice(j, 1); if (!d.scenes[i].logos.length) d.scenes[i].logos.push({ name: "Your customer" }); })}>✕</button>
            </div>
          ))}
          {(s.logos?.length ?? 0) < 9 && <button className="btn small" onClick={() => edit((d) => { (d.scenes[i].logos ??= []).push({ name: "New logo" }); })}>+ Add logo</button>}
        </div>
      )}

      {s.type === "before_after" && s.compare && (
        <>
          <div className="two">
            <Field label="Before label" value={s.compare.beforeLabel} onChange={(v) => edit((d) => { d.scenes[i].compare.beforeLabel = v; })} />
            <Field label="After label" value={s.compare.afterLabel} onChange={(v) => edit((d) => { d.scenes[i].compare.afterLabel = v; })} />
          </div>
          <Field label="Before text" area value={s.compare.beforeText} onChange={(v) => edit((d) => { d.scenes[i].compare.beforeText = v; })} />
          <Field label="After text" area value={s.compare.afterText} onChange={(v) => edit((d) => { d.scenes[i].compare.afterText = v; })} />
        </>
      )}

      {s.media && (s.type === "talking_head" || s.type === "cta") && (
        <div className="two">
          <label className="f">Layout<select value={s.media.layout} onChange={(e) => edit((d) => { d.scenes[i].media.layout = e.target.value; })}>{["full", "circle_pip", "split_top", "split_bottom"].map((l) => <option key={l}>{l}</option>)}</select></label>
          {videos.length > 1 && <label className="f">Footage<select value={s.media.assetId} onChange={(e) => edit((d) => { d.scenes[i].media.assetId = e.target.value; })}>{videos.map((a) => <option key={a.id} value={a.id}>{a.filename ?? a.id}</option>)}</select></label>}
        </div>
      )}

      <label className="f inline">Sound effect on the cut
        <select value={s.sfx ?? "none"} onChange={(e) => edit((d) => { d.scenes[i].sfx = e.target.value; })}>{SFX.map((x) => <option key={x}>{x}</option>)}</select>
      </label>
    </li>
  );
};

/** A starter scene of the given type, or an explanatory message when the project lacks the assets it needs. */
export function newScene(type: string, assets: Asset[], sceneCount: number): { scene?: any; error?: string } {
  const id = "n" + Date.now().toString(36).slice(-5);
  const base = { id, type, durationSec: 4, motion: "punch_in", sfx: "whoosh" };
  switch (type) {
    case "kinetic_text": return { scene: { ...base, text: "Say it *louder*" } };
    case "stat": return { scene: { ...base, text: "Why it matters", stat: { value: "10x", label: "your claim here" } } };
    case "bullets": return { scene: { ...base, text: "Three *reasons*", items: ["First reason", "Second reason", "Third reason"] } };
    case "logo_wall": return { scene: { ...base, text: "Trusted by *teams* at", logos: [{ name: "Acme" }, { name: "Globex" }, { name: "Orbit" }, { name: "Nimbus" }] } };
    case "before_after": return { scene: { ...base, durationSec: 5, compare: { beforeLabel: "Before", beforeText: "The old way", afterLabel: "After", afterText: "The Hookline way" } } };
    case "quote": return { scene: { ...base, durationSec: 5, text: "This is the quote people remember.", subtext: "Name, Role at Company" } };
    case "title": return { scene: { ...base, durationSec: 3, text: "New *section*", section: { number: Math.min(9, sceneCount), timer: "0:00 - 0:30", of: 5 } } };
    case "screenshot_zoom": {
      const img = assets.find((a) => a.kind === "screenshot");
      if (!img) return { error: "Upload a screenshot or slide image first (Claude: get_upload_url kind 'screenshot'), then add the scene." };
      return { scene: { ...base, durationSec: 5, text: "Look at *this*", media: { assetId: img.id, trimIn: 0, layout: "full" }, highlight: { x: 0.3, y: 0.2, w: 0.35, h: 0.2 } } };
    }
    case "talking_head": {
      const v = assets.find((a) => a.kind === "source_video");
      if (!v) return { error: "Upload your footage first (kind 'source_video')." };
      return { scene: { ...base, sfx: "none", text: "What you say in this scene.", media: { assetId: v.id, trimIn: 0, layout: "full" } } };
    }
  }
  return { error: "unknown scene type" };
}

export const MusicPanel: React.FC<{ sb: any; assets: Asset[]; edit: Edit }> = ({ sb, assets, edit }) => {
  const m = sb.music;
  const cur = m?.assetId ? "asset:" + m.assetId : m?.track ?? "none";
  const set = (v: string) => edit((d) => {
    if (v === "none") { delete d.music; return; }
    d.music = { volume: 0.3, duck: true, sfxVolume: 0.6, ...(d.music ?? {}) };
    delete d.music.assetId; delete d.music.track;
    if (v.startsWith("asset:")) d.music.assetId = v.slice(6); else d.music.track = v;
  });
  return (
    <div className="block" data-testid="music">
      <h2>Music and sound</h2>
      <div className="row"><span className="lab">Music bed</span>
        {["none", ...MUSIC_TRACKS].map((t) => <button key={t} className={"chip " + (cur === t ? "on" : "")} onClick={() => set(t)}>{t.replace(/_/g, " ")}</button>)}
        {assets.filter((a) => a.kind === "audio").map((a) => <button key={a.id} className={"chip " + (cur === "asset:" + a.id ? "on" : "")} onClick={() => set("asset:" + a.id)}>♪ {a.filename ?? a.id}</button>)}
      </div>
      {m && (
        <>
          <Range label="Music volume" value={m.volume ?? 0.3} min={0} max={0.8} step={0.01} onChange={(v) => edit((d) => { d.music.volume = v; })} />
          <label className="check"><input type="checkbox" checked={m.duck !== false} onChange={(e) => edit((d) => { d.music.duck = e.target.checked; })} /> Duck the music 18 dB under my voice</label>
        </>
      )}
      <Range label="Sound-effect volume" value={m?.sfxVolume ?? 0.6} min={0} max={1} step={0.05} onChange={(v) => edit((d) => { d.music = { volume: 0.3, duck: true, ...(d.music ?? {}), sfxVolume: v }; })} />
      <p className="fine">Beds are generated in code (no licensed music). Press play with sound on to hear them; browsers start muted.</p>
    </div>
  );
};

const FONTS = ["Inter", "Anton", "Space Grotesk", "Playfair Display", "Poppins", "DM Sans"];
export const BrandKitPanel: React.FC<{ kit: any; onSave: (k: any) => Promise<void>; onLogo: (f: File) => Promise<void> }> = ({ kit, onSave, onLogo }) => {
  const [k, setK] = React.useState<any>(kit);
  const [busy, setBusy] = React.useState("");
  React.useEffect(() => setK(kit), [kit]);
  if (!k) return null;
  const up = (patch: any) => setK({ ...k, ...patch });
  const color = (label: string, key: string) => (
    <label className="f">{label}
      <span className="colorrow"><input type="color" value={k[key] ?? "#000000"} onChange={(e) => up({ [key]: e.target.value.toUpperCase() })} aria-label={`${label} picker`} />
        <input value={k[key] ?? ""} onChange={(e) => up({ [key]: e.target.value })} aria-label={`${label} hex`} /></span>
    </label>
  );
  return (
    <section className="brandkit" aria-labelledby="bk-h">
      <div className="bk-head"><h2 id="bk-h">Brand kit</h2><span className="muted">Saved per workspace. Ask Claude for <code>start_project({"{"} useBrandKit: true {"}"})</code> and theme <b>brand</b> uses it.</span></div>
      <div className="bk-grid">
        <div className="bk-preview" style={{ background: k.background, color: k.text ?? "#fff" }}>
          {k.logoUrl ? <img src={k.logoUrl} alt="" /> : <span className="bk-noimg">logo</span>}
          <b style={{ fontFamily: `"${k.fontHead}", system-ui` }}>{k.name}</b>
          <i style={{ background: k.primary }} /><i style={{ background: k.secondary }} />
        </div>
        <div className="bk-fields">
          <Field label="Brand name" value={k.name ?? ""} onChange={(v) => up({ name: v })} />
          <div className="three">{color("Primary", "primary")}{color("Secondary", "secondary")}{color("Background", "background")}</div>
          <div className="two">
            <label className="f">Headline font<select value={k.fontHead} onChange={(e) => up({ fontHead: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></label>
            <label className="f">Body font<select value={k.fontBody} onChange={(e) => up({ fontBody: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></label>
          </div>
          <div className="two">
            <Field label="Default CTA label" value={k.defaultCta?.label ?? ""} onChange={(v) => up({ defaultCta: { label: v, url: k.defaultCta?.url ?? "" } })} />
            <Field label="Default CTA link" value={k.defaultCta?.url ?? ""} onChange={(v) => up({ defaultCta: { label: k.defaultCta?.label ?? "", url: v } })} />
          </div>
          <Field label="Sign-off line" value={k.signoff ?? ""} onChange={(v) => up({ signoff: v })} />
          <label className="f">Logo (png, jpg, svg, webp)<input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setBusy("Uploading logo..."); try { await onLogo(f); setBusy("Logo saved."); } catch (x: any) { setBusy(x.message); } } }} /></label>
          <label className="check"><input type="checkbox" checked={k.useBrandTheme !== false} onChange={(e) => up({ useBrandTheme: e.target.checked })} /> Use the brand theme by default when Claude passes useBrandKit</label>
          <div className="row"><button className="btn primary" onClick={async () => { setBusy("Saving..."); try { await onSave({ ...k, defaultCta: k.defaultCta?.label && k.defaultCta?.url ? k.defaultCta : undefined }); setBusy("Brand kit saved."); } catch (x: any) { setBusy(x.message); } }}>Save brand kit</button><span className="fine" role="status">{busy}</span></div>
        </div>
      </div>
    </section>
  );
};
