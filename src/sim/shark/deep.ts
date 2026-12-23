import { CY } from '../../core/palette';
import { clamp, fmt, lerp } from '../../core/math';
import { banner, noise, plume, sfx, shake, shockwave, splashCrown } from '../fx';
import { landAhead } from '../land';
import { curLevel } from '../progress';
import { fleck, inView } from './common';
import { startAttack } from './hunt';
import { startRampage, stepRampage } from './rampage';
import type { Game, SharkCameo, SharkIdle } from '../types';

/* Between hunts: it goes about its day, and the clock runs down to feeding time. */

const QUOTA_STEP = 15, FED_BONUS = 2500;
/** Seconds before feeding time that the water starts to close in on somebody who is short of rings. */
const DREAD_TIME = 30;

export function stepDeep(g: Game, dt: number): void {
  const K = g.shark;
  if (K.rampage) stepRampage(g, K.rampage, dt);
  else if (K.cameo) stepCameo(g, K.cameo, dt);
  else if (K.amb) stepIdle(g, K.amb, dt);
  else plan(g, dt);
  buildUp(g, dt);
  if (g.run.cycleT <= 0) feedingTime(g);
}

function feedingTime(g: Game): void {
  const run = g.run, { wx, wy } = g.rider;
  if (run.rings < run.quota) { startAttack(g, 'FEEDING TIME', 'SHARK ON YOUR SIX!'); return; }
  run.score += FED_BONUS;
  run.fedBanks++; run.cycle++;
  run.quota += QUOTA_STEP;
  run.rings = 0; run.meterFull = false;
  run.cycleT = curLevel(g).cycle;
  g.shark.warned = false;
  banner(g, 'THE DEEP IS FED', CY, 2, '+' + fmt(FED_BONUS) + '  NEXT QUOTA ' + run.quota);
  sfx(g, 'fed');
  shockwave(g, wx, wy, 8, 70, 0.7, CY);
}

/* ---------- the build-up ---------- */

/**
 * How close the danger is: climbs from 0 to 1 over the last 30 seconds before feeding time, stays at 1
 * while it hunts, and is 0 the moment the quota is met.
 */
export function dread(g: Game): number {
  if (g.mode === 'title' || g.mode === 'over') return 0;
  if (g.shark.st !== 'deep') return 1;
  return g.run.rings >= g.run.quota ? 0 : clamp(1 - g.run.cycleT / DREAD_TIME, 0, 1);
}

function buildUp(g: Game, dt: number): void {
  const K = g.shark, u = dread(g);
  if (u <= 0) return;
  if (!K.warned) {
    K.warned = true;
    K.finT = g.rng.rnd(2, 4); K.beatT = 0;
    banner(g, 'THE WATER FEELS COLD...', '#7ab8d8', 2.2, 'FEED THE METER OR ELSE');
    sfx(g, 'warn');
  }
  K.beatT -= dt;
  if (K.beatT <= 0) {
    K.beatT = lerp(1.15, 0.45, u);
    sfx(g, 'heartbeat', lerp(0.25, 1, u));
  }
  K.finT -= dt;
  if (K.finT <= 0) K.finT = showFin(g, u) ? g.rng.rnd(5, 6) : 1;
}
/** A fin off your bow, on a line you are about to pass: closer every time. */
function showFin(g: Game, u: number): boolean {
  const K = g.shark, r = g.rider, c = g.rng;
  if (K.amb || K.cameo || K.rampage) return false;
  const at = r.h + c.sign() * c.rnd(0.3, 0.5), d = lerp(320, 170, u);
  const wx = r.wx + Math.sin(at) * d, wy = r.wy - Math.cos(at) * d;
  if (landAhead(g, wx, wy, 0)) return false;
  K.amb = { kind: 'cruise', t: 0, dur: 3.6, ang: r.h + c.rnd(-0.3, 0.3), wx, wy, up: 0 };
  if (g.crng.chance(0.5)) sfx(g, 'growl');
  return true;
}

/* ---------- its day ---------- */

function plan(g: Game, dt: number): void {
  const K = g.shark, r = g.rng;
  K.ambCd -= dt;
  if (K.ambCd <= 0) {
    K.ambCd = r.rnd(11, 22);
    const a = r.angle(), d = r.rnd(150, 300), roll = r.next();
    const kind = roll < 0.42 ? 'cruise' : roll < 0.82 ? 'tail' : 'spy';
    K.amb = {
      kind, t: 0, dur: kind === 'cruise' ? 3.6 : 1.5, ang: r.angle(), up: 0,
      wx: g.rider.wx + Math.sin(a) * d, wy: g.rider.wy - Math.cos(a) * d,
    };
    if (g.crng.chance(0.4)) sfx(g, 'growl');
  }
  K.cameoCd -= dt;
  if (K.cameoCd > 0) return;
  K.cameoCd = r.rnd(30, 55);
  if (g.run.cycleT <= 40) return;
  if (r.chance(0.78)) { startRampage(g); return; }
  K.cameo = { t: 0, dur: 5, side: r.sign() };
  stepCameo(g, K.cameo, 0);
  noise(g, 0.4, 0.1, 220, 90);
}

/** A fin keeps you company, drifting from behind your shoulder to ahead of it. */
function stepCameo(g: Game, m: SharkCameo, dt: number): void {
  const K = g.shark, r = g.rider, sin = Math.sin(r.h), cos = Math.cos(r.h);
  m.t += dt;
  const along = (m.t - m.dur / 2) * 55;
  K.cwx = r.wx + cos * m.side * 145 + sin * along;
  K.cwy = r.wy + sin * m.side * 145 - cos * along;
  if (m.t < m.dur) return;
  splashCrown(g, K.cwx, K.cwy, 8, 70);
  K.cameo = null;
}

function stepIdle(g: Game, A: SharkIdle, dt: number): void {
  const c = g.crng, before = A.t / A.dur;
  A.t += dt;
  const p = clamp(A.t / A.dur, 0, 1);
  const passed = (at: number): boolean => before <= at && p > at;
  if (A.kind === 'cruise') {
    A.wx += Math.sin(A.ang) * 74 * dt;
    A.wy -= Math.cos(A.ang) * 74 * dt;
    A.up = Math.sin(clamp(p * 1.08, 0, 1) * Math.PI);
    if (c.chance(dt * 15 * A.up)) fleck(g, A.wx, A.wy, 4, 14, 0, 16, 16, 100, 0.3);
  } else if (A.kind === 'tail') {
    A.up = Math.sin(clamp(p * 1.5, 0, 1) * Math.PI);
    if (passed(0.62)) {
      splashCrown(g, A.wx, A.wy, 22, 120);
      plume(g, A.wx, A.wy, 18);
      if (inView(g, A.wx, A.wy)) { noise(g, 0.4, 0.24, 900, 150); shake(g, 2); }
    }
  } else {
    A.up = Math.sin(p * Math.PI);
    if (A.up > 0.2 && c.chance(dt * 15)) fleck(g, A.wx, A.wy, 6, 18, A.up * 18, -12, -12, 120, 0.35);
    if (passed(0.85)) splashCrown(g, A.wx, A.wy, 16, 95);
  }
  if (A.t >= A.dur) g.shark.amb = null;
}
