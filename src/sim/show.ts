import { CY, FW } from '../core/palette';
import { bearingOf, clamp, follow, lerp, wrapPi } from '../core/math';
import { plume, shake, sharkSplash, shockwave, splashCrown, spray, tickFx, tickParts } from './fx';
import { landAhead } from './land';
import { hullSpray, soar, stepWake, tickGhosts, tickRider } from './rider';
import { queueTrick, stepTricks } from './tricks';
import { stepTitleTraffic } from './traffic';
import { stepTitleNpcs } from './npc';
import { stepTitleWild } from './wild';
import { sfx } from './fx';
import type { Game, SfxId, Show, TrickId } from './types';

/*
 * What goes on behind the title: the real bay at full speed, with a little film in it. A wave throws him into a trick, two
 * rivals race him, and the shark comes up from behind and jumps at him. Then it starts over, with other tricks.
 * Nothing here can hurt or score, and a run begins with a bay of its own. Its sounds are its own too: what the ride and the
 * shark ask to hear while they play their parts is thrown away.
 */

export const newShow = (): Show => ({ t: 0, round: 0, swell: null, hunter: null });
/** When the name starts to roll in, and when all of it is there (scene/title.ts). */
const NAME = 0.08, LANDED = 0.62;
/** From the second round on the sounds step back behind the music. */
const LATER = 0.45;

const CRUISE = 150, SPRINT = 215;
/** Seconds into a round: the wave comes up, the fin comes up, he hits the turbo, he waits for open water, it jumps. */
export const WAVE = 1.2, FIN = 5.2, TURBO = 6.5, READY = 7.6, LEAP = 7.8;
const ROUND = 11.8;
/** How long the shark is out of the water, and where that starts and ends, seen from the ski: to its right and behind it. */
const LEAP_SECS = 1.05;
export const FROM = { right: -46, back: 70 }, TO = { right: 58, back: -26 };
/** How long before he meets it the wave shows, and how hard each jump throws him. */
const APPROACH = 1.1, OFF_WAVE = 208, OVER_SHARK = 258;
const SMALL_AIR: readonly TrickId[] = ['superB', 'rollR', 'superF', 'misty', 'table', 'nacro'];
const BIG_AIR: readonly TrickId[] = ['rodeo', 'skydive', 'dcork', 'stable', 'heel', 'cork', 'nothing'];

export function stepTitle(g: Game, dt: number): void {
  const s = g.show, r = g.rider, was = s.t, flying = r.air, leapt = s.hunter?.leap ?? 0, { round } = s, said = g.cues.length;
  const reach = (at: number): boolean => was < at && s.t >= at;
  // the big moments wait until there is no beach in the way
  const blocked = (s.t >= WAVE && was < WAVE + dt && !s.swell && !openAhead(g, 520)) || (s.t >= READY && s.t < LEAP && !openAhead(g, 520));
  if (!blocked) s.t += dt;
  if (!was && !s.round) s.t = Math.max(s.t, 1e-6);

  ride(g, dt);
  if (reach(WAVE + dt)) {
    const far = r.spd * APPROACH;
    s.swell = { wx: r.wx + Math.sin(r.h) * far, wy: r.wy - Math.cos(r.h) * far, h: r.h, t: 0 };
  }
  if (s.swell) {
    s.swell.t += dt;
    const ahead = (s.swell.wx - r.wx) * Math.sin(r.h) - (s.swell.wy - r.wy) * Math.cos(r.h);
    if (ahead <= 2 && !r.air && s.swell.t < APPROACH * 2) takeOff(g, OFF_WAVE, SMALL_AIR[s.round % SMALL_AIR.length]!);
    if (ahead < -260) s.swell = null;
  }
  if (reach(TURBO)) r.boostT = 1.6;
  if (reach(LEAP - 0.06)) takeOff(g, OVER_SHARK, BIG_AIR[s.round % BIG_AIR.length]!);
  hunt(g, dt);
  race(g, dt);
  if (s.t >= ROUND) { s.t = 0; s.round++; }

  stepTitleTraffic(g, dt);
  stepTitleNpcs(g, dt, RACERS);
  stepTitleWild(g, dt);
  tickParts(g, dt);
  tickFx(g, dt);
  // the name of the game has just landed
  const struck = (at: number): boolean => g.t >= at && g.t - dt < at, landed = struck(LANDED);
  if (landed) shake(g, 3);
  g.cues.length = said;
  const leap = s.hunter?.leap ?? 0, heard: [boolean, SfxId][] = [
    [struck(NAME), 'introRoll'], [landed, 'introLand'], [reach(WAVE), 'introWave'], [!flying && r.air && !leap, 'introJump'], [flying && !r.air, 'introSplash'],
    [reach(FIN), 'introFin'], [reach(TURBO), 'introTurbo'], [!leapt && leap > 0, 'introLeap'], [leapt < 0.5 && leap >= 0.5, 'introJaws'], [leapt > 0 && !leap, 'introSplash'],
  ];
  for (const [now, id] of heard) if (now) sfx(g, id, round ? LATER : 1);
}

/* ---------- the rider ---------- */

/** Nothing in the way for `far` pixels. */
function openAhead(g: Game, far: number, h = g.rider.h): boolean { return reachOf(g, h, far) >= far; }
/** How far he can go in direction `h` before he meets something, up to `far`. */
function reachOf(g: Game, h: number, far: number): number {
  const { wx, wy } = g.rider, { sails, boats, skiboats, ramps, logs, buoys, rails } = g.bay, sin = Math.sin(h), cos = Math.cos(h);
  let open = far;
  for (let d = 0; d < open; d += 30) if (landAhead(g, wx + sin * d, wy - cos * d, 26)) open = d;
  const meet = (x: number, y: number, room: number): void => {
    const dx = x - wx, dy = y - wy, ahead = dx * sin - dy * cos;
    if (ahead > -20 && ahead < open && Math.abs(dx * cos + dy * sin) < room) open = Math.max(0, ahead);
  };
  for (const list of [sails, boats, skiboats]) for (const o of list) meet(o.wx, o.wy, 44);
  for (const list of [ramps, logs, buoys]) for (const o of list) meet(o.wx, o.wy, 26);
  for (const rail of rails) for (const p of rail.pts) meet(p.x, p.y, 40);
  return open;
}
const SIGHT = 300, TURNS = [0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.35, -1.35, 1.8, -1.8, 2.4, -2.4, Math.PI] as const;
/** In long bends over the bay, back to the middle when it gets far out, and round everything there is. */
function steer(g: Game, dt: number): void {
  const r = g.rider, want = Math.hypot(r.wx, r.wy) > 1400 ? bearingOf(-r.wx, -r.wy) : r.h + Math.sin(g.t * 0.8) * 0.6;
  let h = r.h + clamp(wrapPi(want - r.h), -0.6 * dt, 0.6 * dt), best = reachOf(g, h, SIGHT);
  if (best < SIGHT) {
    // the smallest turn that is clear, or else the way that is open longest
    const now = h;
    for (const a of TURNS) {
      const open = reachOf(g, now + a, SIGHT);
      if (open > best + 1) { best = open; h = now + a; }
      if (open >= SIGHT) break;
    }
  }
  r.h += clamp(wrapPi(h - r.h), -2.1 * dt, 2.1 * dt);
}

function ride(g: Game, dt: number): void {
  const r = g.rider, s = g.show;
  tickRider(g, dt);
  r.spd = follow(r.spd || CRUISE, r.boostT > 0 || s.hunter ? SPRINT : CRUISE, 1.8, dt);
  const before = r.h;
  // straight as an arrow for a jump
  if (!r.air && !s.hunter?.leap && !(s.swell && s.swell.t < APPROACH)) {
    steer(g, dt);
  }
  r.bank = follow(r.bank, clamp(((r.h - before) / Math.max(dt, 0.001)) * 0.9, -1, 1), 4, dt);
  const fx = Math.sin(r.h), fy = -Math.cos(r.h);
  r.velx = fx * r.spd; r.vely = fy * r.spd;
  r.wx += r.velx * dt; r.wy += r.vely * dt; r.dist += r.spd * dt;
  if (!r.air) hullSpray(g, dt, r.bank);
  r.chop = Math.max(0, r.chop - dt * 26);
  stepWake(g, dt, !r.air);
  if (r.air) {
    soar(g, dt);
    g.in.hold = true;
    stepTricks(g, dt);
    g.in.hold = false;
    if (r.hgt <= 0) splashDown(g);
  } else r.airPeak = 0;
  tickGhosts(g, dt);
}
function takeOff(g: Game, up: number, trick: TrickId): void {
  const r = g.rider;
  if (r.air) return;
  Object.assign(r, { air: true, airT: 0, hgt: 0.01, vh: up, hangDone: false, stretch: 1, squash: 0 });
  shockwave(g, r.wx, r.wy, 4, 34, 0.5, CY);
  spray(g, r.wx, r.wy, 22, FW, 95, true);
  queueTrick(g, trick);
}
function splashDown(g: Game): void {
  const r = g.rider;
  Object.assign(r, { hgt: 0, vh: 0, air: false, trick: null, spin: 0, pitch: 0, roll: 0, throwOut: 0, squash: 1, stretch: 0, celebT: 0.75, airTricks: 0, trickPts: 0 });
  r.trickQ.length = 0;
  splashCrown(g, r.wx, r.wy, 26, 110);
  shockwave(g, r.wx, r.wy, 6, 62, 0.75);
  shockwave(g, r.wx, r.wy, 3, 40, 0.55, CY);
  shake(g, 2);
}

/* ---------- the shark ---------- */

function hunt(g: Game, dt: number): void {
  const s = g.show, r = g.rider;
  if (s.t < FIN || s.t > LEAP + LEAP_SECS) {
    if (s.hunter) { sharkSplash(g, s.hunter.wx, s.hunter.wy, 0.9); shake(g, 4); }
    s.hunter = null;
    return;
  }
  const H = (s.hunter ??= { wx: 0, wy: 0, right: 0, back: 0, up: 0, leap: 0 });
  if (s.t < LEAP) {
    const near = clamp((s.t - FIN) / (READY - FIN), 0, 1), weave = Math.sin(s.t * 2.2) * 30 * (1 - near);
    H.right = FROM.right * near + weave; H.back = lerp(185, FROM.back, 1 - (1 - near) ** 2);
  } else {
    const p = clamp((s.t - LEAP) / LEAP_SECS, 0, 1);
    if (!H.leap) { place(g, H); sharkSplash(g, H.wx, H.wy, 0.7); plume(g, H.wx, H.wy, 20); }
    H.leap = Math.max(1e-6, p); H.right = lerp(FROM.right, TO.right, p); H.back = lerp(FROM.back, TO.back, p);
  }
  H.up = Math.min(1, H.up + dt * 1.6);
  place(g, H);
  r.bumpCd = 0;
}
function place(g: Game, o: { wx: number; wy: number; right: number; back: number }): void {
  const { wx, wy, h } = g.rider, sin = Math.sin(h), cos = Math.cos(h);
  o.wx = wx + cos * o.right - sin * o.back; o.wy = wy + sin * o.right + cos * o.back;
}

/* ---------- the race ---------- */

const RACERS = 2;
/** Two of them ride along, now one ahead and now the other, and make themselves scarce when the shark comes. */
function race(g: Game, dt: number): void {
  const s = g.show, r = g.rider, scared = s.hunter !== null && s.t > FIN + 1.2;
  const at = { wx: 0, wy: 0, right: 0, back: 0 };
  for (let i = 0; i < RACERS; i++) {
    const n = g.npcs[i];
    if (!n) return;
    const side = i ? 1 : -1;
    at.right = side * (scared ? 118 : 62 + Math.sin(g.t * 0.7 + i) * 9);
    at.back = scared ? 40 : 12 + Math.sin(g.t * 0.45 + i * 2.4) * 40;
    place(g, at);
    if (landAhead(g, at.wx, at.wy, 6)) { at.right = side * 30; at.back = 60; place(g, at); }
    if (Math.hypot(n.wx - r.wx, n.wy - r.wy) > 420) { const { back } = at; at.back = back + 230; place(g, at); n.wx = at.wx; n.wy = at.wy; n.h = r.h; continue; }
    const ox = n.wx, oy = n.wy;
    n.wx = follow(n.wx + r.velx * dt, at.wx, scared ? 1.1 : 0.9, dt); n.wy = follow(n.wy + r.vely * dt, at.wy, scared ? 1.1 : 0.9, dt);
    const go = bearingOf(n.wx - ox, n.wy - oy);
    n.h += clamp(wrapPi(go - n.h), -2.4 * dt, 2.4 * dt);
    n.spd = r.spd;
    n.eek = (s.hunter?.leap ?? 0) > 0;
    if (g.crng.chance(dt * 26)) spray(g, n.wx - Math.sin(n.h) * 9, n.wy + Math.cos(n.h) * 9, 1, g.crng.chance(0.7) ? FW : CY, 40, true);
  }
}
