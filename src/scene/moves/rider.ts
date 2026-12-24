import { CHEER, CROUCH, SLAMMED, STAND, balance, ease, fist, seated, strike, sway, type Pose } from '../../art/poses';
import type { Body } from '../../art/ski3d';
import { clamp, wrapPi } from '../../core/math';
import type { Turn } from '../../gfx/voxel';
import { hunting } from '../../sim/shark/hunt';
import type { Game, Rider } from '../../sim/types';
import { onDeck } from '../ramps';
import { performTrick, recoil, shiver } from './tricks';

/* What the player's rider and ski are doing, worked out afresh for every frame from the ride itself. Nothing here changes it. */

export interface Stance { body: Body; turn: Turn; yaw: number }

/** How long a turbo lasts, a crash keeps you safe, and a landing or a wreck is cheered: see sim/rider.ts and sim/takedown.ts. */
const BOOST = 1.6, CRASHED = 1.05, CHEERED = 0.75, CHAIN = 5;
/** 1 from the first moment to `len` seconds before the end, for a timer that runs down. */
const until = (left: number, len: number): number => clamp(left / len, 0, 1);

export function stanceOf(g: Game): Stance {
  const r = g.rider, yaw = clamp(r.steer * 0.3 + r.bank * 0.3, -0.6, 0.6);
  let body = seated(yaw);
  if (r.grind) {
    body = strike(body, balance(teeter(g), r.grind.on.k !== 'rail'), ease(r.grind.t, 0, 0.14));
    if (r.trick) body = shiver(performTrick(body, r.trick, g.t), g.t, 0.35);
  } else if (r.air) body = flying(body, g);
  // down over the bars for the climb, ready to spring
  else if (r.ramp) body = strike(body, CROUCH, 0.85);
  else body = riding(body, g);
  return { body, turn: lie(g), yaw };
}
const teeter = (g: Game): number => Math.sin(g.t * 8.5) * 0.6 + Math.sin(g.t * 5.3) * 0.4;

/* ---------- how the ski lies ---------- */

function lie(g: Game): Turn {
  const r = g.rider;
  if (r.grind && !r.trick) return { spin: teeter(g) * 0.07, pitch: -0.1, roll: teeter(g) * 0.2 };
  if (r.trick || r.spin || r.pitch || r.roll) {
    // lifting the nose shows a nac-nac's leg going over; the classic's flat picture could not tell up from down
    const type = r.trick?.type, nac = type === 'nac' || type === 'nacro';
    const [pitch, roll] = type ? recoil(type, r.throwOut, g.t) : [0, 0];
    return { spin: r.spin, pitch: (nac ? -r.pitch : r.pitch) + pitch, roll: r.roll + roll };
  }
  if (r.ramp) return { spin: r.bank * 0.3, ...onDeck(r.ramp, r) };
  if (r.air) return { spin: 0, pitch: clamp(-r.vh / 420, -0.42, 0.3), roll: r.bank * 0.35 };
  const spent = BOOST - r.boostT, kick = r.boostT > 0 && spent < 0.42 ? Math.sin((spent / 0.42) * Math.PI) : 0;
  const jolt = shock(r) * Math.sin(r.bumpCd * 38);
  const nod = Math.sin(g.t * 2.1) * 0.03 + dazed(r) * Math.sin(g.t * 2.6) * 0.1;
  return {
    spin: r.bank * 0.48 + jolt * 0.16,
    pitch: -clamp(r.spd / 2600, 0, 0.1) - kick * 0.34 - r.chop * 0.045 + easingOff(r) * 0.1 + r.squash * 0.12,
    roll: r.bank * 0.42 + jolt * 0.14 + nod,
  };
}
/** Fades out over the half second after a knock. */
const shock = (r: Rider): number => clamp((r.bumpCd - 0.55) / 0.4, 0, 1);
const dazed = (r: Rider): number => Math.min(until(r.drowsy, 0.6), clamp((10 - r.drowsy) / 0.4, 0, 1));
/** The half second in which the ski drops off the turbo. */
const easingOff = (r: Rider): number =>
  (r.boostT <= 0 && r.boostCd > 3.3 ? Math.sin(clamp((3.9 - r.boostCd) / 0.6, 0, 1) * Math.PI) : 0);

/* ---------- on the water ---------- */

function riding(b: Body, g: Game): Body {
  const r = g.rider, t = g.t;
  const fast = clamp((r.spd - 60) / 200, 0, 1), s = r.bank, a = Math.abs(s), hard = r.hang;
  // into the bend with his weight, looking where he is going; hanging off the inside in a long carve, knee out
  b = sway(b, [s * 1.6 + hard * 1.6, a * 0.8, -a * 0.6], [s * 3 + hard * 2, -fast * 0.8, -fast * 0.6 - a],
    [s * 3.6 + hard * 2.4, -fast * 1.2, -fast * 0.8 - a * 1.2], s * 0.7);
  if (Math.abs(hard) > 0.05) b = { ...b, knee: s > 0 ? [b.knee[0], [2, -0.8, 0.2]] : [[-2, -0.8, 0.2], b.knee[1]] };
  // his knees take the waves: the ski comes up under him and he stays where he was
  const swell = Math.sin(t * 7 + r.dist * 0.02 + 0.9) * 0.6;
  const c = r.chop;
  b = sway(b, [0, c * 0.3, 0], [0, c * 0.45, -c * 0.4 + swell], [0, c * 0.6, -c * 0.5 + swell * 1.4]);

  if (r.boostT > 0) {
    const spent = BOOST - r.boostT, thrown = ease(spent, 0, 0.08) * (1 - ease(spent, 0.14, 0.42));
    b = strike(b, CROUCH, Math.max(0.4, ease(spent, 0, 0.12)) * until(r.boostT, 0.25));
    b = shiver(sway(b, [0, thrown * 2, 0], [0, thrown * 3, thrown * 2], [0, thrown * 4, thrown * 2.5]), t, 0.5);
  }
  const off = easingOff(r);
  b = sway(b, [0, 0, 0], [0, off * 2, off], [0, off * 2.5, off]);

  if (g.mode === 'title') b = showing(b, g);
  else if (hunting(g.shark) && g.mode === 'play') b = lookBack(b, g);
  b = stunned(b, g);
  b = cheering(b, g);
  // a hard landing throws him up off the seat again
  const up = r.squash > 0 ? 0 : r.stretch;
  b = sway(b, [0, 0, up * 5], [0, -up * 2, up * 8], [0, -up * 2, up * 9]);
  return strike(b, SLAMMED, Math.min(1, r.squash * 1.25));
}

/** Behind the title: a look at the rival on either side, a wave at you, and over the shoulder once the fin is up. */
function showing(b: Body, g: Game): Body {
  const { t: at, hunter } = g.show, t = g.t;
  if (hunter) return glance(b, t, hunter.back < 110);
  const left = ease(at, 0.1, 0.3) * (1 - ease(at, 0.55, 0.75)), right = ease(at, 0.75, 0.95) * (1 - ease(at, 1.15, 1.35));
  const wave = ease(at, 3.95, 4.2) * (1 - ease(at, 4.95, 5.2));
  b = sway(b, [0, 0, 0], [0, 0.6, 0.3], [right - left, 0.8, 0.3], (right - left) * 1.3);
  return strike(b, { ...fist(1), hands: [null, [11 + Math.sin(t * 11) * 3, 0, 25]], look: 2.6 }, wave);
}
/** Quick looks over the shoulder, and a long one at a shark that is right there. */
function lookBack(b: Body, g: Game): Body {
  const K = g.shark, t = g.t, r = g.rider;
  if (K.st === 'circle') return sway(b, [0, 0, 0.5], [0, 0.5, 0.5], [0, 0.5, 0.5], clamp(wrapPi(K.ca - r.h), -2.6, 2.6));
  return glance(b, t, K.dist < 110);
}
function glance(b: Body, t: number, near: boolean): Body {
  const every = near ? 1.5 : 2.6, at = t % every, side = Math.floor(t / every) % 2 ? 1 : -1;
  const k = ease(at, 0, 0.16) * (1 - ease(at, near ? 0.75 : 0.5, near ? 0.95 : 0.7));
  return sway(b, [side * k * 0.6, 0, k], [side * k * 2, k * 2, 0], [side * k * 4, k * 3.5, 0], side * 2.5 * k);
}
/** Shaken by a knock, dizzy from the slime, or shaking the water off after a swim. */
function stunned(b: Body, g: Game): Body {
  const r = g.rider, t = g.t, hit = shock(r), rattle = Math.sin(r.bumpCd * 38) * hit, dizzy = dazed(r);
  if (hit > 0) b = sway(b, [0, -hit, hit], [rattle * 2.5, -hit * 3, -hit], [rattle * 4, -hit * 5, -hit]);
  if (dizzy > 0) {
    const x = Math.sin(t * 3.4), y = Math.cos(t * 3.4);
    b = sway(b, [0, 0, 0], [x * 1.8 * dizzy, y * dizzy, 0], [x * 3.6 * dizzy, y * 2.4 * dizzy, -Math.abs(x) * dizzy], x * dizzy);
  }
  const wet = r.wipeT <= 0 ? clamp((r.invT - CRASHED + 0.6) / 0.3, 0, 1) : 0;
  return wet > 0 ? sway(b, [0, 0, 0], [0, 0, 0], [Math.sin(t * 34) * wet, 0, 0], Math.sin(t * 34) * 0.9 * wet) : b;
}
/** One fist for a clean landing, both arms for three tricks or more, the other fist for a rival sent swimming. */
function cheering(b: Body, g: Game): Body {
  const r = g.rider, pump = Math.sin(g.t * 20) * 3, wrecked = clamp((g.run.tdChainT - CHAIN + 1.1) / 0.25, 0, 1);
  if (r.celebT > 0) {
    const k = ease(CHEERED - r.celebT, 0.04, 0.16) * until(r.celebT, 0.16);
    const both: Pose = { ...CHEER, hands: [[-10, -1 - pump * 0.5, 26 + pump], [10, -1 + pump * 0.5, 26 - pump]] };
    return strike(b, g.run.combo >= 3 ? both : fist(1, pump), k);
  }
  return wrecked > 0 ? strike(b, { ...fist(-1, pump), look: -0.6 }, wrecked) : b;
}

/* ---------- in the air ---------- */

function flying(b: Body, g: Game): Body {
  const r = g.rider, big = clamp(r.airPeak / 45, 0.35, 1);
  // squashed by the ramp, up on his feet, off the seat at the top, legs out for the landing
  const rise = clamp(r.vh / 120, -1, 1), top = 1 - Math.abs(rise);
  // a fist still up from the last landing comes back to the bars
  let up = strike(strike(cheering(b, g), b, ease(r.airT, 0, 0.14)), STAND, ease(r.airT, 0, 0.14) * big);
  up = sway(up, [0, -rise * 1.2 * big, top * 2 * big], [r.bank * 1.5, -rise * 2.2 * big, top * 1.6 * big],
    [r.bank * 2, -rise * 2.8 * big, top * 1.6 * big], r.bank * 0.5);
  up = strike(up, SLAMMED, clamp(r.stretch * 1.3 - 0.35, 0, 0.7));
  return r.trick ? shiver(performTrick(up, r.trick, g.t), g.t, 0.35) : up;
}
