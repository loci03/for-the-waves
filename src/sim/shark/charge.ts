import { AG, CY, FW, MG } from '../../core/palette';
import { bearingOf, clamp, follow, lerp, wrapPi } from '../../core/math';
import { banner, buzz, flash, noise, plume, pop, sfx, shake, sharkSplash, splashCrown, spray, tone } from '../fx';
import { clearWay, offshore } from '../land';
import { curLevel } from '../progress';
import { backToHunt, bite, cleared, fleck, fromRider, readTurn, whereIn } from './common';
import type { ChargeMode, ChargePhase, Game, SharkCharge } from '../types';

/* The four strikes. Each one winds up in plain sight, then commits to a place it can no longer change. */

const WIND_UP = 0.9;
const DASH_SPEED = 440;
/** Half the length of the lane a sweep runs, and the seconds it takes from end to end. */
const LANE = 240, SWEEP_TIME = 1.62;
const RISE_TIME = 0.66, MAW_TIME = 0.52, DIVE_TIME = 0.25, LEAP_TIME = 0.6;
/** Seconds of your way the strike from below reckons with: enough to come up on the screen, never enough to catch you at speed. */
const MAW_LEAD = 0.8;

function pickMode(g: Game): ChargeMode {
  if (g.rng.chance(0.26)) return 'maw';
  if (g.rng.chance(0.3)) return 'sweep';
  return g.rng.chance(curLevel(g).pounce) ? 'pounce' : 'dash';
}

export function startCharge(g: Game, mode: ChargeMode = pickMode(g)): void {
  const { wx, wy } = g.rider;
  g.shark.st = 'charge';
  g.shark.charge = {
    mode, phase: 'tele', t: WIND_UP, dur: WIND_UP, p: 0, aimX: wx, aimY: wy, locked: false, tI: 0.8, dx: 0, dy: 0, por: 0,
    sx0: g.shark.wx, sy0: g.shark.wy, ex: wx, ey: wy, side: g.rng.sign(), rise: 0, arc: 0, face: 0,
    lastDD: Infinity, minDD: Infinity, outran: false, jumped: false,
  };
  sfx(g, 'tele');
  shake(g, 2);
}

type Phase = (g: Game, C: SharkCharge, dt: number, before: number) => void;
const PHASES: Record<ChargePhase, Phase> = {
  tele: windUp, maw: mawUp, dash, sweep: runLane, sweepRise: rollOver, dive, leap,
};

export function stepCharge(g: Game, C: SharkCharge, dt: number): void {
  const before = C.p;
  C.t -= dt;
  C.p = clamp(1 - C.t / C.dur, 0, 1);
  PHASES[C.phase](g, C, dt, before);
}
function enter(C: SharkCharge, phase: ChargePhase, dur: number): void {
  C.phase = phase;
  C.t = C.dur = dur;
  C.p = 0;
}
function lock(g: Game, C: SharkCharge): void {
  C.locked = true;
  if (C.mode === 'maw') tone(g, 720, 0.12, 'sawtooth', 0.1);
  else tone(g, 1250, 0.1, 'square', 0.12);
}
/** Puts the strike ring where you will be in `lead` seconds if nothing changes. */
function lead(g: Game, C: SharkCharge, secs: number): void {
  const at = whereIn(g, secs);
  C.aimX = at.wx; C.aimY = at.wy;
}

/* ---------- the wind-up ---------- */

function windUp(g: Game, C: SharkCharge, dt: number): void {
  const K = g.shark, r = g.rider;
  // it keeps pace while it winds up, or the gap would open by a screen
  K.wx += r.velx * 0.75 * dt;
  K.wy += r.vely * 0.75 * dt;
  if (!C.locked) {
    AIM[C.mode](g, C, dt);
    if (C.mode !== 'pounce' && C.t <= (C.mode === 'maw' ? 0.4 : 0.45)) lock(g, C);
  }
  if (g.crng.chance(dt * 20)) spray(g, K.wx, K.wy, 3, FW, 60, true);
  if (C.t > 0) return;
  if (openWater(g, C)) { LAUNCH[C.mode](g, C); return; }
  // it would end up on the beach. It turns off and tries again
  spray(g, K.wx, K.wy, 10, FW, 60, true);
  backToHunt(g, 90);
  K.chargeCd = 1.2;
}
/** Is there water all the way along what it is about to do? */
function openWater(g: Game, C: SharkCharge): boolean {
  const K = g.shark, aim = { wx: C.aimX, wy: C.aimY };
  if (C.mode === 'sweep') return clearWay(g, { wx: C.sx0, wy: C.sy0 }, { wx: C.ex, wy: C.ey }, 20);
  // a dash carries on a little beyond you
  if (C.mode === 'dash') return clearWay(g, K, { wx: aim.wx + (aim.wx - K.wx) * 0.3, wy: aim.wy + (aim.wy - K.wy) * 0.3 }, 12);
  return C.mode === 'maw' || clearWay(g, g.rider, aim, 25);
}

const AIM: Record<ChargeMode, (g: Game, C: SharkCharge, dt: number) => void> = {
  dash(g, C) {
    const K = g.shark, r = g.rider;
    let t = interceptTime(r.wx - K.wx, r.wy - K.wy, r.velx, r.vely, DASH_SPEED);
    if (t < 0 || t > 1.4) {
      t = clamp(fromRider(g, K.wx, K.wy) / Math.max(60, DASH_SPEED - Math.hypot(r.velx, r.vely)), 0.4, 1.4);
    }
    C.tI = t;
    lead(g, C, t);
  },
  /** Across your bow, with its middle where you will be when the shark gets there. */
  sweep(g, C, dt) {
    const K = g.shark, r = g.rider, h = r.h + readTurn(r, C.t + 0.82), sin = Math.sin(h), cos = Math.cos(h);
    const ahead = clamp(Math.hypot(r.velx, r.vely) * (C.t + 0.82), 72, 395);
    C.aimX = r.wx + sin * ahead; C.aimY = r.wy - cos * ahead;
    C.sx0 = C.aimX - cos * LANE * C.side; C.sy0 = C.aimY - sin * LANE * C.side;
    C.ex = C.aimX + cos * LANE * C.side; C.ey = C.aimY + sin * LANE * C.side;
    K.wx = follow(K.wx, C.sx0, 3.5, dt);
    K.wy = follow(K.wy, C.sy0, 3.5, dt);
  },
  /** Completely dark. The shadow under you is always late, but only by so much that you see what comes up in your wake. */
  maw(g, C, dt) {
    C.aimX = follow(C.aimX, g.rider.wx + g.rider.velx * MAW_LEAD, 2.28, dt);
    C.aimY = follow(C.aimY, g.rider.wy + g.rider.vely * MAW_LEAD, 2.28, dt);
    const by = offshore(g, C.aimX, C.aimY, 25);
    C.aimX = by.wx; C.aimY = by.wy;
    g.shark.sub = Math.max(g.shark.sub, 0.2);
  },
  pounce(g, C) { lead(g, C, C.t + DIVE_TIME + LEAP_TIME); },
};

/** Seconds until something moving at `spd` from the origin meets a target at (rx, ry) moving at (vx, vy); -1 if never. */
function interceptTime(rx: number, ry: number, vx: number, vy: number, spd: number): number {
  const a = vx * vx + vy * vy - spd * spd, b = 2 * (rx * vx + ry * vy), c = rx * rx + ry * ry;
  if (Math.abs(a) < 1) return Math.sqrt(c) / spd;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  const root = Math.sqrt(disc);
  const hits = [(-b - root) / (2 * a), (-b + root) / (2 * a)].filter((t) => t > 0.05);
  return hits.length ? Math.min(...hits) : -1;
}

const LAUNCH: Record<ChargeMode, (g: Game, C: SharkCharge) => void> = {
  sweep(g, C) {
    enter(C, 'sweep', SWEEP_TIME);
    g.shark.wx = C.sx0; g.shark.wy = C.sy0;
    banner(g, 'SWEEP!', MG, 1.1, 'TURBO OR JUMP');
    sfx(g, 'roar'); sfx(g, 'growl');
    shake(g, 3);
  },
  dash(g, C) {
    const K = g.shark, dx = C.aimX - K.wx, dy = C.aimY - K.wy, d = Math.hypot(dx, dy) || 1;
    enter(C, 'dash', clamp(C.tI + 0.25, 0.5, 1.65));
    C.dx = dx / d; C.dy = dy / d;
    sfx(g, 'roar');
    shake(g, 3);
  },
  maw(g, C) {
    enter(C, 'maw', MAW_TIME);
    g.shark.sub = 0;
    g.shark.wx = C.aimX; g.shark.wy = C.aimY;
    sharkSplash(g, C.aimX, C.aimY, 1.7);
    banner(g, 'FROM BELOW!', MG, 1.1, 'GET OFF THE SPOT');
    sfx(g, 'roar');
    shake(g, 4);
    noise(g, 0.5, 0.3, 900, 110);
  },
  pounce(g, C) {
    enter(C, 'dive', DIVE_TIME);
    spray(g, g.shark.wx, g.shark.wy, 10, FW, 60, true);
    noise(g, 0.2, 0.12, 400, 120);
    // it comes up beside you, not behind: a leap has to be seen
    const K = g.shark, r = g.rider, sin = Math.sin(r.h), cos = Math.cos(r.h);
    C.side = (r.wx - K.wx) * cos + (r.wy - K.wy) * sin > 0 ? -1 : 1;
    C.ex = r.wx + cos * 62 * C.side + sin * 26;
    C.ey = r.wy + sin * 62 * C.side - cos * 26;
    const by = offshore(g, C.ex, C.ey, 25);
    C.ex = by.wx; C.ey = by.wy;
  },
};

/* ---------- dash: flat out at you, porpoising ---------- */

function dash(g: Game, C: SharkCharge, dt: number): void {
  const K = g.shark, c = g.crng, por = C.por;
  K.wx += C.dx * DASH_SPEED * dt;
  K.wy += C.dy * DASH_SPEED * dt;
  C.por = Math.sin((C.dur - C.t) * 15);
  if (por <= 0.92 && C.por > 0.92) sharkSplash(g, K.wx, K.wy, 0.7);
  if (c.chance(dt * 60)) fleck(g, K.wx + C.dx * 10, K.wy + C.dy * 10, 4, 40, 0, 30, 70, 220, 0.38, FW, 0.4);
  const d = fromRider(g, K.wx, K.wy);
  C.minDD = Math.min(C.minDD, d);
  // no bite in the first moment, so it can never clip you at point-blank range
  if (d < 13 && !C.jumped && C.dur - C.t > 0.12) {
    if (g.rider.hgt >= 14) { C.jumped = true; cleared(g, 'OVER THE JAWS!', 1000, 1.4, 0.35, 0.2); }
    else if (hungry(g)) { bite(g); return; }
  }
  if (C.t > 0) return;
  splashCrown(g, K.wx, K.wy, 20, 110);
  if (!C.jumped && C.minDD < 55) dodged(g, 'DODGED!', 500);
  backToHunt(g, 60);
}

/* ---------- sweep: a fin across your bow, then the whole animal ---------- */

function runLane(g: Game, C: SharkCharge, dt: number): void {
  const K = g.shark;
  K.wx = lerp(C.sx0, C.ex, C.p);
  K.wy = lerp(C.sy0, C.ey, C.p);
  if (g.crng.chance(dt * 70)) fleck(g, K.wx, K.wy, 5, 40, 0, 20, 60, 200, 0.38, FW, 0.4);
  const d = fromRider(g, K.wx, K.wy), passing = d > C.lastDD && C.p > 0.3;
  C.minDD = Math.min(C.minDD, d);
  C.lastDD = d;
  if (d >= 92 && !passing && C.p <= 0.66) return;
  // it breaks the surface as it draws level with you
  enter(C, 'sweepRise', RISE_TIME);
  C.rise = bearingOf(C.ex - C.sx0, C.ey - C.sy0);
  splashCrown(g, K.wx, K.wy, 26, 130);
  plume(g, K.wx, K.wy, 24);
  sfx(g, 'roar'); sfx(g, 'growl');
  shake(g, 4);
}

function rollOver(g: Game, C: SharkCharge, dt: number, before: number): void {
  const K = g.shark, r = g.rider, p = C.p;
  const passed = (at: number): boolean => before <= at && p > at;
  // it corrects on the way up, unless a turbo has already beaten it. Then it goes where it was pointed
  const bend = p < 0.45 && !C.outran ? 1.9 * dt : 0;
  C.rise += clamp(wrapPi(bearingOf(r.wx - K.wx, r.wy - K.wy) - C.rise), -bend, bend);
  K.wx += Math.sin(C.rise) * 350 * dt;
  K.wy -= Math.cos(C.rise) * 350 * dt;
  C.arc = Math.sin(p * Math.PI) * 46;
  const d = fromRider(g, K.wx, K.wy);
  C.minDD = Math.min(C.minDD, d);
  rollOverFx(g, C, d, dt, passed);
  // flat out you are a smaller target: the jaws close on your wake
  if (d < (r.boostT > 0 ? 11 : 21) && !C.jumped) {
    if (r.hgt >= 7) { C.jumped = true; cleared(g, 'OVER THE JAWS!', 1000, 1.4, 0.35, 0.2); }
    else if (hungry(g)) { bite(g); return; }
  }
  if (C.t > 0) return;
  splashCrown(g, K.wx, K.wy, 30, 140);
  plume(g, K.wx, K.wy, 22);
  // the gash of foam it leaves where it goes back in
  for (let i = 0; i < 24; i++) {
    const o = (i - 12) * 4;
    fleck(g, K.wx + Math.sin(C.rise) * o, K.wy - Math.cos(C.rise) * o, 3, 28, 0, 10, 45, 170, 0.72, FW, 0.5);
  }
  sfx(g, 'snap');
  shake(g, 4);
  if (!C.jumped && C.outran) { g.run.score += 500; banner(g, 'OUTRAN IT!', CY, 1.1, '+500'); }
  else if (!C.jumped && C.minDD < 74) dodged(g, 'DODGED!', 500);
  backToHunt(g, 70);
}
function rollOverFx(g: Game, C: SharkCharge, d: number, dt: number, passed: (at: number) => boolean): void {
  const K = g.shark, c = g.crng;
  if (c.chance(dt * 40)) fleck(g, K.wx, K.wy, 12, 30, C.arc * 0.8, -16, -16, 150, 0.4);
  if (c.chance(dt * 54)) fleck(g, K.wx, K.wy, 14, 40, C.arc * 0.75, -30, 10, 150, 0.42, FW, 0.4);
  if (passed(0.06)) { sharkSplash(g, K.wx, K.wy, 1.5); sfx(g, 'roar'); }
  if (passed(0.88)) sharkSplash(g, K.wx, K.wy, 1.9);
  // four sixths of the way through the roll the teeth meet
  if (passed(4 / 6)) { flash(g, 0.14, FW); shake(g, 5); splashCrown(g, K.wx, K.wy, 16, 90); }
  // the open mouth turns on you as it comes close
  const near = clamp((130 - d) / 60, 0, 1), was = C.face;
  C.face = C.p > 0.14 && C.p < 0.82 ? near * near * (3 - 2 * near) : 0;
  if (was <= 0.55 && C.face > 0.55) { sfx(g, 'roar'); sfx(g, 'growl'); }
  shake(g, C.face > 0.42 ? 3 + C.face * 4 : 1 + (C.arc / 46) * 2.2);
}

/* ---------- maw: straight up from below ---------- */

function mawUp(g: Game, C: SharkCharge, dt: number): void {
  const c = g.crng;
  if (c.chance(dt * 40)) spray(g, C.aimX + c.rnd(-16, 16), C.aimY + c.rnd(-16, 16), 3, FW, 70, true);
  if (c.chance(dt * 42)) fleck(g, C.aimX, C.aimY, 22, 80, C.p * 46, -30, 60, 150, 0.45, FW, 1);
  if (C.t > 0) return;
  comesDown(g, C, 2.2, 46, 170, 34, 7);
  noise(g, 0.6, 0.42, 1500, 130);
  const d = fromRider(g, C.aimX, C.aimY), over = g.rider.hgt >= 16;
  if (d < 24 && !over && hungry(g)) { bite(g); return; }
  if (d < 36 && over) cleared(g, 'OVER THE MAW!', 1500, 1.5, 0.4);
  else if (d < 74) dodged(g, 'OUTRAN IT!', 700);
  else banner(g, 'IT SURFACED SHORT!', AG, 1.1);
  backToHunt(g, 70);
}

/* ---------- pounce: up beside you and down on the ring ---------- */

function dive(g: Game, C: SharkCharge, dt: number): void {
  const K = g.shark;
  lead(g, C, Math.max(0, C.t) + LEAP_TIME);
  const dx = C.ex - K.wx, dy = C.ey - K.wy, d = Math.hypot(dx, dy) || 1;
  const go = Math.min(d, Math.min(d / Math.max(0.02, C.t), 900) * dt);
  K.wx += (dx / d) * go;
  K.wy += (dy / d) * go;
  if (C.t > 0) return;
  enter(C, 'leap', LEAP_TIME);
  lock(g, C);
  C.sx0 = K.wx; C.sy0 = K.wy;
  sharkSplash(g, K.wx, K.wy, 1.6);
  splashCrown(g, K.wx, K.wy, 22, 120);
  plume(g, K.wx, K.wy, 26);
  sfx(g, 'roar'); sfx(g, 'growl');
  noise(g, 0.35, 0.25, 800, 2600);
  shake(g, 4);
}

function leap(g: Game, C: SharkCharge, dt: number): void {
  const K = g.shark;
  K.wx = lerp(C.sx0, C.aimX, C.p);
  K.wy = lerp(C.sy0, C.aimY, C.p);
  C.arc = Math.sin(C.p * Math.PI) * 62;
  if (g.crng.chance(dt * 96)) fleck(g, K.wx, K.wy, 16, 30, C.arc * 0.8, -20, -20, 140, 0.45, FW, 0.4);
  shake(g, 1 + (C.arc / 62) * 2);
  if (C.t > 0) return;
  comesDown(g, C, 2, 40, 150, 30, 6);
  noise(g, 0.6, 0.4, 1400, 120);
  const d = fromRider(g, C.aimX, C.aimY), over = g.rider.hgt >= 14;
  if (d < 20 && !over && hungry(g)) { bite(g); return; }
  if (d < 30 && over) cleared(g, 'OVER THE JAWS!', 1000, 1.4, 0.35);
  else if (d < 68) dodged(g, 'DODGED!', 500);
  else banner(g, 'IT MISSED!', AG, 1.1);
  backToHunt(g, 70);
}

/* ---------- shared ---------- */

/** Two tonnes of shark landing on the ring. */
function comesDown(g: Game, C: SharkCharge, pow: number, crown: number, push: number, column: number, quake: number): void {
  sharkSplash(g, C.aimX, C.aimY, pow);
  splashCrown(g, C.aimX, C.aimY, crown, push);
  plume(g, C.aimX, C.aimY, column);
  sfx(g, 'snap');
  shake(g, quake);
  buzz(g, 30);
}
function dodged(g: Game, word: string, pts: number): void {
  g.run.score += pts;
  pop(g, word + ' +' + pts, g.rider.wx, g.rider.wy, AG);
}
/** Once the last ring it wanted is paid, a strike already on its way does not bite. */
const hungry = (g: Game): boolean => g.shark.need > 0;
