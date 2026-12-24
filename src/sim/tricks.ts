import { AG, CY, FW, MG, YL } from '../core/palette';
import { TAU, clamp } from '../core/math';
import { part, pop, sfx, tone } from './fx';
import { rideLeft } from './grind';
import type { ActiveTrick, Game, Pose, TrickId } from './types';

export const GRAVITY = 330;

interface TrickDef {
  name: string; base: number; dur: number; pose: Pose;
  /** Sets the rider's rotation for progress p (0..1). `bow` rises and falls once over the trick. */
  move: (r: Game['rider'], p: number, bow: number, reps: number) => void;
}

/** Same flick, same family of trick: these are grouped by which axes they turn. */
export const TRICKS: Record<TrickId, TrickDef> = {
  spinL: { name: '360', base: 500, dur: 0.42, pose: 'tuck', move: (r, p, _b, n) => { r.spin = -p * TAU * n; } },
  spinR: { name: '360', base: 500, dur: 0.42, pose: 'tuck', move: (r, p, _b, n) => { r.spin = p * TAU * n; } },
  back: { name: 'BACKFLIP', base: 800, dur: 0.55, pose: 'tuck', move: (r, p) => { r.pitch = -p * TAU; } },
  front: { name: 'FRONTFLIP', base: 800, dur: 0.52, pose: 'tuck', move: (r, p) => { r.pitch = p * TAU; } },
  superB: { name: 'FLYING FISH', base: 1900, dur: 0.78, pose: 'super', move: (r, p, b) => { r.pitch = -p * TAU; r.throwOut = b; } },
  superF: { name: 'PELICAN DIVE', base: 1900, dur: 0.74, pose: 'super', move: (r, p, b) => { r.pitch = p * TAU; r.throwOut = b; } },
  rollL: { name: 'BARREL ROLL', base: 1200, dur: 0.6, pose: 'oneh', move: (r, p) => { r.roll = -p * TAU; } },
  rollR: { name: 'BARREL ROLL', base: 1200, dur: 0.6, pose: 'oneh', move: (r, p) => { r.roll = p * TAU; } },
  oneH: { name: 'ONE-HANDER', base: 950, dur: 0.5, pose: 'oneh', move: (r, _p, b) => { r.spin = b * 0.55; } },
  // two axes at once is what makes a trick read as off-axis
  misty: { name: 'MISTY FLIP', base: 2200, dur: 0.82, pose: 'tuck', move: (r, p) => { r.pitch = -p * TAU; r.spin = p * TAU * 0.5; } },
  cork: { name: 'CORKSCREW', base: 2400, dur: 0.86, pose: 'super', move: (r, p, b) => { r.spin = -p * TAU; r.roll = p * TAU * 0.75; r.throwOut = b; } },
  table: { name: 'TABLETOP', base: 1500, dur: 0.66, pose: 'oneh', move: (r, _p, b) => { r.roll = b * 1.85; r.spin = b * 0.3; } },
  nac: { name: 'NAC-NAC', base: 1700, dur: 0.7, pose: 'nac', move: (r, _p, b) => { r.spin = b * 1.3; r.pitch = b * 0.5; } },
  rodeo: { name: 'RODEO 540', base: 3200, dur: 1, pose: 'super', move: (r, p, b) => { r.pitch = -p * TAU; r.spin = p * TAU * 1.5; r.throwOut = b; } },
  dcork: { name: 'DOUBLE CORK', base: 3800, dur: 1.1, pose: 'super', move: (r, p, b) => { r.spin = -p * TAU * 2; r.roll = p * TAU; r.throwOut = b; } },
  stable: { name: 'MANTA RAY', base: 2600, dur: 0.86, pose: 'super', move: (r, _p, b) => { r.roll = b * 2.6; r.throwOut = b; } },
  nacro: { name: 'NAC ROTO', base: 2900, dur: 0.92, pose: 'nac', move: (r, p, b) => { r.spin = p * TAU; r.pitch = b * 0.85; } },
  // off the ski. `dur` is the shortest version: out, and straight back to the seat
  cancan: { name: 'CAN-CAN', base: 1100, dur: 0.5, pose: 'cancan', move: (r, _p, b) => { r.throwOut = b; r.spin = b * 0.16; } },
  heel: { name: 'HEEL CLICKER', base: 1300, dur: 0.5, pose: 'heel', move: (r, _p, b) => { r.throwOut = b; r.spin = b * -0.12; } },
  skydive: { name: 'SKY DIVE', base: 1600, dur: 0.56, pose: 'skydive', move: (r, _p, b) => { r.throwOut = b; } },
  nothing: { name: 'NOTHING', base: 2000, dur: 0.6, pose: 'nothing', move: (r, _p, b) => { r.throwOut = b; } },
};
const SPINS = [
  { name: '360', pts: 500 }, { name: '720 TORNADO', pts: 1400 }, { name: '1080 CYCLONE', pts: 2800 }, { name: '1440 MAELSTROM', pts: 4800 },
];
const isSpin = (t: TrickId): boolean => t === 'spinL' || t === 'spinR';

/** Swipe up and hold. They take turns, so a session shows you all four. */
const OFF_SKI: readonly TrickId[] = ['skydive', 'cancan', 'heel', 'nothing'];
const isOffSki = (t: TrickId): boolean => OFF_SKI.includes(t);
/** Points for each second spent off the ski, on top of the trick itself. */
const HANG_PAY = 1500;

/**
 * Turns a flick into a wish list, biggest trick first. queueTrick takes the first one
 * that fits in the air that is left, so a flick never causes a slam by itself.
 */
export function trickForSwipe(dx: number, dy: number, mag: number, held: boolean): TrickId[] {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  const hard = mag > 74;
  if (Math.min(ax, ay) / Math.max(ax, ay) > 0.55) {
    const ladder: TrickId[] = dy < 0
      ? dx > 0 ? ['rodeo', 'misty', 'back', 'spinR'] : ['dcork', 'cork', 'rollL', 'spinL']
      : dx > 0 ? ['stable', 'table', 'rollR', 'spinR'] : ['nacro', 'nac', 'oneH', 'spinL'];
    return hard ? ladder : ladder.slice(1);
  }
  if (ax > ay) {
    const spin: TrickId = dx > 0 ? 'spinR' : 'spinL';
    if (hard) return [dx > 0 ? 'rollR' : 'rollL', 'oneH', spin];
    return held ? ['oneH', spin] : [spin];
  }
  if (hard) return dy < 0 ? ['superB', 'back', 'oneH', 'spinR'] : ['superF', 'front', 'oneH', 'spinL'];
  if (held) return ['oneH', 'spinL'];
  return dy < 0 ? ['back', 'spinR'] : ['front', 'spinL'];
}

/** Seconds until the ski touches down. On a rail: the rest of the ride, and the jump off its end. */
function airLeft(g: Game): number {
  const r = g.rider, { vh, hgt } = r.grind ? { vh: r.grind.kick, hgt: r.grind.hgt } : r;
  return rideLeft(r) + (vh + Math.sqrt(Math.max(0, vh * vh + 2 * GRAVITY * hgt))) / GRAVITY;
}

/** Queues the first trick of the list that fits. Returns what was picked, if anything. */
export function queueTrick(g: Game, wish: TrickId | readonly TrickId[]): TrickId | null {
  const r = g.rider;
  // a flick on the way up a ramp counts, and waits for the lip
  if (!(r.air || r.ramp) || r.wipeT > 0 || g.shark.st === 'eat') return null;
  let room = airLeft(g);
  if (r.trick) room -= Math.max(0, r.trick.dur - r.trick.t);
  for (const q of r.trickQ) room -= TRICKS[q].dur;
  const list = typeof wish === 'string' ? [wish] : wish;
  const type = list.find((t) => TRICKS[t].dur <= room);
  if (!type) return null;
  r.trickQ.push(type);
  sfx(g, 'trick');
  return type;
}
/** The swipe-up-and-hold family: the next one in turn, or the first after it that fits. */
export function queueOffSki(g: Game): TrickId | null {
  const n = g.rider.offSki;
  const got = queueTrick(g, OFF_SKI.map((_, i) => OFF_SKI[(n + i) % OFF_SKI.length]!));
  if (got) g.rider.offSki = (OFF_SKI.indexOf(got) + 1) % OFF_SKI.length;
  return got;
}

export function clearTricks(g: Game): void {
  const r = g.rider;
  r.trick = null; r.trickQ.length = 0;
  r.spin = r.pitch = r.roll = r.throwOut = 0;
}

export function stepTricks(g: Game, dt: number): void {
  const r = g.rider;
  if (r.ramp) return;
  if (!r.trick && r.trickQ.length) {
    const type = r.trickQ.shift()!;
    r.trick = { type, t: 0, dur: TRICKS[type].dur, reps: 1, held: 0, back: false };
  }
  const tr = r.trick;
  if (!tr) return;
  // flicking the same way again during a spin winds it up instead of starting another
  if (isSpin(tr.type) && r.trickQ[0] === tr.type && tr.reps < 4) { r.trickQ.shift(); tr.reps++; tr.dur += 0.38; }
  let p: number;
  if (isOffSki(tr.type)) p = stepOffSki(g, tr, dt);
  else { tr.t += dt; p = clamp(tr.t / tr.dur, 0, 1); }
  TRICKS[tr.type].move(r, p, Math.sin(p * Math.PI), tr.reps);
  if (p >= 1) finishTrick(g, tr);
}

/** Out, hang there for as long as the finger is down, and back on the seat in time to land. */
function stepOffSki(g: Game, tr: ActiveTrick, dt: number): number {
  const half = tr.dur / 2;
  if (!tr.back && tr.t >= half) {
    // whatever was flicked in the meantime still has to fit in after it
    const queued = g.rider.trickQ.reduce((secs, q) => secs + TRICKS[q].dur, 0);
    const mustReturn = airLeft(g) <= half + queued + 0.06;
    if (g.in.hold && !mustReturn) { tr.held += dt; tr.t = half; return 0.5; }
    tr.back = true;
  }
  tr.t = Math.min(tr.dur, tr.t + dt);
  return tr.t / tr.dur;
}

const SPARKS = [CY, MG, YL, FW], NAMES = [CY, MG, YL, AG];
function finishTrick(g: Game, tr: ActiveTrick): void {
  const r = g.rider, c = g.crng;
  const def = isSpin(tr.type) ? SPINS[tr.reps - 1]! : { name: TRICKS[tr.type].name, pts: TRICKS[tr.type].base };
  const pts = def.pts + Math.round((tr.held * HANG_PAY) / 50) * 50;
  r.airTricks++;
  r.trickPts += pts;
  pop(g, def.name + '!', r.wx, r.wy, NAMES[r.airTricks % 4], 2);
  r.trickFlash = 0.22;
  for (let j = 0; j < 14; j++) {
    const a = (j / 14) * TAU;
    part(g, r.wx, r.wy, Math.cos(a) * c.rnd(40, 90), Math.sin(a) * c.rnd(40, 90), r.hgt, c.rnd(-10, 30), 90,
      c.rnd(0.3, 0.55), c.pick(SPARKS), c.chance(0.5) ? 2 : 1);
  }
  const paid = pts * (g.run.trickyT > 0 ? 3 : 1);
  if (paid > g.run.bestTrick) { g.run.bestTrick = paid; g.run.bestTrickName = def.name; }
  r.trick = null;
  r.spin = r.pitch = r.roll = r.throwOut = 0;
  sfx(g, 'trickDone');
}

/** A beat of slow motion at the top of a big rotating jump. */
export function hangTime(g: Game): void {
  const r = g.rider;
  if (r.hangDone || r.vh >= 0 || r.hgt <= 95 || (!r.trick && !r.airTricks)) return;
  r.hangDone = true;
  g.fx.slow = Math.max(g.fx.slow, 0.26);
  tone(g, 1320, 0.12, 'square', 0.06);
}
