import type { Px } from './px';

/**
 * Works out how a flat sprite would catch the light. Its silhouette is treated as a
 * little dome: pixels near an edge face outwards, near-black pixels are the keyline
 * between parts. The painter's shader turns this into highlights and shadows for any
 * light direction, so nothing has to be drawn in advance for each angle.
 */
export interface Relief {
  /** nx, ny (0..255, 128 = none), part (0 empty, 1 fill, 2 keyline), strength (0..255) */
  shape: Uint8Array;
  /** For keyline pixels: the dark tint of the colour they border. */
  tint: Uint8Array;
}
const DIAG = 1.41;

export function relief(px: Px): Relief {
  const { w, h } = px, n = w * h, c = px.bytes;
  const part = new Uint8Array(n);
  const depth = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (c[i * 4 + 3]! < 128) continue;
    const lum = c[i * 4]! * 0.3 + c[i * 4 + 1]! * 0.59 + c[i * 4 + 2]! * 0.11;
    part[i] = lum < 30 ? 2 : 1;
    if (part[i] === 1) depth[i] = 999;
  }
  // how far inside its part each pixel sits: two sweeps of a chamfer distance
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : depth[y * w + x]!);
  const sweep = (x: number, y: number, s: number): void => {
    const i = y * w + x;
    if (depth[i]) depth[i] = Math.min(depth[i]!, at(x - s, y) + 1, at(x, y - s) + 1, at(x - s, y - s) + DIAG, at(x + s, y - s) + DIAG);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sweep(x, y, 1);
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) sweep(x, y, -1);

  const dome = (x: number, y: number): number => Math.sqrt(at(x, y));
  const shape = new Uint8Array(n * 4).fill(128), tint = new Uint8Array(n * 4);
  const face = (i: number, nx: number, ny: number): void => {
    shape[i * 4] = Math.round(128 + nx * 127); shape[i * 4 + 1] = Math.round(128 + ny * 127);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    shape[i * 4 + 2] = part[i]! * 100;
    shape[i * 4 + 3] = 0;
    if (part[i] === 1) {
      const gx = dome(x + 1, y) - dome(x - 1, y), gy = dome(x, y + 1) - dome(x, y - 1), m = Math.hypot(gx, gy);
      if (m <= 0.001) continue;
      face(i, -gx / m, -gy / m);
      const rim = depth[i]!;
      // 255 edge that can glint, 200 edge, 120 just inside, 40 core
      shape[i * 4 + 3] = rim <= 1.5 ? (m > 0.5 ? 255 : 200) : rim <= 2.6 ? 120 : 40;
    } else if (part[i] === 2) {
      let ox = 0, oy = 0, r = 0, g = 0, b = 0, k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const X = x + dx, Y = y + dy, out = X < 0 || Y < 0 || X >= w || Y >= h, j = Y * w + X;
        if (out || !part[j]) { const f = dx && dy ? 0.707 : 1; ox += dx * f; oy += dy * f; }
        else if (part[j] === 1) { r += c[j * 4]!; g += c[j * 4 + 1]!; b += c[j * 4 + 2]!; k++; }
      }
      const m = Math.hypot(ox, oy);
      if (m < 0.001 || !k) continue;
      face(i, ox / m, oy / m);
      shape[i * 4 + 3] = 255;
      tint[i * 4] = (r / k) * 0.45; tint[i * 4 + 1] = (g / k) * 0.45; tint[i * 4 + 2] = (b / k) * 0.45; tint[i * 4 + 3] = 255;
    }
  }
  return { shape, tint };
}
