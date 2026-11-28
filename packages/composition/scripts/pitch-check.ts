import { founder_pitch } from "@hookline/schema";
const secs: number[] = []; let cur = 0;
for (const s of founder_pitch.scenes) { if (s.type === "title" && s.id !== "t1" || false) { secs.push(cur); cur = 0; } cur += s.durationSec; }
secs.push(cur);
console.log("section seconds:", secs.join(" / "), " total:", secs.reduce((a, b) => a + b, 0));
