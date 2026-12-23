import { parseColor } from '../core/color';
import { Cubes } from '../gfx/voxel';
import type { Pose } from '../sim/types';
import { PAINTS, P_SKI } from './ski';

/* The ski and its rider as solids, for the same colours and the same outline from above as the flat pictures in ski.ts. */

const INKS = ['K', 'C', 'M', 'm', 'W', 'H', 'P', 'u', 'R', 'r', 'V', 'B', 'b', 'N', 'S', 'G', 'O', 'Y', 's', 'g'] as const;
type Ink = (typeof INKS)[number];
const EXTRA = { g: '#6b7590' };
const ink = (k: Ink): number => INKS.indexOf(k);
/** A paint box: the standard colours, with somebody's own in their place. */
export const paintBox = (own: Readonly<Record<string, string>>): Uint32Array =>
  Uint32Array.from(INKS, (k) => parseColor(own[k] ?? ({ ...P_SKI, ...EXTRA } as Record<string, string>)[k]!));
/** The player's, and one for each paint job. */
export const SKI_BOX = paintBox({}), PAINT_BOX = PAINTS.map((p) => paintBox(p.ov));

/** The middle of ski and rider together: what they turn about. */
export const MID_Z = 5;

/* ---------- the ski ---------- */

/** Half the width of each row, from the nose to the nozzle. */
const HALF = [0, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 3];
const KEEL = [3, 2, 2, 1, 1, 0];
const ROWS = HALF.length;
/** What is painted on the bottom, from above, nose first. */
const GRATES = new Set([9, 10, 11, 13, 15]);

function hullInk(x: number, r: number, z: number, top: number, low: number): Ink {
  const ax = Math.abs(x), edge = ax === HALF[r];
  if (r <= 1 || r >= ROWS - 1) return z === top ? 'M' : 'm';
  if (z === low && !edge) return r >= 19 && ax <= 1 ? (r % 2 ? 'O' : 'Y') : GRATES.has(r) && ax <= 2 ? 'G' : ax <= 2 ? 'P' : 'u';
  if (edge && z === top) return 'C';
  if (edge && z === top - 1) return 'W';
  if (z < top - 1) return 'u';
  return x === -HALF[r]! + 1 ? 'H' : 'P';
}
function buildSki(): Cubes {
  const solid = new Map<string, Ink>(), key = (x: number, y: number, z: number): string => `${x},${y},${z}`;
  const put = (x: number, r: number, z: number, c: Ink): void => { solid.set(key(x, r - 13, z), c); };
  for (let r = 0; r < ROWS; r++) {
    const half = HALF[r]!, top = r < 2 ? 4 : r < 8 ? 5 : 4;
    for (let x = -half; x <= half; x++) {
      const ax = Math.abs(x), chine = ax >= 5 ? 2 : ax >= 3 ? 1 : 0;
      const low = Math.min(top, Math.max(KEEL[r] ?? 0, chine) + (r >= ROWS - 2 ? 1 : 0));
      // footwells either side of the seat
      const deck = r >= 10 && r <= 19 && (ax === 3 || ax === 4) && ax < half ? top - 1 : top;
      for (let z = low; z <= deck; z++) put(x, r, z, hullInk(x, r, z, top, low));
      if (deck < top) put(x, r, deck, 'G');
    }
  }
  // the hood, and the cowl in front of the bars
  for (let r = 3; r <= 8; r++) for (let x = -2; x <= 2; x++) {
    const ax = Math.abs(x), h = r === 3 ? 0 : r === 4 ? 1 : r <= 6 ? 2 : 3;
    if (ax > (r <= 4 ? 1 : 2)) continue;
    for (let z = 1; z <= h - (ax === 2 ? 1 : 0); z++) put(x, r, 5 + z, x === -ax && ax ? 'H' : ax === 2 ? 'u' : 'P');
  }
  put(0, 6, 7, 'C'); put(0, 5, 7, 'C'); put(0, 4, 6, 'C');
  for (let x = -1; x <= 1; x++) { put(x, 8, 9, 'V'); put(x, 7, 9, 'V'); }
  // the bars
  for (let x = -5; x <= 5; x++) put(x, 9, 9, Math.abs(x) >= 4 ? 'W' : 'G');
  put(0, 9, 8, 'G');
  // the seat
  for (let r = 10; r <= 19; r++) for (let x = -2; x <= 2; x++) {
    put(x, r, 5, x < 0 ? 'H' : x === 2 ? 'u' : 'P');
    if (Math.abs(x) < 2) { put(x, r, 6, 's'); put(x, r, 7, r % 3 === 1 ? 'g' : 's'); }
  }
  // the tail: a step to climb on by, and the nozzle
  for (let x = -1; x <= 1; x++) { put(x, 25 - 1, 4, 'M'); put(x, 25, 2, x ? 'G' : 'O'); put(x, 25, 1, x ? 'G' : 'O'); }
  const cubes = new Cubes();
  for (const [k, c] of solid) {
    const [x, y, z] = k.split(',').map(Number) as [number, number, number];
    const inside = [-1, 1].every((d) => solid.has(key(x + d, y, z)) && solid.has(key(x, y + d, z)) && solid.has(key(x, y, z + d)));
    if (!inside) cubes.add(x, y, z - MID_Z, ink(c));
  }
  return cubes;
}
export const SKI = buildSki();

/* ---------- the rider ---------- */

type V3 = readonly [number, number, number];
/** Where the rider's joints are, in cubes from the middle of the ski: x right, y back, z up from the keel. Left first. */
type Pair = readonly [V3, V3];
interface Body { hips: V3; chest: V3; head: V3; hands: Pair; elbows: Pair; knees: Pair; feet: Pair }

const BARS: Pair = [[-4, -4, 10], [4, -4, 10]];
const SEATED: Body = {
  hips: [0, 6, 8.5], chest: [0, 2, 11], head: [0, 0, 14],
  hands: BARS, elbows: [[-4, 0, 9.5], [4, 0, 9.5]],
  knees: [[-3.5, 0, 8], [3.5, 0, 8]], feet: [[-3.5, 5, 5], [3.5, 5, 5]],
};
/** What the rider can be doing, besides the poses of the tricks. */
export type Shape = Pose | 'seat' | 'cheer' | 'loose' | 'swim';
const BODIES: Record<Shape, Body> = {
  seat: SEATED,
  // knees up, shoulders in
  tuck: {
    ...SEATED, hips: [0, 5, 9], chest: [0, 1, 10], head: [0, -1, 12.5], elbows: [[-4, 0, 9], [4, 0, 9]],
    knees: [[-3, -1, 9], [3, -1, 9]], feet: [[-3, 4, 7], [3, 4, 7]],
  },
  // thrown out behind, arms locked, legs wide
  super: {
    ...SEATED, hips: [0, 10, 13], chest: [0, 5, 12.5], head: [0, 2, 14.5], elbows: [[-4, 0, 11], [4, 0, 11]],
    knees: [[-3, 14, 14], [3, 14, 14]], feet: [[-6, 18, 15], [6, 18, 15]],
  },
  // one arm flung out wide
  oneh: {
    ...SEATED, chest: [1, 2, 11.5], head: [1, 0, 14.5],
    hands: [[-12, 1, 16], BARS[1]], elbows: [[-7, 2, 13], [4, 0, 9.5]],
  },
  // a leg swung over the seat to the far side
  nac: {
    ...SEATED, hips: [2, 6, 10], chest: [1, 2, 12], head: [0, 0, 15],
    knees: [[5, 8, 10], [5, 3, 8]], feet: [[11, 9, 11], [5, 6, 5]],
  },
  // both legs kicked out over the right side
  cancan: {
    ...SEATED, hips: [2, 5, 11], chest: [-1, 3, 12.5], head: [-2, 1, 15.5],
    knees: [[6, 3, 12], [6, 7, 11]], feet: [[13, 1, 13], [13, 7, 12]],
  },
  // leaning back, legs up round the bars, heels meeting above the nose
  heel: {
    ...SEATED, hips: [0, 4, 10], chest: [0, 8, 11.5], head: [0, 10, 14.5], elbows: [[-4, 3, 11], [4, 3, 11]],
    knees: [[-7, -3, 14], [7, -3, 14]], feet: [[-1, -11, 15], [1, -11, 15]],
  },
  // at arm's length, the whole body in a line behind the seat
  skydive: {
    ...SEATED, hips: [0, 13, 15], chest: [0, 7, 14], head: [0, 4, 16], elbows: [[-4, 1, 12], [4, 1, 12]],
    knees: [[-1.5, 18, 16], [1.5, 18, 16]], feet: [[-1.5, 23, 17], [1.5, 23, 17]],
  },
  // let go: beside the ski, arms and legs spread
  nothing: {
    hips: [-12, 2, 18], chest: [-12, -2, 19], head: [-12, -5, 21],
    hands: [[-20, -7, 21], [-4, -7, 21]], elbows: [[-16, -4, 20], [-8, -4, 20]],
    knees: [[-15, 6, 18], [-9, 6, 18]], feet: [[-18, 10, 19], [-6, 10, 19]],
  },
  cheer: {
    ...SEATED, chest: [0, 3, 12], head: [0, 2, 15.5], hands: [[-8, 1, 19], [8, 1, 19]], elbows: [[-6, 3, 14], [6, 3, 14]],
  },
  // thrown clear, spread out round the middle
  loose: {
    hips: [0, 3, 5], chest: [0, -1, 5], head: [0, -5, 5.5], hands: [[-9, -5, 5], [9, -5, 5]], elbows: [[-6, -2, 5], [6, -2, 5]],
    knees: [[-3, 7, 5], [3, 7, 5]], feet: [[-6, 11, 5], [6, 11, 5]],
  },
  // upright in the water, which hides all from the chest down
  swim: {
    hips: [0, 1, 1], chest: [0, 0, 5], head: [0, -1, 9], hands: [[-8, -2, 5], [8, -2, 5]], elbows: [[-5, 0, 5], [5, 0, 5]],
    knees: [[-1, 1, 0], [1, 1, 0]], feet: [[-1, 1, 0], [1, 1, 0]],
  },
};
/** Nothing of a swimmer shows below this. */
const WATER = 4;

const rider = new Cubes();
let to = SEATED, part = 1;
const mix = (a: V3, b: V3): V3 => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];
/** A row of blocks from one joint to the next. */
function limb(a: V3, b: V3, hx: number, hy: number, hz: number, c: Ink, c2 = c): void {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]))));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
    if (to !== BODIES.swim || z >= WATER) rider.block(x, y, z - MID_Z, hx, hy, hz, ink(t > 0.5 ? c2 : c));
  }
}

/** The rider `out` of the way (0 to 1) from the seat to a pose. The list is used again by the next call. */
export function riderCubes(shape: Shape, out = 1): Cubes {
  to = BODIES[shape]; part = out;
  rider.clear();
  const hips = mix(SEATED.hips, to.hips), chest = mix(SEATED.chest, to.chest), head = mix(SEATED.head, to.head);
  limb(hips, chest, 2, 1, 1, 'B');
  limb(hips, hips, 2, 1, 1, 'N');
  limb(chest, chest, 2, 1, 1, 'B');
  for (const s of [0, 1] as const) {
    const side = s ? 1 : -1;
    const shoulder: V3 = [chest[0] + side * 3, chest[1], chest[2]], hip: V3 = [hips[0] + side * 1.5, hips[1], hips[2]];
    const elbow = mix(SEATED.elbows[s], to.elbows[s]), hand = mix(SEATED.hands[s], to.hands[s]);
    const knee = mix(SEATED.knees[s], to.knees[s]), foot = mix(SEATED.feet[s], to.feet[s]);
    limb(shoulder, elbow, 0, 0.5, 0.5, 'B', 'S');
    limb(elbow, hand, 0, 0.5, 0.5, 'S');
    limb(hip, knee, 0.5, 0.5, 0.5, 'N', 'S');
    limb(knee, foot, 0.5, 0.5, 0.5, 'S');
    limb(foot, foot, 0.5, 1, 0.5, 'b');
  }
  helmet(head);
  return rider;
}
/** Round at the corners, with a dark visor to the front and a light stripe over the top. */
function helmet(at: V3): void {
  const x0 = Math.round(at[0]), y0 = Math.round(at[1]), z0 = Math.round(at[2] - MID_Z);
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) {
    const far = Math.abs(x) + Math.abs(y) + Math.abs(z);
    if (far > 4 || (Math.abs(x) === 2 && Math.abs(y) === 2)) continue;
    const visor = z <= 0 && (y === -2 || (y === -1 && Math.abs(x) === 2));
    rider.add(x0 + x, y0 + y, z0 + z, ink(visor ? 'V' : x === 0 && z > 0 ? 'r' : 'R'));
  }
}
