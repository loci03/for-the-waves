import { AG, FW, MG, OR, YL } from '../core/palette';
import { TAU, bearingOf, clamp, follow, lerp } from '../core/math';
import { banner, buzz, flash, part, plume, pop, sfx, shake, shockwave, slowmo, splashCrown, spray } from './fx';
import { avoidLand, runAground } from './land';
import { addHeat } from './law';
import { rideOn, turnTo } from './npc';
import { curLevel, endRun } from './progress';
import { wipeout } from './rider';
import { loseRings } from './rings';
import { catchable, chainLabel, payTakedown, shout, wreckage, type Wreckage } from './takedown';
import { scareBeach } from './wild';
import type { Bomb, Game, Raider } from './types';

/** Laps behind you before he shows up: he is on level 2. */
const RAIDER_LAPS = 1;
/** From level 5 he stops throwing at you and starts throwing across your bows. */
const CUTOFF_LAPS = 4;

/* ---------- the raider ---------- */

export function stepRaider(g: Game, dt: number): void {
  const R = g.raider;
  if (!R) { waitForRaider(g, dt); return; }
  R.t += dt; R.cool -= dt; R.dodgeCd -= dt; R.tauntCd -= dt;
  const r = g.rider, c = g.crng;
  const dx = r.wx - R.wx, dy = r.wy - R.wy, d = Math.hypot(dx, dy), toYou = bearingOf(dx, dy);
  if (plot(g, R, toYou, d, dt)) { sendOff(g, 0.8, 1.4); return; }
  dodgeTurbo(g, R, toYou, d, dt);
  runMouth(g, R, d);
  if (r.boostT > 0 && d < 16 && R.st !== 'leave' && catchable(r)) { takeDownRaider(g, R); return; }
  if (avoidLand(g, R, dt, 2.8, 40)) {
    runAground(g, R, 'WIPEOUT!');
    sendOff(g, 0.9, 1.5);
    banner(g, 'RAIDER WIPED OUT', AG, 1.8, 'HE PILED INTO THE SAND');
    return;
  }
  rideOn(R, R.spd, dt);
  if (d < 700 && c.chance(dt * 22)) {
    part(g, R.wx - Math.sin(R.h) * 9, R.wy + Math.cos(R.h) * 9, c.rnd(-14, 14), c.rnd(-14, 14), 0, 16, 90, 0.4, FW, 1);
  }
  if (d < 260 && c.chance(dt * 0.5)) sfx(g, 'passBy', 0.05, 165, 0.9, true);
}

function waitForRaider(g: Game, dt: number): void {
  if (g.run.laps < RAIDER_LAPS || g.mode !== 'play') return;
  g.raiderCd -= dt;
  if (g.raiderCd > 0) return;
  const r = g.rng, a = r.angle();
  g.raider = {
    wx: g.rider.wx + Math.sin(a) * 460, wy: g.rider.wy - Math.cos(a) * 460, h: a + Math.PI,
    spd: 190, st: 'close', t: 0, attacks: 0, maxAttacks: r.int(4, 7), cool: 0, aim: 0, bob: r.rnd(6),
    jink: 0, jinkDir: 1, dodgeCd: 0, tauntCd: g.crng.rnd(2, 5),
  };
  banner(g, 'RAIDER INBOUND', AG, 1.8, 'GREEN SKI - DODGE THE BOMBS');
  sfx(g, 'taunt');
  sfx(g, 'warn');
}
/** He is gone; the next one takes a share of the level's usual gap to turn up. */
function sendOff(g: Game, least: number, most: number): void {
  g.raider = null;
  g.raiderCd = curLevel(g).raiderGap * g.rng.rnd(least, most);
}

/** Back to pacing you, with `cool` seconds before the next attack. */
function stalk(R: Raider, cool: number): void {
  R.st = 'stalk'; R.t = 0; R.cool = cool;
}
/** One step of whatever he is up to. True once he has gone for good. */
function plot(g: Game, R: Raider, toYou: number, d: number, dt: number): boolean {
  switch (R.st) {
    case 'close':
      turnTo(R, toYou, 2.6, dt);
      R.spd = follow(R.spd, 236, 1.4, dt);
      if (d < 250) { R.st = 'stalk'; R.t = 0; }
      return false;
    case 'stalk':
      turnTo(R, toYou + (d < 140 ? 1.15 : 0.5) * (R.bob > 3 ? 1 : -1), 2.3, dt);
      R.spd = follow(R.spd, 218, 1, dt);
      if (R.cool <= 0 && R.t > 0.7) pickAttack(g, R);
      return false;
    case 'ram':
      turnTo(R, toYou, 2.6, dt);
      R.spd = follow(R.spd, 330, 3, dt);
      if (d < 15 && g.rider.boostT <= 0 && catchable(g.rider)) ramRider(g, R);
      else if (R.t > 3.4) stalk(R, 2.4);
      return false;
    case 'aim':
      turnTo(R, toYou, 1.6, dt);
      R.spd = follow(R.spd, 150, 2, dt);
      R.aim -= dt;
      if (R.aim <= 0) { lobBomb(g, R, d); stalk(R, g.rng.rnd(1.5, 2.7)); }
      return false;
    case 'leave':
      turnTo(R, toYou + Math.PI, 1.8, dt);
      R.spd = follow(R.spd, 260, 1, dt);
      return d > 900 || R.t > 12;
  }
}
function pickAttack(g: Game, R: Raider): void {
  R.t = 0;
  if (R.attacks >= R.maxAttacks) { R.st = 'leave'; return; }
  R.attacks++;
  sfx(g, 'taunt');
  if (g.rng.chance(0.45)) {
    R.st = 'ram';
    pop(g, 'OUTTA MY WAY!', R.wx, R.wy, AG);
  } else {
    R.st = 'aim';
    R.aim = 0.52;
  }
}
/** Not fatal, but he knocks the rings right out of you. */
function ramRider(g: Game, R: Raider): void {
  const r = g.rider;
  splashCrown(g, (R.wx + r.wx) / 2, (R.wy + r.wy) / 2, 18, 100);
  wipeout(g, 'RAMMED!');
  loseRings(g, 5, r.wx, r.wy);
  stalk(R, 2);
}
function lobBomb(g: Game, R: Raider, d: number): void {
  const r = g.rider;
  if (g.run.laps < CUTOFF_LAPS) {
    throwBomb(g, R.wx, R.wy, r.wx + r.velx * 1.05, r.wy + r.vely * 1.05);
    return;
  }
  // parked on your line: not a bomb to outrun but one that makes you give up your heading,
  // and a touch to his side, so that steering away means turning across him
  const ahead = Math.max(60, Math.hypot(r.velx, r.vely)) * 2.15;
  const cos = Math.cos(r.h), sin = Math.sin(r.h);
  const side = ((r.wx - R.wx) * cos + (r.wy - R.wy) * sin > 0 ? -1 : 1) * 22;
  throwBomb(g, R.wx, R.wy, r.wx + sin * ahead + cos * side, r.wy - cos * ahead + sin * side);
  if (d < 420) pop(g, 'CUT YOU OFF!', R.wx, R.wy, OR);
}

/** He knows what the turbo means: come straight at him lit up and he breaks across and away. */
function dodgeTurbo(g: Game, R: Raider, toYou: number, d: number, dt: number): void {
  const r = g.rider, c = g.crng;
  if (r.boostT > 0 && d < 120 && R.dodgeCd <= 0 && R.st !== 'leave') {
    const pointedAtHim = (R.wx - r.wx) * Math.sin(r.h) - (R.wy - r.wy) * Math.cos(r.h) > 0;
    if (pointedAtHim) {
      R.dodgeCd = 0.85; R.jink = 1.25; R.jinkDir = g.rng.sign();
      pop(g, c.pick(['NICE TRY!', 'TOO SLOW!', 'MISSED ME!']), R.wx, R.wy, AG);
      sfx(g, 'taunt');
    }
  }
  if (R.jink <= 0) return;
  R.jink -= dt;
  turnTo(R, toYou + Math.PI + R.jinkDir * 0.95, 5, dt);
  R.spd = follow(R.spd, 330, 4, dt);
  if (c.chance(dt * 30)) spray(g, R.wx, R.wy, 2, FW, 70, true);
}
function runMouth(g: Game, R: Raider, d: number): void {
  if (R.tauntCd > 0 || R.st === 'leave') return;
  R.tauntCd = g.crng.rnd(3.5, 7);
  if (d >= 420) return;
  pop(g, g.crng.pick(['CATCH ME!', 'SLOWPOKE!', 'BOOM TIME!', 'NICE HAT!', 'EAT THIS!', 'STILL HERE?']), R.wx, R.wy, AG);
  sfx(g, 'taunt');
}

const BOMBER: Wreckage = {
  crown: 32, pow: 170, plume: 24, chips: 24, spread: 12, push: 110, z: 18, rise: 80, life: 0.9,
  col: '#1f8a42', paint: 0.4, chunky: 0.5,
};
function takeDownRaider(g: Game, R: Raider): void {
  const r = g.rider;
  const pts = payTakedown(g, 4000);
  slowmo(g, 0.9);
  shake(g, 9);
  flash(g, 0.3, AG);
  banner(g, 'BOMBER DOWN!', AG, 2, chainLabel(g, pts));
  pop(g, g.crng.pick(['MY BOAT!', 'NOOO!', 'NOT THE HAIR!', 'YOU MANIAC!']), R.wx, R.wy, MG, 2);
  wreckage(g, (R.wx + r.wx) / 2, (R.wy + r.wy) / 2, BOMBER);
  sfx(g, 'bump');
  shout(g, 0.15, true);
  buzz(g, [50, 60, 110]);
  // the harbour hears about that one too
  addHeat(g);
  addHeat(g);
  sendOff(g, 1.1, 1.6);
}

/* ---------- bombs ---------- */

/** A bomb kills inside this circle and does nothing outside it. */
export const BLAST_R = 40;

export function throwBomb(g: Game, fx: number, fy: number, tx: number, ty: number): void {
  g.bombs.push({ wx: fx, wy: fy, x0: fx, y0: fy, tx, ty, t: 0, st: 'fly', fly: 0.85, fuse: 1.15, z: 0, blink: 0 });
  sfx(g, 'lob');
}

export function stepBombs(g: Game, dt: number): void {
  for (let i = g.bombs.length - 1; i >= 0; i--) {
    const b = g.bombs[i]!;
    b.t += dt;
    if (b.st === 'fly') arc(g, b);
    else if (b.t < b.fuse) fizz(g, b, dt);
    else { g.bombs.splice(i, 1); explode(g, b); }
  }
}
function arc(g: Game, b: Bomb): void {
  const p = clamp(b.t / b.fly, 0, 1);
  b.wx = lerp(b.x0, b.tx, p); b.wy = lerp(b.y0, b.ty, p);
  b.z = Math.sin(p * Math.PI) * 46;
  if (p < 1) return;
  b.st = 'fuse'; b.t = 0; b.z = 0;
  splashCrown(g, b.wx, b.wy, 6, 40);
}
function fizz(g: Game, b: Bomb, dt: number): void {
  const c = g.crng;
  b.blink -= dt;
  if (b.blink <= 0) { b.blink = clamp(0.26 - b.t * 0.16, 0.06, 0.26); sfx(g, 'fuse'); }
  if (c.chance(dt * 30)) {
    part(g, b.wx + c.rnd(-2, 2), b.wy + c.rnd(-2, 2), c.rnd(-8, 8), c.rnd(-8, 8), 5, 24, 40, 0.3, c.chance(0.5) ? YL : OR, 1);
  }
}
const FIRE = [OR, YL, FW];
function explode(g: Game, b: Bomb): void {
  const c = g.crng;
  splashCrown(g, b.wx, b.wy, 34, 150);
  plume(g, b.wx, b.wy, 24);
  shockwave(g, b.wx, b.wy, 6, BLAST_R * 1.7, 0.6, OR);
  for (let k = 0; k < 30; k++) {
    const a = c.next() * TAU;
    part(g, b.wx, b.wy, Math.cos(a) * c.rnd(60, 190), Math.sin(a) * c.rnd(60, 190), c.rnd(20), c.rnd(30, 110), 220,
      c.rnd(0.3, 0.7), c.pick(FIRE), c.chance(0.5) ? 2 : 1);
  }
  shake(g, 7);
  flash(g, 0.35, OR);
  sfx(g, 'boom');
  buzz(g, [50, 40, 80]);
  scareBeach(g, b.wx, b.wy, 200, true);
  // boats caught in it lose track of you
  for (const cop of g.cops) {
    if (cop.kind !== 'heli' && Math.hypot(cop.wx - b.wx, cop.wy - b.wy) < BLAST_R * 0.8) cop.st = 'search';
  }
  // a rider already in the shark's jaws has met his end
  if (Math.hypot(g.rider.wx - b.wx, g.rider.wy - b.wy) < BLAST_R && g.mode === 'play' && g.shark.st !== 'eat') {
    slowmo(g, 0.8);
    endRun(g, 'BLOWN UP');
  }
}
