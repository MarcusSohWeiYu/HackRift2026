// Builds data/datasets/order-ab/ (git-ignored) for scripts/context-ab.mjs: Kokoro fake dysarthric clips
// (make-fake-kokoro.py) + a drawn menu board + the partner's last line. Menus are rendered with the installed
// Google Chrome (headless screenshot) and converted to JPEG with macOS sips. macOS only.
// Usage: node scripts/make-order-ab.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const OUT = "data/datasets/order-ab";
const KOKORO = "../fake-kokoro";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
mkdirSync(OUT, { recursive: true });

// Every board lists several plausible items, not only the answer. Footer = what a real stall board shows.
const MENUS = {
  drinks: { title: "DRINKS", items: [["Coffee", "1.60"], ["Coffee with milk", "1.80"], ["Tea", "1.50"], ["Iced lemon tea", "2.20"], ["Lime juice", "2.00"], ["Orange juice", "2.50"], ["Hot chocolate", "2.00"], ["Bottled water", "1.20"]] },
  food: { title: "RICE & NOODLES", items: [["Chicken rice", "4.50"], ["Roast duck rice", "5.00"], ["Fish soup", "5.50"], ["Fried noodles", "4.00"], ["Chicken curry", "5.00"], ["Fish and chips", "6.50"], ["Vegetable rice", "4.00"], ["Fried egg", "0.80"]] },
};
const FOOT = "Takeaway +$0.20 · Cards accepted";

for (const [name, m] of Object.entries(MENUS)) {
  const jpg = join(OUT, `menu-${name}.jpg`);
  if (existsSync(jpg)) continue;
  const rows = m.items.map(([n, p]) => `<tr><td>${n}</td><td>$${p}</td></tr>`).join("");
  const html = `<!doctype html><html><body style="margin:0;background:#2b2b2b;font-family:Arial">
<div style="margin:30px auto;width:640px;background:#1d3b2a;color:#fff;border:14px solid #6b4a2b;padding:24px 40px">
<h1 style="text-align:center;font-size:44px;margin:0 0 16px">${m.title}</h1>
<table style="width:100%;color:#fff;font-size:30px;line-height:1.55">${rows}</table>
<p style="text-align:center;font-size:22px;margin:16px 0 0;color:#ffe9a8">${FOOT}</p></div></body></html>`;
  const htmlPath = join(OUT, `menu-${name}.html`);
  writeFileSync(htmlPath, html);
  const png = join(OUT, `menu-${name}.png`);
  execFileSync(CHROME, ["--headless", "--disable-gpu", "--hide-scrollbars", `--screenshot=${png}`, "--window-size=768,720", `file://${process.cwd()}/${htmlPath}`], { stdio: "ignore" });
  execFileSync("sips", ["-s", "format", "jpeg", png, "--out", jpg], { stdio: "ignore" });
}

const ORDER = "What would you like?";
const MORE = "Anything else?";
// [kokoro sentence id, truth, menu or null, partner line, group]
const SENTENCES = [
  ["k12", "I'd like a coffee with milk, no sugar.", "drinks", ORDER, "order"],
  ["k25", "Can I have an iced lemon tea, please?", "drinks", ORDER, "order"],
  ["k18", "I want the chicken, not the fish.", "food", ORDER, "order"],
  ["k26", "One chicken rice, please.", "food", ORDER, "order"],
  ["k27", "I want this one.", "food", ORDER, "order"],
  ["k28", "Less sugar, please.", "drinks", MORE, "order"],
  ["k29", "Can I have the bill?", "food", MORE, "order"],
  ["k30", "Takeaway, please.", "food", MORE, "order"],
  ["k31", "Can I pay by card?", "food", MORE, "order"],
  ["k32", "No chilli, please.", "food", MORE, "order"],
  // Everyday: conversation only, no image.
  ["k03", "My back hurts a lot today.", null, "How are you feeling today?", "everyday"],
  ["k07", "I'm cold, can I have a blanket?", null, "Are you comfortable?", "everyday"],
  ["k22", "I'm tired, I want to lie down.", null, "What do you want to do now?", "everyday"],
];
const cases = SENTENCES.flatMap(([k, truth, menu, partner, group]) =>
  ["mil", "mod", "sev"].map((lv) => ({
    id: `${k}-${lv}`, group, level: { mil: "mild", mod: "moderate", sev: "severe" }[lv], truth,
    audio: `${KOKORO}/${k}-${lv}.webm`, ...(menu && { image: `menu-${menu}.jpg` }), pointing: false,
    conversation: [{ who: "partner", text: partner }],
  })),
);
for (const c of cases) if (!existsSync(join(OUT, c.audio))) throw new Error(`missing ${c.audio}: run make-fake-kokoro.py`);
writeFileSync(join(OUT, "cases.json"), JSON.stringify(cases, null, 1));
console.log(`${cases.length} cases → ${OUT}/cases.json (≈${cases.length * 4} Gemini calls for one A/B run)`);
