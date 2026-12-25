import { FW, INK, YL } from '../../core/palette';
import { bearingOf, clamp, lerp } from '../../core/math';
import type { Painter } from '../../gfx/painter';
import { PASS_TIME, SNAP_TIME } from '../../sim/shark/hunt';
import type { Game, Shark } from '../../sim/types';
import { text } from '../../ui/text';
import type { View } from '../view';
import { animal, breaching, grown, swimmer } from './body';
import { queueCharge, underCharge } from './charge';
import { RED, SHADOW, alarm, bigFin, blink, blot, circleOf, fin, flicker, front, rear, rowOf, settle, trail } from './common';

/* On your tail, round you, gone under, and up with its jaws open. */

export function underHunt(p: Painter, v: View, g: Game): void {
  const K = g.shark;
  switch (K.st) {
    case 'attack': underStalk(p, v, g, K); break;
    case 'charge': if (K.charge) underCharge(p, v, g, K.charge); break;
    case 'circle': {
      const x = Math.round(v.sx(K.wx, K.wy)), y = Math.round(v.sy(K.wx, K.wy));
      swimmer(p, g, K, x, y + 6, K.ca + Math.PI / 2 - v.head, 0.88, 0.8);
      trail(p, x, y + 9, 4, 0.5);
      break;
    }
    case 'lunge': {
      // it comes up at you from behind and below, bigger and darker, and turns in under the spot
      const q = 1 - K.lungeT / 0.85, x = Math.round(v.sx(K.lwx, K.lwy)), y = rowOf(v, K.lwx, K.lwy), side = K.read.side;
      blot(p, x, y + 4, Math.round(10 + q * 24), Math.round(4 + q * 13), SHADOW, 0.1 + q * 0.4);
      swimmer(p, g, K, x + side * (1 - q) * 38, y + 65 * (1 - q), -side * (1 - q) * 0.8, 0.65 + 0.75 * q, 0.38 + q * 0.5);
      if (K.ambush) closingRing(p, x, y, q);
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

/** How far into a pass alongside it is, 0 to 1, and how far under again. */
const passed = (K: Shark): number => (K.read.pass ?? 0) / PASS_TIME;
const under = (K: Shark): number => clamp((passed(K) - 0.6) / 0.3, 0, 1);

function underStalk(p: Painter, v: View, g: Game, K: Shark): void {
  const x = edgeX(v, K), y = edgeY(v, K), at = bearingOf(g.rider.wx - K.wx, g.rider.wy - K.wy) - v.head;
  if (K.read.pass !== null) {
    const dive = under(K), px = v.sx(K.wx, K.wy), py = v.sy(K.wx, K.wy);
    swimmer(p, g, K, px, py, K.read.side * (dive * 1.8 - 0.34), 1.05 + 0.5 * Math.sin(passed(K) * Math.PI), 0.94 - dive * 0.58);
    if (dive < 1) trail(p, Math.round(px), Math.round(py) + 10, 6, 0.5 * (1 - dive));
    return;
  }
  if (K.lost > 0) return;
  if (K.sub > 0) {
    // sprinting under water: a shape, and now and then a glint above it
    swimmer(p, g, K, x, y + 3, at, 1.1, 0.55);
    if (flicker(g, 0) < 0.3) {
      p.rect(x + Math.round(flicker(g, 1) * 16 - 8), y + Math.round(flicker(g, 2) * 6 - 3), 2, 1, FW, 0.4);
    }
    return;
  }
  p.alpha = paleness(v, K);
  trail(p, x, y + 10, 6, 0.5);
  p.alpha = 1;
  if (K.dist < 90) swimmer(p, g, K, x, y + 3, at, 1.1, 0.8);
}
function stalk(p: Painter, v: View, g: Game, K: Shark): void {
  if (K.read.pass !== null) {
    const high = 1 - under(K);
    if (high > 0.1) fin(p, Math.round(v.sx(K.wx, K.wy)), Math.round(v.sy(K.wx, K.wy)) + 5, high);
    return;
  }
  if (K.snapped > 0 && K.dist < 80) { snap(p, v, g, K); return; }
  p.alpha = paleness(v, K);
  if (K.dist < 90) {
    const to = bearingOf(g.rider.wx - K.wx, g.rider.wy - K.wy);
    tailTip(p, v, K.wx - Math.sin(to) * 16, K.wy + Math.cos(to) * 16);
  }
  bigFin(p, edgeX(v, K), edgeY(v, K) + Math.round(Math.sin(g.t * 5) * 1.5));
  p.alpha = 1;
}
/** Its head comes out for a bite at your stern. */
function snap(p: Painter, v: View, g: Game, K: Shark): void {
  const q = 1 - K.snapped / SNAP_TIME, at = bearingOf(g.rider.wx - K.wx, g.rider.wy - K.wy) - v.head, side = K.read.side;
  animal(p, g, K, g.t, edgeX(v, K), edgeY(v, K) - Math.sin(q * Math.PI) * 16, {
    k: grown(g, 1.2), sway: g.t * 9, gape: q < 0.6 ? 1 : 0.1, tilt: 0.8, about: [0, -8, 0],
    turn: { spin: at, pitch: -0.25, roll: -side * 1.4 * Math.sin(q * Math.PI) ** 0.5 },
  });
}
/** Close up the tail shows too, cutting the water behind the dorsal. */
function tailTip(p: Painter, v: View, wx: number, wy: number): void {
  fin(p, Math.round(v.sx(wx, wy)), Math.round(v.sy(wx, wy)), 0.42);
}

/* ---------- round you, and up ---------- */

function circle(p: Painter, v: View, g: Game, K: Shark): void {
  const at = K.ca - 0.55;
  tailTip(p, v, g.rider.wx + Math.sin(at) * 34, g.rider.wy - Math.cos(at) * 34);
  bigFin(p, Math.round(v.sx(K.wx, K.wy)), Math.round(v.sy(K.wx, K.wy)) + Math.round(Math.sin(g.t * 7) * 1.5));
}
/** It closes on the very circle the jaws will take. */
export function closingRing(p: Painter, x: number, y: number, q: number): void {
  circleOf(p, x, y, 17 + (1 - q) * 26, 0.72, 24, 3, 2, q > 0.6 ? RED : YL);
}
function warn(p: Painter, v: View, g: Game, K: Shark): void {
  if (K.ambush) {
    // over the ring, but never off the picture or under the ski
    const x = clamp(Math.round(v.sx(K.lwx, K.lwy)), 30, v.w - 30), y = clamp(rowOf(v, K.lwx, K.lwy) - 40, v.hor + 12, v.py - 50);
    if (blink(g, 10)) text(p, 'CUT!', x, y, { sc: 2, col: YL, align: 'c', out: INK });
    return;
  }
  if (!blink(g, 8)) return;
  const y = rowOf(v, K.lwx, K.lwy);
  rear(p, v, y);
  alarm(p, Math.round(v.sx(K.lwx, K.lwy)), y - 34, 3);
  settle(p, v);
}
/** Jaws that dwarf the ski. Once they have you the picture follows them, and they carry you off. */
function jaws(p: Painter, v: View, g: Game, K: Shark): void {
  const caught = K.st === 'eat', t = caught ? (g.deathJaw?.t ?? 0) : 0.55 - K.lungeT, lock = caught ? clamp(t / 0.12, 0, 1) : 0;
  breaching(p, v, g, Math.round(lerp(v.sx(K.lwx, K.lwy), v.px, lock)), Math.round(lerp(rowOf(v, K.lwx, K.lwy), v.py, lock)), t, caught);
}
