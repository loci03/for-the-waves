import { BALL, DIVE, FLOAT, PULL, ease, hold, stir, strike, sway, type Pose } from '../../art/poses';
import type { Body, V3 } from '../../art/ski3d';
import { TAU } from '../../core/math';
import type { ActiveTrick, TrickId } from '../../sim/types';

/*
 * What the rider does during each trick. The ski turns by itself (sim/tricks.ts); this is his part in it. Every one has a
 * start, a hold in the middle and a way back to the seat.
 */

/** `b` is him standing on the ski in the air, `p` how far the trick is (0 to 1), `t` a clock for whatever flutters. */
type Move = (b: Body, p: number, t: number) => Body;

/** `first` throws the weight that starts it, then he rolls up, and opens out again to land. */
const flips = (first: Pose): Move => (b, p) => {
  const out = strike(b, first, ease(p, 0, 0.16) * (1 - ease(p, 0.3, 0.5)));
  return strike(out, BALL, ease(p, 0.2, 0.42) * (1 - ease(p, 0.72, 0.96)));
};
/** Low and tight, looking where the ski is going. */
const whirl = (s: 1 | -1): Move => (b, p) => {
  const k = hold(p, 0.18, 0.82);
  return sway(strike(b, BALL, k), [-s * k, 0, 0], [s * 1.5 * k, 0, 0], [s * 2 * k, 0, 0], s * 1.2 * k);
};
/** One arm thrown out wide while the legs hang on. */
const barrel = (s: 1 | -1): Move => (b, p, t) => {
  const hand: V3 = [s * 13, 3 + Math.sin(t * 15) * 1.5, 19];
  return strike(b, {
    hips: [-s, 7, 12], chest: [s * 1.5, 3, 17], head: [s * 2.5, 1, 21.5], look: s * 0.9, hands: s < 0 ? [hand, null] : [null, hand],
  }, hold(p, 0.2, 0.8));
};
/** Out behind the ski: `legs` says what they do there. */
const stretched = (legs: (t: number) => Pose): Move => (b, p, t) => strike(b, { ...FLOAT, ...legs(t) }, hold(p, 0.28, 0.74));

/** A leg swings round behind and over the seat, and stays out on the other side. */
const legOver = (s: 1 | -1, p: number): V3 => {
  const k = hold(p, 0.36, 0.7), over = Math.sin(k * Math.PI);
  return [s * 4.5 - s * 17 * k, 4 + 8 * k + over * 6, 5 + 8 * k + over * 7];
};

const MOVES: Record<TrickId, Move> = {
  spinL: whirl(-1),
  spinR: whirl(1),
  back: flips(PULL),
  front: flips(DIVE),
  // legs together, beating like a tail
  superB: stretched((t) => {
    const beat = Math.sin(t * 17);
    return { hips: [-beat, 14, 15], feet: [[beat * 4 - 1, 26, 16], [beat * 4 + 1, 26, 16]] };
  }),
  // over the top with his arms spread, and hands back on for the landing
  superF: (b, p, t) => {
    const flap = Math.sin(t * 14) * 2;
    const up = strike(b, {
      hips: [0, 11, 21], chest: [0, 4, 18.5], head: [0, 0.5, 21], look: 0,
      feet: [[-5, 19, 28], [5, 19, 28]], knee: [[0, 0, -1], [0, 0, -1]],
    }, hold(p, 0.26, 0.76));
    return strike(up, { hands: [[-12, 5, 20 + flap], [12, 5, 20 + flap]], elbow: [[0, 1, 0.4], [0, 1, 0.4]] }, hold(p, 0.4, 0.62));
  },
  rollL: barrel(-1),
  rollR: barrel(1),
  // a hat waved from a bucking horse
  oneH: (b, p, t) => strike(b, {
    hips: [1, 7, 13], chest: [0.5, 3, 18], head: [0.5, 1.5, 22.5], look: -0.5,
    hands: [[-8 + Math.cos(t * 13) * 3.5, 1 + Math.sin(t * 13) * 3.5, 26], null],
  }, hold(p, 0.25, 0.78)),
  // a hand down to the hull, as on a board
  misty: (b, p) => {
    const k = hold(p, 0.24, 0.8);
    return strike(b, { ...BALL, chest: [2, 2, 13.5], head: [2.5, -0.5, 17], look: 0.8, hands: [null, [7, 7, 6]] }, k);
  },
  cork: stretched((t) => {
    const cut = Math.sin(t * 13);
    return { feet: [[-3 + cut * 2, 25, 16 + cut * 5], [3 + cut * 2, 25, 16 - cut * 5]] };
  }),
  // the ski laid flat beside him: he pushes it away and looks down at the water
  table: (b, p) => strike(b, {
    hips: [-3.5, 8, 14], chest: [-2.5, 3.5, 18], head: [-2, 1, 22], look: 1.1, feet: [[-10, 12, 13], [4.5, 4, 5]],
  }, hold(p, 0.3, 0.72)),
  nac: (b, p) => {
    const k = hold(p, 0.34, 0.7);
    const out = strike(b, { hips: [2.5, 8.5, 13.5], chest: [1, 3.5, 17.5], head: [0, 1.5, 22], look: 1.5 }, k);
    return { ...out, feet: [legOver(-1, p), b.feet[1]] };
  },
  // the other leg, and an arm off as well
  nacro: (b, p, t) => {
    const k = hold(p, 0.3, 0.74);
    const out = strike(b, {
      hips: [-2.5, 8.5, 13.5], chest: [-0.5, 3.5, 17.5], head: [0.5, 1.5, 22], look: -1.5,
      hands: [null, [10, 2, 24 + Math.sin(t * 12) * 1.5]],
    }, k);
    return { ...out, feet: [b.feet[0], legOver(1, p)] };
  },
  // out behind with one arm up, riding a bull
  rodeo: (b, p, t) => strike(b, {
    ...FLOAT, hips: [0, 11, 17], chest: [0, 5, 19], head: [0, 3, 23.5], feet: [[-8, 19, 17], [8, 19, 17]], look: -0.4,
    hands: [[-8 + Math.cos(t * 11) * 4, 3 + Math.sin(t * 11) * 4, 28], null],
  }, hold(p, 0.24, 0.78)),
  // straight as an arrow
  dcork: stretched(() => ({ hips: [0, 14.5, 16], head: [0, 3.5, 18], feet: [[-0.8, 27.5, 18], [0.8, 27.5, 18]] })),
  // wings: arms and legs wide, beating slowly
  stable: (b, p, t) => {
    const beat = Math.sin(t * 8) * 3;
    return strike(b, {
      ...FLOAT, hips: [0, 12, 16], look: 0.4,
      feet: [[-10, 20, 15 + beat], [10, 20, 15 + beat]], hands: [[-13, 6, 17 + beat], null],
    }, hold(p, 0.28, 0.74));
  },
  // both legs kicked out over the right side, one after the other for as long as it lasts
  cancan: (b, p, t) => {
    const k = hold(p, 0.45, 0.55), kick = Math.sin(t * 10) * 3.5;
    return strike(b, {
      hips: [3, 5.5, 14], chest: [-0.5, 2.5, 18], head: [-1.5, 1, 22.5], look: 1,
      feet: [[13, 1, 17 + kick], [13.5, 6.5, 16 - kick]], knee: [[0, 0, 1], [0, 0, 1]],
    }, k);
  },
  // legs up round the bars, and the heels knock together over the nose
  heel: (b, p, t) => {
    const k = hold(p, 0.45, 0.55), gap = 0.8 + Math.abs(Math.sin(t * 9)) * 4.5;
    return strike(b, {
      hips: [0, 3, 14], chest: [0, 6.5, 17.5], head: [0, 7, 22],
      feet: [[-gap, -8.5, 18], [gap, -8.5, 18]], knee: [[-1.4, 0.2, 0.6], [1.4, 0.2, 0.6]],
    }, k);
  },
  // one long line behind the bars, rippling in the wind
  skydive: (b, p, t) => {
    const w = (at: number): number => Math.sin(t * 9 - at) * 1.6;
    return strike(b, {
      ...FLOAT, hips: [w(1) * 0.7, 17, 17 + w(1)], chest: [0, 9, 16 + w(0) * 0.5], head: [0, 5.5, 19.5 + w(0) * 0.5],
      feet: [[-1.5 + w(2) * 1.4, 30, 16 + w(2.2)], [1.5 + w(2) * 1.4, 30, 16 + w(2.8)]],
    }, hold(p, 0.45, 0.55));
  },
  // let go: he drifts off to one side, pedalling, and has to come back for the bars
  nothing: (b, p, t) => {
    const k = hold(p, 0.45, 0.55), a = t * 7, up = Math.sin(t * 3) * 1.2;
    return strike(b, {
      hips: [-12, 5, 20 + up], chest: [-12, 0.5, 23 + up], head: [-12, -2, 27 + up], look: 0.9,
      hands: [[-20 + Math.cos(a), -2 + Math.sin(a) * 3, 23 + up], [-4 - Math.cos(a), -2 - Math.sin(a) * 3, 24 + up]],
      feet: [[-14.5, 10 + Math.sin(a) * 4, 12 + Math.cos(a) * 3], [-9.5, 10 - Math.sin(a) * 4, 12 - Math.cos(a) * 3]],
      elbow: [[0, 1, -0.5], [0, 1, -0.5]],
    }, k);
  },
};

export const performTrick = (b: Body, tr: ActiveTrick, t: number): Body => MOVES[tr.type](b, Math.min(1, tr.t / tr.dur), t);
/** How the ski itself tips while he is off it, so that the pose shows: `k` is how far off he is. */
export function recoil(type: TrickId, k: number, t: number): [pitch: number, roll: number] {
  switch (type) {
    case 'skydive': return [-0.3 * k, Math.sin(t * 4) * 0.08 * k];
    case 'cancan': return [-0.12 * k, -0.42 * k];
    case 'heel': return [-0.4 * k, 0];
    case 'nothing': return [Math.sin(t * 2.4) * 0.16 * k, -0.3 * k];
    default: return [0, 0];
  }
}
/** A shiver through the whole body, for when the wind has hold of him. */
export const shiver = (b: Body, t: number, k: number): Body => {
  const a = Math.sin(t * TAU * 9) * k;
  return stir(b, [[0, 0, a], [0, 0, -a]], [[a, 0, 0], [a, 0, 0]]);
};
