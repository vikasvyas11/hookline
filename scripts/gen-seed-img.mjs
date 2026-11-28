// Generates the SVG placeholder images used by the demo/fixtures: a fake dashboard "screenshot", six fictional logos, and the Hookline brand logo.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dir = resolve(root, "seed/img"); mkdirSync(dir, { recursive: true });
const pub = resolve(root, "packages/composition/public"); mkdirSync(pub, { recursive: true });
const files = {};

const bars = [38, 52, 44, 68, 59, 82, 74, 96].map((h, i) => `<rect x="${70 + i * 78}" y="${520 - h * 2.6}" width="52" height="${h * 2.6}" rx="10" fill="${i === 7 ? "#4F46E5" : "#C7CBF5"}"/>`).join("");
const rows = ["Uber Eats        $48.20     matched", "Notion Labs     $120.00    matched", "Delta Air        $412.90    needs receipt", "WeWork            $890.00    matched", "AWS                $2,310.55  matched"].map((t, i) =>
  `<g transform="translate(70 ${640 + i * 56})"><rect width="1000" height="44" rx="10" fill="${i % 2 ? "#F4F5FB" : "#FFFFFF"}"/><circle cx="26" cy="22" r="9" fill="${t.includes("needs") ? "#F59E0B" : "#10B981"}"/><text x="56" y="29" font-family="Inter, Arial, sans-serif" font-size="22" fill="#1F2347" xml:space="preserve">${t}</text></g>`).join("");
files["slide-dashboard.svg"] = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
<rect width="1600" height="1000" fill="#EEF0FA"/>
<rect x="0" y="0" width="1600" height="84" fill="#FFFFFF"/><circle cx="52" cy="42" r="16" fill="#4F46E5"/><text x="86" y="52" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="30" fill="#0F1226">Month-end close</text>
<g font-family="Inter, Arial, sans-serif"><rect x="1190" y="22" width="150" height="40" rx="20" fill="#E0E7FF"/><text x="1215" y="49" font-size="20" font-weight="700" fill="#4F46E5">November</text><rect x="1360" y="22" width="190" height="40" rx="20" fill="#4F46E5"/><text x="1388" y="49" font-size="20" font-weight="700" fill="#fff">Close books</text></g>
<g font-family="Inter, Arial, sans-serif">
<rect x="50" y="120" width="480" height="150" rx="24" fill="#fff"/><text x="84" y="170" font-size="22" fill="#5B6078">Cards reconciled</text><text x="84" y="232" font-size="62" font-weight="800" fill="#0F1226">3,968</text>
<rect x="560" y="120" width="480" height="150" rx="24" fill="#fff"/><text x="594" y="170" font-size="22" fill="#5B6078">Hours saved</text><text x="594" y="232" font-size="62" font-weight="800" fill="#4F46E5">37 hrs</text>
<rect x="1070" y="120" width="480" height="150" rx="24" fill="#fff"/><text x="1104" y="170" font-size="22" fill="#5B6078">Policy flags</text><text x="1104" y="232" font-size="62" font-weight="800" fill="#06B6D4">12</text>
</g>
<rect x="50" y="300" width="760" height="600" rx="28" fill="#fff"/><text x="84" y="356" font-family="Inter, Arial, sans-serif" font-size="26" font-weight="800" fill="#0F1226">Close progress by day</text>
<g transform="translate(34 40)">${bars}</g>
<rect x="840" y="300" width="710" height="600" rx="28" fill="#fff"/><text x="874" y="356" font-family="Inter, Arial, sans-serif" font-size="26" font-weight="800" fill="#0F1226">Latest swipes</text>
<g transform="translate(804 -220) scale(0.68)" >${rows}</g>
</svg>`;

const logo = (name, color, shape) => `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="240" viewBox="0 0 640 240"><g transform="translate(40 60)">${shape(color)}</g><text x="${name.length > 6 ? 170 : 180}" y="140" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="${name.length > 6 ? 62 : 70}" fill="#1A1D3A">${name}</text></svg>`;
const shapes = {
  acme: (c) => `<rect width="110" height="110" rx="28" fill="${c}"/><path d="M30 80 L55 28 L80 80 Z" fill="#fff"/>`,
  globex: (c) => `<circle cx="55" cy="55" r="55" fill="${c}"/><ellipse cx="55" cy="55" rx="55" ry="22" fill="none" stroke="#fff" stroke-width="8"/>`,
  orbit: (c) => `<circle cx="55" cy="55" r="52" fill="none" stroke="${c}" stroke-width="12"/><circle cx="96" cy="26" r="16" fill="${c}"/>`,
  kestrel: (c) => `<path d="M0 90 L55 8 L110 90 L55 64 Z" fill="${c}"/>`,
  nimbus: (c) => `<g fill="${c}"><circle cx="34" cy="62" r="28"/><circle cx="66" cy="42" r="34"/><circle cx="90" cy="68" r="24"/><rect x="20" y="62" width="82" height="30" rx="15"/></g>`,
  vertex: (c) => `<path d="M55 0 L110 55 L55 110 L0 55 Z" fill="${c}"/><path d="M55 30 L80 55 L55 80 L30 55 Z" fill="#fff"/>`,
};
const L = [["Acme", "#4F46E5", "acme"], ["Globex", "#0EA5E9", "globex"], ["Orbit", "#F97316", "orbit"], ["Kestrel", "#10B981", "kestrel"], ["Nimbus", "#8B5CF6", "nimbus"], ["Vertex", "#E11D48", "vertex"]];
for (const [n, c, s] of L) files[`logo-${n.toLowerCase()}.svg`] = logo(n, c, shapes[s]);
files["logo-hookline.svg"] = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" rx="64" fill="#FF4F00"/><path d="M104 74 L190 128 L104 182 Z" fill="#fff"/><path d="M70 196 C70 226 130 226 150 196" fill="none" stroke="#FFB703" stroke-width="14" stroke-linecap="round"/></svg>`;
for (const [f, c] of Object.entries(files)) { writeFileSync(resolve(dir, f), c); copyFileSync(resolve(dir, f), resolve(pub, f)); }
console.log("images:", Object.keys(files).join(", "));
