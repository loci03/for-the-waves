import { AG, CY, FW, MG, YL } from '../../core/palette';
import { bearingOf, clamp, follow } from '../../core/math';
import { banner, flash, noise, pop, sfx, shake, slowmo, splashCrown, spray } from '../fx';
import { curLevel, endRun } from '../progress';
import { startCharge, stepCharge } from './charge';
import { bite, cleared, fromRider } from './common';
import type { Game, Shark } from '../types';

/* The hunt: a fin on your tail, closing, until it is fed, hurdled, or has you. */

const LUNGE_TIME = 0.85, BREACH_TIME = 0.55;
/** Height that turns clearing the jaws into THE hurdle. A hop peaks at 19, so it takes a real launch. */
const HURDLE = 30;

export const hunting = (K: Shark): boolean => K.st !== 'deep' && K.st !== 'eat';

export function startAttack(g: Game, title: string, sub: string): void {
  const K = g.shark, r = g.rider, c = g.rng;
  K.st = 'attack';
  K.dist = 250;
  K.wx = r.wx - Math.sin(r.h) * 260; K.wy = r.wy + Math.cos(r.h) * 260;
  // nothing carries over from the last hunt, or it would open with a charge before you have read the banner
  K.burstT = 3; K.chargeCd = 2.5; K.missCd = 0; K.sub = 0; K.subT = c.rnd(3.5, 6); K.snapT = 0;
  K.charge = null; K.resolved = null; K.close = false;
  K.rampage = null; K.cameo = null; K.amb = null;
  // you owe a share of the rings you are short
  K.need = clamp(Math.round((g.run.quota - g.run.rings) * 0.4), 8, 30);
  banner(g, title, MG, 2.4, sub);
  sfx(g, 'warn');
}

/** It dives: the meter and the clock start over. */
export function endAttack(g: Game, hurdled: boolean): void {
  const K = g.shark, run = g.run;
  K.st = 'deep';
  K.charge = null; K.resolved = null; K.close = false; K.warned = false;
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
}

/** Until it leaves the water it can still think better of it. */
const canBreakOff = (K: Shark): boolean =>
  K.st === 'attack' || K.st === 'circle' || K.st === 'lunge' || (K.st === 'charge' && K.charge?.phase === 'tele');

/* ---------- behind you ---------- */

function stalk(g: Game, K: Shark, dt: number): void {
  const r = g.rider, rnd = g.rng;
  K.chargeCd -= dt;
  if (K.stun > 0) K.chargeCd = Math.max(K.chargeCd, 0.8);
  if (K.dist < 210 && K.dist > 40 && K.chargeCd <= 0 && K.sub <= 0 && K.missCd <= 0) { startCharge(g); return; }

  let close = curLevel(g).sharkClose + g.run.cycle * 2.5;
  if (r.boostT > 0) close -= 26;
  if (r.wipeT > 0) close += 30;
  if (K.sub > 0) close *= 1.6;
  if (K.stun > 0) close *= 0.2;
  K.dist = clamp(K.dist - close * dt, 0, 280);

  const sin = Math.sin(r.h), cos = Math.cos(r.h);
  const weave = Math.sin(g.t * 2.4) * 26 * Math.min(1, K.dist / 90);
  K.wx = follow(K.wx, r.wx - sin * K.dist + cos * weave, 2.2, dt);
  K.wy = follow(K.wy, r.wy + cos * K.dist + sin * weave, 2.2, dt);

  if (K.sub > 0) {
    K.sub -= dt;
    if (K.sub <= 0) { splashCrown(g, K.wx, K.wy, 14, 100); noise(g, 0.25, 0.16, 600, 200); }
  } else {
    K.subT -= dt;
    if (K.subT <= 0 && K.dist > 60) {
      K.subT = rnd.rnd(3.5, 6); K.sub = 0.8;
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
function snapping(g: Game, K: Shark, dt: number, near: boolean, t0: number, t1: number): void {
  K.snapT -= dt;
  if (near && K.snapT <= 0) { K.snapT = g.crng.rnd(t0, t1); sfx(g, 'snap'); }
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
  const r = g.rider;
  K.lungeT -= dt;
  if (K.lungeT > 0.25) {
    // it goes for where you will be when the jaws are up, so holding your line is fatal. Turn before it commits, or hop
    const lead = K.lungeT + 0.24;
    K.lwx = follow(K.lwx, r.wx + r.velx * lead, 9, dt);
    K.lwy = follow(K.lwy, r.wy + r.vely * lead, 9, dt);
  }
  if (K.lungeT > 0) return;
  K.st = 'breach'; K.lungeT = BREACH_TIME;
  K.jawRise = 0; K.jawShut = false; K.resolved = null;
  splashCrown(g, K.lwx, K.lwy, 30, 130);
  shake(g, 5);
  sfx(g, 'chomp');
}

function breach(g: Game, K: Shark, dt: number): void {
  const r = g.rider, run = g.run;
  K.lungeT -= dt;
  const t = BREACH_TIME - K.lungeT;
  K.jawRise = Math.round(Math.sin(clamp(t / 0.5, 0, 1) * Math.PI) * 34);
  K.jawShut = t > 0.4;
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
  K.st = 'attack'; K.dist = 95; K.missCd = 1.2; K.resolved = null;
}

function eat(g: Game, K: Shark, dt: number): void {
  const r = g.rider, jaw = (g.deathJaw ??= { t: 0 });
  K.lungeT -= dt;
  jaw.t += dt;
  K.jawShut = jaw.t > 0.35;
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
    g.rider.spd = Math.min(g.rider.spd + 46, 380);
    flash(g, 0.12, CY);
  }
}
