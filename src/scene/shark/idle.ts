import { FW } from '../../core/palette';
import { clamp } from '../../core/math';
import type { Painter } from '../../gfx/painter';
import type { Game, Rampage, Shark, SharkIdle, SharkProwl } from '../../sim/types';
import type { View } from '../view';
import { bearingOf } from '../../core/math';
import { INK, YL } from '../../core/palette';
import { RISE_TIME, UNDER_TIME } from '../../sim/shark/prowl';
import { text } from '../../ui/text';
import { DEEP, DIM, HEADS, LOW, WHOLE, animal, breach, collar, swimmer } from './body';
import { SHADOW, bigFin, blink, blot, circleOf, fin, front, grown, helm, rowOf, settle, shadow, sinkBelow, tailTip, trail } from './common';
import { closingRing } from './hunt';
import { rearing, soaring } from './meals';
import { gullOn } from './gull';

/* Between hunts: something to see out there, and the fins that close in before feeding time. */

export function underIdle(p: Painter, v: View, g: Game): void {
  const K = g.shark, { amb: A, cameo, rampage: R, cwx, cwy } = K;
  if (A && v.sees(A.wx, A.wy, 80)) {
    const x = Math.round(v.sx(A.wx, A.wy)), y = Math.round(v.sy(A.wx, A.wy));
    if (A.kind === 'cruise') cruiseWake(p, v, g, A, x, y);
    else if (A.kind === 'tail') shadow(p, x, y + 4, 16, 5, 0.3);
    else {
      shadow(p, x, y + 4, 11, 4, 0.3);
      circleOf(p, x, y, 9 + A.up * 4.2, 0.5, 9, 2, 1, FW, 0.5);
    }
  }
  if (cameo) trail(p, Math.round(v.sx(cwx, cwy)), Math.round(v.sy(cwx, cwy)) + 10, 4, 0.36);
  if (K.prowl) underProwl(p, v, g, K.prowl);
  if (R?.phase === 'chase') {
    const way = after(g, R);
    swimmer(p, g, R, v.sx(R.wx, R.wy), v.sy(R.wx, R.wy) + 3, way.h - v.head, DEEP, DIM, way.bend, 0.8);
  }
  if (R?.phase === 'chase') trail(p, Math.round(v.sx(R.wx, R.wy)), Math.round(v.sy(R.wx, R.wy)) + 10, 5, 0.5);
}
/** Which way it goes after somebody. */
const after = (g: Game, R: Rampage): { h: number; bend: number } => helm(g, R, bearingOf(R.tgt.wx - R.wx, R.tgt.wy - R.wy));
export function queueIdle(v: View, g: Game): void {
  const K = g.shark, { amb: A, rampage: R } = K;
  if (A) v.queue(A.wx, A.wy, 60, SIGHTS[A.kind], A);
  if (K.prowl && K.prowl.phase !== 'under') front(v, rising, K.prowl);
  if (K.cameo) v.queue(K.cwx, K.cwy, 40, pacing, K);
  if (R?.phase === 'chase') v.queue(R.wx, R.wy, 40, chasing, R);
}

type Sight = (p: Painter, v: View, g: Game, A: SharkIdle, x: number, y: number) => void;
const SIGHTS: Record<SharkIdle['kind'], Sight> = { cruise, tail, spy: spyHop, leap: leaping, chomp: snapper };

/** Below this much of the fin showing it has gone. */
const GONE = 0.06;

function cruiseWake(p: Painter, v: View, g: Game, A: SharkIdle, x: number, y: number): void {
  if (A.up < GONE) return;
  const fx = Math.sin(A.ang), fy = -Math.cos(A.ang);
  for (let i = 1; i < 13; i++) {
    const wide = 1.5 + i * 0.85, bx = A.wx - fx * i * 4, by = A.wy - fy * i * 4;
    for (let m = -1; m <= 1; m += 2) {
      const wx = bx - fy * wide * m, wy = by + fx * wide * m;
      p.rect(Math.round(v.sx(wx, wy)), Math.round(v.sy(wx, wy)), 2, 1, FW, (1 - i / 13) * 0.42 * A.up);
    }
  }
  if (A.stalk) swimmer(p, g, A, x, y + 3, A.ang - v.head, DEEP, 0.35 + A.up * 0.45, 0, 0.15);
  else shadow(p, x, y + 4, Math.round(6 + 10 * A.up), 4, 0.28 * A.up);
}
function cruise(p: Painter, v: View, g: Game, A: SharkIdle, x: number, y: number): void {
  if (A.up < GONE) return;
  const at = A.ang - v.head, foot = y + 2 + Math.round(Math.sin(g.t * 8)), size = 0.45 + 0.49 * A.up;
  if (!A.stalk) gullOn(p, g, A, A, A.t / A.dur, x, foot, at, size);
  fin(p, g, A, x, foot, at, size);
}

/** The tail comes up and slaps the surface flat. */
function tail(p: Painter, v: View, g: Game, A: SharkIdle, x: number, y: number): void {
  const q = clamp(A.t / A.dur, 0, 1);
  sinkBelow(p, v, y + 4, 0);
  animal(p, g, A, A.t, x, y + 34 - A.up * 44, {
    k: grown(g, HEADS), sway: A.t * 7, gape: 0, tilt: LOW, about: [0, 56, 0], turn: { spin: Math.sin(A.wx) > 0 ? 1.9 : -1.9, pitch: 1.15 - q * 0.7, roll: 0 },
  });
  settle(p, v);
  collar(p, v, g, x, y + 4, A.up, 0, 24);
}
/** Straight up with its head out of the sea, turning to see where you are. */
function spyHop(p: Painter, v: View, g: Game, A: SharkIdle, x: number, y: number): void {
  rearing(p, v, g, A, A.t, x, y + 3, A.up, {
    k: grown(g, HEADS), about: [0, 2, 0], sway: A.t * 2, gape: 0, turn: { spin: Math.PI + Math.sin(A.t * 1.3) * 0.9, pitch: -0.85, roll: 0 },
  }, 24);
}

/** Clear of the water, just because it can. */
function leaping(p: Painter, v: View, g: Game, A: SharkIdle, x: number, y: number): void {
  const side = Math.sin(A.wx) > 0 ? 1 : -1, fly = clamp(A.t / A.dur / 0.86, 0, 1);
  if (fly < 1) soaring(p, v, g, A, A.t, x + side * (fly * 96 - 48), y, side, fly, WHOLE);
}
/** Its jaws going at the surface: at what, nobody knows. */
function snapper(p: Painter, v: View, g: Game, A: SharkIdle, x: number, y: number): void {
  const side = Math.sin(A.wx) > 0 ? 1 : -1, q = A.t / A.dur, bite = Math.abs(Math.sin(clamp((q - 0.12) / 0.54, 0, 1) * Math.PI * 3));
  rearing(p, v, g, A, A.t, x, y + 3, A.up ** 0.6, {
    k: grown(g, HEADS), sway: A.t * 5, gape: bite, turn: { spin: side * (2.2 + Math.sin(A.t * 4) * 0.3), pitch: -0.75, roll: side * 0.35 },
  }, 28);
}

function pacing(p: Painter, v: View, g: Game, K: Shark, x: number, y: number): void {
  if (K.cameo) gullOn(p, g, K.cameo, K, K.cameo.t / K.cameo.dur, x, y + 2, g.rider.h - v.head, 0.94);
  p.alpha = 0.9;
  bigFin(p, g, K, x, y + Math.round(Math.sin(g.t * 5) * 1.5), g.rider.h - v.head);
  p.alpha = 1;
}
function chasing(p: Painter, v: View, g: Game, R: Rampage, x: number, y: number): void {
  const way = after(g, R);
  tailTip(p, g, R, x, y, way.h - v.head, way.bend);
  bigFin(p, g, R, x, y, way.h - v.head);
}

/* ---------- under your ski ---------- */

/** Right under the surface it looks longer than you thought, and it stays that long until its jaws are out. */
const BIG = 1.6;
function underProwl(p: Painter, v: View, g: Game, P: SharkProwl): void {
  if (P.phase === 'under') {
    const q = clamp(P.t / UNDER_TIME, 0, 1), dark = clamp(q / 0.2, 0, 1) * clamp((1 - q) / 0.15, 0, 1);
    swimmer(p, g, P, v.sx(P.wx, P.wy), v.sy(P.wx, P.wy), -P.side * 0.42, BIG, 0.85 * dark, 0, 0.3);
    return;
  }
  if (P.phase !== 'rise') return;
  const q = clamp(P.t / RISE_TIME, 0, 1), x = Math.round(v.sx(P.wx, P.wy)), y = rowOf(v, P.wx, P.wy);
  blot(p, x, y + 4, Math.round(10 + q * 24), Math.round(4 + q * 13), SHADOW, 0.1 + q * 0.4);
  swimmer(p, g, P, x - P.side * (1 - q) * 38, y + 65 * (1 - q), P.side * (1 - q) * 0.8, BIG, clamp(q / 0.2, 0, 1) * (0.38 + q * 0.5), 0, 0.3 + q * 0.7);
  closingRing(p, x, y, q);
}
function rising(p: Painter, v: View, g: Game, P: SharkProwl): void {
  const x = Math.round(v.sx(P.wx, P.wy)), y = rowOf(v, P.wx, P.wy);
  if (P.phase === 'rise') {
    if (blink(g, 10)) text(p, 'CUT!', clamp(x, 30, v.w - 30), clamp(y - 40, v.hor + 12, v.py - 50), { sc: 2, col: YL, align: 'c', out: INK });
    return;
  }
  const up = Math.sin(clamp(P.t / 0.5, 0, 1) * Math.PI) ** 0.5, open = clamp(P.t / 0.18, 0, 1) * (1 - clamp((P.t - 0.355) / 0.065, 0, 1));
  breach(p, v, g, P, x, y, P.t, P.side, up, open);
}
