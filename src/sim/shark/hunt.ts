import { AG, CY, FW, MG, YL } from '../../core/palette';
import { bearingOf, clamp, follow, lerp } from '../../core/math';
import { banner, buzz, flash, noise, pop, sfx, shake, shockwave, slowmo, splashCrown, spray } from '../fx';
import { afloat, offshore } from '../land';
import { curLevel, endRun } from '../progress';
import { startCharge, stepCharge } from './charge';
import { bite, cleared, fromRider, whereIn } from './common';
import type { Game, Shark, SharkRead } from '../types';

/* The hunt: a fin on your tail, closing, until it is fed, hurdled, or has you. */

const LUNGE_TIME = 0.85, BREACH_TIME = 0.55;
/** Height that turns clearing the jaws into THE hurdle. A hop peaks at 19, so it takes a real launch. */
const HURDLE = 30;

export const hunting = (K: Shark): boolean => K.st !== 'deep' && K.st !== 'eat';

export const newRead = (side: 1 | -1): SharkRead => ({ side, steady: 0, bias: 0, last: null, nextPass: 0.45, pass: null });

export function startAttack(g: Game, title: string, sub: string): void {
  const K = g.shark, r = g.rider, c = g.rng;
  K.st = 'attack';
  K.dist = 250;
  K.wx = r.wx - Math.sin(r.h) * 260; K.wy = r.wy + Math.cos(r.h) * 260;
  // nothing carries over from the last hunt, or it would open with a charge before you have read the banner
  K.burstT = 3; K.chargeCd = 2.5; K.missCd = 0; K.sub = 0; K.subT = c.rnd(3.5, 6); K.snapT = 0;
  K.charge = null; K.resolved = null; K.close = false;
  K.read = newRead(c.sign()); K.ambush = false;
  K.rampage = null; K.cameo = null; K.amb = null; K.prowl = null; K.lost = 0; K.spree = 0;
  // you owe a share of the rings you are short
  K.need = clamp(Math.round((g.run.quota - g.run.rings) * 0.4), 8, 30);
  banner(g, title, MG, 2.4, sub);
  sfx(g, 'warn');
}

/** It dives: the meter and the clock start over. */
export function endAttack(g: Game, hurdled: boolean): void {
  const K = g.shark, run = g.run;
  K.st = 'deep';
  K.charge = null; K.resolved = null; K.close = false; K.warned = false; K.ambush = false; K.lost = 0;
  run.rings = 0; run.meterFull = false;
  run.cycleT = curLevel(g).cycle;
  if (hurdled) return;
  banner(g, 'IT DIVES... FOR NOW', CY, 2, 'QUOTA STAYS AT ' + run.quota);
  sfx(g, 'fed');
}

export function stepHunt(g: Game, dt: number): void {
  const K = g.shark;
  if (K.need <= 0 && canBreakOff(K)) { endAttack(g, false); return; }
  switch (K.st) {
    case 'attack': stalk(g, K, dt); break;
    case 'charge': if (K.charge) stepCharge(g, K.charge, dt); else K.st = 'attack'; break;
    case 'circle': circle(g, K, dt); break;
    case 'lunge': lunge(g, K, dt); break;
    case 'breach': breach(g, K, dt); break;
    case 'eat': eat(g, K, dt); break;
  }
  // an island between you and it is something to swim round
  if (K.st === 'attack' || K.st === 'circle' || K.charge?.phase === 'tele') Object.assign(K, offshore(g, K.wx, K.wy, SHORE));
}
/** How near the sand it comes after you. */
const SHORE = 22;

/** Until it leaves the water it can still think better of it. */
const canBreakOff = (K: Shark): boolean =>
  K.st === 'attack' || K.st === 'circle' || K.st === 'lunge' || (K.st === 'charge' && K.charge?.phase === 'tele');

/* ---------- behind you ---------- */

function stalk(g: Game, K: Shark, dt: number): void {
  const r = g.rider, rnd = g.rng;
  K.chargeCd -= dt;
  readRider(g, K, dt);
  if (K.stun > 0) K.chargeCd = Math.max(K.chargeCd, 0.8);
  if (K.dist < 210 && K.dist > 40 && K.chargeCd <= 0 && K.sub <= 0 && K.missCd <= 0) {
    if (ambush(g, K)) return;
    K.read.last = 'charge'; K.read.steady = 0; K.read.pass = null;
    startCharge(g);
    return;
  }

  let close = curLevel(g).sharkClose + g.run.cycle * 2.5;
  if (r.boostT > 0) close -= 26;
  if (r.wipeT > 0) close += 30;
  if (K.sub > 0) close *= K.lost > 0 ? 0.6 : 1.6;
  if (K.stun > 0) close *= 0.2;
  K.dist = clamp(K.dist - close * dt, 0, 280);
  if (K.read.pass !== null) { alongside(g, K, K.read.pass, dt); return; }

  const sin = Math.sin(r.h), cos = Math.cos(r.h);
  const weave = Math.sin(g.t * 2.4) * 26 * Math.min(1, K.dist / 90);
  K.wx = follow(K.wx, r.wx - sin * K.dist + cos * weave, 2.2, dt);
  K.wy = follow(K.wy, r.wy + cos * K.dist + sin * weave, 2.2, dt);

  if (K.sub > 0) {
    K.sub -= dt; K.lost = Math.max(0, K.lost - dt);
    if (K.sub <= 0) { splashCrown(g, K.wx, K.wy, 14, 100); noise(g, 0.25, 0.16, 600, 200); }
  } else {
    K.subT -= dt;
    if (K.subT <= 0 && K.dist > 60) {
      K.subT = rnd.rnd(3.5, 6); K.sub = 0.8;
      if (K.dist < 200 && K.stun <= 0 && rnd.chance(0.5)) vanish(g, K);
      spray(g, K.wx, K.wy, 8, FW, 50, true);
      noise(g, 0.2, 0.1, 400, 120);
    }
  }
  K.burstT -= dt;
  if (K.burstT <= 0) {
    K.burstT = rnd.rnd(1.8, 3); K.dist -= 14;
    spray(g, K.wx, K.wy, 10, FW, 70, true);
    noise(g, 0.2, 0.12, 500, 150);
    if (K.dist < 140 && g.crng.chance(0.6)) sfx(g, 'growl');
  }
  snapping(g, K, dt, K.dist < 70, 0.9, 1.8);
  if (K.dist < 100 && !K.close) { K.close = true; banner(g, "IT'S RIGHT BEHIND YOU!", MG, 1.4); sfx(g, 'growl'); }
  if (K.dist > 130) K.close = false;
  if (K.dist <= 30 && K.missCd <= 0 && K.sub <= 0) {
    K.st = 'circle'; K.circleT = 1.35;
    K.ca = bearingOf(K.wx - r.wx, K.wy - r.wy);
    banner(g, 'IT CIRCLES...', MG, 1);
    noise(g, 0.3, 0.14, 300, 100);
  }
}

/** Gone, and nothing to see but the sea. When it is back it strikes at once, with all the warning a strike has. */
function vanish(g: Game, K: Shark): void {
  K.lost = K.sub = g.rng.rnd(2, 3);
  K.chargeCd = K.lost - 0.05;
  banner(g, 'WHERE DID IT GO?', '#7ab8d8', 1.6);
}

/** It watches the line you take: held long enough, that is where the surprise comes up. */
function readRider(g: Game, K: Shark, dt: number): void {
  const q = K.read, r = g.rider;
  q.steady = Math.abs(r.steer) < 0.24 && !r.air && r.wipeT <= 0 ? Math.min(3, q.steady + dt) : 0;
  q.bias = follow(q.bias, r.steer, 3, dt);
  q.nextPass -= dt;
  if (q.pass !== null || q.nextPass > 0 || K.stun > 0 || K.sub > 0 || K.missCd > 0 || K.chargeCd < 1.8 || K.dist < 110) return;
  q.side = Math.abs(q.bias) > 0.25 ? (q.bias > 0 ? 1 : -1) : q.side > 0 ? -1 : 1;
  q.pass = 0;
  q.nextPass = g.rng.rnd(5, 8);
  noise(g, 0.35, 0.13, 180, 1200);
}

/** Seconds a pass takes: up beside you, a snap across your bow, and away under the surface. It never bites. */
export const PASS_TIME = 1.62;
const PASS_SNAP = 1;
function alongside(g: Game, K: Shark, was: number, dt: number): void {
  const q = K.read, r = g.rider, t = was + dt, p = Math.min(1, t / PASS_TIME);
  const rush = 1 - (1 - Math.min(1, p / 0.62)) ** 3, dive = clamp((p - 0.63) / 0.37, 0, 1);
  const ahead = -K.dist * (1 - rush) + rush * 36 - dive * 110, side = q.side * (85 - 53 * rush + 75 * dive);
  const sin = Math.sin(r.h), cos = Math.cos(r.h), wx = r.wx + sin * ahead + cos * side, wy = r.wy - cos * ahead + sin * side;
  q.pass = p < 1 && afloat(g, wx, wy, SHORE) ? t : null;
  if (q.pass === null) return;
  K.wx = follow(K.wx, wx, 12, dt); K.wy = follow(K.wy, wy, 12, dt);
  if (was < PASS_SNAP && t >= PASS_SNAP) {
    splashCrown(g, K.wx, K.wy, 12, 88);
    shockwave(g, K.wx, K.wy, 3, 31, 0.4, CY);
    sfx(g, 'snap');
  }
}

/** How far ahead of you, in seconds, it comes up, and how long you must have held your line for it. */
const AMBUSH_LEAD = 1.05, HELD_LINE = 1.25;
/** Ride straight for too long and it comes up in front of you. It picks its spot at once: all of the warning is time to cut away. */
function ambush(g: Game, K: Shark): boolean {
  const q = K.read, r = g.rider, wx = r.wx + r.velx * AMBUSH_LEAD, wy = r.wy + r.vely * AMBUSH_LEAD;
  if (q.last === 'ambush' || q.steady < HELD_LINE || Math.hypot(r.velx, r.vely) < 90 || !afloat(g, wx, wy, 45)) return false;
  q.last = 'ambush'; q.steady = 0; q.pass = null;
  K.st = 'lunge'; K.ambush = true; K.lungeT = LUNGE_TIME;
  K.resolved = null;
  K.lwx = wx; K.lwy = wy;
  K.chargeCd = curLevel(g).sharkCharge;
  sfx(g, 'lunge');
  buzz(g, 18);
  return true;
}

/** Seconds its head is out of the water for one. */
export const SNAP_TIME = 0.42;
function snapping(g: Game, K: Shark, dt: number, near: boolean, t0: number, t1: number): void {
  K.snapT -= dt;
  if (near && K.snapT <= 0) { K.snapT = g.crng.rnd(t0, t1); K.snapped = SNAP_TIME; sfx(g, 'snap'); }
}

/* ---------- the bite from below ---------- */

function circle(g: Game, K: Shark, dt: number): void {
  const r = g.rider;
  K.circleT -= dt;
  K.ca += dt * 4.8;
  snapping(g, K, dt, true, 0.4, 0.7);
  K.wx = r.wx + Math.sin(K.ca) * 34;
  K.wy = r.wy - Math.cos(K.ca) * 34;
  K.dist = 26;
  if (K.circleT > 0) return;
  K.st = 'lunge'; K.lungeT = LUNGE_TIME;
  K.lwx = r.wx; K.lwy = r.wy;
  spray(g, K.wx, K.wy, 14, FW, 80, true);
  sfx(g, 'lunge');
  banner(g, '!!!', YL, 0.8);
}

function lunge(g: Game, K: Shark, dt: number): void {
  K.lungeT -= dt;
  if (K.ambush) {
    // on its way there under water
    const k = Math.min(1, dt / Math.max(dt, K.lungeT + dt));
    K.wx = lerp(K.wx, K.lwx, k); K.wy = lerp(K.wy, K.lwy, k);
  } else if (K.lungeT > 0.25) {
    // it goes for where you will be when the jaws are up, so holding your line is fatal. Turn before it commits, or hop
    const at = whereIn(g, K.lungeT + 0.24);
    K.lwx = follow(K.lwx, at.wx, 9, dt);
    K.lwy = follow(K.lwy, at.wy, 9, dt);
    const by = offshore(g, K.lwx, K.lwy, SHORE);
    K.lwx = by.wx; K.lwy = by.wy;
  }
  if (K.lungeT > 0) return;
  K.st = 'breach'; K.lungeT = BREACH_TIME;
  K.jawRise = 0; K.jawShut = false; K.resolved = null;
  splashCrown(g, K.lwx, K.lwy, 30, 130);
  shockwave(g, K.lwx, K.lwy, 8, 64, 0.5, CY);
  shake(g, 5);
  noise(g, 0.32, 0.24, 380, 2200);
}

function breach(g: Game, K: Shark, dt: number): void {
  const r = g.rider, run = g.run;
  K.lungeT -= dt;
  const t = BREACH_TIME - K.lungeT;
  K.jawRise = Math.round(Math.sin(clamp(t / 0.5, 0, 1) * Math.PI) * 34);
  K.jawShut = t > 0.4;
  if (t >= 0.4 && t - dt < 0.4) {
    sfx(g, 'chomp');
    splashCrown(g, K.lwx, K.lwy, 18, 110);
    shockwave(g, K.lwx, K.lwy, 12, 74, 0.45, FW);
  }
  if (t < 0.2 && g.crng.chance(dt * 60)) splashCrown(g, K.lwx, K.lwy, 2, 90);
  if (t > 0.08 && t < 0.4 && !K.resolved && fromRider(g, K.lwx, K.lwy) < 17) {
    if (r.hgt >= HURDLE) {
      K.resolved = 'hurdle';
      run.score += 50000;
      banner(g, 'SHARK HURDLE!', YL, 2.6, '+50,000!!');
      flash(g, 0.35, FW);
      slowmo(g, 0.9);
      sfx(g, 'hurdle');
      if (run.bestTrick < 50000) { run.bestTrick = 50000; run.bestTrickName = 'SHARK HURDLE'; }
    } else if (r.hgt >= 15) {
      K.resolved = 'jumped';
      cleared(g, 'OVER THE JAWS!', 5000, 1.6, 0.35, 0.2);
    } else if (K.need > 0) { bite(g); return; }
  }
  if (K.lungeT > 0) return;
  if (K.resolved === 'hurdle') { endAttack(g, true); return; }
  if (K.resolved === 'jumped') K.chargeCd = 2.5;
  else banner(g, 'IT MISSED!', AG, 1.2, 'KEEP FEEDING THE METER');
  K.st = 'attack'; K.dist = 95; K.missCd = 1.2; K.resolved = null; K.ambush = false;
}

/** Seconds into the last bite: the jaws close on you, close again, and take you under. */
export const EAT = { grip: 0.18, swallow: 0.68, dive: 0.82 } as const;
function burst(g: Game, drops: number, push: number, r0: number, r1: number, col: string): void {
  const { lwx, lwy } = g.shark;
  splashCrown(g, lwx, lwy, drops, push);
  shockwave(g, lwx, lwy, r0, r1, 0.5, col);
}
function eat(g: Game, K: Shark, dt: number): void {
  const r = g.rider, jaw = (g.deathJaw ??= { t: 0 });
  K.lungeT -= dt;
  const was = jaw.t, at = (s: number): boolean => was < s && jaw.t >= s;
  jaw.t += dt;
  K.jawShut = jaw.t > EAT.grip;
  if (at(EAT.grip)) { sfx(g, 'snap'); burst(g, 26, 135, 14, 80, CY); }
  if (at(EAT.swallow)) sfx(g, 'snap');
  if (at(EAT.dive)) { noise(g, 0.45, 0.21, 1100, 100); burst(g, 24, 110, 16, 70, FW); }
  // the ski stops where it was bitten, so the bite stays in the picture, and nothing else can hit it
  r.spd = 0; r.invT = 1;
  r.velx = follow(r.velx, 0, 8, dt); r.vely = follow(r.vely, 0, 8, dt);
  if (K.lungeT <= 0) endRun(g, 'EATEN');
}

/* ---------- what the rest of the game tells it ---------- */

/** Called by rings.ts whenever a ring goes into the meter. */
export function sharkOnRing(g: Game): void {
  const K = g.shark;
  if (!hunting(K)) return;
  K.need--;
  K.dist += 30;
  if (K.need <= 0 && canBreakOff(K)) endAttack(g, false);
  else pop(g, Math.max(0, K.need) + ' MORE!', g.rider.wx, g.rider.wy, MG);
}
/** Landed tricks push it back; `n` is how many were in the jump. */
export function sharkOnTricks(g: Game, n: number): void {
  const K = g.shark, { wx, wy } = g.rider;
  if (K.st === 'attack') { K.dist += 26 + n * 14; pop(g, 'IT FALLS BACK!', wx, wy, AG); }
  else if (K.st === 'circle') { K.st = 'attack'; K.dist = 90; pop(g, 'IT FLINCHES!', wx, wy, AG); }
}
export function sharkOnWipeout(g: Game): void {
  if (g.shark.st === 'attack') g.shark.dist -= 44;
}
/** It aimed its sweep at the speed you were doing, and cannot aim again: the turbo is the answer to it. */
export function sharkOnBoost(g: Game): void {
  const K = g.shark, C = K.charge;
  if (K.st === 'attack') K.dist += 20;
  if (C && (C.phase === 'sweep' || C.phase === 'sweepRise')) {
    C.outran = true;
    g.rider.spd = Math.min(g.rider.spd + 54, 440);
    flash(g, 0.12, CY);
  }
}
