import { FW, YL } from '../core/palette';
import { clamp, wrapPi } from '../core/math';
import { banner, part, pop, sfx, shake } from './fx';
import type { Game, Grind } from './types';

/* Getting on, getting paid and getting off, the same for a gunwale, an airliner's nose and a rail on posts. */

const NAMES: Record<Grind['on']['k'], string> = { sail: 'RAIL GRIND', plane: 'NOSE RAIL', rail: 'RAIL SLIDE' };
/** Seconds before the same rail can be caught again. */
const REST = 1.2;

/** Which way along `axis` a rider pointing at `h` would go: 0 if he is flying across it. */
export function linedUp(h: number, axis: number, within: number): 1 | -1 | 0 {
  const off = Math.abs(wrapPi(h - axis));
  return off < within ? 1 : off > Math.PI - within ? -1 : 0;
}

/** Locks on at (x, y), the point of the rail nearest the rider. */
export function startGrind(g: Game, on: Grind['on'], along: number, dir: 1 | -1, base: number, x: number, y: number,
  word: string): void {
  const r = g.rider;
  r.grind = { on, t: 0, along, dir, score: base, ox: r.wx - x, oy: r.wy - y };
  pop(g, word, r.wx, r.wy, YL, 1);
  sfx(g, 'hop');
  shake(g, 2);
}

/** Moves the ride on by one step. The caller then seats the rider wherever `along` is now. */
export function rideGrind(g: Game, gr: Grind, dt: number, perSecond: number, hgt: number, sparks: number): void {
  const r = g.rider, c = g.crng;
  gr.t += dt;
  gr.score += perSecond * dt;
  gr.along += r.spd * 0.75 * dt * gr.dir;
  const slack = Math.max(0, 1 - dt * 14);
  gr.ox *= slack; gr.oy *= slack;
  r.hgt += clamp(hgt - r.hgt, -160 * dt, 160 * dt);
  r.air = true; r.vh = 0;
  if (c.chance(dt * sparks)) {
    part(g, r.wx + c.rnd(-4, 4), r.wy + c.rnd(-4, 4), c.rnd(-32, 32), c.rnd(-32, 32), hgt + 1, c.rnd(10, 42), 150, 0.3,
      c.chance(0.85) ? '#ffd84a' : FW, 1);
  }
}
export function seat(g: Game, gr: Grind, x: number, y: number): void {
  g.rider.wx = x + gr.ox;
  g.rider.wy = y + gr.oy;
}

/** Knocked off it, onto the water and without a point for the ride. */
export function fallOff(g: Game): void {
  const r = g.rider;
  if (!r.grind) return;
  r.grind.on.cd = REST;
  r.grind = null;
  r.air = false; r.hgt = 0; r.vh = 0;
}
function cashIn(g: Game, gr: Grind): number {
  const r = g.rider, won = Math.round(gr.score);
  g.run.score += won;
  pop(g, NAMES[gr.on.k] + ' +' + won, r.wx, r.wy, YL, 2);
  gr.on.cd = REST;
  r.grind = null;
  r.air = true; r.airT = 0;
  return won;
}
/** Out of rail: it throws you off the end with a moment of TRICKY. */
export function finishGrind(g: Game, gr: Grind, vh: number): void {
  const won = cashIn(g, gr);
  banner(g, NAMES[gr.on.k] + '!', YL, 1.2, '+' + won);
  sfx(g, 'hurdle');
  g.rider.vh = vh;
  g.run.trickyT = Math.max(g.run.trickyT, 1.2);
}
/** Jumps off whatever is being ground, keeping the points so far. False if the rider was not grinding. */
export function hopOff(g: Game): boolean {
  const r = g.rider;
  if (!r.grind) return false;
  cashIn(g, r.grind);
  r.vh = 112; r.stretch = 0.4;
  sfx(g, 'hop');
  return true;
}
