import { AG, OR } from '../core/palette';
import { MAX_LEVEL } from '../core/levels';
import { bearingOf, hypot2 } from '../core/math';
import { part, pop, sfx, splashCrown } from './fx';
import { onCoast, scareBeach } from './beach';
import { rideOn, turnTo } from './npc';
import { loseRings } from './rings';
import { wipeout } from './rider';
import type { Game, Gator } from './types';

/** How bold the hunters are, 0..5, up the 21 levels. */
export const boldness = (g: Game): number => Math.min(g.run.laps, MAX_LEVEL - 1) * 0.25;

/** Tops the bay up to `n` gators, each with a basking spot of its own on some waterline. */
export function seedGators(g: Game, n: number): void {
  while (g.gators.length < n) {
    const isl = g.rng.pick(g.bay.isles), a = g.rng.angle(), spot = onCoast(isl, a, 0.96);
    g.gators.push({
      isl, hx: spot.wx, hy: spot.wy, ...spot, h: a + Math.PI, st: 'bask', t: 0, cd: 0, leash: 0, lunge: 0, burst: 0, prey: null,
    });
  }
}

export function stepGators(g: Game, dt: number): void {
  for (const a of g.gators) {
    if (a.cd > 0) a.cd -= dt;
    const d2 = hypot2(g.rider.wx - a.wx, g.rider.wy - a.wy);
    switch (a.st) {
      case 'bask': bask(g, a, d2, dt); break;
      case 'stalk': stalk(g, a, d2, dt); break;
      case 'slide': slide(g, a, dt); break;
      case 'chase': chase(g, a, d2, dt); break;
      case 'return': goHome(a, dt); break;
    }
  }
}

function bask(g: Game, a: Gator, d2: number, dt: number): void {
  const r = g.rider, sight = 185 + boldness(g) * 30;
  if (a.cd > 0) return;
  if (d2 < sight * sight && r.wipeT <= 0) {
    a.st = 'slide'; a.t = 0.4;
    a.h = bearingOf(r.wx - a.wx, r.wy - a.wy);
    splashCrown(g, a.wx, a.wy, 8, 60);
    sfx(g, 'hiss');
    if (d2 < 300 * 300) pop(g, 'HISSS', a.wx, a.wy, AG, 1);
  } else if (g.rng.chance(dt * 0.35)) {
    // with nobody riding by, whoever stands in its shallows will do
    const prey = g.beach.find((p) => p.isl === a.isl && p.kind === 'wade' && p.hide <= 0 && p.scare <= 0);
    if (prey) { a.st = 'stalk'; a.prey = prey; a.t = 3.4; sfx(g, 'hiss'); }
  }
}
/** Pure theatre: the wader always gets away. */
function stalk(g: Game, a: Gator, d2: number, dt: number): void {
  const p = a.prey;
  a.t -= dt;
  if (!p || p.hide > 0 || a.t <= 0) { leaveOff(a, 5); return; }
  turnTo(a, bearingOf(p.wx - a.wx, p.wy - a.wy), 2.4, dt);
  rideOn(a, 74, dt);
  if (hypot2(p.wx - a.wx, p.wy - a.wy) >= 22 * 22) return;
  scareBeach(g, p.wx, p.wy, 90, true);
  splashCrown(g, a.wx, a.wy, 12, 80);
  sfx(g, 'gatorBite');
  if (d2 < 420 * 420) pop(g, 'GET OUT OF THE WATER!', a.wx, a.wy, OR, 1);
  leaveOff(a, 7);
}
function slide(g: Game, a: Gator, dt: number): void {
  a.t -= dt;
  rideOn(a, 80, dt);
  if (a.t <= 0) { a.st = 'chase'; a.leash = 9 + boldness(g) * 1.2; a.lunge = 0; }
}
function chase(g: Game, a: Gator, d2: number, dt: number): void {
  const r = g.rider, c = g.crng, bold = boldness(g);
  a.leash -= dt;
  a.lunge -= dt;
  turnTo(a, bearingOf(r.wx - a.wx, r.wy - a.wy), 2.9, dt);
  let spd = 150 + bold * 19;
  // short explosive lunges once it is close
  if (d2 < 130 * 130) {
    if (a.lunge <= 0) { a.lunge = g.rng.rnd(1.4, 2.4); a.burst = 0.45; sfx(g, 'hiss'); }
    if (a.burst > 0) { a.burst -= dt; spd *= 1.85; }
  }
  rideOn(a, spd, dt);
  if (c.chance(dt * 9)) {
    part(g, a.wx + c.rnd(-4, 4), a.wy + c.rnd(-4, 4), c.rnd(-14, 14), c.rnd(-14, 14), 0, 14, 70, 0.4, '#9fc8d8', 1);
  }
  if (d2 < 13 * 13 && r.hgt < 10 && r.wipeT <= 0 && r.invT <= 0) {
    leaveOff(a, 4);
    sfx(g, 'gatorBite');
    wipeout(g, 'GATOR BITE!');
    splashCrown(g, a.wx, a.wy, 16, 90);
    loseRings(g, 5, r.wx, r.wy);
  }
  const range = 470 + bold * 45;
  if (a.leash <= 0 || d2 > 700 * 700 || hypot2(a.wx - a.hx, a.wy - a.hy) > range * range) leaveOff(a, Math.max(a.cd, 1.8));
}
function leaveOff(a: Gator, cd: number): void {
  a.st = 'return'; a.cd = cd; a.prey = null;
}
function goHome(a: Gator, dt: number): void {
  const d = Math.hypot(a.wx - a.hx, a.wy - a.hy);
  // it turns tighter the nearer it is, or a home inside its turning circle would keep it swimming round for ever
  turnTo(a, bearingOf(a.hx - a.wx, a.hy - a.wy), Math.max(2, 280 / d), dt);
  rideOn(a, 70, dt);
  if (hypot2(a.wx - a.hx, a.wy - a.hy) >= 6 * 6) return;
  a.st = 'bask'; a.wx = a.hx; a.wy = a.hy;
  a.h = bearingOf(a.hx - a.isl.wx, a.hy - a.isl.wy);
}
