// Draws docs/eval-real-chart.svg from a context-ab.mjs run on data/datasets/torgo-board (make-torgo-board.py).
// Grouped bars, top-1: audio only vs with word board + "Which one?", per TORGO speaker severity. Style of context-chart.mjs.
// Usage: node scripts/real-chart.mjs <results.json> <cases.json> <model> <date>
import { readFileSync, writeFileSync } from "node:fs";

const [resultsPath, casesPath, model, date] = process.argv.slice(2);
const rows = JSON.parse(readFileSync(resultsPath, "utf8"));
const meta = Object.fromEntries(JSON.parse(readFileSync(casesPath, "utf8")).map((c) => [c.id, c]));
const GROUPS = [["severe", "Severe"], ["moderate-severe", "Mod.-severe"], ["moderate", "Moderate"], ["mild", "Mild"]];
const stat = (sev, mode) => {
  const rs = rows.filter((r) => meta[r.id].severity === sev);
  return { k: rs.filter((r) => r[mode].top1).length, n: rs.length };
};

// Projector: 1920×1080, no text under 30 px.
const W = 1920, H = 1080, X0 = 190, Y0 = 800, PH = 520, GW = (W - X0 - 80) / GROUPS.length, BW = 160;
const BLUE = "#003D96", OFF = "#F6F6F6", SKY = "#CFE0F7", GREY = "#6B7A90";
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif">
<rect width="${W}" height="${H}" fill="${OFF}"/>
<text x="${X0}" y="96" font-size="56" font-weight="700" fill="${BLUE}">Real dysarthric speech (CP/ALS), one word: right first time</text>
<rect x="${X0}" y="130" width="40" height="40" fill="${SKY}" stroke="${BLUE}" stroke-width="2"/><text x="${X0 + 54}" y="164" font-size="38" fill="${BLUE}">Audio only</text>
<rect x="${X0 + 340}" y="130" width="40" height="40" fill="${BLUE}"/><text x="${X0 + 394}" y="164" font-size="38" fill="${BLUE}">With word board + "Which one?"</text>
`;
for (const p of [0, 50, 100]) {
  const y = Y0 - (PH * p) / 100;
  s += `<line x1="${X0}" x2="${W - 80}" y1="${y}" y2="${y}" stroke="${BLUE}" stroke-opacity="${p ? 0.15 : 0.6}" stroke-width="2"/>`;
  s += `<text x="${X0 - 20}" y="${y + 12}" font-size="34" fill="${GREY}" text-anchor="end">${p}%</text>\n`;
}
GROUPS.forEach(([sev, label], i) => {
  const cx = X0 + GW * i + GW / 2;
  [["without", SKY, -BW / 2 - 8], ["with", BLUE, BW / 2 + 8]].forEach(([mode, fill, dx]) => {
    const { k, n } = stat(sev, mode);
    const h = (PH * k) / n, x = cx + dx - BW / 2;
    s += `<rect x="${x}" y="${Y0 - h}" width="${BW}" height="${h}" fill="${fill}" ${mode === "without" ? `stroke="${BLUE}" stroke-width="2"` : ""}/>`;
    s += `<text x="${x + BW / 2}" y="${Y0 - h - 16}" font-size="48" font-weight="700" fill="${BLUE}" text-anchor="middle">${Math.round((100 * k) / n)}%</text>`;
    s += `<text x="${x + BW / 2}" y="${Y0 - h - 74}" font-size="34" fill="${GREY}" text-anchor="middle">${k}/${n}</text>\n`;
  });
  s += `<text x="${cx}" y="${Y0 + 60}" font-size="44" font-weight="700" fill="${BLUE}" text-anchor="middle">${label}</text>\n`;
  s += `<text x="${cx}" y="${Y0 + 104}" font-size="32" fill="${GREY}" text-anchor="middle">n=${stat(sev, "with").n}</text>\n`;
});
s += `<text x="${X0}" y="${H - 70}" font-size="30" fill="${GREY}">TORGO recordings of 8 speakers with dysarthria (CP or ALS), one word each, board of 8 words. Guessing = 12.5%.</text>
<text x="${X0}" y="${H - 28}" font-size="30" fill="${GREY}">Gemini ${model}, ${date}, one run, n=${rows.length}. Correct = the target word and no other board word.</text>
</svg>
`;
writeFileSync("docs/eval-real-chart.svg", s);
console.log("wrote docs/eval-real-chart.svg");
