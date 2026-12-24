import { AG, FW, MG, YL } from '../core/palette';
import { hypot2 } from '../core/math';
import { banner, buzz, part, pop, sfx, shockwave } from './fx';
import { landAhead } from './land';
import { curLevel } from './progress';
import { sharkOnRing } from './shark';
import type { Game, Ring } from './types';

/** A ring grows back only once you are this far from it. */
const OUT_OF_SIGHT = 300;
/** Between the rings of a line. */
const GAP = 26;

/** Picking rings up, letting them grow back, and the ocean's emergency drops while you are hunted. */
export function stepRings(g: Game, dt: number): void {
  const r = g.rider, rings = g.bay.rings, { wx, wy } = r, calm = g.shark.st === 'deep';
  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i]!, dx = ring.wx - wx, dy = ring.wy - wy, d2 = dx * dx + dy * dy;
    if (ring.taken) {
      ring.rT -= dt;
      if (ring.temp && calm) rings.splice(i, 1);
      else if (ring.rT <= 0 && d2 > OUT_OF_SIGHT * OUT_OF_SIGHT) ring.taken = false;
      continue;
    }
    const reach = ring.air ? 15 : 13;
    if (d2 < reach * reach && (ring.air ? r.hgt > 8 : r.hgt < 26) && r.wipeT <= 0) collectRing(g, ring);
  }
  if (g.shark.st === 'attack' && g.run.emergCd <= 0) emergencyDrop(g);
}

/** The ocean bargains: four rings dead ahead when there is next to nothing around you to feed the shark with. */
function emergencyDrop(g: Game): void {
  const r = g.rider;
  const near = g.bay.rings.filter((ring) => !ring.taken && hypot2(ring.wx - r.wx, ring.wy - r.wy) < 350 * 350).length;
  if (near >= 4) { g.run.emergCd = 1; return; }
  g.run.emergCd = 4;
  const fx = Math.sin(r.h), fy = -Math.cos(r.h), across = g.rng.rnd(-60, 60);
  for (let j = 0; j < 4; j++) {
    const along = 300 + j * 40;
    g.bay.rings.push(newRing(r.wx + fx * along - fy * across, r.wy + fy * along + fx * across, { temp: true }));
  }
}
const newRing = (wx: number, wy: number, kind: Partial<Ring>): Ring =>
  ({ k: 'ring', wx, wy, air: false, taken: false, rT: 0, bloom: false, temp: false, ...kind });

function collectRing(g: Game, ring: Ring): void {
  const run = g.run, r = g.rider, c = g.crng, { wx, wy } = ring;
  ring.taken = true;
  // they grow back faster as the quota climbs; an emergency ring never does
  ring.rT = ring.temp ? 9999 : Math.round(61 - curLevel(g).idx * 1.3);
  run.rings++; run.ringsTotal++;
  run.ringStreak++; run.ringStreakT = 1.4;
  run.ringPulse = 1;
  if (run.t >= run.ringTap && run.rings !== run.quota) { run.ringTap = run.t + 0.075; buzz(g, 6); }
  if (run.rings >= run.quota && !run.meterFull && g.shark.st === 'deep') {
    run.meterFull = true;
    banner(g, 'METER FULL', AG, 1.8, 'THE SHARK WILL WAIT');
    shockwave(g, r.wx, r.wy, 6, 60, 0.7, AG);
    sfx(g, 'fed');
    buzz(g, [15, 30, 25]);
  }
  const pts = (ring.air ? 250 : 100) * (run.trickyT > 0 ? 3 : 1);
  run.score += pts;
  pop(g, '+' + pts, wx, wy, YL, 1);
  for (let j = 0; j < 8; j++) {
    part(g, wx, wy, c.rnd(-50, 50), c.rnd(-50, 50), 0, c.rnd(20, 60), 160, c.rnd(0.3, 0.55),
      c.chance(0.7) ? YL : FW, c.chance(0.4) ? 2 : 1);
  }
  if (ring.air) sfx(g, 'ringAir'); else sfx(g, 'ring', run.ringStreak);
  if (run.hint.ring <= 0 && run.t < 40 && run.ringsTotal === 3) run.hint.ring = 3;
  sharkOnRing(g);
  if (run.ringStreak % 5 === 0) {
    run.score += 500;
    pop(g, 'FRENZY +500', wx, wy, AG, 1);
    sfx(g, 'combo');
  }
}

/**
 * Knocks up to `n` rings out of the meter, flying from (wx, wy). It also brings feeding
 * time closer, which is how a gator or a barracuda gets you killed.
 */
export function loseRings(g: Game, n: number, wx: number, wy: number): void {
  const run = g.run, c = g.crng, lost = Math.min(n, run.rings);
  run.rings -= lost;
  if (run.rings < run.quota) run.meterFull = false;
  // the cut never leaves less than four seconds, and never gives any back
  run.cycleT = Math.min(run.cycleT, Math.max(4, run.cycleT - 6));
  sfx(g, 'loseRing');
  if (lost > 0) pop(g, '-' + lost + ' RINGS', wx, wy, MG, 2);
  else pop(g, 'NOTHING LEFT TO LOSE', wx, wy, MG, 1);
  for (let i = 0; i < lost * 3; i++) {
    const a = c.angle();
    part(g, wx, wy, Math.cos(a) * c.rnd(40, 110), Math.sin(a) * c.rnd(40, 110), c.rnd(0, 10), c.rnd(20, 60), 190, c.rnd(0.4, 0.8),
      c.chance(0.7) ? YL : '#c98a00', c.chance(0.5) ? 2 : 1);
  }
  if (g.shark.st === 'deep') banner(g, 'BLOOD IN THE WATER', MG, 1.5, 'IT SMELLS YOU - CLOCK CUT');
  else g.shark.dist -= 18;
}

/**
 * Extra ring lines for the busier late levels; replaces the last bloom. The clock never
 * gets longer, so the bay gets fuller instead. Later levels get longer lines, not more
 * of them: what a ring costs you is the turn to line up on it.
 */
export function seedRingBloom(g: Game, n: number): void {
  const r = g.rng, line = 5 + Math.round(curLevel(g).idx * 0.4);
  const rings = g.bay.rings.filter((ring) => !ring.bloom);
  let placed = 0;
  for (let tries = 0; placed < n && tries < n * 12; tries++) {
    const a = r.angle(), d = r.rnd(300, 2200);
    const wx = Math.sin(a) * d, wy = -Math.cos(a) * d;
    if (landAhead(g, wx, wy, 60)) continue;
    const dir = r.angle(), dx = Math.sin(dir), dy = -Math.cos(dir), snakes = r.chance(0.4);
    const run: Ring[] = [];
    for (let j = 0; j < line; j++) {
      const along = j * GAP, across = snakes ? Math.sin(j * 1.1) * 30 : 0;
      run.push(newRing(wx + dx * along - dy * across, wy + dy * along + dx * across, { bloom: true }));
    }
    if (run.some((o) => landAhead(g, o.wx, o.wy, 12))) continue;
    rings.push(...run.slice(0, n - placed));
    placed += Math.min(line, n - placed);
  }
  g.bay.rings = rings;
}
