// QA stills: renders key frames of every new scene in every theme (bundle once, then renderStill) into hookline/out/check/p7-*.png.
// Usage: node scripts/render-check.mjs [theme ...] [--wide]
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { showcase } from "@hookline/schema";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "../../out/check"); mkdirSync(out, { recursive: true });
const args = process.argv.slice(2);
const wide = args.includes("--wide");
const themes = args.filter((a) => !a.startsWith("--")).length ? args.filter((a) => !a.startsWith("--")) : ["bold_creator", "clean_saas", "neon_night", "editorial", "brand"];
const BRAND = { name: "Hookline", primary: "#FF4F00", secondary: "#FFB703", background: "#0F172A", fontHead: "Space Grotesk", fontBody: "Inter", logoUrl: "logo-hookline.svg" };
// scene start frames at 30 fps (3,4,5,4,5,5,4 s) and the frame to capture inside each
const starts = []; let at = 0; for (const s of showcase.scenes) { starts.push(at); at += Math.round(s.durationSec * 30); }
const shots = [["hook", 0, 50], ["title", 1, 70], ["zoom", 2, 120], ["logos", 3, 90], ["ba-mid", 4, 26], ["ba", 4, 100], ["quote", 5, 110], ["cta", 6, 70]];

const serveUrl = await bundle({ entryPoint: resolve(root, "src/entry.ts"), publicDir: resolve(root, "public"), webpackOverride: (c) => ({ ...c, resolve: { ...c.resolve, extensionAlias: { ".js": [".ts", ".tsx", ".js"] } } }) });
const id = wide ? "ShowcaseWide" : "Showcase";
for (const theme of themes) {
  const props = { storyboard: { ...showcase, theme, aspect: wide ? "16:9" : "9:16", ...(theme === "brand" ? { brand: BRAND } : {}) } };
  const comp = await selectComposition({ serveUrl, id, inputProps: props });
  for (const [name, si, off] of shots) {
    const file = resolve(out, `p7-${theme}${wide ? "-wide" : ""}-${name}.png`);
    await renderStill({ composition: comp, serveUrl, output: file, frame: starts[si] + off, inputProps: props });
    console.log("wrote", file);
  }
}
