import { FW, MG, YL } from '../../core/palette';
import { bearingOf, clamp, fmt, wrapPi } from '../../core/math';
import { banner, buzz, flash, part, sfx, shake, slowmo } from '../fx';
import { fallOff } from '../grind';
import { landAhead } from '../land';
import { companionSaves } from '../loot';
import { curLevel } from '../progress';
import { turnRate } from '../rider';
import type { Game, Heading, Pt, Rider, Shark } from '../types';

export const fromRider = (g: Game, wx: number, wy: number): number => Math.hypot(g.rider.wx - wx, g.rider.wy - wy);

/** Roughly the water on screen. What happens out of sight must not shake the picture. */
export function inView(g: Game, wx: number, wy: number): boolean {
  const r = g.rider, dx = wx - r.wx, dy = wy - r.wy, s = Math.sin(r.h), c = Math.cos(r.h);
  const ahead = dx * s - dy * c;
  return ahead > -150 && ahead < 310 && Math.abs(dx * c + dy * s) < 260;
}

/** Turns a frightened boat away from (wx, wy), but never onto a beach. */
export function turnAway(g: Game, o: Heading, wx: number, wy: number, rate: number, look: number, dt: number): void {
  const away = bearingOf(o.wx - wx, o.wy - wy);
  if (landAhead(g, o.wx + Math.sin(away) * look, o.wy - Math.cos(away) * look, 40)) return;
  o.h += clamp(wrapPi(away - o.h), -rate * dt, rate * dt);
}

/** One drop of water (or a splinter) somewhere within `spread` of a spot; `life` varies by a third. */
export function fleck(g: Game, wx: number, wy: number, spread: number, push: number, z: number, vz0: number, vz1: number,
  grav: number, life: number, col: string = FW, big = 0): void {
  const c = g.crng;
  part(g, wx + c.rnd(-spread, spread), wy + c.rnd(-spread, spread), c.rnd(-push, push), c.rnd(-push, push),
    z, c.rnd(vz0, vz1), grav, life * c.rnd(0.67, 1.33), col, c.chance(big) ? 2 : 1);
}

/* ---------- how a strike can end ---------- */

/** It falls in behind you again, as far off as it really is. */
export function backToHunt(g: Game, nearest: number): void {
  const K = g.shark;
  K.st = 'attack';
  K.charge = null;
  K.dist = clamp(fromRider(g, K.wx, K.wy), nearest, 280);
  K.chargeCd = g.rng.rnd(0.7, 1.3) * curLevel(g).sharkCharge;
}

/** Its jaws are on you. The dolphin friend takes the bite if there is one. */
export function bite(g: Game): void {
  if (companionSaves(g)) driveOff(g.shark);
  else kill(g);
}
function driveOff(K: Shark): void {
  if (K.st === 'breach') K.missCd = 2.5;
  else { K.missCd = 2; K.chargeCd = 3.5; }
  K.st = 'attack';
  K.dist = 150;
  K.charge = null; K.resolved = null; K.ambush = false; K.read.pass = null;
}
function kill(g: Game): void {
  const K = g.shark;
  // coming up under you the jaws already have their place; every other strike ends where you are
  if (K.st !== 'breach') { K.lwx = g.rider.wx; K.lwy = g.rider.wy; }
  K.st = 'eat';
  K.lungeT = 1.3;
  K.charge = null;
  K.jawRise = 30; K.jawShut = false;
  g.deathJaw = { t: 0 };
  fallOff(g);
  slowmo(g, 1.4);
  flash(g, 0.3, MG);
  shake(g, 8);
  sfx(g, 'chomp');
  buzz(g, [60, 60, 120]);
}

/** You went over it. */
export function cleared(g: Game, title: string, pts: number, life: number, slow: number, white = 0): void {
  g.run.score += pts;
  banner(g, title, YL, life, '+' + fmt(pts));
  slowmo(g, slow);
  if (white > 0) flash(g, white, FW);
  sfx(g, 'hurdle');
}

/**
 * It leads you, and reads a little of the bend you are in: enough that a lazy curve at cruising speed is as deadly as it
 * always was, and a hard turn still leaves it behind.
 */
const READS = 0.27;
/** How far round, in radians, it expects you to be bending over the next `secs`. */
export const readTurn = (r: Rider, secs: number): number => (READS * r.steer * turnRate(r) * secs) / 2;
/** Where it thinks you will be. */
export function whereIn(g: Game, secs: number): Pt {
  const r = g.rider, a = readTurn(r, secs), cos = Math.cos(a) * secs, sin = Math.sin(a) * secs;
  return { wx: r.wx + r.velx * cos - r.vely * sin, wy: r.wy + r.velx * sin + r.vely * cos };
}
