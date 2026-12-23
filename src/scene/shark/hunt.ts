import { FW } from '../../core/palette';
import { bearingOf, clamp } from '../../core/math';
import { sprJaw, sprJawShut } from '../../art';
import type { Painter } from '../../gfx/painter';
import type { Game, Shark } from '../../sim/types';
import type { View } from '../view';
import { queueCharge, underCharge } from './charge';
import { SHADOW, alarm, beast, bigFin, blink, blot, fin, flicker, front, rear, rowOf, settle, shadow, trail } from './common';

/* On your tail, round you, gone under, and up with its jaws open. */

export function underHunt(p: Painter, v: View, g: Game): void {
  const K = g.shark;
  switch (K.st) {
    case 'attack': underStalk(p, v, g, K); break;
    case 'charge': if (K.charge) underCharge(p, v, g, K.charge); break;
    case 'circle': {
      const x = Math.round(v.sx(K.wx, K.wy)), y = Math.round(v.sy(K.wx, K.wy));
      shadow(p, x, y + 5, 15, 5, 0.35);
      trail(p, x, y + 9, 4, 0.5);
      break;
    }
    case 'lunge': {
      const q = 1 - K.lungeT / 0.85;
      blot(p, Math.round(v.sx(K.lwx, K.lwy)), rowOf(v, K.lwx, K.lwy) + 6,
        Math.round(10 + q * 16), Math.round(4 + q * 7), SHADOW, 0.28 + q * 0.3);
      break;
    }
  }
}
export function queueHunt(v: View, g: Game): void {
  const K = g.shark;
  switch (K.st) {
    case 'attack': if (K.sub <= 0) front(v, stalk, K); break;
    case 'charge': if (K.charge) queueCharge(v, K.charge); break;
    case 'circle': front(v, circle, K); break;
    case 'lunge': front(v, warn, K); break;
    case 'breach': case 'eat': front(v, jaws, K); break;
  }
}

/* ---------- behind you ---------- */

/** The hunting fin never leaves the picture: out of view it waits, paler, at the edge it is behind. */
const edgeX = (v: View, K: Shark): number => Math.round(clamp(v.sx(K.wx, K.wy), 10, v.w - 10));
const edgeY = (v: View, K: Shark): number => Math.round(clamp(v.sy(K.wx, K.wy), v.hor + 12, v.h - 8));
function paleness(v: View, K: Shark): number {
  const x = v.sx(K.wx, K.wy), y = v.sy(K.wx, K.wy);
  return x < 8 || x > v.w - 8 || y < v.hor + 8 || y > v.h - 8 ? 0.6 : 1;
}

function underStalk(p: Painter, v: View, g: Game, K: Shark): void {
  const x = edgeX(v, K), y = edgeY(v, K);
  if (K.sub > 0) {
    // sprinting under water: a shape, and now and then a glint above it
    shadow(p, x, y + 4, 16, 5, 0.4);
    if (flicker(g, 0) < 0.3) {
      p.rect(x + Math.round(flicker(g, 1) * 16 - 8), y + Math.round(flicker(g, 2) * 6 - 3), 2, 1, FW, 0.4);
    }
    return;
  }
  p.alpha = paleness(v, K);
  trail(p, x, y + 10, 6, 0.5);
  p.alpha = 1;
  if (K.dist < 90) shadow(p, x, y + 6, 16, 5, 0.3);
}
function stalk(p: Painter, v: View, g: Game, K: Shark): void {
  p.alpha = paleness(v, K);
  if (K.dist < 90) {
    const to = bearingOf(g.rider.wx - K.wx, g.rider.wy - K.wy);
    tailTip(p, v, K.wx - Math.sin(to) * 16, K.wy + Math.cos(to) * 16);
  }
  bigFin(p, edgeX(v, K), edgeY(v, K) + Math.round(Math.sin(g.t * 5) * 1.5));
  p.alpha = 1;
}
/** Close up the tail shows too, cutting the water behind the dorsal. */
function tailTip(p: Painter, v: View, wx: number, wy: number): void {
  fin(p, Math.round(v.sx(wx, wy)), Math.round(v.sy(wx, wy)), -7, -10, 15, 16);
}

/* ---------- round you, and up ---------- */

function circle(p: Painter, v: View, g: Game, K: Shark): void {
  const at = K.ca - 0.55;
  tailTip(p, v, g.rider.wx + Math.sin(at) * 34, g.rider.wy - Math.cos(at) * 34);
  bigFin(p, Math.round(v.sx(K.wx, K.wy)), Math.round(v.sy(K.wx, K.wy)) + Math.round(Math.sin(g.t * 7) * 1.5));
}
function warn(p: Painter, v: View, g: Game, K: Shark): void {
  if (!blink(g, 8)) return;
  const y = rowOf(v, K.lwx, K.lwy);
  rear(p, v, y);
  alarm(p, Math.round(v.sx(K.lwx, K.lwy)), y - 34, 3);
  settle(p, v);
}
/** Jaws that dwarf the ski. While it eats they shut on you and stay. */
function jaws(p: Painter, v: View, _g: Game, K: Shark): void {
  const y = rowOf(v, K.lwx, K.lwy);
  rear(p, v, y);
  p.push();
  p.translate(Math.round(v.sx(K.lwx, K.lwy)), y + 12 - K.jawRise);
  p.scale(1.9, 1.9);
  beast(p, K.jawShut ? sprJawShut : sprJaw, -20, -32);
  p.pop();
  settle(p, v);
}
