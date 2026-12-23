import { Px } from '../gfx/px';
import { Sketch } from './sketch';

/**
 * The turbo button: a boost gauge with fire on its shoulder. It stands still when idle, because a flicker in the
 * corner of the screen is a distraction; `hot` is the frame for when it fires.
 */
function gauge(hot: boolean): Px {
  const s = new Sketch(29, 31), CX = 14, CY = 18, R = 11;
  const polar = (a: number, r: number, col: string): void => s.dot(CX + Math.cos(a) * r, CY + Math.sin(a) * r, col);
  // three tongues of flame, rising and curling
  for (const [a, long, wide] of [[-2.15, 7, 1.9], [-1.75, 10, 2.3], [-1.35, 8, 2]] as const) {
    const x0 = CX + Math.cos(a) * (R - 1.5), y0 = CY + Math.sin(a) * (R - 1.5), rise = long * (hot ? 1.5 : 1);
    for (let t = 0; t <= 1; t += 0.05) {
      const x = x0 + Math.sin(t * 3) * t * 2.2, w = wide * Math.pow(1 - t, 0.7);
      if (w < 0.3) continue;
      for (let d = -w; d <= w; d += 0.34) {
        const f = Math.abs(d) / w;
        s.dot(x + d, y0 - t * rise,
          t > 0.78 ? '#a8200e' : f > 0.72 ? '#e04a10' : f > 0.4 ? '#ff8a1f' : t < 0.45 ? '#fff6c8' : '#ffe043');
      }
    }
  }
  // chrome bezel lit from the upper left, dark face
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const d = Math.hypot(x, y), lit = (-x - y) / (R * 1.42);
    if (d <= R) {
      s.dot(CX + x, CY + y, d > R - 1.2 ? '#39414d' : d <= R - 2.6 ? '#10151d'
        : lit > 0.25 ? '#ffffff' : lit > -0.15 ? '#c3ccd8' : '#7b8695');
    }
  }
  for (let i = 0; i <= 22; i++) {
    const a = Math.PI * 0.3 + (i / 22) * Math.PI * 0.46;
    for (let r = R - 4; r < R - 2.8; r += 0.5) polar(a, r, i < 9 ? '#ffb020' : '#ff2436');   // amber to red line
  }
  const from = Math.PI * 0.78, sweep = Math.PI * 1.44;
  for (let i = 0; i <= 10; i++) {
    for (let r = 6; r < 7.8; r += 0.5) polar(from + (i / 10) * sweep, r, i > 7 ? '#ff5a4a' : '#cfd8e2');
  }
  // the needle, thinner towards its tip, further round when firing
  const a = from + (hot ? 0.97 : 0.86) * sweep;
  for (let r = -1.4; r < 7.2; r += 0.4) {
    const w = r < 0 ? 0.6 : Math.max(0.3, 0.8 - r / 11);
    for (let d = -w; d <= w; d += 0.42) {
      s.dot(CX + Math.cos(a) * r + Math.cos(a + Math.PI / 2) * d, CY + Math.sin(a) * r + Math.sin(a + Math.PI / 2) * d,
        d < -w * 0.15 ? '#ff8a7a' : '#e0231c');
    }
  }
  s.dot(CX, CY, '#ff8a7a');
  return s.keyline('#0b1017');
}
export const GFIRE_F = [gauge(false), gauge(true)];
