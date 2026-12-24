import { CY, FW, YL } from '../core/palette';
import { bearingOf, clamp, follow, wrapPi } from '../core/math';
import { Rng } from '../core/rng';
import { level } from '../core/levels';
import { DEEP_R, WORLD_R, buildBay } from './bay';
import { banner, buzz, sfx, spray, tickFx, tickParts, tickTimers } from './fx';
import { avoidLand } from './land';
import { newRider, stepRider, stepWake, tickRider, tickScore } from './rider';
import { stepProps } from './props';
import { stepTitleTraffic, stepTraffic } from './traffic';
import { seedRails } from './rails';
import { stepRings } from './rings';
import { newNpc, stepNpcs, stepTitleNpcs } from './npc';
import { stepCops, stepWires } from './law';
import { stepBombs, stepRaider } from './raider';
import { stepHearts, stepPink } from './pink';
import { stepLoot } from './loot';
import { seedBarras, seedBeach, seedGators, stepTitleWild, stepWild } from './wild';
import { newShark, startAttack, stepShark } from './shark';
import { resultCount, resultsIn, stepZoneLook } from './progress';
import type { Fx, Game, Run } from './types';

/** The sim is tuned and tested at this step; app/main.ts never takes a bigger one. */
export const STEP = 1 / 120;

export interface GameOptions { seed?: number; hi?: number; bestT?: number; runId?: number }

export function createGame(opts: GameOptions = {}): Game {
  const seed = opts.seed ?? 1;
  const rng = new Rng(seed), crng = new Rng(seed ^ 0x5bd1e995);
  const g: Game = {
    mode: 'title', t: 0, runId: opts.runId ?? 1, rng, crng, in: { steer: 0, hold: false },
    rider: newRider(), run: newRun(opts), bay: buildBay(rng), fx: newFx(),
    shark: newShark(rng), feast: null, debris: [], deathJaw: null,
    npcs: [], beach: [], gators: [], barras: [], cops: [], wires: [], sirenT: 0,
    raider: null, raiderCd: rng.rnd(22, 40), bombs: [], pink: null, pinkCd: rng.rnd(10, 20), hearts: [],
    crateCd: rng.rnd(38, 62), loot: null, sac: null, comp: null,
    gulls: [], gullCd: 6, flock: null, flockCd: rng.rnd(8, 16), leap: null, leapCd: rng.rnd(14, 24),
    boltT: 0, carveHiss: 0, wakeT: 0, timers: [], cues: [], over: { why: '', t: 0 }, pause: { t: 0, resume: 0 },
  };
  for (let i = 0; i < 4; i++) g.npcs.push(newNpc(rng, i));
  const first = level(0);
  seedGators(g, first.gators);
  seedBarras(g, first.barras);
  seedBeach(g);
  seedRails(g);
  return g;
}

function newRun(o: GameOptions): Run {
  return {
    t: 0, score: 0, scoreShown: 0, scorePop: 0, rings: 0, ringsTotal: 0, quota: 50, ringPulse: 0, meterFull: false,
    ringStreak: 0, ringStreakT: 0, cycleT: 120, cycle: 1, fedBanks: 0, laps: 0, cpIdx: 0, cpNag: 26,
    combo: 0, streak: 0, trickyT: 0, bestTrick: 0, bestTrickName: '', tdChain: 0, tdChainT: 0,
    heat: 0, stars: 0, tickets: 0, emergCd: 0, deepWarnCd: 0,
    hint: { steer: 3.5, trick: 0, ring: 0, cp: 0 }, hi: o.hi ?? 0, bestT: o.bestT ?? 0, newHi: false,
  };
}
function newFx(): Fx {
  const lv = level(0), tint = { col: lv.tint, amt: lv.tint ? lv.amt : 0 };
  return {
    parts: [], pops: [], shocks: [], plumes: [], ghosts: [], wake: [], banner: null, bannerNext: null, zoneCard: null,
    shake: 0, flash: 0, flashCol: FW, slow: 0, tintFrom: tint, tintTo: tint, tintP: 1, tintLevel: 0, weather: lv.fx, weatherMix: 1,
  };
}

/** Drops the flag: a fresh bay, already moving. */
export function startRun(opts: GameOptions): Game {
  const g = createGame(opts);
  g.mode = 'play';
  g.rider.spd = 120;
  g.run.hint.cp = 6;
  banner(g, 'RIDE!', CY, 1.1);
  g.cues.push({ k: 'song' });
  return g;
}

/* ---------- pausing ---------- */

/** Three quick beats before the ride goes on, so nobody restarts at full speed under a thumb that just landed. */
const RESUME_BEATS = 3;
export const RESUME_BEAT = 0.3;
export function pauseGame(g: Game): void {
  if (g.mode !== 'play') return;
  g.mode = 'pause';
  g.pause = { t: 0, resume: 0 };
}
export function resumeGame(g: Game): void {
  if (g.mode !== 'pause' || g.pause.resume > 0) return;
  g.pause.resume = RESUME_BEATS * RESUME_BEAT;
  sfx(g, 'close');
}
function stepPause(g: Game, dt: number): void {
  g.pause.t += dt;
  g.fx.flash = Math.max(0, g.fx.flash - dt * 4);
  if (g.pause.resume <= 0) return;
  const beat = Math.ceil(g.pause.resume / RESUME_BEAT);
  g.pause.resume -= dt;
  if (g.pause.resume <= 0) { g.pause.resume = 0; g.mode = 'play'; sfx(g, 'trickDone'); }
  else if (Math.ceil(g.pause.resume / RESUME_BEAT) !== beat) sfx(g, 'close');
}

/* ---------- the clock ---------- */

/**
 * Moves the game on by `real` seconds of wall time, in steps no longer than STEP.
 * Slow motion stretches game time but runs out in real time. Behind the pause screen it waits.
 */
export function advance(g: Game, real: number): void {
  const n = Math.max(1, Math.ceil(real / STEP - 1e-6)), dt = real / n;
  for (let i = 0; i < n; i++) {
    const slow = g.fx.slow > 0 && g.mode !== 'pause';
    if (slow) g.fx.slow = Math.max(0, g.fx.slow - dt);
    step(g, slow ? dt * 0.3 : dt);
  }
}

export function step(g: Game, dt: number): void {
  g.t += dt;
  switch (g.mode) {
    case 'title': stepTitle(g, dt); break;
    case 'play': stepPlay(g, dt); break;
    case 'pause': stepPause(g, dt); break;
    case 'over': stepOver(g, dt); break;
  }
}

function stepPlay(g: Game, dt: number): void {
  const run = g.run;
  run.t += dt;
  tickRider(g, dt);
  if (run.trickyT > 0) run.trickyT = Math.max(0, run.trickyT - dt);
  if (run.emergCd > 0) run.emergCd -= dt;
  if (run.deepWarnCd > 0) run.deepWarnCd -= dt;
  if (run.tdChainT > 0) { run.tdChainT -= dt; if (run.tdChainT <= 0) run.tdChain = 0; }
  if (run.ringStreakT > 0) { run.ringStreakT -= dt; if (run.ringStreakT <= 0) run.ringStreak = 0; }
  if (run.ringPulse > 0) run.ringPulse = Math.max(0, run.ringPulse - dt * 6);
  if (g.shark.st !== 'eat') run.cycleT -= dt;
  tickTimers(g, dt);
  stepZoneLook(g, dt);
  tickScore(g, dt);
  tickHints(g, dt);

  stepRider(g, dt);
  stepRings(g, dt);
  stepTraffic(g, dt);
  stepProps(g, dt);
  stepNpcs(g, dt);
  stepLoot(g, dt);
  stepCops(g, dt);
  stepWires(g, dt);
  stepRaider(g, dt);
  stepPink(g, dt);
  stepHearts(g, dt);
  stepBombs(g, dt);
  stepWild(g, dt);
  openDeep(g);

  tickParts(g, dt);
  tickFx(g, dt);
  stepShark(g, dt);
}

/** Explains the flags once, then nudges until the first one is taken. */
function tickHints(g: Game, dt: number): void {
  const run = g.run, h = run.hint;
  const cpDue = h.cp > 0 && h.cp - dt <= 0;
  for (const k of Object.keys(h) as (keyof typeof h)[]) if (h[k] > 0) h[k] = Math.max(0, h[k] - dt);
  if (cpDue) banner(g, 'RIDE THROUGH THE FLAGS', YL, 2.4, 'FOLLOW THE BLUE ARROW - 8 FLAGS = A LAP');
  if (run.laps === 0 && run.cpIdx === 0) {
    run.cpNag -= dt;
    if (run.cpNag <= 0) {
      run.cpNag = 26;
      if (run.t > 12) banner(g, 'FIND THE CHECKERED FLAG', YL, 2, 'FOLLOW THE ARROW');
    }
  }
}

/** Beyond the bay the shark owns the water. */
function openDeep(g: Game): void {
  const out = Math.hypot(g.rider.wx, g.rider.wy);
  if (out > WORLD_R + 50 && g.run.deepWarnCd <= 0) {
    g.run.deepWarnCd = 12;
    banner(g, 'THE OPEN DEEP', '#7ab8d8', 2, 'NOTHING OUT HERE BUT TEETH');
    sfx(g, 'warn');
  }
  if (out > DEEP_R && g.shark.st === 'deep') startAttack(g, 'SOMETHING RISES', 'GET BACK TO THE BAY!');
}

/** The title is a real cruise around the real bay. */
function stepTitle(g: Game, dt: number): void {
  const r = g.rider;
  r.spd = 46;
  const farOut = Math.hypot(r.wx, r.wy) > 1400;
  const want = farOut ? bearingOf(-r.wx, -r.wy) : r.h + Math.sin(g.t * 0.17) * 0.5;
  const before = r.h;
  r.h += clamp(wrapPi(want - r.h), -0.5 * dt, 0.5 * dt);
  avoidLand(g, r, dt, 1.7, 190);
  r.bank = follow(r.bank, clamp(((r.h - before) / Math.max(dt, 0.001)) * 0.9, -1, 1), 3, dt);
  r.velx = Math.sin(r.h) * r.spd; r.vely = -Math.cos(r.h) * r.spd;
  r.wx += r.velx * dt; r.wy += r.vely * dt; r.dist += r.spd * dt;
  stepWake(g, dt, true);
  if (g.crng.chance(dt * 14)) spray(g, r.wx + g.crng.rnd(-5, 5), r.wy + Math.cos(r.h) * 8 + g.crng.rnd(-3, 3), 1, FW, 34, true);
  stepTitleTraffic(g, dt);
  stepTitleNpcs(g, dt);
  stepTitleWild(g, dt);
  tickParts(g, dt);
  tickFx(g, dt);
}

/** After the bite the water settles behind the results. */
function stepOver(g: Game, dt: number): void {
  const r = g.rider, before = resultsIn(g);
  g.over.t += dt;
  if (resultsIn(g) > before) {
    sfx(g, 'close');
    if (g.run.newHi && resultsIn(g) === resultCount(g.run)) { sfx(g, 'reward'); buzz(g, [20, 40, 20, 40, 60]); }
  }
  if (r.wipeT > 0) r.wipeT = Math.max(0, r.wipeT - dt);
  const drag = 1 - Math.min(1, dt * 0.9);
  r.velx *= drag; r.vely *= drag;
  r.wx += r.velx * dt; r.wy += r.vely * dt;
  tickParts(g, dt);
  tickFx(g, dt);
  for (const w of g.fx.wake) w.a -= dt * 0.55;
}
