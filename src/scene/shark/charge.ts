import { CY, FW, MG, YL } from '../../core/palette';
import { bearingOf, lerp } from '../../core/math';
import { sprFin, sprGape } from '../../art';
import type { Painter } from '../../gfx/painter';
import type { Game, SharkCharge } from '../../sim/types';
import type { View } from '../view';
import {
  RED, alarm, beast, blink, blot, churn, circleOf, flicker, flying, front, leaping, maw, menace, rear, rowOf, settle, shadow,
  sinkBelow,
} from './common';
import { drawRise, drawSweep, laneName, laneWarning, underRise, underSweep } from './sweep';

/* The four strikes: what lies on the water here, what comes out of it below. The sweep has its own file. */

export function underCharge(p: Painter, v: View, g: Game, C: SharkCharge): void {
  const K = g.shark, x = Math.round(v.sx(K.wx, K.wy)), y = rowOf(v, K.wx, K.wy);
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

function windUp(p: Painter, v: View, g: Game, C: SharkCharge): void {
  if (C.mode === 'maw') {
    if (C.locked && blink(g, 10)) alarm(p, ringX(v, C), ringY(v, C) - 28, 3, RED);
    return;
  }
  const K = g.shark, x = Math.round(v.sx(K.wx, K.wy)), y = rowOf(v, K.wx, K.wy);
  p.push();
  p.translate(x, y);
  p.rotate(bearingOf(g.rider.wx - K.wx, g.rider.wy - K.wy) - v.head);
  const s = C.mode === 'sweep' ? 1.4 : (0.7 + 0.3 * C.p) * 1.6;
  p.scale(s, s);
  beast(p, sprGape, -13, -9);
  p.pop();
  if (C.mode === 'sweep') { laneName(p, v, g, C); return; }
  if (blink(g, 10)) { p.rect(x - 5, y - 2, 2, 2, RED); p.rect(x + 4, y - 2, 2, 2, RED); }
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

/** Fast out of the water, then it hangs. */
const risen = (C: SharkCharge): number => Math.pow(C.p, 0.62);

function drawMaw(p: Painter, v: View, g: Game, C: SharkCharge): void {
  const x = ringX(v, C), y = ringY(v, C), up = risen(C), head = y + 30 - up * 74, s = 0.5 + up * 1.15;
  sinkBelow(p, v, y + 8, 0);
  p.push();
  p.translate(x, head);
  p.rotate(Math.sin(up * Math.PI) * 0.05);
  p.scale(s, s * (0.86 + up * 0.14)); // foreshortened, until you look down its throat
  beast(p, maw(g, Math.floor(up * 3)), -35, -39);
  p.pop();
  // water sheeting off what has just come clear
  for (let i = 0; i < 16; i++) {
    if (flicker(g, i) > 0.75) continue;
    p.rect(x - 26 + ((i * 37) % 53), Math.round(head - 20 + ((i * 29) % 34) + C.p * 16), 1,
      Math.round(5 + ((i * 13) % 11) + C.p * 8), FW, 0.55);
  }
  rear(p, v, y);
  // the sea breaks round it in a ragged line, not a straight cut
  const half = Math.round(20 + up * 26);
  for (let i = -half; i <= half; i++) {
    const j = Math.round(Math.sin(i * 0.9 + g.t * 9) * 2 + Math.sin(i * 2.3) * 1.4);
    const h = Math.round((1 - (i * i) / (half * half)) * (3 + up * 4)) + 1;
    p.rect(x + i, y + 4 + j - h, 1, h + 2, (i + j) % 3 === 0 ? CY : FW);
  }
  const lift = Math.sin(Math.min(1, up * 1.4) * Math.PI);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, r = 10 + up * 34 + Math.sin(i * 2.3) * 4, h = Math.round(lift * (8 + (i % 5) * 3));
    p.rect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.45) - h, 2, h + 1, FW);
  }
}

/* ---------- pounce: over the water, down on the ring ---------- */

function drawLeap(p: Painter, v: View, g: Game, C: SharkCharge): void {
  const K = g.shark, x = Math.round(v.sx(K.wx, K.wy)), y = rowOf(v, K.wx, K.wy);
  // it has just come out of the sea: water peels off it
  if (C.p < 0.55) {
    for (let i = 0; i < 10; i++) {
      p.rect(Math.round(x - 22 + i * 5 + flicker(g, i) * 4 - 2), Math.round(y - C.arc + 6 + (i / 10) * (14 + C.arc * 0.3)),
        1, 3, FW, 0.5 * (0.55 - C.p) * (1 - i / 10));
    }
  }
  const line = Math.atan2(v.sy(C.aimX, C.aimY) - v.sy(C.sx0, C.sy0), v.sx(C.aimX, C.aimY) - v.sx(C.sx0, C.sy0));
  const s = (1 + (C.arc / 62) * 0.72) * (1 + menace(g) * 0.34);
  p.push();
  p.translate(x, Math.round(y - C.arc));
  flying(p, line, lerp(-0.4, 0.55, C.p));
  p.scale(s, s);
  beast(p, leaping(g), -38, -25);
  p.pop();
}

/* ---------- dash: porpoising at you behind a wall of white water ---------- */

const hop = (C: SharkCharge): number => Math.max(0, C.por) * 7;

function underDash(p: Painter, v: View, g: Game, C: SharkCharge, x: number, y: number): void {
  const a = bearingOf(C.dx, C.dy) - v.head, fx = Math.sin(a), fy = -Math.cos(a);
  for (let i = 0; i < 14; i++) {
    const t = i / 14, ahead = 8 + t * 30, wide = 3 + t * 13;
    for (let m = -1; m <= 1; m += 2) {
      p.rect(Math.round(x + fx * ahead - fy * wide * m), Math.round(y + fy * ahead + fx * wide * m), 2, 1, FW, (1 - t) * 0.36);
    }
  }
  churn(p, g, x, y, fx * 8, fy * 8, 9, 0.27);
  shadow(p, x, Math.round(y + 5 + hop(C) * 0.5), 18, 6, 0.4);
}
function drawDash(p: Painter, v: View, g: Game, C: SharkCharge): void {
  const K = g.shark;
  p.push();
  p.translate(Math.round(v.sx(K.wx, K.wy)), rowOf(v, K.wx, K.wy) - hop(C));
  p.rotate(bearingOf(C.dx, C.dy) - v.head);
  p.scale(1.6, 1.6);
  // up: the whole head clears and you see down its throat. Under: only the dorsal
  if (C.por > -0.15) beast(p, sprGape, -13, -9);
  else beast(p, sprFin, -13, -21, 27, 29);
  p.pop();
}
