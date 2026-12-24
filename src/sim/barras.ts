import { AG, FW } from '../core/palette';
import { bearingOf, clamp, hypot2, lerp } from '../core/math';
import { part, pop, sfx, splashCrown } from './fx';
import { boldness } from './gators';
import { landAhead } from './land';
import { rideOn, turnTo } from './npc';
import { loseRings } from './rings';
import { wipeout } from './rider';
import type { Barra, Game } from './types';

/** Seconds a strike is in the air, and how far ahead of you it aims. */
const LEAP = 0.55, LEAD = 0.34;

/** Tops the bay up to `packs` packs of three, out in open water. */
export function seedBarras(g: Game, packs: number): void {
  const r = g.rng;
  for (let tries = 0; g.barras.length < packs * 3 && tries < 400; tries++) {
    const a = r.angle(), d = r.rnd(420, 2150);
    const hx = Math.sin(a) * d, hy = -Math.cos(a) * d;
    if (landAhead(g, hx, hy, 190)) continue;
    for (let i = 0; i < 3; i++) {
      g.barras.push({
        hx, hy, wx: hx + r.rnd(-34, 34), wy: hy + r.rnd(-34, 34), h: r.angle(),
        st: 'patrol', t: r.rnd(4), cd: r.rnd(2), ph: r.rnd(6), wind: 0, lx: 0, ly: 0, tx: 0, ty: 0, arc: 0, hit: false,
      });
    }
  }
}

/** They shadow you, then launch themselves out of the water. */
export function stepBarras(g: Game, dt: number): void {
  const r = g.rider;
  for (const b of g.barras) {
    const d2 = hypot2(r.wx - b.wx, r.wy - b.wy);
    if (b.st === 'patrol' && d2 >= 900 * 900) continue;
    if (b.cd > 0) b.cd -= dt;
    b.t += dt;
    switch (b.st) {
      case 'patrol': patrol(g, b, d2, dt); break;
      case 'follow': shadow(g, b, d2, dt); break;
      case 'wind': coil(g, b, dt); break;
      case 'leap': strike(g, b, dt); break;
    }
  }
}

function patrol(g: Game, b: Barra, d2: number, dt: number): void {
  turnTo(b, b.h + Math.sin(b.t * 0.6 + b.ph) * 0.9, 1.6, dt);
  rideOn(b, 52, dt);
  if (hypot2(b.wx - b.hx, b.wy - b.hy) > 150 * 150) turnTo(b, bearingOf(b.hx - b.wx, b.hy - b.wy), 2.2, dt);
  // one that has just been chased off keeps its distance for a while
  if (d2 < 330 * 330 && b.cd <= 0 && g.rider.wipeT <= 0) { b.st = 'follow'; b.t = 0; }
}
/** Fast, but you can outrun them in a straight line. */
function shadow(g: Game, b: Barra, d2: number, dt: number): void {
  const r = g.rider, c = g.crng;
  turnTo(b, bearingOf(r.wx - b.wx, r.wy - b.wy), 3.2, dt);
  rideOn(b, 168 + boldness(g) * 12, dt);
  if (c.chance(dt * 5)) part(g, b.wx, b.wy, c.rnd(-8, 8), c.rnd(-8, 8), 0, 8, 50, 0.3, '#9fc8d8', 1);
  if (d2 < 62 * 62 && b.cd <= 0 && r.wipeT <= 0) { b.st = 'wind'; b.wind = 0.3; sfx(g, 'hiss'); }
  if (d2 > 620 * 620 || hypot2(b.wx - b.hx, b.wy - b.hy) > 700 * 700) { b.st = 'patrol'; b.t = 0; }
}
function coil(g: Game, b: Barra, dt: number): void {
  const r = g.rider;
  turnTo(b, bearingOf(r.wx - b.wx, r.wy - b.wy), 4, dt);
  rideOn(b, 60, dt);
  b.wind -= dt;
  if (b.wind > 0) return;
  b.st = 'leap'; b.t = 0; b.arc = 0; b.hit = false;
  b.lx = b.wx; b.ly = b.wy;
  b.tx = r.wx + r.velx * LEAD; b.ty = r.wy + r.vely * LEAD;
  sfx(g, 'barraLeap');
  splashCrown(g, b.wx, b.wy, 6, 45);
}
/** In the air: jump it or steer clear. */
function strike(g: Game, b: Barra, dt: number): void {
  const r = g.rider, c = g.crng, p = clamp(b.t / LEAP, 0, 1);
  b.wx = lerp(b.lx, b.tx, p); b.wy = lerp(b.ly, b.ty, p);
  b.arc = Math.sin(p * Math.PI) * 30;
  if (c.chance(dt * 30)) {
    part(g, b.wx + c.rnd(-4, 4), b.wy + c.rnd(-4, 4), c.rnd(-10, 10), c.rnd(-10, 10), b.arc * 0.7, -10, 120, 0.3, FW, 1);
  }
  if (!b.hit && hypot2(r.wx - b.wx, r.wy - b.wy) < 14 * 14) {
    b.hit = true;
    if (r.hgt >= 12) {
      g.run.score += 250;
      pop(g, 'MISSED! +250', b.wx, b.wy, AG, 1);
    } else if (r.wipeT <= 0 && r.invT <= 0) {
      wipeout(g, 'BARRACUDA!');
      splashCrown(g, b.wx, b.wy, 14, 85);
      loseRings(g, 5, r.wx, r.wy);
    }
  }
  if (p < 1) return;
  b.st = 'follow'; b.t = 0; b.arc = 0;
  b.cd = g.rng.rnd(2.2, 3.6);
  splashCrown(g, b.wx, b.wy, 8, 55);
  sfx(g, 'barraSplash');
}
