// Frame helpers for the simulator: pointing marker (SPEC §9.3: red dot + arrow) and JPEG encoding.
import type { Point } from "./scenes";

/** Red dot on the target with a short arrow coming in from the lower left, like a finger. */
export function drawMarker(c: CanvasRenderingContext2D, p: Point, w: number, h: number) {
  const x = p.x * w;
  const y = p.y * h;
  const s = Math.max(w, h);
  const r = Math.max(5, s * 0.011);
  // Arrow comes from below-left (so it does not cover text to the right of the target) unless that would leave the frame.
  const dx = (p.x < 0.1 ? 1 : -1) * s * 0.06;
  const dy = (p.y > 0.8 ? -1 : 1) * s * 0.06;
  const len = Math.hypot(dx, dy);
  const ux = -dx / len;
  const uy = -dy / len;
  const tipX = x - ux * r * 1.6;
  const tipY = y - uy * r * 1.6;
  const head = s * 0.018;

  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const [color, extra] of [["#ffffff", s * 0.006], ["#ef2b2b", 0]] as const) {
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = s * 0.005 + extra;
    c.beginPath();
    c.moveTo(x + dx, y + dy);
    c.lineTo(tipX, tipY);
    c.stroke();
    c.beginPath();
    c.moveTo(tipX, tipY);
    c.lineTo(tipX - ux * head - uy * head * 0.6, tipY - uy * head + ux * head * 0.6);
    c.lineTo(tipX - ux * head + uy * head * 0.6, tipY - uy * head - ux * head * 0.6);
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(x, y, r + extra / 2, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

let scratch: HTMLCanvasElement | null = null;

/**
 * Scale `src` so its long edge is ≤ maxPx, draw the marker when given, and return base64 JPEG
 * without the data: prefix.
 */
export function encodeJpeg(src: HTMLCanvasElement, maxPx: number, quality: number, marker: Point | null): string {
  const k = Math.min(1, maxPx / Math.max(src.width, src.height));
  const w = Math.round(src.width * k);
  const h = Math.round(src.height * k);
  scratch ??= document.createElement("canvas");
  scratch.width = w;
  scratch.height = h;
  const c = scratch.getContext("2d")!;
  c.drawImage(src, 0, 0, w, h);
  if (marker) drawMarker(c, marker, w, h);
  return scratch.toDataURL("image/jpeg", quality).slice("data:image/jpeg;base64,".length);
}

/** Draw a video into a canvas with object-fit: cover. */
export function drawCover(c: CanvasRenderingContext2D, v: HTMLVideoElement, w: number, h: number) {
  const vw = v.videoWidth;
  const vh = v.videoHeight;
  if (!vw || !vh) return false;
  const k = Math.max(w / vw, h / vh);
  const sw = w / k;
  const sh = h / k;
  c.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h);
  return true;
}
