import type { Painter } from '../../gfx/painter';
import type { Fish, Game, Pod, Swimmer } from '../../sim/types';
import type { DrawAt, View } from '../view';
import { grain, lap } from '../foam';
import { shootDolphin } from './beasts';
import { FISH } from './flocks';
import { shootSwimmer, shootWalker, swimSpin } from './folk';
import { shore } from './shore';

/* What swims in the bay and never bites. */

/* ---------- baitfish ---------- */

export function underFish(p: Painter, v: View, g: Game): void {
  for (const f of g.bay.fish) if (f.gone <= 0 && v.sees(f.wx, f.wy, 70)) drawSchool(p, v, g, f);
}
function drawSchool(p: Painter, v: View, g: Game, f: Fish): void {
  // they burst apart, and close up again as the fright wears off
  const spread = f.scatter > 0 ? Math.min(14 + (1.8 - f.scatter) * 26, 9 + f.scatter * 110) : 9;
  for (let i = 0; i < f.n; i++) {
    const ph = f.seed + i * 2.399;
    const wx = f.wx + Math.sin(ph * 3.1) * spread, wy = f.wy + Math.cos(ph * 2.3) * spread;
    if (shore(g, wx, wy) < 1.05) continue;
    const x = Math.round(v.sx(wx, wy)), y = Math.round(v.sy(wx, wy) + Math.sin(g.t * 4 + ph));
    // the frightened ones skip out of the water like stones
    const skip = f.scatter > 0 ? Math.max(0, Math.sin(g.t * 9 + ph * 3)) * 9 * Math.min(1, f.scatter) : 0;
    const turn = f.h - v.head + Math.sin(g.t * 3 + ph) * 0.35 + (f.scatter > 0 ? Math.sin(ph * 5) * 0.8 : 0);
    const fish = FISH.page(g.t * (f.scatter > 0 ? 5 : 2) + ph, turn);
    if (skip > 1.5) p.rect(x - 2, y + 1, 5, 1, '#03101e', 0.35);
    p.img(fish, x - (fish.w >> 1), y - (fish.h >> 1) - Math.round(skip), undefined, undefined, skip > 1.5 ? 1 : 0.85);
  }
}

/* ---------- dolphin pods ---------- */

const PER_POD = 3;
/** How high dolphin `i` of a pod is in its leap, 0..1, and where it is round the oval. */
const leapOf = (e: Pod, i: number): number => Math.sin(((e.t * 0.55 + i * 0.33) % 1) * Math.PI);
const podX = (e: Pod, i: number): number => e.wx + Math.sin(e.t * 0.8 + i * 2.1) * (40 + i * 14);
const podY = (e: Pod, i: number): number => e.wy + Math.cos(e.t * 0.8 + i * 2.1) * (26 + i * 10);
const LEAPS = 0.1;

export function underPods(p: Painter, v: View, g: Game): void {
  for (const e of g.bay.pods) {
    if (e.active <= 0.05 || !v.sees(e.wx, e.wy, 90)) continue;
    for (let i = 0; i < PER_POD; i++) {
      if (leapOf(e, i) < LEAPS) continue;
      const wx = podX(e, i), wy = podY(e, i);
      p.rect(Math.round(v.sx(wx, wy)) - 5, Math.round(v.sy(wx, wy)), 10, 2, '#000', 0.3 * e.active);
    }
  }
}
const WHO = new WeakMap<Pod, object[]>();
/** One for each of a pod, to know their pictures by. */
const oneOf = (e: Pod, i: number): object => {
  let all = WHO.get(e);
  if (!all) WHO.set(e, (all = Array.from({ length: PER_POD }, () => ({}))));
  return all[i]!;
};
const POD_DRAW: DrawAt<Pod>[] = Array.from({ length: PER_POD }, (_, i) => (p, v, g, e, x, y) => {
  // it keeps facing the way it was going at the top of its leap
  const q = (e.t * 0.55 + i * 0.33) % 1, mid = (e.t - (q - 0.5) / 0.55) * 0.8 + i * 2.1;
  const spin = Math.atan2(Math.cos(mid) * (40 + i * 14), Math.sin(mid) * (26 + i * 10)) - v.head;
  if (q < 0.2 || q > 0.8) lap(p, v, g, x, y, 6);
  p.live(shootDolphin(oneOf(e, i), g.t, q, spin, 0.95), x, y - Math.round(leapOf(e, i) * 17), 1, 1, e.active);
});
export function queuePods(v: View, g: Game): void {
  for (const e of g.bay.pods) {
    if (e.active <= 0.05) continue;
    for (let i = 0; i < PER_POD; i++) if (leapOf(e, i) >= LEAPS) v.queue(podX(e, i), podY(e, i), 24, POD_DRAW[i]!, e);
  }
}

/* ---------- swimmers ---------- */

export function queueSwimmers(v: View, g: Game): void {
  for (const s of g.bay.swimmers) if (s.hide <= 0) v.queue(s.wx, s.wy, 12, drawSwimmer, s);
}
function drawSwimmer(p: Painter, v: View, g: Game, s: Swimmer, x: number, y: number): void {
  if (shore(g, s.wx, s.wy) < 1.06) {
    // chased right up the beach, and wandering back in once it is quiet
    p.live(shootWalker(g, s, s.look, swimSpin(g, s) - v.head, 7, s.panic > 0.05 ? 1 : 0), x, y);
    return;
  }
  y += Math.round(Math.sin(g.t * 2.2 + s.ph) * 1.2);
  p.live(shootSwimmer(g, s, v.head, true), x, y + 1, 1, 1, 0.38);
  p.live(shootSwimmer(g, s, v.head, false), x, y);
  // white water at the feet, and drops where a hand goes in
  const a = swimSpin(g, s) - v.head, fx = -Math.sin(a), fy = Math.cos(a) * 0.8, n = s.panic > 0.3 ? 9 : 4, beat = Math.floor(g.t * (s.panic > 0.3 ? 16 : 8));
  for (let i = 0; i < n; i++) {
    const r = grain(beat + i, s.ph * 9 + i), q = grain(i + 3, beat);
    p.rect(Math.round(x + fx * (9 + r * 5) + (q - 0.5) * 7), Math.round(y + fy * (9 + r * 5) - q * n * 0.5), r > 0.6 ? 2 : 1, 1, v.water.foam, 0.85);
  }
  p.rect(x - 4, y + 2, 9, 1, v.water.foam, 0.35);
}
