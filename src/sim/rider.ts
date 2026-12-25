import { AG, CY, FW, MG, OR, YL } from '../core/palette';
import { TAU, clamp, fmt, follow, lerp } from '../core/math';
import { banner, buzz, noise, part, pop, sfx, shake, shockwave, splashCrown, spray } from './fx';
import { GRAVITY, TRICKS, clearTricks, hangTime, stepTricks } from './tricks';
import { fallOff, hopOff } from './grind';
import { sharkOnBoost, sharkOnTricks, sharkOnWipeout } from './shark';
import type { Game, Rider } from './types';

export function newRider(): Rider {
  return {
    wx: 0, wy: 0, h: 0, spd: 0, velx: 0, vely: 0, steer: 0, bank: 0, carveHold: 0, hang: 0,
    hgt: 0, vh: 0, air: false, airT: 0, airPeak: 0, hangDone: false,
    trick: null, trickQ: [], airTricks: 0, trickPts: 0, spin: 0, pitch: 0, roll: 0, throwOut: 0, offSki: 0,
    grind: null, ramp: null, slope: 1, boostT: 0, boostCd: 0, wipeT: 0, invT: 0, wipeDir: 1, wipeSplash: false, celebT: 0, hopCd: 0, bumpCd: 0,
    drowsy: 0, chop: 0, chopT: 0.6, squash: 0, stretch: 0, rebound: 0, trickFlash: 0,
    turbo: 0, engine: 0, paint: -1, mk3: 0, dist: 0,
  };
}

const WIPE_TIME = 1.15;
const down = (v: number, dt: number): number => (v > 0 ? Math.max(0, v - dt) : v);

/* ---------- what the player can do ---------- */

/** Not on the menus, and not once the jaws have you. */
const inControl = (g: Game): boolean => g.mode === 'play' && g.shark.st !== 'eat';

export function hop(g: Game): void {
  const r = g.rider;
  if (!inControl(g) || hopOff(g)) return;
  // on a ramp the big jump is already on its way
  if (r.air || r.ramp || r.wipeT > 0) return;
  r.stretch = 0.4; r.squash = r.rebound = 0;
  r.air = true; r.airT = 0; r.hgt = 0.01; r.vh = 112; r.hangDone = false;
  spray(g, r.wx, r.wy, 8, FW, 60, true);
  sfx(g, 'hop');
}

export function boost(g: Game): void {
  const r = g.rider;
  if (!inControl(g) || r.wipeT > 0) return;
  if (r.boostCd > 0 && r.turbo <= 0) return;
  r.boostT = 1.6;
  r.boostCd = r.turbo > 0 ? 0 : 5.5;
  r.spd = Math.min(r.spd + 60, 420);
  sharkOnBoost(g);
  sfx(g, 'boost');
  buzz(g, 32);
}

/** How hard a ramp throws the ski up at the speed it is doing. */
export const launchSpeed = (r: Rider, mega: boolean): number => (mega ? 225 : 172) * (0.85 + (r.spd / 300) * 0.35);

/** Dead straight up the middle of a ramp goes higher, and pays. */
const CLEAN_LIFT = 1.1, CLEAN_PAY = 100;
/** Off a ramp. A label means it was something better than a ramp. */
export function launch(g: Game, mega: boolean, label?: string, clean = false): void {
  const r = g.rider;
  r.air = true; r.airT = 0; r.hgt = Math.max(r.hgt, 0.01); r.hangDone = false;
  r.stretch = mega || clean ? 1 : 0.7; r.squash = r.rebound = 0;
  shockwave(g, r.wx, r.wy, 4, mega ? 44 : 28, 0.5, CY);
  r.vh = launchSpeed(r, mega) * (clean ? CLEAN_LIFT : 1);
  g.run.score += (mega ? 150 : 50) + (clean ? CLEAN_PAY : 0);
  spray(g, r.wx, r.wy, 16, FW, 90, true);
  shake(g, 2);
  pop(g, label ?? (clean ? 'PERFECT ' : '') + (mega ? 'MEGA AIR!' : 'AIR!'), r.wx, r.wy, label || clean ? YL : mega ? MG : CY, mega || label ? 2 : 1);
  if (clean) sfx(g, 'close');
  if (g.run.hint.trick < 2.5 && g.run.t < 120) g.run.hint.trick = 2.5;
  sfx(g, 'launch');
}

export function wipeout(g: Game, why = 'WIPEOUT!'): void {
  const r = g.rider;
  fallOff(g);
  if (r.invT > 0 || r.wipeT > 0) return;
  r.wipeT = WIPE_TIME; r.invT = 2.2;
  r.wipeDir = g.crng.sign(); r.wipeSplash = false;
  r.squash = r.stretch = r.rebound = 0;
  r.air = false; r.hgt = 0; r.vh = 0; r.ramp = null;
  // a jump that ends like this pays nothing, not even on the next landing
  r.airTricks = 0; r.trickPts = 0;
  clearTricks(g);
  g.run.combo = 0; g.run.streak = 0; g.run.trickyT = 0;
  splashCrown(g, r.wx, r.wy, 30, 120);
  g.fx.shake = 6;
  g.fx.flash = 0.22; g.fx.flashCol = FW;
  banner(g, why, OR, 1.2);
  sharkOnWipeout(g);
  sfx(g, 'wipe');
  buzz(g, [30, 40, 30]);
}

/** How far a hard landing throws the ski up again, as a stretch. */
const REBOUND = 0.34;

function land(g: Game): void {
  const r = g.rider, c = g.crng;
  const impact = -r.vh;
  r.hgt = 0; r.vh = 0; r.air = false;
  // a trick that is all but finished counts
  if (r.trick && r.trick.t / r.trick.dur > 0.82) { r.trick.t = r.trick.dur; r.trick.back = true; stepTricks(g, 0.001); }
  if (r.trick || r.trickQ.length) { clearTricks(g); wipeout(g, 'SLAM!'); return; }
  r.spin = 0; r.pitch = 0;
  const big = impact > 150;
  // a small hop skims; a long drop goes deep, costs a little speed and bounces. Tricks keep all of it.
  const load = clamp((impact - 90) / 140, 0, 1), carry = r.airTricks ? 1 : 1 - 0.09 * load * load;
  r.spd *= carry; r.velx *= carry; r.vely *= carry;
  r.chop = 0; r.chopT = Math.max(r.chopT, 0.32);
  r.squash = 0.3 + 0.7 * load; r.stretch = 0; r.rebound = load * REBOUND;
  splashCrown(g, r.wx, r.wy, big ? 18 : 8, big ? 110 : 60);
  for (const side of [-1, 1] as const) railSpray(g, side, load, Math.round(6 + 9 * load));
  shake(g, 1 + 3 * load);
  sfx(g, 'land', big ? 1 : 0);
  buzz(g, r.airTricks > 0 ? (big ? 58 : 44) : 6 + Math.round(22 * load));
  shockwave(g, r.wx, r.wy, 6, big ? 62 : 34, big ? 0.75 : 0.5);
  if (big) shockwave(g, r.wx, r.wy, 3, 40, 0.55, CY);
  r.hangDone = false;
  if (r.airTricks > 0) {
    for (let j = 0; j < (big ? 22 : 12); j++) {
      const a = c.next() * TAU;
      part(g, r.wx, r.wy, Math.cos(a) * c.rnd(60, 150), Math.sin(a) * c.rnd(60, 150), 0, c.rnd(20, 60), 260, c.rnd(0.3, 0.6),
        c.chance(0.7) ? FW : CY, c.chance(0.5) ? 2 : 1);
    }
    bankTricks(g);
  } else g.run.streak = 0;
  r.airTricks = 0; r.trickPts = 0;
}

/** Every trick in a jump multiplies the whole jump. Three clean jumps in a row start TRICKY MODE. */
function bankTricks(g: Game): void {
  const r = g.rider, run = g.run, n = r.airTricks;
  const total = r.trickPts * n * (run.trickyT > 0 ? 3 : 1);
  run.score += total;
  run.combo = n;
  pop(g, '+' + fmt(total) + (n > 1 ? '  X' + n : ''), r.wx, r.wy, YL, n > 1 ? 2 : 1);
  if (n >= 3) {
    banner(g, 'ABSOLUTELY FILTHY!', MG, 1.4);
    pop(g, 'YAHOO!', r.wx, r.wy, YL, 2);
    sfx(g, 'whoop', 0.16);
  }
  if (n >= 2) sfx(g, 'combo');
  run.streak++;
  if (run.streak >= 3 && run.trickyT <= 0) {
    run.trickyT = 15;
    banner(g, 'TRICKY MODE!', AG, 2, 'SCORE X3 - 15 SECONDS');
    sfx(g, 'combo');
  }
  sharkOnTricks(g, n);
  r.spd += 30;
  r.boostCd = Math.max(0, r.boostCd - 1.1 * n);
  r.celebT = 0.75;
}

/* ---------- riding ---------- */

/** How strong the engine is: crates bolt on upgrades, and the MK3 is a timed loan. */
export const engineLevel = (r: Rider): number => r.engine + (r.mk3 > 0 ? 1 : 0);

/** Runs down everything on the rider that is a timer. */
export function tickRider(g: Game, dt: number): void {
  const r = g.rider;
  r.boostT = down(r.boostT, dt); r.boostCd = down(r.boostCd, dt);
  r.wipeT = down(r.wipeT, dt); r.invT = down(r.invT, dt);
  r.hopCd = down(r.hopCd, dt); r.celebT = down(r.celebT, dt); r.bumpCd = down(r.bumpCd, dt);
  r.trickFlash = down(r.trickFlash, dt);
  if (r.mk3 > 0) {
    r.mk3 -= dt;
    if (r.mk3 <= 0) { r.mk3 = 0; banner(g, 'MK3 RETURNED', CY, 1.4, 'BACK TO MK' + (r.engine + 1)); }
  }
  if (r.squash > 0) {
    r.squash = down(r.squash, dt * 6.5);
    if (r.squash === 0) { if (!r.air) r.stretch = r.rebound; r.rebound = 0; }
  } else r.stretch = down(r.stretch, dt * (r.air ? 3.6 : 1.8));
  if (r.wipeT > 0 && !r.wipeSplash && r.wipeT <= WIPE_TIME * 0.5) {
    r.wipeSplash = true;
    splashCrown(g, r.wx, r.wy, 18, 90);
    shockwave(g, r.wx, r.wy, 4, 32, 0.5);
    noise(g, 0.22, 0.16, 1400, 300);
  }
}

/** What the ski does by itself. Everybody who chases you is tuned to it (law.ts, raider.ts, pink.ts, gators.ts, shark/charge.ts). */
export const CRUISE = 185;
/** It picks up a little as the run goes on: this much at most, and this much a second. */
const CREEP = 35, CREEP_RATE = 0.1;

/** How fast the ski comes round with the bars hard over, in radians a second. */
export const turnRate = (r: Rider): number =>
  (2.93 - Math.min(0.26, r.spd / 1000) + bite(r) * 0.72) * (r.boostT > 0 ? 0.88 : 1) * (r.air ? 0.35 : 1);

/** How far over on its edge the ski is, 0 to 1. A small correction leaves it flat. */
const edgeAt = (steer: number): number => clamp((Math.abs(steer) - 0.38) / 0.62, 0, 1);
/** How hard that edge bites. It digs in while the turn is held (`carveHold`), and starts again in the next one. */
const bite = (r: Rider): number => (r.air ? 0 : edgeAt(r.steer) * r.carveHold);

export function stepRider(g: Game, dt: number): void {
  const r = g.rider;
  // speed: a gentle creep over the run, engine upgrades, turbo, TRICKY MODE
  const creep = Math.min(CREEP, g.run.t * CREEP_RATE);
  const target = (CRUISE + creep) * (1 + engineLevel(r) * 0.08) * (r.boostT > 0 ? 1.45 : 1)
    * (r.wipeT > 0 ? 0.3 : 1) * (g.run.trickyT > 0 ? 1.1 : 1);
  // it runs out of a boost slowly, and picks up a little quicker than that
  r.spd = follow(r.spd, target, r.wipeT > 0 ? 1.8 : r.spd > target ? 1.18 : 2.1, dt);

  let steer = r.wipeT > 0 ? 0 : clamp(g.in.steer, -1, 1);
  if (r.drowsy > 0) {
    // slimed: the ski wanders and your hands are slow, but you can still fight it
    r.drowsy -= dt;
    steer = clamp(steer * 0.62 + Math.sin(g.t * 2.6) * 0.42 + Math.sin(g.t * 1.73 + 1.1) * 0.2, -1, 1);
    if (r.drowsy <= 0) { r.drowsy = 0; banner(g, 'HEAD CLEAR', CY, 1.3, 'BACK IN CONTROL'); }
  }
  r.steer = steer;
  const riding = !r.air && r.wipeT <= 0, edge = riding ? edgeAt(steer) : 0;
  // each side digs in by itself: a turn the other way starts light again
  r.carveHold = edge > 0 && r.bank * steer >= 0 ? Math.min(1, r.carveHold + dt * 3.3) : 0;
  const dug = bite(r);
  r.h += steer * turnRate(r) * dt;
  r.bank = follow(r.bank, steer, 12, dt);
  r.hang = follow(r.hang, dug * Math.sign(steer), 9, dt);
  r.spd *= Math.exp(-dt * edge * edge * (0.12 + dug * 0.12));

  // the keel stops it sliding sideways sooner than the engine gets it going the new way; in the air it holds its line
  const fx = Math.sin(r.h), fy = -Math.cos(r.h), rx = Math.cos(r.h), ry = Math.sin(r.h);
  const along = follow(r.velx * fx + r.vely * fy, r.spd, riding ? 6.5 : 4.4, dt);
  const slip = follow(r.velx * rx + r.vely * ry, 0, riding ? 8.5 + 2 * dug : r.air ? 1.8 : 4.4, dt);
  r.velx = along * fx + slip * rx;
  r.vely = along * fy + slip * ry;
  r.wx += r.velx * dt; r.wy += r.vely * dt;
  r.dist += r.spd * dt;
  g.run.score += r.spd * dt * 0.05;

  const wet = !r.air && !r.ramp && r.wipeT <= 0;
  if (wet) hullSpray(g, dt, steer); else g.sprayCarry = 0;
  if (r.chop > 0) r.chop = Math.max(0, r.chop - dt * 26);
  stepWake(g, dt, wet);
  if (r.air) fly(g, dt); else r.airPeak = 0;
  stepTricks(g, dt);
  tickGhosts(g, dt);

  const c = g.crng;
  if (r.boostT > 0 && c.chance(dt * 40)) {
    part(g, r.wx - fx * 12 + c.rnd(-3, 3), r.wy - fy * 12 + c.rnd(-3, 3), -fx * c.rnd(40, 80), -fy * c.rnd(40, 80), 2, 10, 40,
      c.rnd(0.15, 0.35), c.chance(0.5) ? OR : MG, 2);
  }
  if (g.run.trickyT > 0 && c.chance(dt * 34)) {
    part(g, r.wx - fx * 10 + c.rnd(-6, 6), r.wy - fy * 10 + c.rnd(-6, 6), 0, 0, 2, 20, 30, 0.5, c.pick([CY, MG, YL, AG]), 2);
  }
}

/** A fan of water off one side of the hull: -1 for the left, 1 for the right. */
function railSpray(g: Game, side: 1 | -1, load: number, drops: number): void {
  const r = g.rider, c = g.crng, fx = Math.sin(r.h), fy = -Math.cos(r.h);
  for (let i = 0; i < drops; i++) {
    // it leaves with some of the ski's own speed, so it spreads out beside the hull and not in a line behind it
    const across = side * c.rnd(7, 12), back = c.rnd(-2, 14), fan = side * (60 + load * 190) * c.rnd(0.3, 1), on = r.spd * c.rnd(0.3, 0.8);
    part(g, r.wx - fy * across - fx * back, r.wy + fx * across - fy * back, fx * on - fy * fan, fy * on + fx * fan,
      0, c.rnd(20, 50) + 45 * load, 290, c.rnd(0.25, 0.55), c.chance(0.7) ? FW : CY, c.chance(0.35) ? 2 : 1);
  }
}

export function hullSpray(g: Game, dt: number, steer: number): void {
  const r = g.rider, c = g.crng, fx = Math.sin(r.h), fy = -Math.cos(r.h);
  // the hull slaps over the chop
  r.chopT -= dt * (0.55 + r.spd / 250);
  if (r.chopT <= 0) {
    r.chopT = c.rnd(0.55, 1);
    r.chop = c.rnd(3, 5.5) * Math.min(1, r.spd / 200);
    if (r.spd > 130) spray(g, r.wx + fx * 9, r.wy + fy * 9, 3, FW, 45, true);
  }
  // on its edge it throws a sheet off the outside of the turn
  const edge = edgeAt(steer), load = edge * clamp(r.spd / CRUISE, 0.45, 1);
  if (!edge) { g.sprayCarry = 0; return; }
  g.sprayCarry += dt * load * (26 + 74 * edge);
  const drops = Math.floor(g.sprayCarry);
  g.sprayCarry -= drops;
  railSpray(g, steer > 0 ? -1 : 1, load, drops);
  g.carveHiss -= dt;
  if (edge > 0.55 && g.carveHiss <= 0) { g.carveHiss = 0.18; noise(g, 0.14, 0.025 + load * 0.04, 1600, 700); }
}

/** Wake points are dropped by time, not per frame, so the wake is as long at 120 Hz as at 60. */
const WAKE_GAP = 1 / 60, WAKE_MAX = 46;
export function stepWake(g: Game, dt: number, riding: boolean): void {
  const wake = g.fx.wake, r = g.rider;
  g.wakeT -= dt;
  if (riding) {
    if (g.wakeT <= 0) {
      g.wakeT = Math.max(0, g.wakeT + WAKE_GAP);
      wake.push({ wx: r.wx, wy: r.wy, rx: Math.cos(r.h), ry: Math.sin(r.h), a: 1, turn: r.bank * edgeAt(r.bank) });
      if (wake.length > WAKE_MAX) wake.shift();
    }
  } else if (wake.length && g.wakeT <= 0) { g.wakeT = 1 / 8; wake.shift(); }
  for (const w of wake) w.a -= dt * 0.55;
}

function fly(g: Game, dt: number): void {
  soar(g, dt);
  if (g.rider.hgt <= 0) land(g);
}
/** Up and down again. What happens when it meets the water is up to whoever asked. */
export function soar(g: Game, dt: number): void {
  const r = g.rider, c = g.crng;
  r.airT += dt;
  r.vh -= GRAVITY * dt;
  r.hgt += r.vh * dt;
  r.airPeak = Math.max(r.airPeak, r.hgt);
  hangTime(g);
  if (r.airT < 0.35 && c.chance(dt * 55)) {
    part(g, r.wx + c.rnd(-6, 6), r.wy + c.rnd(-6, 6), c.rnd(-14, 14), c.rnd(-14, 14), r.hgt * c.rnd(0.4, 0.9), -30, 150, c.rnd(0.25, 0.5), FW, 1);
  }
  const ghosts = g.fx.ghosts, last = ghosts[ghosts.length - 1];
  if ((r.trick || Math.abs(r.spin) > 0.1 || Math.abs(r.pitch) > 0.1) && ghosts.length < 7 && (!last || g.t - last.tt > 0.055)) {
    ghosts.push({ wx: r.wx, wy: r.wy, hgt: r.hgt, spin: r.spin, pitch: r.pitch, roll: r.roll, pose: r.trick ? TRICKS[r.trick.type].pose : null, life: 0.3, tt: g.t });
  }
}
export function tickGhosts(g: Game, dt: number): void {
  const ghosts = g.fx.ghosts;
  for (let i = ghosts.length - 1; i >= 0; i--) { ghosts[i]!.life -= dt; if (ghosts[i]!.life <= 0) ghosts.splice(i, 1); }
}

/** The score on screen runs after the real one, with a bump when a lot lands at once. */
export function tickScore(g: Game, dt: number): void {
  const run = g.run, gap = run.score - run.scoreShown;
  run.scorePop = down(run.scorePop, dt);
  if (gap >= 400 && run.scorePop <= 0) run.scorePop = 0.14;
  run.scoreShown = gap < 1 ? run.score : lerp(run.scoreShown, run.score, Math.min(1, dt * 9));
}
