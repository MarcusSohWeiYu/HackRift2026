// Draws docs/eval-context-chart.svg from a context-ab.mjs results file + its cases.json (for level and group).
// Grouped bars, top-1 understood: audio only vs with menu + conversation, per level. Colours from Voca_Pitch_Deck.html.
// Usage: node scripts/context-chart.mjs <results.json> <cases.json> <model> <date> [group=order]
import { readFileSync, writeFileSync } from "node:fs";

const [resultsPath, casesPath, model, date, group = "order"] = process.argv.slice(2);
const rows = JSON.parse(readFileSync(resultsPath, "utf8"));
const meta = Object.fromEntries(JSON.parse(readFileSync(casesPath, "utf8")).map((c) => [c.id, c]));
const LEVELS = ["mild", "moderate", "severe"];
const sel = rows.filter((r) => meta[r.id].group === group);
const stat = (lv, mode) => {
  const rs = sel.filter((r) => meta[r.id].level === lv);
  return { k: rs.filter((r) => r[mode].top1).length, n: rs.length };
};
const n = stat("mild", "without").n;

const W = 1600, H = 900, X0 = 170, Y0 = 720, PH = 500, GW = (W - X0 - 80) / 3, BW = 180;
const BLUE = "#003D96", YEL = "#FFC94D", OFF = "#F6F6F6", SKY = "#CFE0F7", GREY = "#6B7A90";
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif">
<rect width="${W}" height="${H}" fill="${OFF}"/>
<text x="${X0}" y="90" font-size="52" font-weight="700" fill="${BLUE}">Understood first time (top-1)</text>
<rect x="${X0}" y="120" width="34" height="34" fill="${SKY}" stroke="${BLUE}" stroke-width="2"/><text x="${X0 + 46}" y="148" font-size="32" fill="${BLUE}">Audio only</text>
<rect x="${X0 + 290}" y="120" width="34" height="34" fill="${BLUE}"/><text x="${X0 + 336}" y="148" font-size="32" fill="${BLUE}">With menu + conversation</text>
`;
for (const p of [0, 50, 100]) {
  const y = Y0 - (PH * p) / 100;
  s += `<line x1="${X0}" x2="${W - 80}" y1="${y}" y2="${y}" stroke="${BLUE}" stroke-opacity="${p ? 0.15 : 0.6}" stroke-width="2"/>`;
  s += `<text x="${X0 - 20}" y="${y + 11}" font-size="30" fill="${GREY}" text-anchor="end">${p}%</text>\n`;
}
LEVELS.forEach((lv, i) => {
  const cx = X0 + GW * i + GW / 2;
  [["without", SKY, -BW / 2 - 8], ["with", BLUE, BW / 2 + 8]].forEach(([mode, fill, dx]) => {
    const { k, n } = stat(lv, mode);
    const h = (PH * k) / n, x = cx + dx - BW / 2;
    s += `<rect x="${x}" y="${Y0 - h}" width="${BW}" height="${h}" fill="${fill}" ${mode === "without" ? `stroke="${BLUE}" stroke-width="2"` : ""}/>`;
    s += `<text x="${x + BW / 2}" y="${Y0 - h - 16}" font-size="40" font-weight="700" fill="${BLUE}" text-anchor="middle">${Math.round((100 * k) / n)}%</text>`;
    s += `<text x="${x + BW / 2}" y="${Y0 - h - 62}" font-size="26" fill="${GREY}" text-anchor="middle">${k}/${n}</text>\n`;
  });
  s += `<text x="${cx}" y="${Y0 + 54}" font-size="40" font-weight="700" fill="${BLUE}" text-anchor="middle">${lv[0].toUpperCase() + lv.slice(1)}</text>\n`;
});
s += `<text x="${X0}" y="${H - 62}" font-size="26" fill="${GREY}">Synthetic dysarthric speech (Kokoro TTS + distortion, not real patients), café ordering, n=${n} per level,</text>
<text x="${X0}" y="${H - 26}" font-size="26" fill="${GREY}">Gemini ${model}, ${date}, one run. Correct = word error rate ≤ 25% vs the intended sentence.</text>
</svg>
`;
writeFileSync("docs/eval-context-chart.svg", s);
console.log("wrote docs/eval-context-chart.svg");
