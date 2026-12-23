import { bearingOf, hypot2, wrapPi } from '../core/math';
import { avoidLand, landAhead } from './land';
import { launch, wipeout } from './rider';
import type { Boat, Game, Heading, SkiBoat } from './types';

/* What everything with a hull has in common: a frame of its own, a transom to launch off, sides to hit, a wake. */

/** An offset seen from something pointing along `h`: how far ahead of it, and how far to its right. */
export const ahead = (h: number, dx: number, dy: number): number => dx * Math.sin(h) - dy * Math.cos(h);
export const aside = (h: number, dx: number, dy: number): number => dx * Math.cos(h) + dy * Math.sin(h);

export function sail(e: Heading, spd: number, dt: number): void {
  e.wx += Math.sin(e.h) * spd * dt;
  e.wy -= Math.cos(e.h) * spd * dt;
}
/** Turns away from a beach in good time, and right round if it is already on one. */
export function keepOffLand(g: Game, e: Heading, dt: number, turnRate: number, lookahead: number): void {
  if (!avoidLand(g, e, dt, turnRate, lookahead)) return;
  const isle = landAhead(g, e.wx, e.wy, -6);
  if (isle && ahead(e.h, isle.wx - e.wx, isle.wy - e.wy) > 0) e.h += Math.PI;
}
/** At the edge of the bay it comes about, give or take `wander`. */
export function keepInBay(g: Game, e: Heading, limit: number, wander: number): void {
  if (hypot2(e.wx, e.wy) > limit * limit && ahead(e.h, e.wx, e.wy) > 0) {
    e.h += Math.PI + (wander ? g.rng.rnd(-wander, wander) : 0);
  }
}
export function headHome(e: Heading, limit: number): void {
  if (hypot2(e.wx, e.wy) > limit * limit) e.h = bearingOf(-e.wx, -e.wy);
}

const WAKE_GAP = 0.12;
/** Lays a wake `astern` of the middle and forgets it once it has faded, `life` seconds later. */
export function trailWake(e: Boat | SkiBoat, dt: number, astern: number, life: number, laying: boolean): void {
  const segs = e.segs;
  for (const s of segs) s.t += dt;
  while (segs.length && segs[0]!.t >= life) segs.shift();
  e.segT -= dt;
  if (e.segT > 0 || !laying) return;
  e.segT = WAKE_GAP;
  segs.push({ wx: e.wx - Math.sin(e.h) * astern, wy: e.wy + Math.cos(e.h) * astern, t: 0, rx: Math.cos(e.h), ry: Math.sin(e.h) });
}

export interface HullShape {
  /** How far back the transom ramp reaches, and its half width. */
  stern: number; rampHalf: number;
  bow: number;
  label: string; bonus: number;
}
const HULL_HALF = 14, DECK_FROM = -8, HULL_HEIGHT = 12;

/** Ride up the stern and it is a ramp. Meet any other part of the hull and you wear it. */
export function boardOrSmash(g: Game, e: Boat | SkiBoat, hull: HullShape): void {
  const r = g.rider, dx = r.wx - e.wx, dy = r.wy - e.wy;
  if (r.wipeT > 0 || e.rampCd > 0 || hypot2(dx, dy) > 110 * 110) return;
  const along = ahead(e.h, dx, dy), across = Math.abs(aside(e.h, dx, dy));
  if (along < DECK_FROM) {
    if (along > -hull.stern && across < hull.rampHalf && !r.air && Math.abs(wrapPi(r.h - e.h)) < 1.35) {
      // until this runs out you are still climbing over the hull, which must not count as hitting it
      e.rampCd = 1.2;
      launch(g, true, hull.label);
      g.run.score += hull.bonus;
    }
  } else if (along < hull.bow && across < HULL_HALF && r.hgt < HULL_HEIGHT && !r.grind && r.invT <= 0 && e.cd <= 0) {
    e.cd = 3;
    wipeout(g, 'HULL SMASH!');
  }
}
