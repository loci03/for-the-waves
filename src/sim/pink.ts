import { CY, FW, MG } from '../core/palette';
import { bearingOf, decay60, fmt, follow } from '../core/math';
import { banner, flash, part, pop, sfx, shake, slowmo, spray } from './fx';
import { avoidLand } from './land';
import { addHeat } from './law';
import { plantFake } from './loot';
import { rideOn, turnTo } from './npc';
import { catchable, payTakedown, shout, wreckage, type Wreckage } from './takedown';
import type { Game, Pink } from './types';

/* Sweet to your face, laying booby-trapped crates behind your back. */

/** Laps behind you before she shows up: she is on level 4. */
const PINK_LAPS = 3;
const PINK = '#ff4fa3', SLIME = '#5ad17a', SLIME_DROP = '#9fe8b4';
const COOS = ['HI THERE!', 'NICE ONE!', 'SO COOL!', 'DO IT AGAIN!', 'WOW!', 'MY HERO!', 'CATCH ME!', 'MK3 BABY!'];

/** A pink rider `dist` away on a random bearing, heading for you. */
function newPink(g: Game, dist: number, spd: number, plantCd: number): Pink {
  const r = g.rng, a = r.angle();
  return {
    wx: g.rider.wx + Math.sin(a) * dist, wy: g.rider.wy - Math.cos(a) * dist, h: a + Math.PI, spd, st: 'come', t: 0, passes: 0,
    cooCd: 0, plantCd, bob: r.rnd(6), passedClose: false, hooted: false, slimeT: 0, dose: 0,
  };
}
/** Her fake crate went off in your face and she comes over in person to finish the job. */
export function sendPinkToSlime(g: Game): void {
  const p = (g.pink ??= newPink(g, 300, 260, g.rng.rnd(20, 34)));
  begin(p, 'slime');
  p.slimeT = 10; p.dose = 0;
}

export function stepPink(g: Game, dt: number): void {
  const p = g.pink, r = g.rider;
  if (!p) { waitForPink(g, dt); return; }
  p.t += dt; p.cooCd -= dt; p.plantCd -= dt;
  const dx = r.wx - p.wx, dy = r.wy - p.wy, d = Math.hypot(dx, dy);
  scheme(g, p, bearingOf(dx, dy), d, dt);
  // her traps run on their own clock; all that matters is that you are too far off to see her do it
  if (p.plantCd <= 0 && d > 380) {
    p.plantCd = g.rng.rnd(22, 38);
    plantFake(g, p.wx - Math.sin(p.h) * 40, p.wy + Math.cos(p.h) * 40);
  }
  if (avoidLand(g, p, dt, 2.2, 70)) p.h += Math.PI;
  rideOn(p, p.spd, dt);
  if (r.boostT > 0 && d < 15 && catchable(r)) { takeDownPink(g, p); return; }
  if (d > 2100) { g.pink = null; g.pinkCd = g.rng.rnd(8, 16); }
}

function waitForPink(g: Game, dt: number): void {
  if (g.run.laps < PINK_LAPS || g.mode !== 'play') return;
  g.pinkCd -= dt;
  if (g.pinkCd > 0) return;
  g.pink = newPink(g, 400, 240, g.rng.rnd(4, 9));
  banner(g, 'SHE LIKES YOU', PINK, 1.8, 'AND SHE HAS THE MK3');
  shout(g, 0.1, true);
}

function begin(p: Pink, st: Pink['st']): void { p.st = st; p.t = 0; }

function scheme(g: Game, p: Pink, toYou: number, d: number, dt: number): void {
  const r = g.rng;
  switch (p.st) {
    case 'come': // swing in to say hello; nothing out here is quicker than an MK3
      turnTo(p, toYou, 2.2, dt);
      p.spd = follow(p.spd, 288, 1.4, dt);
      if (d < 230) begin(p, r.chance(0.65) ? 'flyby' : 'admire');
      break;
    case 'flyby': driveBy(g, p, toYou, d, dt); break;
    case 'admire': admire(g, p, toYou, d, dt); break;
    case 'slime': slimeRider(g, p, toYou, d, dt); break;
    case 'slip': // peel off to go and be awful
      turnTo(p, toYou + Math.PI, 1.6, dt);
      p.spd = follow(p.spd, 278, 1, dt);
      if (d > 620) begin(p, 'plant');
      break;
    case 'plant': // circle out of sight, never so far that you lose her for good
      if (d > 700) turnTo(p, toYou, 1.5, dt);
      else if (d < 420) turnTo(p, toYou + Math.PI, 1.4, dt);
      else turnTo(p, p.h + Math.sin(p.t * 0.7) * 0.8, 1.2, dt);
      p.spd = follow(p.spd, 232, 1, dt);
      if (r.chance(boredom(p.t, 4, 7, dt))) begin(p, 'come');
      break;
  }
}
/** Chance of moving on this step: none before `from` seconds, then rising to a sure thing within a frame at `to`. */
const boredom = (t: number, from: number, to: number, dt: number): number =>
  (t > from ? ((t - from) / (to - from)) * dt * 60 : 0);

/** She lines you up hard, and once she is close she holds that line and goes past flat out. */
function driveBy(g: Game, p: Pink, toYou: number, d: number, dt: number): void {
  if (p.passedClose) p.spd = follow(p.spd, 352, 2, dt);
  else {
    turnTo(p, toYou, 4.2, dt);
    p.spd = follow(p.spd, 334, 2.5, dt);
    if (d < 62) p.passedClose = true;
  }
  if (p.cooCd <= 0) { p.cooCd = 0.14; throwHeart(g, p, true); }
  if (g.crng.chance(dt * 26)) spray(g, p.wx, p.wy, 2, FW, 70, true);
  if (d < 95 && !p.hooted) {
    p.hooted = true;
    pop(g, g.crng.pick(COOS), p.wx, p.wy, PINK, 2);
    sfx(g, 'passBy', 0.1, 170, 1, true);
  }
  if ((p.passedClose && d > 200) || p.t > 6) {
    begin(p, 'slip');
    p.hooted = false; p.passedClose = false; p.passes++;
  }
}

/** Paces you, throwing hearts. She loves an audience, and tricks get her going. */
function admire(g: Game, p: Pink, toYou: number, d: number, dt: number): void {
  const c = g.crng, r = g.rider;
  turnTo(p, toYou + 1.05 * (p.bob > 3 ? 1 : -1), 1.9, dt);
  p.spd = follow(p.spd, 218, 1, dt);
  if (p.cooCd <= 0 && d < 260) {
    const showing = r.air || r.airTricks > 0 || g.run.trickyT > 0;
    p.cooCd = showing ? c.rnd(0.5, 1.1) : c.rnd(1.6, 2.8);
    throwHeart(g, p, showing);
    if (showing || c.chance(0.5)) throwHeart(g, p, showing);
    if (c.chance(showing ? 0.7 : 0.3)) pop(g, c.pick(COOS), p.wx, p.wy, PINK);
  }
  if (g.rng.chance(boredom(p.t, 9, 14, dt))) begin(p, 'slip');
}

/** Seconds at your shoulder that make a full dose. A graze costs nothing if you shake her off. */
const DOSE = 0.5;
/** She is faster in a straight line but turns a little wider than you, so turning is the way out. */
function slimeRider(g: Game, p: Pink, toYou: number, d: number, dt: number): void {
  const c = g.crng, r = g.rider;
  p.slimeT -= dt;
  turnTo(p, toYou, 2.18, dt);
  // close fast, then match you, or she would blow straight past
  p.spd = follow(p.spd, d < 80 ? Math.max(90, r.spd * 1.06) : 316, 2.5, dt);
  if (c.chance(dt * 34)) {
    part(g, p.wx + c.rnd(-8, 8), p.wy + c.rnd(-8, 8), c.rnd(-24, 24), c.rnd(-24, 24), 0, 20, 90, 0.55, SLIME_DROP, 2);
  }
  if (p.cooCd <= 0) { p.cooCd = 0.5; pop(g, c.pick(['GET SLIMED!', 'SLIME TIME!', 'COME HERE!']), p.wx, p.wy, SLIME); }
  if (p.dose > 0.15) {
    flash(g, 0.07 * (p.dose / DOSE), SLIME);
    if (c.chance(dt * 40)) {
      part(g, r.wx + c.rnd(-10, 10), r.wy + c.rnd(-10, 10), c.rnd(-20, 20), c.rnd(-20, 20), 0, 18, 80, 0.5, SLIME_DROP, 1);
    }
  }
  const reachable = r.wipeT <= 0 && r.invT <= 0;
  p.dose = d < 34 && reachable ? p.dose + dt : Math.max(0, p.dose - dt * 0.8);
  if (p.dose >= DOSE && reachable) {
    r.drowsy = 10;
    banner(g, 'SLIMED!', SLIME, 2.4, 'DIZZY - 10 SECONDS');
    pop(g, 'GOTCHA!', p.wx, p.wy, SLIME, 2);
    flash(g, 0.3, SLIME);
    shake(g, 5);
    slowmo(g, 0.6);
    for (let i = 0; i < 20; i++) {
      part(g, r.wx + c.rnd(-12, 12), r.wy + c.rnd(-12, 12), c.rnd(-40, 40), c.rnd(-40, 40), 0, 26, 110, 0.7, SLIME_DROP, 2);
    }
    begin(p, 'slip');
  } else if (p.slimeT <= 0) {
    g.run.score += 2500;
    banner(g, 'DODGED THE SLIME!', CY, 1.8, '+2,500');
    pop(g, 'NO FAIR!', p.wx, p.wy, MG);
    begin(p, 'slip');
  }
}


const PINK_WRECK: Wreckage = {
  crown: 26, pow: 150, plume: 20, chips: 16, spread: 10, push: 90, z: 16, rise: 70, life: 0.8, col: PINK, paint: 1, chunky: 1,
};
/** Seconds you keep her engine for. */
const LOAN = 22;
/** She is on a ski like any other: catch her on the turbo and she goes swimming. */
function takeDownPink(g: Game, p: Pink): void {
  const pts = payTakedown(g, 2500);
  g.rider.mk3 = Math.max(g.rider.mk3, LOAN);
  slowmo(g, 0.8);
  shake(g, 8);
  flash(g, 0.28, PINK);
  banner(g, 'TOOK HER MK3!', PINK, 2, LOAN + ' SECONDS  +' + fmt(pts));
  pop(g, g.crng.pick(['RUDE!', 'MY HAIR!', 'I LIKED YOU!']), p.wx, p.wy, MG, 2);
  wreckage(g, p.wx, p.wy, PINK_WRECK);
  addHeat(g, p.wx, p.wy);
  addHeat(g, p.wx, p.wy);
  sfx(g, 'bump');
  shout(g, 0.14, true);
  g.pink = null;
  g.pinkCd = g.rng.rnd(30, 50);
}

/* ---------- hearts ---------- */

const MAX_HEARTS = 40;
/** They drift your way and fade before they arrive. */
function throwHeart(g: Game, p: Pink, big: boolean): void {
  const c = g.crng, r = g.rider;
  if (g.hearts.length >= MAX_HEARTS) g.hearts.shift();
  g.hearts.push({
    wx: p.wx, wy: p.wy, t: 0, dur: c.rnd(1.4, 2.2), big, ph: c.rnd(6),
    vx: (r.wx - p.wx) * 0.5 + c.rnd(-30, 30), vy: (r.wy - p.wy) * 0.5 + c.rnd(-30, 30),
  });
}
export function stepHearts(g: Game, dt: number): void {
  const drag = decay60(0.985, dt);
  for (let i = g.hearts.length - 1; i >= 0; i--) {
    const h = g.hearts[i]!;
    h.t += dt;
    if (h.t >= h.dur) { g.hearts.splice(i, 1); continue; }
    h.wx += h.vx * dt; h.wy += h.vy * dt;
    h.vx *= drag; h.vy *= drag;
  }
}
