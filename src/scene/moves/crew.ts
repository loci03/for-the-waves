import { BALL, CHEER, CROUCH, FLOAT, STAND, ease, fist, haul, seated, strike, sway, type Pose } from '../../art/poses';
import type { Body, V3 } from '../../art/ski3d';
import { bearingOf, clamp, follow, wrapPi } from '../../core/math';
import type { Turn } from '../../gfx/voxel';
import type { Game, Heading, Npc, Pink, Raider } from '../../sim/types';
import { onDeck } from '../ramps';

/* What everybody else on a ski is doing. Like the player's, it is only for show and changes nothing in the game. */

/** `bomb` is one in his right hand, ready to throw. */
export interface Act { body: Body | null; turn: Turn; yaw: number; bomb?: boolean }

/** Kept from one frame to the next: how hard somebody turns, and when he last did something worth a gesture. */
interface Note { t: number; h: number; lean: number; was: number; at: number }
const notes = new WeakMap<object, Note>();
/** `now` is whatever the gesture hangs on. `fired` says if going from the last value to this one sets it off. */
export function noteOf(g: Game, who: Heading, now: number, fired: (was: number) => boolean): Note {
  let n = notes.get(who);
  if (!n) notes.set(who, (n = { t: g.t, h: who.h, lean: 0, was: now, at: -9 }));
  const dt = g.t - n.t;
  if (dt > 0.3) n.lean = 0;
  else if (dt > 0) n.lean = follow(n.lean, clamp(wrapPi(who.h - n.h) / dt / 1.8, -1, 1), 7, dt);
  if (fired(n.was)) n.at = g.t;
  n.t = g.t; n.h = who.h; n.was = now;
  return n;
}

/** Sat on the ski and leaning into the bend. */
const lean = (s: number): Body =>
  sway(seated(s * 0.5), [s * 1.6, 0, 0], [s * 3, -0.5, -Math.abs(s)], [s * 4, -0.7, -Math.abs(s)], s * 0.6);
const tilt = (g: Game, who: Heading, view: number, s: number, ph: number): Turn => ({
  spin: who.h - view + s * 0.2, pitch: Math.sin(g.t * 5 + ph) * 0.06 - 0.05, roll: s * 0.4 + Math.sin(g.t * 3.1 + ph) * 0.05,
});
/** Which way his head turns to look at you. */
const eyesOn = (g: Game, who: Heading): number =>
  clamp(wrapPi(bearingOf(g.rider.wx - who.wx, g.rider.wy - who.wy) - who.h), -2.6, 2.6);
const far = (g: Game, who: Heading): number => Math.hypot(g.rider.wx - who.wx, g.rider.wy - who.wy);
const waving = (t: number, side: 1 | -1): Pose => {
  const hand: V3 = [side * 8 + Math.sin(t * 13) * 3, 2, 25];
  return { ...fist(side), hands: side < 0 ? [hand, null] : [null, hand] };
};
/** In for 0.12 s, there until `len`, and back. */
const gesture = (since: number, len: number): number => ease(since, 0, 0.12) * (1 - ease(since, len - 0.18, len));

/* ---------- rivals ---------- */

/** Each has a jump of his own. */
const JUMPS: readonly ((t: number) => Pose)[] = [
  () => ({ ...CHEER, hips: [0, 6.5, 14.5] }),
  () => FLOAT,
  (t) => ({ ...waving(t, -1), hips: [1, 7, 13.5], feet: [[-9, 9, 12], [4.5, 4, 5]] }),
  () => ({ ...STAND, hips: [0, 9, 16], feet: [[-8, -1, 14], [8, -1, 14]] }),
];
export function rivalAct(g: Game, n: Npc, view: number): Act {
  const t = g.t, d = far(g, n), air = n.air ? 1 : 0;
  // he waves when he comes past, and again when he has landed a jump
  const note = noteOf(g, n, air + (n.passed ? 2 : 0), (was) => (was & 1) > air || (!(was & 2) && n.passed)), s = note.lean;
  if (n.air) {
    const k = ease(n.hgt, 2, 16), pose = Math.abs(n.spinV) > 6 ? BALL : JUMPS[n.skin]!(t);
    const turn = { spin: n.h - view + n.spin, pitch: clamp(-n.vh / 420, -0.42, 0.3), roll: 0 };
    return { body: strike(lean(0), pose, k), turn, yaw: 0 };
  }
  let body = lean(s);
  if (n.eek) body = strike(body, { ...CHEER, look: eyesOn(g, n) }, 1);
  else if (n.fleeT > 0) body = strike(body, { ...CROUCH, look: Math.sin(t * 2.4) > 0 ? 2.4 : 0 }, 1);
  // bumped: that is a fist he is shaking
  else if (g.rider.bumpCd > 0.2 && d < 60) body = strike(body, { ...fist(1, Math.sin(t * 24) * 2), look: eyesOn(g, n) }, 1);
  else {
    const wave = { ...waving(t, n.skin % 2 ? 1 : -1), look: d < 260 ? eyesOn(g, n) : 0 };
    body = strike(body, wave, gesture(t - note.at, 1.3));
  }
  const turn = tilt(g, n, view, s, n.skin * 1.7);
  return { body, turn: n.ramp ? { ...turn, ...onDeck(n.ramp, n) } : turn, yaw: s * 0.5 };
}
/** Out of the water and back on, `k` of the way. */
export const climbing = (side: number, k: number): Body => strike(strike(seated(0), haul(side), 1), seated(0), ease(k, 0.25, 1));

/* ---------- the pink rider ---------- */

export function pinkAct(g: Game, k: Pink, view: number): Act {
  const t = g.t, r = g.rider, look = eyesOn(g, k), side = look < 0 ? -1 : 1;
  // a heart has just left her hand when that clock starts over
  const note = noteOf(g, k, k.cooCd, (was) => k.cooCd > was + 0.02), s = note.lean, since = t - note.at;
  let body = lean(s);
  switch (k.st) {
    case 'come': body = strike(body, { ...waving(t, side), look }, 1); break;
    case 'flyby': { // hearts by the handful
      const out = Math.abs(Math.sin(t * 11));
      const hand: V3 = [side * (4 + out * 9), 1 - out * 2, 18 + out * 4];
      body = strike(body, { ...CROUCH, look, hands: side < 0 ? [hand, null] : [null, hand] }, 1);
      break;
    }
    case 'admire':
      if (r.air && r.hgt > 14) { // both arms up, jumping
        body = strike(body, { ...CHEER, look, hips: [0, 6.5, 13.5 + Math.abs(Math.sin(t * 9)) * 2] }, 1);
        break;
      }
      body = strike({ ...body, look }, { // from the lips, and out to you
        hands: side < 0 ? [kiss(-1, since), null] : [null, kiss(1, since)],
      }, gesture(since, 0.7));
      break;
    case 'slime': { // leaning right over with a dripping glove
      const hand: V3 = [side * 13, -1, 16 + Math.sin(t * 18) * 1.5];
      body = strike(body, {
        hips: [side * 1.5, 6.5, 14], chest: [side * 4, 1.5, 17], head: [side * 5, 0, 21], look,
        hands: side < 0 ? [hand, null] : [null, hand],
      }, 1);
      break;
    }
    case 'slip': case 'plant': body = strike(body, { ...CROUCH, look: Math.sin(t * 2) > 0.3 ? look : 0 }, 1); break;
  }
  return { body, turn: tilt(g, k, view, s, k.bob), yaw: s * 0.5 };
}
const kiss = (side: 1 | -1, since: number): V3 => {
  const k = ease(since, 0.12, 0.34);
  return [side * (2 + k * 11), -4 + k * 3, 18.5 + k * 3];
};

/* ---------- the raider ---------- */

const WIND_UP = 0.52;
export function raiderAct(g: Game, R: Raider, view: number): Act {
  const t = g.t, note = noteOf(g, R, R.tauntCd, (was) => R.tauntCd > was), s = note.lean, since = t - note.at;
  const look = eyesOn(g, R), turn = tilt(g, R, view, s, R.bob);
  let body = lean(s);
  if (R.st === 'aim') { // up on his feet with the bomb behind his head
    const k = ease(WIND_UP - R.aim, 0, 0.2);
    body = strike(body, { ...STAND, chest: [1, 3.5, 19], head: [0, 1.5, 23.5], look, hands: [[-9, -4, 21], [11.5, 5, 23]] }, k);
    return { body, turn, yaw: 0, bomb: true };
  }
  if (R.jink > 0) body = strike(body, { ...CROUCH, look }, 1);
  else if (R.st === 'ram') body = strike(body, { ...CROUCH, look: look * 0.5 }, 1);
  else if (R.st === 'leave') body = strike(body, { ...waving(t, 1), look }, 1);
  else if (R.st === 'stalk' && R.t < 0.45 && R.attacks > 0 && R.cool > 0.6) { // and over it goes
    const throwing: Pose = { ...STAND, chest: [-0.5, -1.5, 17], head: [0, -4, 21], look, hands: [null, [6, -11, 16]] };
    body = strike(body, throwing, 1 - ease(R.t, 0.2, 0.45));
  } else body = strike({ ...body, look }, fist(1, Math.sin(t * 22) * 2), gesture(since, 1));
  return { body, turn, yaw: s * 0.5 };
}
