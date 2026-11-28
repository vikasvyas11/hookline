// Procedural audio, no downloads, no samples: ffmpeg synthesises everything (aevalsrc / anoisesrc), so there is nothing to license.
// Outputs seed/music/*.mp3 + seed/sfx/*.mp3, mirrored into packages/composition/public/ for Remotion renders.
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const L = 16; // beds are exactly 16 s and built only from frequencies k/16 Hz and 1/16-Hz-multiple LFOs, so they loop seamlessly
const snap = (f) => Math.round(f * L) / L;
const TAU = "2*PI";
const ff = (args) => { const r = spawnSync("ffmpeg", ["-y", "-v", "error", ...args], { encoding: "utf8" }); if (r.status) { console.error(r.stderr); process.exit(1); } };
const out = (kind, name) => { mkdirSync(resolve(root, "seed", kind), { recursive: true }); return resolve(root, "seed", kind, name + ".mp3"); };
const synth = (expr, file, filters, dur) =>
  ff(["-f", "lavfi", "-i", `aevalsrc='${expr}':s=44100:d=${dur}`, "-af", filters, "-t", String(dur), "-ac", "2", "-b:a", "128k", file]);
const voice = (f, amp, lfo, ph = 0) => `${amp}*sin(${TAU}*${snap(f)}*t+${ph})*(0.65+0.35*sin(${TAU}*${lfo / L}*t+${ph}))`;
const pair = (f, amp, lfo) => `${voice(f, amp, lfo)}+${voice(f * 1.004, amp * 0.8, lfo + 1, 1.3)}`; // detuned pair = chorus

// 1. soft_pad: Am(add9) pad, slow swell
const pad = [110, 164.81, 220, 261.63, 329.63, 493.88].map((f, i) => pair(f, 0.07 - i * 0.006, 1 + (i % 3))).join("+");
synth(pad, out("music", "soft_pad"), "lowpass=f=1400,highpass=f=70,volume=2,alimiter=limit=0.8", L);

// 2. warm_pulse: Fmaj7 pad + pulsing sub bass at 120 bpm
const pad2 = [87.31, 130.81, 174.61, 220, 329.63].map((f, i) => pair(f, 0.055 - i * 0.005, 1 + (i % 2))).join("+");
const bass = `0.28*sin(${TAU}*${snap(43.65)}*t)*pow(0.5+0.5*sin(${TAU}*2*t-1.57),2.5)`;
synth(`${pad2}+${bass}`, out("music", "warm_pulse"), "lowpass=f=900,highpass=f=35,volume=2,alimiter=limit=0.8", L);

// 3. bright_arp: soft plucked arpeggio (C add9 / G / Am / F) over a light pad
const chords = [[261.63, 329.63, 392, 587.33], [196, 246.94, 293.66, 392], [220, 261.63, 329.63, 440], [174.61, 220, 261.63, 349.23]];
const step = 0.25, per = 2; // 8 steps per chord, 2 s per chord -> 8 s per progression x 2
const note = (fs) => {
  // pick note index = floor(mod(t,0.25*4)/0.25) within the chord, chord = floor(mod(t,8)/2)
  const n = (k) => fs[k];
  return `if(lt(mod(t,1),0.25),${n(0)},if(lt(mod(t,1),0.5),${n(1)},if(lt(mod(t,1),0.75),${n(2)},${n(3)})))`;
};
const arp = `0.22*sin(${TAU}*(${[0, 1, 2, 3].map((c) => `if(eq(floor(mod(t,8)/2),${c}),${note(chords[c])},0)`).join("+")})*mod(t,${step}))*pow(1-mod(t,${step})/${step},2.2)*min(1,mod(t,${step})*120)`;
const padArp = [130.81, 196, 261.63].map((f) => pair(f, 0.025, 1)).join("+");
synth(`${arp}+${padArp}`, out("music", "bright_arp"), "lowpass=f=3200,highpass=f=90,aecho=0.6:0.5:230:0.25,volume=7,alimiter=limit=0.8", L);

// SFX
// whoosh: pink noise through a band-pass whose centre sweeps up then down, with a smooth swell envelope
{
  const cmds = [];
  for (let i = 0; i <= 14; i++) { const t = (i * 0.05).toFixed(2); const x = i / 14; const f = Math.round(380 + 3600 * Math.sin(Math.PI * Math.min(1, x * 1.15))); cmds.push(`${t} bandpass f ${f}`); }
  ff(["-f", "lavfi", "-i", "anoisesrc=d=0.8:c=pink:r=44100:a=0.9", "-af",
    `asendcmd=c='${cmds.join(";")}',bandpass=f=400:width_type=q:w=0.9,afade=t=in:d=0.28:curve=qsin,afade=t=out:st=0.3:d=0.45:curve=exp,highpass=f=200,volume=2.4,alimiter=limit=0.9`,
    "-ac", "2", "-b:a", "128k", out("sfx", "whoosh")]);
}
// pop: short pitched-down chirp
synth(`0.9*sin(${TAU}*(150*t+780*(1-exp(-45*t))/45))*exp(-t*26)`, out("sfx", "pop"), "highpass=f=90,alimiter=limit=0.9", 0.2);
// ding: soft two-partial bell
synth(`0.5*sin(${TAU}*988*t)*exp(-t*7)+0.25*sin(${TAU}*1480*t)*exp(-t*9)+0.12*sin(${TAU}*2217*t)*exp(-t*14)`, out("sfx", "ding"), "aecho=0.5:0.5:90:0.25,volume=2.2,alimiter=limit=0.9", 0.9);

for (const k of ["music", "sfx"]) {
  const pub = resolve(root, "packages/composition/public", k); mkdirSync(pub, { recursive: true });
  for (const f of k === "music" ? ["soft_pad", "warm_pulse", "bright_arp"] : ["whoosh", "pop", "ding"]) copyFileSync(out(k, f), resolve(pub, f + ".mp3"));
}
console.log("audio generated");
