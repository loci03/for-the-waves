import { bearingOf, clamp, follow, hypot2, wrapPi } from '../core/math';
import { sfx } from './fx';
import { finishGrind, linedUp, rideGrind, seat, startGrind } from './grind';
import type { Game, Grind, Rail } from './types';

export { seedRails } from './railmap';

/* Teal pipes on posts. Come down on one from the air and it carries you round its bends to the far end. */

/** The heights you can catch it at: a plain hop from the water peaks at 19. */
const CATCH_LOW = 7, CATCH_HIGH = 24, CATCH_WIDE = 11, WITHIN = 1.05;
/** No point locking on for the last few feet. */
const LEAST_RIDE = 20;
const PER_SECOND = 700;
/** It carries you to its end, however long that takes. */
const PIPE = { base: 250, hgt: 11, kick: 130, longest: 99, word: 'SLIDE!' };
/** The world turns with the rider, so on a bend it may only turn this fast (radians a second). */
const MAX_TURN = 1.6;
const SOUND_GAP = 0.12;

export function stepRails(g: Game, dt: number): void {
  const r = g.rider, gr = r.grind;
  for (const rail of g.bay.rails) if (rail.cd > 0) rail.cd -= dt;
  if (gr) { if (gr.on.k === 'rail') slide(g, gr, gr.on, dt); return; }
  if (!r.air || r.hgt < CATCH_LOW || r.hgt > CATCH_HIGH || r.wipeT > 0 || r.spd <= 40) return;
  for (const rail of g.bay.rails) if (rail.cd <= 0 && catchRail(g, rail)) return;
}

function slide(g: Game, gr: Grind, rail: Rail, dt: number): void {
  const r = g.rider, before = gr.t;
  rideGrind(g, gr, dt, PER_SECOND, 60);
  gr.along = clamp(gr.along, 0, rail.len);
  const i = segmentAt(rail, gr.along);
  seat(g, gr, pipeX(rail, i, gr.along), pipeY(rail, i, gr.along));

  const way = bearingAt(rail, gr.along) + (gr.dir < 0 ? Math.PI : 0);
  const cap = MAX_TURN * Math.min(1, gr.t / 0.2);
  const turn = clamp(wrapPi(way - r.h) * 6, -cap, cap);
  r.h += turn * dt;
  r.bank = follow(r.bank, turn / MAX_TURN, 8, dt);
  // he leaves the way the pipe points, however far his nose has come round
  r.velx = Math.sin(way) * r.spd; r.vely = -Math.cos(way) * r.spd;

  if (Math.floor(gr.t / SOUND_GAP) !== Math.floor(before / SOUND_GAP)) sfx(g, 'grind', gr.t);
  if (gr.along <= 0 ? gr.dir < 0 : gr.along >= rail.len && gr.dir > 0) finishGrind(g, gr);
}

/** Locks the rider onto the nearest point of the pipe if he is over it and more or less lined up. */
function catchRail(g: Game, rail: Rail): boolean {
  const r = g.rider, reach = rail.len / 2 + CATCH_WIDE;
  if (hypot2(r.wx - rail.wx, r.wy - rail.wy) > reach * reach) return false;
  const along = nearestAlong(rail, r.wx, r.wy);
  const i = segmentAt(rail, along), x = pipeX(rail, i, along), y = pipeY(rail, i, along);
  if (hypot2(r.wx - x, r.wy - y) > CATCH_WIDE * CATCH_WIDE) return false;
  const dir = linedUp(r.h, bearingAt(rail, along), WITHIN);
  if (!dir || (dir > 0 ? rail.len - along : along) < LEAST_RIDE) return false;
  startGrind(g, rail, along, dir, { ...PIPE, from: 0, to: rail.len }, x, y);
  return true;
}

/* ---------- the shape of a pipe ---------- */

function segmentAt(rail: Rail, along: number): number {
  let i = 0;
  while (i < rail.pts.length - 2 && rail.cum[i + 1]! < along) i++;
  return i;
}
const share = (rail: Rail, i: number, along: number): number =>
  (along - rail.cum[i]!) / (rail.cum[i + 1]! - rail.cum[i]!);
const pipeX = (rail: Rail, i: number, along: number): number =>
  rail.pts[i]!.x + (rail.pts[i + 1]!.x - rail.pts[i]!.x) * share(rail, i, along);
const pipeY = (rail: Rail, i: number, along: number): number =>
  rail.pts[i]!.y + (rail.pts[i + 1]!.y - rail.pts[i]!.y) * share(rail, i, along);

/** Which way the pipe runs, measured over a ski's length so that the corners between segments do not show. */
function bearingAt(rail: Rail, along: number): number {
  const a = Math.max(0, along - 10), b = Math.min(rail.len, along + 10);
  const i = segmentAt(rail, a), j = segmentAt(rail, b);
  return bearingOf(pipeX(rail, j, b) - pipeX(rail, i, a), pipeY(rail, j, b) - pipeY(rail, i, a));
}

function nearestAlong(rail: Rail, wx: number, wy: number): number {
  let best = Infinity, along = 0;
  for (let i = 0; i < rail.pts.length - 1; i++) {
    const p = rail.pts[i]!, q = rail.pts[i + 1]!;
    const dx = q.x - p.x, dy = q.y - p.y;
    const t = clamp(((wx - p.x) * dx + (wy - p.y) * dy) / hypot2(dx, dy), 0, 1);
    const d2 = hypot2(p.x + dx * t - wx, p.y + dy * t - wy);
    if (d2 < best) { best = d2; along = rail.cum[i]! + t * (rail.cum[i + 1]! - rail.cum[i]!); }
  }
  return along;
}
