// Head motion from the camera alone, for glasses without a gyroscope (D-024). Pure TS, no DOM:
// the caller hands in small grayscale frames. The camera sits on the head, so when the head
// turns, the whole picture slides the other way. The slide per second, in degrees, becomes
// the same pitch/yaw rates (ImuSample) the gyro detector in ./imu already classifies.

/** RGBA pixels (ImageData.data) to one byte of brightness per pixel. */
export function toGray(rgba: Uint8ClampedArray): Uint8Array {
  const out = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < out.length; i++) out[i] = (rgba[i * 4] * 77 + rgba[i * 4 + 1] * 150 + rgba[i * 4 + 2] * 29) >> 8;
  return out;
}

/** Mean squared brightness gradient below which the picture has too little detail to track. */
const MIN_TEXTURE = 4;

/** Mean absolute difference between `cur` and `prev` moved by (sx, sy), over the area both cover. */
function cost(prev: Uint8Array, cur: Uint8Array, w: number, h: number, m: number, sx: number, sy: number) {
  let sum = 0;
  for (let y = m; y < h - m; y++) {
    const rc = y * w;
    const rp = (y - sy) * w - sx;
    for (let x = m; x < w - m; x++) sum += Math.abs(cur[rc + x] - prev[rp + x]);
  }
  return sum / ((w - 2 * m) * (h - 2 * m));
}

/**
 * How far the picture slid from `prev` to `cur`, in pixels (x right, y down), found by trying
 * every shift up to `maxShift` and refining the best one to a fraction of a pixel.
 * Returns null when the frames are identical (the camera hasn't delivered a new frame yet).
 */
export function estimateShift(prev: Uint8Array, cur: Uint8Array, w: number, h: number, maxShift: number) {
  if (prev.every((v, i) => v === cur[i])) return null;
  const m = maxShift;
  const n = 2 * m + 1;
  const c = new Float64Array(n * n);
  let best = 0;
  for (let sy = -m; sy <= m; sy++)
    for (let sx = -m; sx <= m; sx++) {
      const i = (sy + m) * n + (sx + m);
      c[i] = cost(prev, cur, w, h, m, sx, sy);
      if (c[i] < c[best]) best = i;
    }
  const bx = (best % n) - m;
  const by = Math.floor(best / n) - m;
  // One Lucas-Kanade step for the fraction of a pixel left: cur(x) ≈ prev(x - b) - r·∇prev.
  let xx = 0, xy = 0, yy = 0, xt = 0, yt = 0;
  for (let y = m + 1; y < h - m - 1; y++)
    for (let x = m + 1; x < w - m - 1; x++) {
      const p = (y - by) * w + (x - bx);
      const gx = (prev[p + 1] - prev[p - 1]) / 2;
      const gy = (prev[p + w] - prev[p - w]) / 2;
      const it = cur[y * w + x] - prev[p];
      xx += gx * gx; xy += gx * gy; yy += gy * gy; xt += gx * it; yt += gy * it;
    }
  // Blank view (lens covered, dark room): the best shift is just sensor noise, so report none.
  if ((xx + yy) / ((w - 2 * m - 2) * (h - 2 * m - 2)) < MIN_TEXTURE) return { dx: 0, dy: 0 };
  const det = xx * yy - xy * xy;
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const fx = det > 0 ? clamp(-(yy * xt - xy * yt) / det) : 0;
  const fy = det > 0 ? clamp(-(xx * yt - xy * xt) / det) : 0;
  return { dx: bx + fx, dy: by + fy };
}

/**
 * Picture slide to head rates (deg/s), signs as ImuSample: the picture moving up means the
 * nose went down (pitch > 0); moving left means the head turned right (yaw > 0).
 */
export function shiftToRates(shift: { dx: number; dy: number }, dtMs: number, w: number, hfovDeg: number) {
  const k = ((hfovDeg / w) * 1000) / dtMs;
  return { pitch: -shift.dy * k, yaw: -shift.dx * k };
}
