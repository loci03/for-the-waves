import { clamp } from '../core/math';
import { grip, type Body, type Pair, type V3 } from './ski3d';

/* How people sit on, hang off and fly beside a jet ski. scene/moves moves them from one of these to the next. */

const ELBOWS: Pair = [[-1, 0.7, -0.5], [1, 0.7, -0.5]], KNEES: Pair = [[-0.7, -1, 0.7], [0.7, -1, 0.7]];
/** In the footwells. */
const FEET: Pair = [[-4.5, 4, 5], [4.5, 4, 5]];
export const SEATED: Body = {
  hips: [0, 6, 11], chest: [0, 1.5, 16], head: [0, -0.5, 20.5], look: 0,
  hands: [grip(-1, 0), grip(1, 0)], feet: FEET, elbow: ELBOWS, knee: KNEES,
};
/** On the seat, with both hands on bars turned by `yaw`. */
export const seated = (yaw: number): Body => ({ ...SEATED, hands: [grip(-1, yaw), grip(1, yaw)] });

/** What is different from sitting there. A hand that is null stays where it was. */
export type Pose = Omit<Partial<Body>, 'hands'> & { hands?: readonly [V3 | null, V3 | null] };

const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const both = (a: Pair, b: readonly [V3 | null, V3 | null], k: number): Pair =>
  [mix(a[0], b[0] ?? a[0], k), mix(a[1], b[1] ?? a[1], k)];
/** `k` of the way (0 to 1) from a body to a pose. */
export function strike(a: Body, p: Pose, k: number): Body {
  if (k <= 0) return a;
  k = Math.min(1, k);
  return {
    hips: mix(a.hips, p.hips ?? a.hips, k), chest: mix(a.chest, p.chest ?? a.chest, k), head: mix(a.head, p.head ?? a.head, k),
    look: a.look + ((p.look ?? a.look) - a.look) * k, hands: both(a.hands, p.hands ?? a.hands, k),
    feet: both(a.feet, p.feet ?? a.feet, k), elbow: both(a.elbow, p.elbow ?? a.elbow, k), knee: both(a.knee, p.knee ?? a.knee, k),
  };
}
const NONE: V3 = [0, 0, 0];
const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** The same body with its weight moved: hands and feet stay where they are. */
export const sway = (b: Body, hips: V3, chest: V3, head: V3 = chest, look = 0): Body =>
  ({ ...b, hips: plus(b.hips, hips), chest: plus(b.chest, chest), head: plus(b.head, head), look: b.look + look });
/** Hands and feet moved, left and right. */
export const stir = (b: Body, hands: Pair, feet: Pair = [NONE, NONE]): Body => ({
  ...b, hands: [plus(b.hands[0], hands[0]), plus(b.hands[1], hands[1])], feet: [plus(b.feet[0], feet[0]), plus(b.feet[1], feet[1])],
});
/** 0 before `a`, 1 after `b`, and gently from one to the other. */
export const ease = (t: number, a: number, b: number): number => {
  const k = clamp((t - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
/** Quickly there by `into`, held, and back again from `from` to 1. */
export const hold = (p: number, into = 0.22, from = 0.78): number => ease(p, 0, into) * (1 - ease(p, from, 1));

/* ---------- on the ski ---------- */

/** Up on his feet, knees bent. */
export const STAND: Pose = { hips: [0, 6.5, 14.5], chest: [0, 2, 19], head: [0, 0, 23.5] };
/** Behind the bars, out of the wind. */
export const CROUCH: Pose = {
  hips: [0, 10, 10.5], chest: [0, 4, 12.5], head: [0, 1, 15.5], elbow: [[-1, 0.4, 0.3], [1, 0.4, 0.3]],
};
/** Folded over the bars by a hard landing. */
export const SLAMMED: Pose = {
  hips: [0, 9.5, 10], chest: [0, 5, 11.5], head: [0, 3.5, 13.5],
  elbow: [[-1, 0.2, 0.6], [1, 0.2, 0.6]], knee: [[-1, -0.6, 0.5], [1, -0.6, 0.5]],
};
/** Rolled up small: knees up, chin down. */
export const BALL: Pose = {
  hips: [0, 5.5, 11.5], chest: [0, 0.5, 14], head: [0, -2.5, 17], feet: [[-3.5, 3, 7], [3.5, 3, 7]],
  elbow: [[-1, 0.2, 0.2], [1, 0.2, 0.2]], knee: [[-1, -1, 0.6], [1, -1, 0.6]],
};
/** Hanging off the back of the bars, head thrown back: this is what starts a backflip. */
export const PULL: Pose = { hips: [0, 10.5, 12.5], chest: [0, 6.5, 16.5], head: [0, 7.5, 21] };
/** Over the front, tail up: the start of a frontflip. */
export const DIVE: Pose = { hips: [0, 5, 17.5], chest: [0, -2, 16.5], head: [0, -5.5, 18] };
/** Thrown out behind the ski, arms locked. */
export const FLOAT: Pose = {
  hips: [0, 14, 15], chest: [0, 7, 15], head: [0, 4, 18.5], feet: [[-2, 26, 16], [2, 26, 16]], knee: [[0, 0, -1], [0, 0, -1]],
};
/** Both arms in the air. */
export const CHEER: Pose = {
  hips: [0, 6.5, 15], chest: [0, 2.5, 20], head: [0, 1.5, 24.5],
  hands: [[-10, -1, 27], [10, -1, 27]], elbow: [[-1, 0, -0.3], [1, 0, -0.3]],
};
/** A fist in the air on one side; `up` pumps it. */
export const fist = (side: 1 | -1, up = 0): Pose => {
  const hand: V3 = [side * (9 + up * 0.3), -1.5 - up * 0.5, 24 + up];
  return { chest: [-side, 2.5, 17], head: [-side * 1.5, 1.5, 21.5], hands: side < 0 ? [hand, null] : [null, hand] };
};
/** Balanced on a rail, on his feet, arms out for balance: both, or only one. */
export const balance = (tip: number, free: boolean): Pose => ({
  hips: [-tip * 1.5, 7, 13], chest: [-tip * 0.5, 3, 17.5], head: [tip, 1.5, 22],
  hands: [[-12, 3, 18 - tip * 4], free ? [12, 3, 18 + tip * 4] : null], elbow: [[0, 0.3, 1], [0, 0.3, 1]],
});

/* ---------- off it ---------- */

/** Thrown clear, round his own middle, arms and legs going. */
export function flail(t: number): Body {
  const a = t * 17, b = t * 21;
  return {
    hips: [0, 3, 7], chest: [0, -1.5, 7.5], head: [0, -5, 8.5], look: Math.sin(a) * 0.5,
    hands: [
      [-7 - Math.cos(a), -4 + Math.sin(a) * 6, 7 + Math.cos(a) * 4], [7 + Math.cos(b), -4 + Math.cos(b) * 6, 7 - Math.sin(b) * 4],
    ],
    feet: [[-4, 11 + Math.sin(b) * 3, 7 + Math.cos(b) * 4], [4, 11 - Math.sin(b) * 3, 7 - Math.cos(b) * 4]],
    elbow: [[-1, 0, 0.5], [1, 0, 0.5]], knee: [[-1, 0, 0.5], [1, 0, 0.5]],
  };
}
/** Nothing of a swimmer shows below this. */
export const WATERLINE = 5;
/** Upright in the water. The arms take turns, or `wave` calls for help. */
export function swim(t: number, wave = false): Body {
  const a = t * 12, l = Math.sin(a), r = Math.sin(a + Math.PI);
  const arm = (s: number, k: number, c: number): V3 => [s * (5 + 2 * Math.abs(c)), -3 - c * 5, 6 + Math.max(0, k) * 5];
  return {
    hips: [0, 2, 1], chest: [0, 0, 6], head: [0, -1, 10], look: Math.sin(a / 2) * 0.35,
    hands: wave ? [[-7 + l * 3, 0, 17], [8, -1, 6]] : [arm(-1, l, Math.cos(a)), arm(1, r, -Math.cos(a))],
    feet: [[-1, 2, 0], [1, 2, 0]], elbow: [[-1, 0, 0.6], [1, 0, 0.6]], knee: KNEES,
  };
}
/** Belly on the seat, legs still in the water on side `s`: on the way back up. */
export const haul = (s: number): Pose => ({
  hips: [s * 6, 7, 9], chest: [s * 2, 3.5, 13], head: [-s, 1.5, 16.5], feet: [[s * 10 - 2, 13, 4], [s * 10 + 2, 15, 3]],
});
