import { CY } from '../../core/palette';
import { clamp, fmt, follow, lerp } from '../../core/math';
import { banner, buzz, later, noise, plume, sfx, shake, shockwave, splashCrown } from '../fx';
import { afloat, clearWay } from '../land';
import { curLevel } from '../progress';
import { fleck, inView } from './common';
import { startAttack } from './hunt';
import { planProwl, stepProwl } from './prowl';
import { somebodyAhead, startRampage, stepRampage } from './rampage';
import type { Game, SharkCameo, SharkIdle } from '../types';

/* Between hunts: it goes about its day, and the clock runs down to feeding time. */

const QUOTA_STEP = 15, FED_BONUS = 2500;
/** Seconds before feeding time that the water starts to close in on somebody who is short of rings. */
const DREAD_TIME = 30;

export function stepDeep(g: Game, dt: number): void {
  const K = g.shark;
  if (K.rampage) stepRampage(g, K.rampage, dt);
  else if (K.prowl) stepProwl(g, K.prowl, dt);
  else if (K.cameo) stepCameo(g, K.cameo, dt);
  else if (K.amb) stepIdle(g, K.amb, dt);
  else plan(g, dt);
  if (K.rampage || K.prowl || K.cameo || K.amb) {
    K.ambCd = Math.max(K.ambCd, QUIET); K.prowlCd = Math.max(K.prowlCd, QUIET);
    // unless it is on a spree: then the next one is already in its mouth
    if (!K.spree) K.cameoCd = Math.max(K.cameoCd, QUIET);
  }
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

/** How near the teeth are, 0 to 1: at most a quarter before feeding time, half while it prowls, and everything as the jaws open. */
export function pressure(g: Game): number {
  const K = g.shark, u = dread(g), read = K.read;
  if (K.st === 'deep') return Math.max(0.25 * u, K.prowl ? 0.5 : 0);
  if (u <= 0 || K.stun > 0) return 0;
  // worse than seeing it
  if (K.lost > 0) return 0.12;
  if (K.st === 'breach' || K.st === 'eat' || K.ambush) return 1;
  const near = 0.32 + 0.68 * clamp(1 - K.dist / 250, 0, 1);
  return Math.max(near, K.st === 'charge' || K.st === 'lunge' ? 0.86 : read.pass !== null ? 0.68 : 0);
}

/** Two knocks you feel, and before the hunt you hear it too. It runs with the game, so a pause holds it. */
export function heartbeat(g: Game, dt: number): void {
  const K = g.shark, u = Math.max(dread(g), K.prowl ? 0.75 : 0), near = pressure(g);
  if (near <= 0 || K.st === 'eat') { K.beatT = 0; return; }
  K.beatT -= dt;
  if (K.beatT > 0) return;
  buzz(g, 8 + 28 * near);
  later(g, 0.14 - 0.045 * near, (h) => buzz(h, 4 + 10 * near));
  if (K.st === 'deep' || K.lost > 0) { K.beatT = lerp(1.15, 0.45, u); sfx(g, 'heartbeat', lerp(0.25, 1, u)); }
  else K.beatT = 1.28 - 0.84 * near;
}

function buildUp(g: Game, dt: number): void {
  const K = g.shark, u = dread(g);
  if (u <= 0) return;
  if (!K.warned) {
    K.warned = true;
    K.finT = g.rng.rnd(2, 4);
    banner(g, 'THE WATER FEELS COLD...', '#7ab8d8', 2.2, 'FEED THE METER OR ELSE');
    sfx(g, 'warn');
  }
  K.finT -= dt;
  if (K.finT <= 0) K.finT = showFin(g, u) ? g.rng.rnd(5, 6) : 1;
}
/**
 * A fin off your bow, on the side you are leaning to, closer every time. It keeps pace with you for a while and then cuts
 * across. Turn away and you leave it behind.
 */
function showFin(g: Game, u: number): boolean {
  const K = g.shark, r = g.rider, c = g.rng;
  if (K.amb || K.cameo || K.rampage || K.prowl) return false;
  const side = Math.abs(r.steer) > 0.25 ? Math.sign(r.steer) : c.sign(), off = side * lerp(95, 55, u), ahead = lerp(260, 150, u);
  const sin = Math.sin(r.h), cos = Math.cos(r.h), wx = r.wx + sin * ahead + cos * off, wy = r.wy - cos * ahead + sin * off;
  if (!afloat(g, wx, wy, ROOM)) return false;
  K.amb = {
    kind: 'cruise', t: 0, dur: 3.6, ang: r.h - (side * Math.PI) / 2 + c.rnd(-0.25, 0.25), wx, wy, up: 0,
    stalk: { vx: r.velx * 0.65, vy: r.vely * 0.65 },
  };
  if (g.crng.chance(0.5)) sfx(g, 'growl');
  return true;
}

/* ---------- its day ---------- */

/** Looks round this many times for somebody to eat. After that a rival comes along, poor man. */
const PATIENCE = 4;
/** Water it needs on every side of it to be seen in: it is a big animal, and its picture is bigger than the spot it is at. */
const ROOM = 45;
/** It does one thing, and then the bay is quiet for a while. That quiet is what makes the next one count. */
const QUIET = 7;
/** Seconds each sight lasts. */
const IDLES = { cruise: 3.6, tail: 1.5, spy: 2.4, leap: 1.4, chomp: 2.2 } as const;
/** And how far it gets in that time. */
const WAY = { cruise: 270, tail: 0, spy: 0, leap: 60, chomp: 0 } as const;
function plan(g: Game, dt: number): void {
  const K = g.shark, r = g.rng;
  planProwl(g, dt);
  if (K.prowl) return;
  K.ambCd -= dt;
  if (K.ambCd <= 0) {
    K.ambCd = r.rnd(20, 36);
    // mostly where you are looking
    const a = g.rider.h + (r.angle() - Math.PI) * 0.35, near = r.rnd(150, 300), roll = r.next();
    const kind = roll < 0.3 ? 'cruise' : roll < 0.48 ? 'tail' : roll < 0.64 ? 'spy' : roll < 0.84 ? 'leap' : 'chomp';
    // the ones that take their time start further off
    const d = near + (kind === 'spy' || kind === 'chomp' ? 70 : 0);
    const at = { wx: g.rider.wx + Math.sin(a) * d, wy: g.rider.wy - Math.cos(a) * d }, ang = r.angle(), way = WAY[kind];
    // there is an island in the way: it will find another place in a moment
    if (!clearWay(g, at, { wx: at.wx + Math.sin(ang) * way, wy: at.wy - Math.cos(ang) * way }, ROOM)) { K.ambCd = 1; return; }
    K.amb = { kind, t: 0, dur: IDLES[kind], ang, up: 0, ...at };
    if (g.crng.chance(0.4)) sfx(g, 'growl');
    return;
  }
  K.cameoCd -= dt;
  if (K.cameoCd > 0) return;
  // it kills where you can see it. If nobody is there it looks again in a moment, or keeps you company
  K.cameoCd = 1.2;
  if (g.run.cycleT <= 34) return;
  if (startRampage(g)) { K.hungry = 0; return; }
  if (++K.hungry >= PATIENCE) { K.hungry = 0; somebodyAhead(g); }
  if (r.chance(0.9)) return;
  K.cameoCd = r.rnd(26, 42);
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
  if (!afloat(g, K.cwx, K.cwy, 20)) { K.cameo = null; return; }
  if (m.t < m.dur) return;
  splashCrown(g, K.cwx, K.cwy, 8, 70);
  K.cameo = null;
}

function stepIdle(g: Game, A: SharkIdle, dt: number): void {
  const c = g.crng, before = A.t / A.dur;
  A.t += dt;
  const p = clamp(A.t / A.dur, 0, 1);
  const passed = (at: number): boolean => before <= at && p > at;
  if (A.stalk) {
    const w = A.stalk, r = g.rider;
    if (p < 0.5) { w.vx = follow(w.vx, r.velx, 2, dt); w.vy = follow(w.vy, r.vely, 2, dt); }
    A.wx += w.vx * dt; A.wy += w.vy * dt;
    if (dread(g) <= 0 || !afloat(g, A.wx, A.wy, ROOM)) { g.shark.amb = null; return; }
  }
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
  } else if (A.kind === 'leap') {
    A.up = Math.sin(clamp(p / 0.86, 0, 1) * Math.PI);
    if (passed(0.03)) splashCrown(g, A.wx, A.wy, 16, 110);
    if (passed(0.86)) {
      splashCrown(g, A.wx, A.wy, 34, 150);
      plume(g, A.wx, A.wy, 26);
      if (inView(g, A.wx, A.wy)) { noise(g, 0.5, 0.3, 700, 90); shake(g, 4); }
    }
  } else {
    A.up = Math.sin(p * Math.PI);
    if (A.kind === 'chomp' && (passed(0.3) || passed(0.48) || passed(0.66)) && inView(g, A.wx, A.wy)) sfx(g, 'snap');
    if (A.up > 0.2 && c.chance(dt * 15)) fleck(g, A.wx, A.wy, 6, 18, A.up * 18, -12, -12, 120, 0.35);
    if (passed(0.85)) splashCrown(g, A.wx, A.wy, 16, 95);
  }
  if (A.t >= A.dur) g.shark.amb = null;
}
