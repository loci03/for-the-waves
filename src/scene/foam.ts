import { clamp, lerp } from '../core/math';
import type { Painter } from '../gfx/painter';
import type { Game, Heading } from '../sim/types';
import type { View } from './view';

/* White water: the wake behind everything that moves, and the sea lapping at everything that does not. */

/** 0 to 1, and always the same for the same spot: foam must not boil about while the sea slides past. */
export function grain(a: number, b: number): number {
  const n = Math.sin(Math.floor(a) * 12.9898 + Math.floor(b) * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * One rung of a wake: torn foam `out` pixels to either side of (wx, wy), churned water between, and the dark of the wave
 * outside. (rx, ry) points to the right of the way it was going. `k` runs from 1, fresh, to 0, gone. In a turn (-1 left to
 * 1 right) the outside is thrown wider.
 */
export function rung(p: Painter, v: View, wx: number, wy: number, rx: number, ry: number, out: number, k: number, turn = 0): void {
  if (k <= 0.02 || !v.sees(wx, wy, 30)) return;
  const x = v.sx(wx, wy), y = v.sy(wx, wy), ox = rx * v.cos + ry * v.sin, oy = ry * v.cos - rx * v.sin, { foam, lit, trough } = v.water;
  for (let side = -1; side <= 1; side += 2) {
    const r = grain(wx, wy + side * 31), thrown = Math.max(0, -turn * side), far = out * side * (1 + thrown * 0.7);
    const X = x + ox * far, Y = y + oy * far;
    p.rect(Math.round(X + ox * side * 2) - 1, Math.round(Y + oy * side * 2) + 1, 3, 1, trough, 0.45 * k);
    // it comes apart as it gets older
    if (r > 0.3 + k) continue;
    const wide = 1 + Math.round(r * 2.4 + k * 1.4);
    p.rect(Math.round(X - wide / 2), Math.round(Y), wide, (k > 0.72 && r < 0.6) || (thrown > 0.5 && k > 0.4) ? 2 : 1, foam, 0.25 + 0.6 * k);
  }
  if (k < 0.25) return;
  for (let i = 0; i < 2; i++) {
    const r = grain(wx + i * 17, wy - i * 53), q = (r * 2 - 1) * out * 0.8, white = grain(wy, wx + i) < k * 0.5;
    const wide = white ? 1 + (r > 0.5 ? 1 : 0) : 3;
    p.rect(Math.round(x + ox * q - wide / 2), Math.round(y + oy * q), wide, 1, white ? foam : lit, white ? 0.7 * k : 0.55 * k);
  }
}

/* ---------- where somebody has been ---------- */

const GAP = 1 / 24, MOST = 20;
interface Trail { t: number; n: number; head: number; pts: Float32Array }
/** Kept from one frame to the next, for show: the game itself only remembers the player's wake and those of the boats. */
const trails = new WeakMap<object, Trail>();
/** The wake behind `who`, from `astern` of the middle on. It starts `w0` wide to either side and opens by `open` a second. */
export function wakeBehind(p: Painter, v: View, g: Game, who: Heading, astern: number, w0: number, open: number, wet = true): void {
  let l = trails.get(who);
  if (!l) trails.set(who, (l = { t: -9, n: 0, head: 0, pts: new Float32Array(MOST * 4) }));
  const x = who.wx - Math.sin(who.h) * astern, y = who.wy + Math.cos(who.h) * astern, last = ((l.head + MOST - 1) % MOST) * 4;
  // out of sight for a while, or put somewhere else: what is left of the old one is of no use
  if (g.t < l.t || g.t - l.t > 0.5 || (l.n && Math.hypot(x - l.pts[last]!, y - l.pts[last + 1]!) > 90)) { l.n = 0; l.t = g.t - GAP; }
  if (g.t - l.t >= GAP) {
    l.t = g.t;
    // in the air it leaves none, but the old one still goes on fading
    l.pts.set([x, y, wet ? who.h : 99, g.t], l.head * 4);
    l.head = (l.head + 1) % MOST;
    l.n = Math.min(MOST, l.n + 1);
  }
  const life = MOST * GAP;
  let fx = x, fy = y, fh = wet ? who.h : 99, age = 0;
  for (let i = 1; i <= l.n; i++) {
    const at = ((l.head - i + MOST) % MOST) * 4, tx = l.pts[at]!, ty = l.pts[at + 1]!, th = l.pts[at + 2]!, old = g.t - l.pts[at + 3]!;
    if (fh < 90 && th < 90) {
      const n = Math.max(1, Math.min(4, Math.round(Math.hypot(tx - fx, ty - fy) / 4)));
      for (let j = 0; j < n; j++) {
        const q = j / n, a = lerp(age, old, q);
        rung(p, v, lerp(fx, tx, q), lerp(fy, ty, q), Math.cos(th), Math.sin(th), w0 + a * open, clamp(1 - a / life, 0, 1));
      }
    }
    fx = tx; fy = ty; fh = th; age = old;
  }
}

/* ---------- things that lie still ---------- */

/** The sea washing round the foot of something `half` pixels wide to either side of x, with its foot on row y. */
export function lap(p: Painter, v: View, g: Game, x: number, y: number, half: number): void {
  const { foam, trough } = v.water, beat = Math.floor(g.t * 5 + x * 0.07);
  p.rect(x - half + 1, y + 1, half * 2 - 1, 2, trough, 0.5);
  for (let i = -half - 1; i <= half; i += 2) {
    const r = grain(i + beat, half), edge = Math.abs(i) > half - 2;
    if (r < 0.62) p.rect(x + i, y + (edge ? 0 : 1), 2, 1, foam, 0.8);
    else if (r < 0.8) p.rect(x + i, y + 2, 2, 1, foam, 0.4);
  }
}
