// Renders fixtures to MP4 + a still at frame 15 into hookline/out (git-ignored).
// Usage: node scripts/render-all.mjs [CompositionId ...]   (default: the 3 fixtures)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const out = resolve(root, "../../out");
mkdirSync(resolve(out, "stills"), { recursive: true });

const ph = resolve(root, "public/placeholder-talk.mp4");
if (!existsSync(ph)) {
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=size=1080x1920:rate=30",
    "-f", "lavfi", "-i", "sine=frequency=220:sample_rate=48000", "-t", "20", "-c:v", "libx264", "-pix_fmt", "yuv420p",
    "-preset", "veryfast", "-crf", "20", "-g", "15", "-bf", "0", "-r", "30", "-movflags", "+faststart", "-af", "volume=0.08", "-c:a", "aac", "-shortest", ph], { stdio: "inherit" });
}

const ids = process.argv.slice(2).length ? process.argv.slice(2) : ["Outbound", "Intro", "Explainer"];
const run = (args) => execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["remotion", ...args], { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
for (const id of ids) {
  run(["still", "src/entry.ts", id, `../../out/stills/${id}-f15.png`, "--frame=15"]);
  if (!process.env.STILLS_ONLY) run(["render", "src/entry.ts", id, `../../out/${id}.mp4`]);
}
