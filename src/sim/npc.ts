import type { Rng } from '../core/rng';
import { AG, CY, FW, MG, OR, YL } from '../core/palette';
import { TAU, bearingOf, clamp, decay60, lerp, wrapPi } from '../core/math';
import { banner, part, pop, sfx, shake, splashCrown, spray } from './fx';
import { ahead, keepOffLand } from './hull';
import { landAhead, offshore } from './land';
import { rideRampAs } from './ramps';
import { stepTakedown, takedown } from './takedown';
import type { Game, Heading, Npc } from './types';

export function newNpc(rng: Rng, i: number): Npc {
  const a = (i / 4) * TAU + 0.5, d = 500 + i * 240;
  return {
    wx: Math.sin(a) * d, wy: -Math.cos(a) * d, h: rng.angle(), spd: rng.rnd(135, 175), tx: 0, ty: 0, ret: 0, after: null, ramp: null, slope: 1,
    air: false, hgt: 0, vh: 0, spin: 0, spinV: 0, wakeT: 0, skin: i % 4, td: null, eek: false, passed: false,
    fleeT: 0, fleeX: 0, fleeY: 0,
  };
}

/** Turns `o` towards bearing `want`, no faster than `rate` radians a second. */
export function turnTo(o: Heading, want: number, rate: number, dt: number): void {
  o.h += clamp(wrapPi(want - o.h), -rate * dt, rate * dt);
}
/** Moves `o` the way it points. */
export function rideOn(o: Heading, spd: number, dt: number): void {
  o.wx += Math.sin(o.h) * spd * dt;
  o.wy -= Math.cos(o.h) * spd * dt;
}

/** The rivals riding for fun, and what happens when you hit one. */
export function stepNpcs(g: Game, dt: number): void {
  const { rampage } = g.shark, eaten = rampage?.phase === 'breach' ? rampage.tgt : null;
  for (const n of g.npcs) {
    // whoever is in its jaws has no more plans
    if (n === eaten) continue;
    if (n.td) stepTakedown(g, n, dt); else stepRival(g, n, dt);
  }
}

function stepRival(g: Game, n: Npc, dt: number): void {
  const r = g.rider, dx = n.wx - r.wx, dy = n.wy - r.wy, d = Math.hypot(dx, dy);
  pickErrand(g, n, dt);
  let want = giveWay(g, n, errandBearing(g, n), bearingOf(dx, dy), d, dt);
  roarPast(g, n, d);
  const fleeing = n.fleeT > 0;
  if (fleeing) {
    n.fleeT -= dt;
    want = bearingOf(n.wx - n.fleeX, n.wy - n.fleeY);
    if (d < 500 && g.crng.chance(dt * 1.5)) pop(g, 'HELP!', n.wx, n.wy, OR);
  }
  turnTo(n, want, fleeing ? 2.6 : 1.7, dt);
  rideOn(n, n.spd * (fleeing ? 1.5 : 1), dt);
  // nobody rides over a beach, whatever he is running from: he goes along it
  Object.assign(n, offshore(g, n.wx, n.wy, 10));
  if (n.air) { fly(g, n, d, dt); return; }
  hitRamps(g, n);
  leaveWake(g, n, d, dt);
  if (d < 15 && r.hgt < 10 && r.wipeT <= 0 && r.invT <= 0 && r.bumpCd <= 0) {
    if (r.boostT > 0) takedown(g, n); else bumpFenders(g, n);
  }
}

/** Every few seconds he thinks of somewhere else to be. One time in three it is a ramp, from whichever end is nearer. */
function pickErrand(g: Game, n: Npc, dt: number): void {
  const r = g.rng;
  n.ret -= dt;
  if (n.ret > 0 && Math.hypot(n.tx - n.wx, n.ty - n.wy) >= 60) return;
  n.ret = r.rnd(6, 12);
  if (r.chance(0.35) && g.bay.ramps.length) {
    const ramp = r.pick(g.bay.ramps);
    const far = !ramp.onWing && ahead(ramp.face, n.wx - ramp.wx, n.wy - ramp.wy) > 0 ? -160 : 160;
    n.tx = ramp.wx - Math.sin(ramp.face) * far; n.ty = ramp.wy + Math.cos(ramp.face) * far;
    n.after = ramp;
  } else {
    const a = r.angle(), dist = r.rnd(300, 2100);
    n.tx = Math.sin(a) * dist; n.ty = -Math.cos(a) * dist;
    n.after = null;
  }
}
function errandBearing(g: Game, n: Npc): number {
  const isle = landAhead(g, n.wx, n.wy, 90);
  if (isle) return bearingOf(n.wx - isle.wx, n.wy - isle.wy);
  const linedUp = n.after && Math.hypot(n.wx - n.tx, n.wy - n.ty) < 90;
  return linedUp ? bearingOf(n.after!.wx - n.wx, n.after!.wy - n.wy) : bearingOf(n.tx - n.wx, n.ty - n.wy);
}

/** They give you room. On the turbo they see you too late and only flinch, or nobody would ever get caught. */
function giveWay(g: Game, n: Npc, want: number, away: number, d: number, dt: number): number {
  if (g.rider.boostT <= 0 || d >= 52) {
    n.eek = false;
    return d < 70 ? away : want;
  }
  if (!n.eek && g.crng.chance(1 - decay60(0.5, dt))) {
    n.eek = true;
    pop(g, g.crng.pick(['LOOK OUT!', 'WHOA!', 'NO NO NO']), n.wx, n.wy, OR);
  }
  return lerp(want, away, 0.22);
}

function roarPast(g: Game, n: Npc, d: number): void {
  if (d > 260) n.passed = false;
  else if (d < 150 && !n.passed) {
    n.passed = true;
    sfx(g, 'passBy', clamp(0.1 * (1 - d / 150) + 0.03, 0.02, 0.13), 150, 1.1, true);
  }
}

function fly(g: Game, n: Npc, d: number, dt: number): void {
  n.vh -= 330 * dt;
  n.hgt += n.vh * dt;
  n.spin += n.spinV * dt;
  if (n.hgt > 0) return;
  n.air = false; n.hgt = 0; n.spin = 0; n.spinV = 0;
  splashCrown(g, n.wx, n.wy, 10, 60);
  if (d < 380 && g.crng.chance(0.5)) pop(g, 'WOO!', n.wx, n.wy, g.crng.pick([CY, MG, YL, AG]));
}
function hitRamps(g: Game, n: Npc): void {
  if (!rideRampAs(g, n)) return;
  n.air = true;
  n.vh = g.rng.rnd(140, 205);
  n.spinV = g.crng.chance(0.55) ? g.crng.rnd(4, 9) * g.crng.sign() : 0;
  spray(g, n.wx, n.wy, 8, FW, 60, true);
}
function leaveWake(g: Game, n: Npc, d: number, dt: number): void {
  n.wakeT -= dt;
  if (n.wakeT > 0 || d >= 700) return;
  n.wakeT = 0.07;
  part(g, n.wx - Math.sin(n.h) * 9, n.wy + Math.cos(n.h) * 9, 0, 0, 0, 0, 0, 0.9, 'rgba(232,244,255,0.45)', 1);
}

/** Without the turbo it is only a bump. */
function bumpFenders(g: Game, n: Npc): void {
  const r = g.rider;
  r.bumpCd = 1.2;
  r.spd *= 0.6;
  shake(g, 3);
  splashCrown(g, (n.wx + r.wx) / 2, (n.wy + r.wy) / 2, 12, 80);
  banner(g, 'TRAFFIC!', OR, 1);
  sfx(g, 'bump');
}

/** Behind the title they just wander, but for the first few: those are in the race (show.ts). */
export function stepTitleNpcs(g: Game, dt: number, racers: number): void {
  for (let i = racers; i < g.npcs.length; i++) {
    const n = g.npcs[i]!;
    n.h += Math.sin(g.t * 0.4 + n.spd) * 0.5 * dt;
    keepOffLand(g, n, dt, 2, 80);
    if (Math.hypot(n.wx, n.wy) > 2200) n.h = bearingOf(-n.wx, -n.wy);
    rideOn(n, 95, dt);
  }
}
