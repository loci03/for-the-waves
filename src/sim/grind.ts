import { FW, YL } from '../core/palette';
import { clamp, wrapPi } from '../core/math';
import { banner, buzz, part, pop, sfx, shake } from './fx';
import type { Game, Grind, Rider } from './types';

/* Getting on, getting paid and getting off, the same for a gunwale, an airliner's nose and a rail on posts. */

const NAMES: Record<Grind['on']['k'], string> = { sail: 'RAIL GRIND', plane: 'NOSE RAIL', rail: 'RAIL SLIDE' };
/** Seconds before the same rail can be caught again. */
const REST = 1.2;

/** Which way along `axis` a rider pointing at `h` would go: 0 if he is flying across it. */
export function linedUp(h: number, axis: number, within: number): 1 | -1 | 0 {
  const off = Math.abs(wrapPi(h - axis));
  return off < within ? 1 : off > Math.PI - within ? -1 : 0;
}

/** What every ride on the same thing has in common. */
export interface Track { from: number; to: number; base: number; hgt: number; kick: number; longest: number; word: string }
/** Locks on at (x, y), the point of the rail nearest the rider. */
export function startGrind(g: Game, on: Grind['on'], along: number, dir: 1 | -1, k: Track, x: number, y: number): void {
  const r = g.rider, { hgt, kick, longest, word } = k;
  r.grind = {
    on, t: 0, along, dir, score: k.base, end: dir > 0 ? k.to : k.from, longest, hgt, kick, ox: r.wx - x, oy: r.wy - y,
  };
  pop(g, word, r.wx, r.wy, YL, 1);
  sfx(g, 'hop');
  shake(g, 2);
}

/** The share of his speed he keeps on a rail, and more than he can ever do, with every upgrade and turbo on. */
const SLIDE = 0.75, FLAT_OUT = 450;
/**
 * Seconds until he is thrown off the end, at the very least. He can always speed up on the way, so this reckons with the
 * most: a trick that fits in here never ends in a slam.
 */
export function rideLeft(r: Rider): number {
  const gr = r.grind;
  if (!gr) return 0;
  return clamp(((gr.end - gr.along) * gr.dir) / (Math.max(r.spd, FLAT_OUT) * SLIDE), 0, Math.max(0, gr.longest - gr.t));
}

/** Moves the ride on by one step. The caller then seats the rider wherever `along` is now. */
export function rideGrind(g: Game, gr: Grind, dt: number, perSecond: number, sparks: number): void {
  const r = g.rider, c = g.crng;
  gr.t += dt;
  gr.score += perSecond * dt;
  gr.along += r.spd * SLIDE * dt * gr.dir;
  const slack = Math.max(0, 1 - dt * 14);
  gr.ox *= slack; gr.oy *= slack;
  r.hgt += clamp(gr.hgt - r.hgt, -160 * dt, 160 * dt);
  r.air = true; r.vh = 0;
  if (c.chance(dt * sparks)) {
    part(g, r.wx + c.rnd(-4, 4), r.wy + c.rnd(-4, 4), c.rnd(-32, 32), c.rnd(-32, 32), gr.hgt + 1, c.rnd(10, 42), 150, 0.3,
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
  buzz(g, 20);
  return won;
}
/** Out of rail: it throws you off the end with a moment of TRICKY. */
export function finishGrind(g: Game, gr: Grind): void {
  const won = cashIn(g, gr);
  banner(g, NAMES[gr.on.k] + '!', YL, 1.2, '+' + won);
  sfx(g, 'hurdle');
  g.rider.vh = gr.kick;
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
