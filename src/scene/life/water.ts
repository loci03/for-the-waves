import { BEACH_RUN, BEACH_SWM, BEACH_WLK, DOL_F, FISH_F } from '../../art';
import type { Painter } from '../../gfx/painter';
import type { Fish, Game, Pod, Swimmer } from '../../sim/types';
import type { DrawAt, View } from '../view';
import { shore } from './shore';

/* What swims in the bay and never bites. */

/** The little dolphins, by the way their nose points. */
export const DOLPHIN_L = DOL_F, DOLPHIN_R = DOL_F.map((f) => f.flipX());

/* ---------- baitfish ---------- */

export function underFish(p: Painter, v: View, g: Game): void {
  for (const f of g.bay.fish) if (f.gone <= 0 && v.sees(f.wx, f.wy, 70)) drawSchool(p, v, g, f);
}
function drawSchool(p: Painter, v: View, g: Game, f: Fish): void {
  const frame = FISH_F[Math.floor(g.t * 7 + f.seed) % 2]!;
  // they burst apart, and close up again as the fright wears off
  const spread = f.scatter > 0 ? Math.min(14 + (1.8 - f.scatter) * 26, 9 + f.scatter * 110) : 9;
  for (let i = 0; i < f.n; i++) {
    const ph = f.seed + i * 2.399;
    const wx = f.wx + Math.sin(ph * 3.1) * spread, wy = f.wy + Math.cos(ph * 2.3) * spread;
    if (shore(g, wx, wy) < 1.05) continue;
    p.push();
    p.translate(Math.round(v.sx(wx, wy)), Math.round(v.sy(wx, wy)) + Math.round(Math.sin(g.t * 4 + ph)));
    p.rotate(f.h - v.head + Math.sin(g.t * 3 + ph) * 0.25);
    p.img(frame, -3, -2);
    p.pop();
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
const POD_DRAW: DrawAt<Pod>[] = Array.from({ length: PER_POD }, (_, i) => (p, v, g, e, x, y) => {
  // it keeps facing the way it was going at the top of its leap
  const mid = (e.t - (((e.t * 0.55 + i * 0.33) % 1) - 0.5) / 0.55) * 0.8 + i * 2.1;
  const right = Math.cos(mid) * (40 + i * 14) * v.cos - Math.sin(mid) * (26 + i * 10) * v.sin > 0;
  p.img((right ? DOLPHIN_R : DOLPHIN_L)[Math.floor(g.t * 5 + i) % 2]!, x - 8, y - 8 - Math.round(leapOf(e, i) * 14), 17, 10, e.active);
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
function drawSwimmer(p: Painter, _v: View, g: Game, s: Swimmer, x: number, y: number): void {
  if (shore(g, s.wx, s.wy) < 1.06) {
    // chased right up the beach, and wandering back in once it is quiet
    p.img(s.panic > 0.05 ? BEACH_RUN[s.look]! : BEACH_WLK[s.look]![Math.floor(g.t * 4 + s.ph) % 2]!, x - 4, y - 9);
    return;
  }
  const stroke = Math.floor(g.t * (3 + s.panic * 9) + s.ph) % 2;
  p.img(BEACH_SWM[s.look]![stroke]!, x - 6, y - 4 + Math.round(Math.sin(g.t * 2.2 + s.ph) * 1.2));
}
