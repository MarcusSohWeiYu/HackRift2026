// Draws docs/eval-learning-chart.svg from a learn-ab.mjs results file. Same look as context-chart.mjs:
// before vs after one helper fix, for the test clips (top-1, top-3) and the unrelated no-harm clips (top-1).
// Usage: node scripts/learn-chart.mjs <learn-ab results.json> <model> <date>
import { readFileSync, writeFileSync } from "node:fs";

const [resultsPath, model, date] = process.argv.slice(2);
const o = JSON.parse(readFileSync(resultsPath, "utf8"));
const k = (rows, f) => ({ k: rows.filter((r) => r[f]).length, n: rows.length });
const GROUPS = [
  ["First try (top-1)", k(o.before, "top1"), k(o.after, "top1")],
  ["In the 3 choices", k(o.before, "top3"), k(o.after, "top3")],
  ["Unrelated (top-1)", k(o.noHarmBefore, "top1"), k(o.noHarmAfter, "top1")],
];

// Sized for a projector: 1920 wide, no text under 30 px.
const W = 1920, H = 1080, X0 = 190, Y0 = 820, PH = 540, GW = (W - X0 - 80) / 3, BW = 220;
const BLUE = "#003D96", SKY = "#CFE0F7", OFF = "#F6F6F6", GREY = "#6B7A90";
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif">
<rect width="${W}" height="${H}" fill="${OFF}"/>
<text x="${X0}" y="96" font-size="60" font-weight="700" fill="${BLUE}">After one helper fix</text>
<rect x="${X0}" y="130" width="40" height="40" fill="${SKY}" stroke="${BLUE}" stroke-width="2"/><text x="${X0 + 54}" y="164" font-size="38" fill="${BLUE}">Before the fix</text>
<rect x="${X0 + 340}" y="130" width="40" height="40" fill="${BLUE}"/><text x="${X0 + 394}" y="164" font-size="38" fill="${BLUE}">After (a different recording)</text>
`;
for (const p of [0, 50, 100]) {
  const y = Y0 - (PH * p) / 100;
  s += `<line x1="${X0}" x2="${W - 80}" y1="${y}" y2="${y}" stroke="${BLUE}" stroke-opacity="${p ? 0.15 : 0.6}" stroke-width="2"/>`;
  s += `<text x="${X0 - 20}" y="${y + 12}" font-size="34" fill="${GREY}" text-anchor="end">${p}%</text>\n`;
}
GROUPS.forEach(([label, before, after], i) => {
  const cx = X0 + GW * i + GW / 2;
  [[before, SKY, -BW / 2 - 8], [after, BLUE, BW / 2 + 8]].forEach(([{ k, n }, fill, dx]) => {
    const h = (PH * k) / n, x = cx + dx - BW / 2;
    s += `<rect x="${x}" y="${Y0 - h}" width="${BW}" height="${h}" fill="${fill}" ${fill === SKY ? `stroke="${BLUE}" stroke-width="2"` : ""}/>`;
    s += `<text x="${x + BW / 2}" y="${Y0 - h - 16}" font-size="48" font-weight="700" fill="${BLUE}" text-anchor="middle">${Math.round((100 * k) / n)}%</text>`;
    s += `<text x="${x + BW / 2}" y="${Y0 - h - 74}" font-size="34" fill="${GREY}" text-anchor="middle">${k}/${n}</text>\n`;
  });
  s += `<text x="${cx}" y="${Y0 + 64}" font-size="44" font-weight="700" fill="${BLUE}" text-anchor="middle">${label}</text>\n`;
});
s += `<text x="${X0}" y="${H - 70}" font-size="30" fill="${GREY}">Synthetic dysarthric speech (Kokoro TTS + distortion, not real patients). ${o.plan.length} sentences that failed; fix made on one clip,</text>
<text x="${X0}" y="${H - 28}" font-size="30" fill="${GREY}">tested on another. Gemini ${model}, ${date}, one run. Correct = word error rate ≤ 25%.</text>
</svg>
`;
writeFileSync("docs/eval-learning-chart.svg", s);
console.log("wrote docs/eval-learning-chart.svg");
