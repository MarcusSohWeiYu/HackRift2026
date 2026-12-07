// Built-in camera scenes for the glasses simulator, drawn on a canvas (no image assets).
// Every scene is drawn at SCENE_W × SCENE_H; items carry normalised centres so presets can
// point at them.

export const SCENE_W = 1280;
export const SCENE_H = 720;

export type SceneId = "hawker" | "home" | "body";
export type Point = { x: number; y: number };
export type SceneItem = { label: string; at: Point };

export const SCENES: { id: SceneId; label: string }[] = [
  { id: "hawker", label: "Hawker drinks board" },
  { id: "home", label: "At home" },
  { id: "body", label: "Body / pain" },
];

const n = (x: number, y: number): Point => ({ x: x / SCENE_W, y: y / SCENE_H });
const EMOJI = "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
const SANS = "Helvetica, Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif";

// ─── Hawker drinks board ─────────────────────────────────────────────────────

type Drink = [name: string, zh: string, hot: string, iced: string];
const DRINKS: Drink[][] = [
  [
    ["Kopi", "咖啡", "1.40", "1.80"],
    ["Kopi O", "咖啡乌", "1.20", "1.60"],
    ["Kopi C", "咖啡西", "1.50", "1.90"],
    ["Kopi Siew Dai", "咖啡少甜", "1.40", "1.80"],
    ["Teh", "茶", "1.40", "1.80"],
    ["Teh O", "茶乌", "1.20", "1.60"],
    ["Teh C", "茶西", "1.50", "1.90"],
  ],
  [
    ["Teh Peng", "茶冰", "—", "1.90"],
    ["Milo", "美禄", "1.80", "2.20"],
    ["Milo Dinosaur", "美禄恐龙", "—", "3.00"],
    ["Bandung", "玫瑰露", "—", "2.00"],
    ["Barley", "薏米水", "1.50", "1.80"],
    ["Lime Juice", "酸柑水", "—", "2.00"],
    ["Sugarcane", "甘蔗水", "—", "2.20"],
  ],
];
const COL_X = [190, 680];
const ROW_Y0 = 220;
const ROW_DY = 58;

function drawHawker(c: CanvasRenderingContext2D) {
  // Stall wall and fluorescent light
  c.fillStyle = "#c9b48f";
  c.fillRect(0, 0, SCENE_W, SCENE_H);
  c.fillStyle = "#b39c74";
  for (let y = 0; y < SCENE_H; y += 48) c.fillRect(0, y, SCENE_W, 2);
  // Board with wooden frame
  c.fillStyle = "#6b4423";
  c.fillRect(130, 30, 1020, 660);
  c.fillStyle = "#143d2e";
  c.fillRect(148, 48, 984, 624);

  c.textBaseline = "alphabetic";
  c.fillStyle = "#f6d34a";
  c.textAlign = "center";
  c.font = `bold 46px ${SANS}`;
  c.fillText("AH SENG DRINKS  亚成饮料", 640, 112);
  c.fillStyle = "#f6d34a55";
  c.fillRect(190, 132, 900, 2);

  DRINKS.forEach((col, ci) => {
    const x = COL_X[ci];
    c.font = `bold 20px ${SANS}`;
    c.fillStyle = "#e9e2c8";
    c.textAlign = "right";
    c.fillText("HOT 热", x + 340, 172);
    c.fillText("ICED 冻", x + 420, 172);
    col.forEach(([name, zh, hot, iced], ri) => {
      const y = ROW_Y0 + ri * ROW_DY;
      c.textAlign = "left";
      c.fillStyle = "#ffffff";
      c.font = `bold 29px ${SANS}`;
      c.fillText(name, x, y);
      c.fillStyle = "#cfe3d6";
      c.font = `19px ${SANS}`;
      c.fillText(zh, x, y + 22);
      c.textAlign = "right";
      c.fillStyle = "#f6d34a";
      c.font = `bold 27px ${SANS}`;
      c.fillText(hot, x + 340, y);
      c.fillText(iced, x + 420, y);
    });
  });

  c.textAlign = "center";
  c.fillStyle = "#e9e2c8";
  c.font = `20px ${SANS}`;
  c.fillText("Kosong = no sugar  ·  Siew dai = less sweet  ·  Ga dai = more sweet  ·  Peng = iced", 640, 640);
  c.font = `16px ${SANS}`;
  c.fillText("Takeaway +$0.20", 640, 664);
}

const HAWKER_ITEMS: SceneItem[] = DRINKS.flatMap((col, ci) =>
  col.map(([name], ri) => ({ label: name, at: n(COL_X[ci] - 16, ROW_Y0 + ri * ROW_DY - 10) })),
);

// ─── At home ─────────────────────────────────────────────────────────────────

function label(c: CanvasRenderingContext2D, text: string, x: number, y: number) {
  c.font = `bold 22px ${SANS}`;
  const w = c.measureText(text).width + 24;
  c.fillStyle = "#ffffff";
  c.strokeStyle = "#1f2937";
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(x - w / 2, y - 17, w, 34, 8);
  c.fill();
  c.stroke();
  c.fillStyle = "#111827";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, x, y + 1);
  c.textBaseline = "alphabetic";
}

function emoji(c: CanvasRenderingContext2D, e: string, x: number, y: number, size: number) {
  c.font = `${size}px ${EMOJI}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(e, x, y);
  c.textBaseline = "alphabetic";
}

function drawHome(c: CanvasRenderingContext2D) {
  c.fillStyle = "#efe6d6";
  c.fillRect(0, 0, SCENE_W, 480);
  c.fillStyle = "#b98b5e";
  c.fillRect(0, 480, SCENE_W, 240);
  c.fillStyle = "#a57a50";
  for (let x = 0; x < SCENE_W; x += 160) c.fillRect(x, 480, 3, 240);

  // Toilet door with sign
  c.fillStyle = "#8b5a33";
  c.fillRect(60, 110, 200, 490);
  c.fillStyle = "#d9b38c";
  c.beginPath();
  c.arc(230, 370, 9, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ffffff";
  c.fillRect(110, 170, 100, 80);
  emoji(c, "🚻", 160, 210, 56);
  label(c, "Toilet", 160, 290);

  // Light switch
  c.fillStyle = "#ffffff";
  c.strokeStyle = "#9ca3af";
  c.lineWidth = 2;
  c.fillRect(310, 300, 40, 60);
  c.strokeRect(310, 300, 40, 60);
  c.fillStyle = "#d1d5db";
  c.fillRect(322, 312, 16, 36);
  label(c, "Light switch", 330, 395);

  // TV on the wall
  c.fillStyle = "#111827";
  c.fillRect(470, 80, 340, 200);
  c.fillStyle = "#1e3a5f";
  c.fillRect(482, 92, 316, 176);
  emoji(c, "📺", 640, 180, 70);
  label(c, "TV", 640, 310);

  // Cabinet with objects
  c.fillStyle = "#7a4e2d";
  c.fillRect(400, 450, 560, 26);
  c.fillStyle = "#94643f";
  c.fillRect(420, 476, 520, 130);
  c.strokeStyle = "#6b4423";
  c.strokeRect(420, 476, 260, 130);
  c.strokeRect(680, 476, 260, 130);

  emoji(c, "🥛", 490, 405, 72);
  label(c, "Water", 490, 520);

  // TV remote
  c.save();
  c.translate(640, 430);
  c.rotate(-0.25);
  c.fillStyle = "#374151";
  c.beginPath();
  c.roundRect(-60, -14, 120, 28, 10);
  c.fill();
  c.fillStyle = "#ef4444";
  c.beginPath();
  c.arc(-42, 0, 6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#d1d5db";
  for (let i = 0; i < 4; i++) c.fillRect(-20 + i * 18, -5, 10, 10);
  c.restore();
  label(c, "Remote", 640, 560);

  emoji(c, "💊", 800, 410, 64);
  label(c, "Medicine", 800, 520);

  // Standing fan
  c.strokeStyle = "#9ca3af";
  c.lineWidth = 10;
  c.beginPath();
  c.moveTo(1110, 380);
  c.lineTo(1110, 620);
  c.stroke();
  c.fillStyle = "#6b7280";
  c.fillRect(1050, 616, 120, 16);
  c.fillStyle = "#e5e7eb";
  c.strokeStyle = "#6b7280";
  c.lineWidth = 4;
  c.beginPath();
  c.arc(1110, 300, 90, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = "#93c5fd";
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate(1110, 300);
    c.rotate((i * Math.PI * 2) / 3);
    c.beginPath();
    c.ellipse(0, -42, 20, 40, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  c.fillStyle = "#6b7280";
  c.beginPath();
  c.arc(1110, 300, 14, 0, Math.PI * 2);
  c.fill();
  label(c, "Fan", 1110, 420);
}

const HOME_ITEMS: SceneItem[] = [
  { label: "Toilet", at: n(160, 210) },
  { label: "Light switch", at: n(330, 330) },
  { label: "TV", at: n(640, 180) },
  { label: "Water", at: n(490, 405) },
  { label: "Remote", at: n(640, 430) },
  { label: "Medicine", at: n(800, 410) },
  { label: "Fan", at: n(1110, 300) },
];

// ─── Body / pain chart ───────────────────────────────────────────────────────

function limb(c: CanvasRenderingContext2D, pts: [number, number][], w: number) {
  for (const [color, width] of [["#b07a5c", w + 6], ["#f0c4a6", w]] as const) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
}

const BODY_LABELS: [text: string, lx: number, ly: number, tx: number, ty: number][] = [
  ["Head", 360, 130, 590, 130],
  ["Chest", 360, 250, 600, 250],
  ["Knee", 360, 520, 596, 520],
  ["Stomach", 930, 330, 680, 330],
  ["Hand", 930, 420, 818, 420],
  ["Foot", 930, 650, 700, 655],
];

function drawBody(c: CanvasRenderingContext2D) {
  c.fillStyle = "#f3f5f7";
  c.fillRect(0, 0, SCENE_W, SCENE_H);
  c.fillStyle = "#ffffff";
  c.strokeStyle = "#cbd5e1";
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(250, 30, 780, 670, 16);
  c.fill();
  c.stroke();

  c.fillStyle = "#0f172a";
  c.textAlign = "left";
  c.font = `bold 28px ${SANS}`;
  c.fillText("Where does it hurt?", 280, 78);

  limb(c, [[600, 410], [596, 520], [590, 640]], 46); // right leg (viewer's left)
  limb(c, [[680, 410], [684, 520], [690, 640]], 46);
  limb(c, [[570, 210], [520, 310], [462, 410]], 34);
  limb(c, [[710, 210], [760, 310], [818, 410]], 34);
  // Torso and head
  c.fillStyle = "#f0c4a6";
  c.strokeStyle = "#b07a5c";
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(560, 188, 160, 232, 36);
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(640, 128, 52, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  // Knee caps and feet
  c.strokeStyle = "#b07a5c";
  for (const x of [596, 684]) {
    c.beginPath();
    c.arc(x, 520, 14, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = "#f0c4a6";
  for (const x of [578, 702]) {
    c.beginPath();
    c.ellipse(x, 658, 30, 14, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }

  for (const [text, lx, ly, tx, ty] of BODY_LABELS) {
    c.strokeStyle = "#64748b";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(lx + (lx < 640 ? 50 : -50), ly);
    c.lineTo(tx, ty);
    c.stroke();
    c.fillStyle = "#334155";
    c.textAlign = "center";
    c.font = `bold 22px ${SANS}`;
    c.fillText(text, lx, ly + 8);
  }

  // Pain scale 0–10
  c.textAlign = "center";
  c.fillStyle = "#0f172a";
  c.font = `bold 20px ${SANS}`;
  c.fillText("Pain 0–10", 1150, 90);
  for (let i = 0; i <= 10; i++) {
    const y = 110 + (10 - i) * 50;
    c.fillStyle = `hsl(${120 - i * 12} 70% 50%)`;
    c.beginPath();
    c.roundRect(1110, y, 80, 42, 6);
    c.fill();
    c.fillStyle = "#ffffff";
    c.font = `bold 22px ${SANS}`;
    c.fillText(String(i), 1150, y + 29);
  }
}

const BODY_ITEMS: SceneItem[] = BODY_LABELS.map(([label, , , tx, ty]) => ({ label, at: n(tx, ty) }));

// ─── API ─────────────────────────────────────────────────────────────────────

const DRAW: Record<SceneId, (c: CanvasRenderingContext2D) => void> = {
  hawker: drawHawker,
  home: drawHome,
  body: drawBody,
};

export const SCENE_ITEMS: Record<SceneId, SceneItem[]> = {
  hawker: HAWKER_ITEMS,
  home: HOME_ITEMS,
  body: BODY_ITEMS,
};

/** Draw a scene into a SCENE_W × SCENE_H context. */
export function drawScene(c: CanvasRenderingContext2D, id: SceneId) {
  c.save();
  DRAW[id](c);
  c.restore();
}

export function itemAt(scene: SceneId, label: string): Point {
  const item = SCENE_ITEMS[scene].find((i) => i.label === label);
  if (!item) throw new Error(`No item "${label}" in scene ${scene}`);
  return item.at;
}

/** Nearest labelled item to a point, for the readout under the viewport. */
export function nearestItem(scene: SceneId, p: Point): SceneItem | null {
  let best: SceneItem | null = null;
  let bestD = 0.08 ** 2;
  for (const i of SCENE_ITEMS[scene]) {
    const d = (i.at.x - p.x) ** 2 + ((i.at.y - p.y) * (SCENE_H / SCENE_W)) ** 2;
    if (d < bestD) [best, bestD] = [i, d];
  }
  return best;
}
