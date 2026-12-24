import { clamp, lerp } from '../../core/math';
import type { Painter } from '../../gfx/painter';
import type { Game, Leap } from '../../sim/types';
import type { View } from '../view';
import { shootDolphin } from './beasts';
import { GULLS } from './flocks';

/* What passes over your head: a pair of dolphins and the flock. Their shadows lie on the water. */

/* ---------- dolphins jumping over you ---------- */

const PAIR = 2;
/** How far across dolphin `i` is, 0..1. The second jumps a beat later. */
const across = (l: Leap, i: number): number => clamp((l.t - i * 0.12) / l.dur, 0, 1);

export function underLeap(p: Painter, v: View, g: Game): void {
  const l = g.leap;
  if (!l) return;
  for (let i = 0; i < PAIR; i++) {
    const q = across(l, i);
    if (q <= 0 || q >= 1) continue;
    const wx = lerp(l.ax, l.bx, q), wy = lerp(l.ay, l.by, q);
    p.rect(Math.round(v.sx(wx, wy)) - 6, Math.round(v.sy(wx, wy)), 12, 2, '#000', 0.3);
  }
}
export function overLeap(p: Painter, v: View, g: Game): void {
  const l = g.leap;
  if (!l) return;
  const spin = Math.atan2(v.sx(l.bx, l.by) - v.sx(l.ax, l.ay), v.sy(l.ax, l.ay) - v.sy(l.bx, l.by));
  for (let i = 0; i < PAIR; i++) {
    const q = across(l, i);
    if (q <= 0 || q >= 1) continue;
    const wx = lerp(l.ax, l.bx, q), wy = lerp(l.ay, l.by, q), high = Math.sin(q * Math.PI) * 46;
    const x = Math.round(v.sx(wx, wy)), y = Math.round(v.sy(wx, wy) - high);
    p.live(shootDolphin(i ? SECOND : l, g.t, q, spin, 1.2, 0.95), x, y);
    // the water it brought up with it
    for (let k = 0; k < 8; k++) {
      const f = (g.t * 2.6 + k * 0.29) % 1;
      p.rect(x - 11 + ((k * 7) % 23), Math.round(y + 5 + f * high), 1, k % 2 ? 2 : 1, v.water.foam, 0.8 * (1 - f));
    }
  }
}
const SECOND = {};

/* ---------- the flock ---------- */

const BIRDS = 6;
/** World offset of bird `i` from the head of the V, along and across the way it flies. */
const birdAlong = (i: number): number => -Math.abs(i - 2.5) * 16;
const birdAcross = (i: number): number => (i - 2.5) * 13;

function eachBird(v: View, g: Game, draw: (p: Painter, v: View, g: Game, i: number, x: number, y: number) => void, p: Painter): void {
  const f = g.flock;
  if (!f) return;
  const q = f.t / f.dur, x = lerp(f.ax, f.bx, q), y = lerp(f.ay, f.by, q);
  const len = Math.hypot(f.bx - f.ax, f.by - f.ay) || 1, dx = (f.bx - f.ax) / len, dy = (f.by - f.ay) / len;
  for (let i = 0; i < BIRDS; i++) {
    const wx = x + dx * birdAlong(i) - dy * birdAcross(i), wy = y + dy * birdAlong(i) + dx * birdAcross(i);
    const sx = v.sx(wx, wy), sy = v.sy(wx, wy);
    if (sx > -12 && sx < v.w + 12 && sy > -12 && sy < v.h + 24) draw(p, v, g, i, Math.round(sx), Math.round(sy));
  }
}
const birdShadow = (p: Painter, v: View, _g: Game, _i: number, x: number, y: number): void => {
  if (y > v.hor) p.rect(x - 2, y, 5, 2, '#000', 0.25);
};
const bird = (p: Painter, v: View, g: Game, i: number, x: number, y: number): void => {
  const f = g.flock!, gull = GULLS.page(g.t * 1.5 + i * 0.23, Math.atan2(f.bx - f.ax, f.ay - f.by) - v.head);
  p.img(gull, x - (gull.w >> 1), y - 16 - (gull.h >> 1));
};
export function underFlock(p: Painter, v: View, g: Game): void { eachBird(v, g, birdShadow, p); }
export function overFlock(p: Painter, v: View, g: Game): void { eachBird(v, g, bird, p); }
