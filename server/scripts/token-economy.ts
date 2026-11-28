// Token economy: measures how much smaller a patch_project call is than re-sending a storyboard. tokens ~= JSON chars / 4.
// Usage: BASE=http://localhost:3101 npx tsx scripts/token-economy.ts
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { founder_pitch, outbound } from "@hookline/schema";
import { playbook } from "../src/playbook.js";

const tok = (v: unknown) => { const n = JSON.stringify(v).length; return { chars: n, tokens: Math.round(n / 4) }; };
const strip = (sb: any) => { const c = structuredClone(sb); delete c.assets; return c; }; // assets are server-side, never re-sent
const out: Record<string, unknown> = {};

out.full_storyboard_outbound_25s = tok({ storyboard: strip(outbound) });
out.full_storyboard_founder_pitch_300s = tok({ storyboard: strip(founder_pitch) });

const patchSmall = [{ op: "replace", path: "/storyboard/scenes/0/text", value: "Priya, month-end shouldn't take *37 hours*" }, { op: "replace", path: "/storyboard/theme", value: "neon_night" }];
const patchBig = [
  ...patchSmall,
  { op: "replace", path: "/storyboard/music/track", value: "warm_pulse" },
  { op: "replace", path: "/storyboard/scenes/5/cta/label", value: "Grab 15 minutes" },
  { op: "replace", path: "/storyboard/scenes/2/stat/value", value: "40 hrs" },
];
out.patch_2_ops = tok({ ops: patchSmall });
out.patch_5_ops = tok({ ops: patchBig });

const brief = { goal: "Book a 15-minute call", audience: "Head of Finance", offer: "Close the books in a day", prospect: { name: "Priya Shah", company: "Acme" }, format: "outbound" };
out.start_project_with_brand_kit = tok({ ...brief, useBrandKit: true });
out.start_project_without_brand_kit = tok({ ...brief, cta: { label: "Book 15 minutes", url: "https://cal.com/vikas/15" }, voice: "my_recording", theme: "brand", tone: "confident", aspect: "9:16", captions: "karaoke" });
out.get_playbook_one_time = tok(playbook("outbound"));

const client = new Client({ name: "token-economy", version: "0" });
await client.connect(new StreamableHTTPClientTransport(new URL(`${process.env.BASE ?? "http://localhost:3101"}/mcp/demo`)));
const get = async (view: string) => JSON.parse(((await client.callTool({ name: "get_project", arguments: { projectId: "pdemo", view } })) as any).content[0].text);
out.get_project_summary = tok(await get("summary"));
out.get_project_full = tok(await get("full"));

const r = (a: any, b: any) => `${(a.tokens / b.tokens).toFixed(0)}x`;
console.log(JSON.stringify(out, null, 1));
console.log("ratios:", JSON.stringify({
  outbound_full_vs_2op_patch: r(out.full_storyboard_outbound_25s, out.patch_2_ops),
  outbound_full_vs_5op_patch: r(out.full_storyboard_outbound_25s, out.patch_5_ops),
  pitch_full_vs_2op_patch: r(out.full_storyboard_founder_pitch_300s, out.patch_2_ops),
  brief_without_vs_with_kit: r(out.start_project_without_brand_kit, out.start_project_with_brand_kit),
  full_vs_summary_read: r(out.get_project_full, out.get_project_summary),
}));
process.exit(0);
