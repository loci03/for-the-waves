import { FW } from '../../core/palette';
import { clamp } from '../../core/math';
import { sprFin } from '../../art';
import type { Painter } from '../../gfx/painter';
import type { Game, Rampage, Shark, SharkIdle } from '../../sim/types';
import type { View } from '../view';
import { swimmer } from './body';
import { beast, bigFin, circleOf, fin, leaping, menace, settle, shadow, sinkBelow, trail } from './common';

/* Between hunts: something to see out there, and the fins that close in before feeding time. */

export function underIdle(p: Painter, v: View, g: Game): void {
  const { amb: A, cameo, rampage: R, cwx, cwy } = g.shark;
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
  if (R?.phase === 'chase') trail(p, Math.round(v.sx(R.wx, R.wy)), Math.round(v.sy(R.wx, R.wy)) + 10, 5, 0.5);
}
export function queueIdle(v: View, g: Game): void {
  const K = g.shark, { amb: A, rampage: R } = K;
  if (A) v.queue(A.wx, A.wy, 60, A.kind === 'cruise' ? cruise : A.kind === 'tail' ? tail : spyHop, A);
  if (K.cameo) v.queue(K.cwx, K.cwy, 40, pacing, K);
  if (R?.phase === 'chase') v.queue(R.wx, R.wy, 40, chasing, R);
}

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
  if (A.stalk) swimmer(p, g, A, x, y + 3, A.ang - v.head, 1.05, 0.35 + A.up * 0.45);
  else shadow(p, x, y + 4, Math.round(6 + 10 * A.up), 4, 0.28 * A.up);
}
function cruise(p: Painter, _v: View, g: Game, A: SharkIdle, x: number, y: number): void {
  if (A.up < GONE) return;
  const h = Math.round((17 + 15 * A.up) * (1 + menace(g) * 0.25));
  fin(p, x, y + Math.round(Math.sin(g.t * 8)), -Math.round(h * 0.45), 4 - h, Math.round(h * 0.92), h);
}

/** The tail comes up and slaps the surface flat. */
function tail(p: Painter, _v: View, _g: Game, A: SharkIdle, x: number, y: number): void {
  p.push();
  p.translate(x, Math.round(y - A.up * 30));
  p.rotate(-0.5 + clamp(A.t / A.dur, 0, 1) * 1.6);
  p.scale(1.5, 1.5);
  beast(p, sprFin, -9, -10, 19, 21);
  p.pop();
}

/** Source pixels from the snout back. The rest of it stays under water. */
const HEAD = 32;
function spyHop(p: Painter, v: View, g: Game, A: SharkIdle, x: number, y: number): void {
  const s = leaping(g);
  sinkBelow(p, v, y + 3);
  p.push();
  p.translate(x, Math.round(y - A.up * 30) + 4);
  p.rotate(-Math.PI / 2 + Math.sin(g.t * 1.7) * 0.16);
  p.scale(1.7, 1.7);
  p.part(s, s.w - HEAD, 0, HEAD, s.h, -6, -23);
  p.pop();
  settle(p, v);
}

function pacing(p: Painter, _v: View, g: Game, _K: Shark, x: number, y: number): void {
  p.alpha = 0.9;
  fin(p, x, y + Math.round(Math.sin(g.t * 5) * 1.5), -12, -19, 25, 27);
  p.alpha = 1;
}
function chasing(p: Painter, _v: View, _g: Game, _R: Rampage, x: number, y: number): void {
  bigFin(p, x, y);
}
