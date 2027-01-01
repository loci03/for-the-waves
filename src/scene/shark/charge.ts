import { CY, FW, MG, YL } from '../../core/palette';
import { bearingOf, clamp, lerp } from '../../core/math';
import type { Painter } from '../../gfx/painter';
import type { Game, SharkCharge } from '../../sim/types';
import type { View } from '../view';
import { DEEP, DIM, HEADS, WHOLE, animal, bow, breach, collar, swimmer } from './body';
import { RED, alarm, bigFin, blink, blot, churn, circleOf, flicker, front, grown, helm, rear, rowOf, settle, shadow, sinkBelow } from './common';
import { rearing } from './meals';
import { drawRise, drawSweep, laneName, laneWarning, underRise, underSweep } from './sweep';

/* The four strikes: what lies on the water here, what comes out of it below. The sweep has its own file. */

export function underCharge(p: Painter, v: View, g: Game, C: SharkCharge): void {
  const K = g.shark, [x, y] = C.phase === 'tele' ? post(v, K) : [Math.round(v.sx(K.wx, K.wy)), rowOf(v, K.wx, K.wy)];
  switch (C.phase) {
    case 'tele':
      if (C.mode === 'maw') { swelling(p, v, g, C); break; }
      if (C.mode === 'sweep') laneWarning(p, v, g, C);
      shadow(p, x, y + 5, 18, 6, 0.4);
      break;
    case 'dive':
      shadow(p, x, y + 4, 17, 6, 0.42);
      if (flicker(g, 0) < 0.4) {
        p.rect(x + Math.round(flicker(g, 1) * 18 - 9), y + Math.round(flicker(g, 2) * 6 - 3), 3, 1, FW, 0.45);
      }
      break;
    case 'leap': // its shadow tightens on the ring it will land on
      shadow(p, ringX(v, C), ringY(v, C) + 3, Math.round(9 + 16 * C.p), Math.round(4 + 6 * C.p), 0.25 + 0.3 * C.p);
      break;
    case 'maw': {
      // the water it is shoving out of the way
      const up = risen(C), mx = ringX(v, C), my = ringY(v, C);
      circleOf(p, mx, my, 16 + up * 40, 0.5, 20, 3, 2, '#0a2337', 0.55 - C.p * 0.25);
      shadow(p, mx, my + 6, 14 + C.p * 14, 6, 0.4);
      break;
    }
    case 'dash': underDash(p, v, g, C, x, y); break;
    case 'sweep': underSweep(p, v, g, C, x, y); break;
    case 'sweepRise': underRise(p, v, g, C, x, y); break;
  }
}

type DrawStrike = (p: Painter, v: View, g: Game, C: SharkCharge) => void;
const STRIKES: Record<SharkCharge['phase'], DrawStrike> = {
  tele: windUp, dive: mark, leap: drawLeap, maw: drawMaw, dash: drawDash, sweep: drawSweep, sweepRise: drawRise,
};
/** The ring where it is going to bite goes down first in every phase, so it can only be hidden by the shark itself. */
function strike(p: Painter, v: View, g: Game, C: SharkCharge): void {
  rear(p, v, rowOf(v, g.shark.wx, g.shark.wy));
  if (C.phase !== 'dive' && !(C.phase === 'tele' && C.mode === 'maw')) mark(p, v, g, C);
  STRIKES[C.phase](p, v, g, C);
  settle(p, v);
}
export const queueCharge = (v: View, C: SharkCharge): void => front(v, strike, C);

const ringX = (v: View, C: SharkCharge): number => Math.round(v.sx(C.aimX, C.aimY));
const ringY = (v: View, C: SharkCharge): number => rowOf(v, C.aimX, C.aimY);

/** Where it will strike: solid red once it can no longer change. */
function mark(p: Painter, v: View, g: Game, C: SharkCharge): void {
  const x = ringX(v, C), y = ringY(v, C);
  if (y < v.hor) return;
  const col = C.locked ? (blink(g, 12) ? RED : MG) : blink(g, 8) ? MG : YL;
  circleOf(p, x, y, 12 + Math.sin(g.t * (C.locked ? 16 : 9)) * 3, 0.6, 10, 2, 1, col);
  if (blink(g, 8)) alarm(p, x, y - 26, 3, C.locked ? RED : MG);
}

/* ---------- the wind-up ---------- */

/** Where it winds up. You have to see it look at you: behind the edge of the picture it waits at the edge. */
const post = (v: View, K: { wx: number; wy: number }): [number, number] =>
  [Math.round(clamp(v.sx(K.wx, K.wy), 30, v.w - 30)), Math.min(rowOf(v, K.wx, K.wy), v.h - 20)];

function windUp(p: Painter, v: View, g: Game, C: SharkCharge): void {
  if (C.mode === 'maw') {
    if (C.locked && blink(g, 10)) alarm(p, ringX(v, C), ringY(v, C) - 28, 3, RED);
    return;
  }
  // its head comes up, and it looks at you
  const K = g.shark, [x, y] = post(v, K);
  const at = bearingOf(g.rider.wx - K.wx, g.rider.wy - K.wy) - v.head, side = Math.sin(at) < 0 ? -1 : 1;
  rearing(p, v, g, C, g.t, x, y + 6, clamp(C.p / 0.3, 0, 1), {
    k: grown(g, HEADS), sway: g.t * 5, gape: 0.25 + 0.75 * C.p, turn: { spin: at + (Math.cos(at) > 0 ? side * 1.5 : 0), pitch: -0.72 - 0.25 * C.p, roll: Math.sin(g.t * 5) * 0.08 },
  }, 28);
  if (C.mode === 'sweep') { laneName(p, v, g, C); return; }
  const ax = ringX(v, C), ay = ringY(v, C);
  for (let i = 1; i <= 6; i++) p.rect(Math.round(lerp(x, ax, i / 7)), Math.round(lerp(y, ay, i / 7)), 2, 2, MG, 0.55);
}

/** From below there is only this: something dark growing under you, and the water pulled in over it. */
function swelling(p: Painter, v: View, g: Game, C: SharkCharge): void {
  const x = ringX(v, C), y = ringY(v, C), r = 10 + C.p * 26;
  mark(p, v, g, C);
  blot(p, x, y, r, Math.round(r * 0.62), '#04121f', 0.2 + C.p * 0.42);
  if (blink(g, 12)) circleOf(p, x, y, r * (1.25 - C.p * 0.3), 0.62, 12, 2, 1, C.locked ? RED : FW, C.locked ? 1 : 0.55);
}

/* ---------- maw: through the surface ---------- */

/** Fast out of the water, then it hangs, and shuts. */
const risen = (C: SharkCharge): number => Math.pow(C.p, 0.62);
function drawMaw(p: Painter, v: View, g: Game, C: SharkCharge): void {
  const open = clamp(C.p / 0.25, 0, 1) * (1 - clamp((C.p - 0.82) / 0.14, 0, 1));
  // a screen with little sea behind you pulls it in, but its teeth still have to miss you by as much as they do
  const y = ringY(v, C), pulled = Math.max(0, v.sy(C.aimX, C.aimY) - y);
  breach(p, v, g, C, ringX(v, C), y + pulled * 0.45, C.p * C.dur, Math.sin(C.aimX) > 0 ? 1 : -1, risen(C), open);
}

/* ---------- pounce: over the water, down on the ring ---------- */

function drawLeap(p: Painter, v: View, g: Game, C: SharkCharge): void {
  const K = g.shark, x = Math.round(v.sx(K.wx, K.wy)), y = rowOf(v, K.wx, K.wy);
  const line = Math.atan2(v.sy(C.aimX, C.aimY) - v.sy(C.sx0, C.sy0), v.sx(C.aimX, C.aimY) - v.sx(C.sx0, C.sy0));
  const wet = clamp(1 - C.arc / 44, 0, 1);
  sinkBelow(p, v, y + 14, 0);
  // over on its side with its mouth open: whichever way it goes, you look into it
  animal(p, g, C, C.p * C.dur, x, y - C.arc, {
    k: grown(g, WHOLE), sway: C.p * 7, gape: C.p > 0.9 ? 0.3 : clamp(C.p / 0.4, 0.2, 1), tilt: 0.8,
    turn: { spin: bow(line), pitch: lerp(-0.6, 0.75, C.p), roll: (Math.cos(line) < 0 ? 1 : -1) * 0.95 },
  });
  settle(p, v);
  if (wet > 0) collar(p, v, g, Math.round(x + Math.cos(line) * (C.p < 0.5 ? -26 : 24)), y + 14, Math.sqrt(wet), 0, 40);
  rear(p, v, y);
  // it has just come out of the sea: water peels off it
  for (let i = 0; i < 18 && C.p < 0.7; i++) {
    p.rect(Math.round(x - 40 + i * 4.6 + flicker(g, i) * 4 - 2), Math.round(y - C.arc + 14 + (i / 18) * (14 + C.arc * 0.4)), 1, 4, FW, 0.6 * (0.7 - C.p));
  }
}

/* ---------- dash: porpoising at you behind a wall of white water ---------- */

/** How far out of the water it is in this stride, 0 to 1. */
const surfaced = (C: SharkCharge): number => clamp((C.por + 0.15) / 0.5, 0, 1);
const hop = (C: SharkCharge): number => Math.max(0, C.por) * 9;

function underDash(p: Painter, v: View, g: Game, C: SharkCharge, x: number, y: number): void {
  const a = bearingOf(C.dx, C.dy) - v.head, fx = Math.sin(a), fy = -Math.cos(a);
  for (let i = 0; i < 14; i++) {
    const t = i / 14, ahead = 8 + t * 30, wide = 3 + t * 13;
    for (let m = -1; m <= 1; m += 2) {
      p.rect(Math.round(x + fx * ahead - fy * wide * m), Math.round(y + fy * ahead + fx * wide * m), 2, 1, FW, (1 - t) * 0.36);
    }
  }
  churn(p, g, x, y, fx * 8, fy * 8, 9, 0.27);
  helm(g, g.shark, a + v.head);
  // it goes from a shape under the water to an animal on top of it, and back
  swimmer(p, g, C, x, y + 4, a, DEEP, DIM * (1 - surfaced(C)), 0, 1);
  if (C.por > -0.15) shadow(p, x, Math.round(y + 8 + hop(C)), 20, 7, 0.4);
}
function drawDash(p: Painter, v: View, g: Game, C: SharkCharge): void {
  const K = g.shark, x = Math.round(v.sx(K.wx, K.wy)), y = rowOf(v, K.wx, K.wy), a = bearingOf(C.dx, C.dy) - v.head;
  // under: only the dorsal
  if (C.por <= -0.15) { bigFin(p, g, C, x, y, a); return; }
  // up: it rolls over on its side to get its mouth round you, and you see right into it
  const out = surfaced(C), side = Math.sin(a) < 0 ? -1 : 1;
  animal(p, g, C, g.t, x, y - hop(C), {
    k: grown(g, WHOLE), sway: g.t * 12, gape: 0.35 + 0.65 * out, about: [0, -8, 0], tilt: 0.8, floor: out < 1 ? lerp(8, -24, out) : undefined,
    turn: { spin: a, pitch: -0.28 * out, roll: side * -1.05 * out },
  });
  // the sea it throws off to both sides
  for (let i = 0; i < 26; i++) {
    const along = (i / 26) * 60 - 34, far = (12 + flicker(g, i) * 16) * (i % 2 ? 1 : -1), high = flicker(g, i + 30) * 14 * out;
    p.rect(Math.round(x - Math.sin(a) * along + Math.cos(a) * far), Math.round(y + Math.cos(a) * along + Math.sin(a) * far - high), 2, 2, i % 3 ? FW : CY, 0.85);
  }
}
