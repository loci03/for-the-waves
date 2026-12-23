import { FW, OR } from '../core/palette';
import { bearingOf, clamp, hypot2, lerp } from '../core/math';
import { banner, part, pop, sfx, shake } from './fx';
import { avoidLand } from './land';
import { addHeat } from './law';
import { rideOn } from './npc';
import { shout } from './takedown';
import type { Fish, Game, Pod, Swimmer } from './types';

/* What lives in the water and never bites: dolphin pods, baitfish and the swimmers off Home Cay. */

export function stepSeaLife(g: Game, dt: number): void {
  for (const p of g.bay.pods) stepPod(g, p, dt);
  for (const f of g.bay.fish) stepFish(g, f, dt);
  for (const s of g.bay.swimmers) stepSwimmer(g, s, dt);
}

function stepPod(g: Game, p: Pod, dt: number): void {
  const r = g.rider, c = g.crng;
  if (hypot2(p.wx - r.wx, p.wy - r.wy) >= 300 * 300) { p.active = Math.max(0, p.active - dt * 0.5); return; }
  p.active = Math.min(1, p.active + dt);
  p.t += dt;
  // three dolphins chase each other round an oval; each throws drops at the top of its leap
  for (let i = 0; i < 3; i++) {
    if (Math.sin(((p.t * 0.55 + i * 0.33) % 1) * Math.PI) <= 0.9 || !c.chance(dt * 12)) continue;
    const a = p.t * 0.8 + i * 2.1;
    part(g, p.wx + Math.sin(a) * (40 + i * 14), p.wy + Math.cos(a) * (26 + i * 10), c.rnd(-20, 20), c.rnd(-20, 20),
      0, 30, 120, 0.4, FW, 1);
  }
}

/** A school mills about, and bolts when you come through. */
function stepFish(g: Game, f: Fish, dt: number): void {
  const r = g.rider, c = g.crng;
  f.t += dt;
  if (f.gone > 0) { f.gone -= dt; return; }
  if (f.scatter > 0) f.scatter -= dt;
  f.h += Math.sin(f.t * 0.7 + f.seed) * 0.9 * dt;
  if (avoidLand(g, f, dt, 1.6, 60)) f.h += Math.PI;
  const d2 = hypot2(f.wx - r.wx, f.wy - r.wy);
  rideOn(f, f.scatter > 0 ? 96 : 26, dt);
  if (d2 >= 90 * 90 || f.scatter > 0) return;
  f.scatter = 1.8;
  f.h = bearingOf(f.wx - r.wx, f.wy - r.wy);
  for (let i = 0; i < 5; i++) {
    part(g, f.wx + c.rnd(-8, 8), f.wy + c.rnd(-8, 8), c.rnd(-30, 30), c.rnd(-30, 30), 0, 14, 90, 0.35, '#9fd8f0', 1);
  }
}

function stepSwimmer(g: Game, s: Swimmer, dt: number): void {
  if (s.cd > 0) s.cd -= dt;
  if (s.hide > 0) { s.hide -= dt; return; }
  const r = g.rider, c = g.crng, d2 = hypot2(s.wx - r.wx, s.wy - r.wy);
  const threat = d2 < 90 * 90 && r.spd > 60;
  s.panic = clamp(s.panic + (threat ? dt * 2.5 : -dt * 0.8), 0, 1);
  if (s.panic > 0.05) {
    // paddle away from where the ski is headed, not from where it is
    const away = bearingOf(s.wx - (r.wx + r.velx * 0.4), s.wy - (r.wy + r.vely * 0.4));
    s.wx += Math.sin(away) * 36 * s.panic * dt;
    s.wy -= Math.cos(away) * 36 * s.panic * dt;
    if (hypot2(s.wx - s.hx, s.wy - s.hy) > 130 * 130) drift(s, dt);
    if (threat && !s.said && g.rng.chance(dt * 2.2)) {
      s.said = true;
      pop(g, 'HEY!', s.wx, s.wy, OR, 1);
      shout(g, 0.13, true);
      addHeat(g, s.wx, s.wy);
    }
    if (c.chance(dt * 9 * s.panic)) {
      part(g, s.wx + c.rnd(-3, 3), s.wy + c.rnd(-3, 3), c.rnd(-16, 16), c.rnd(-16, 16), 0, 16, 80, 0.35, '#9fc8d8', 1);
    }
  } else {
    s.said = false;
    drift(s, dt * 0.4);
  }
  if (c.chance(dt * 1.2)) {
    part(g, s.wx + c.rnd(-4, 4), s.wy + c.rnd(-4, 4), c.rnd(-8, 8), c.rnd(-8, 8), 0, 14, 60, 0.4, '#9fc8d8', 1);
  }
  if (d2 < 9 * 9 && r.hgt < 8 && s.cd <= 0 && r.wipeT <= 0) {
    s.cd = 4;
    r.spd *= 0.55;
    shake(g, 2);
    banner(g, 'WHOA! SWIMMER!', OR, 1.1);
    sfx(g, 'bump');
  }
}
/** Back towards the spot they like. */
function drift(s: Swimmer, share: number): void {
  s.wx = lerp(s.wx, s.hx, share);
  s.wy = lerp(s.wy, s.hy, share);
}
