import { parseColor } from '../core/color';
import { Cubes } from '../gfx/voxel';
import { PAINTS, P_SKI } from './ski';

/* The ski and its rider as solids, in the colours of the flat pictures in ski.ts. One cube is one game pixel on the water. */

const INKS = ['K', 'C', 'M', 'm', 'W', 'H', 'P', 'u', 'R', 'r', 'V', 'B', 'b', 'N', 'S', 'G', 'O', 'Y', 's', 'g'] as const;
type Ink = (typeof INKS)[number];
const EXTRA = { g: '#5a637a' };
const ink = (k: Ink): number => INKS.indexOf(k);
/** The number of each colour, for cubes painted from the same boxes. */
export const INK_OF = Object.fromEntries(INKS.map((k, i) => [k, i])) as Record<Ink, number>;
/** A paint box: the standard colours, with somebody's own in their place. */
export const paintBox = (own: Readonly<Record<string, string>>): Uint32Array =>
  Uint32Array.from(INKS, (k) => parseColor(own[k] ?? ({ ...P_SKI, ...EXTRA } as Record<string, string>)[k]!));
/** Somebody who has lost his helmet: hair in place of the shell, and a face in place of the visor. */
export function bareheaded(box: Uint32Array, hair: string): Uint32Array {
  const out = box.slice();
  out[INKS.indexOf('R')] = out[INKS.indexOf('r')] = parseColor(hair);
  out[INKS.indexOf('V')] = box[INKS.indexOf('S')]!;
  return out;
}
/** The player's, and one for each paint job. */
export const SKI_BOX = paintBox({}), PAINT_BOX = PAINTS.map((p) => paintBox(p.ov));

/** The middle of ski and rider together: what they turn about. */
export const MID_Z = 7;

/* ---------- the ski ---------- */

/** Half the width of each row, from the nose to the stern. */
const HALF = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 5, 5, 5, 5, 5, 4, 4, 3];
/** The bottom of each row in the middle: the nose sweeps up. */
const KEEL = [5, 4, 4, 3, 2, 2, 1, 1, 0];
/** How far the hood stands above the deck, from row 5 on. */
const HOOD = [1, 1, 2, 2, 3, 3, 4, 4, 5];
const ROWS = HALF.length, FRONT = ROWS / 2, STERN = ROWS - 1;
const deckAt = (r: number): number => (r < 10 ? 6 : r < 28 ? 5 : 4);

function hullInk(x: number, r: number, z: number, top: number, low: number): Ink {
  const ax = Math.abs(x), edge = ax === HALF[r];
  if (r <= 2 || r === STERN) return z === top ? 'M' : 'm';
  if (z === low && !edge) { // underneath: lamps at the stern, grates, and a darker chine
    if (r >= 28 && ax <= 1) return r % 2 ? 'O' : 'Y';
    if (r >= 13 && r <= 25 && r % 3 === 1 && ax <= 2) return 'G';
    return ax <= 3 ? 'P' : 'u';
  }
  if (edge) return z === top ? 'C' : z === top - 1 ? 'H' : 'u';
  if (z < top) return 'u';
  if (r >= 30) return ax <= 1 ? 'M' : 'P';
  return x < 0 ? 'H' : 'P';
}
function buildSki(): Cubes {
  const solid = new Map<string, Ink>(), key = (x: number, y: number, z: number): string => `${x},${y},${z}`;
  const put = (x: number, r: number, z: number, c: Ink): void => { solid.set(key(x, r - FRONT, z), c); };
  for (let r = 0; r < ROWS; r++) {
    const half = HALF[r]!, top = deckAt(r);
    for (let x = -half; x <= half; x++) {
      const ax = Math.abs(x), chine = ax >= 6 ? 3 : ax === 5 ? 2 : ax >= 3 ? 1 : 0;
      const low = Math.min(top, Math.max(KEEL[r] ?? 0, chine) + (r >= STERN - 1 ? 1 : 0));
      // footwells either side of the seat, with ribbed mats
      const well = r >= 15 && r <= 29 && ax >= 3 && ax < half, deck = well ? top - 2 : top;
      for (let z = low; z <= deck; z++) put(x, r, z, hullInk(x, r, z, top, low));
      if (well) put(x, r, deck, r % 3 ? 'G' : 'g');
    }
  }
  // the hood, narrower as it rises, with a stripe down the middle
  HOOD.forEach((h, i) => {
    const r = i + 5, wide = i < 1 ? 1 : i < 3 ? 2 : 3;
    for (let z = 1; z <= h; z++) for (let x = -wide; x <= wide; x++) {
      const ax = Math.abs(x);
      if (ax > wide - (z >> 1) + 1 || (z === h && ax === 3)) continue;
      put(x, r, deckAt(r) + z, ax === 0 ? 'M' : x < 0 ? 'H' : ax === wide ? 'u' : 'P');
    }
  });
  // the windscreen, and the dash behind it
  for (let x = -2; x <= 2; x++) { put(x, 13, 11, x ? 'V' : 'C'); put(x, 14, 11, 'V'); put(x, 14, 10, 'V'); put(x, 15, 10, 'G'); }
  for (let z = 6; z <= 9; z++) for (let x = -2; x <= 2; x++) for (const r of [14, 15]) put(x, r, z, 'u');
  // the seat, with a step up for whoever sits behind
  for (let r = 16; r <= 29; r++) for (let x = -2; x <= 2; x++) {
    const ax = Math.abs(x), top = r >= 25 ? 9 : 8;
    for (let z = deckAt(r); z <= top; z++) {
      if (ax < 2 || z < top) put(x, r, z, z < 7 ? (x < 0 ? 'H' : 'u') : z === top && r % 4 === 1 ? 'g' : 's');
    }
  }
  const cubes = new Cubes();
  for (const [k, c] of solid) {
    const [x, y, z] = k.split(',').map(Number) as [number, number, number];
    const inside = [-1, 1].every((d) => solid.has(key(x + d, y, z)) && solid.has(key(x, y + d, z)) && solid.has(key(x, y, z + d)));
    if (!inside) cubes.add(x, y, z - MID_Z, ink(c));
  }
  return cubes;
}
export const SKI = buildSki();

/* ---------- the bars and the nozzle, which turn ---------- */

const BARS_Y = -2, BARS_Z = 12, REACH = 6;
const gear = new Cubes();
/** The steering at `yaw`, clockwise from above. The list is used again by the next call. */
export function gearCubes(yaw: number): Cubes {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  gear.clear();
  for (let i = -REACH; i <= REACH; i++) {
    gear.add(i * c, BARS_Y + i * s, BARS_Z - MID_Z, ink(Math.abs(i) >= 5 ? 'V' : Math.abs(i) === 4 ? 'W' : 'G'));
  }
  gear.add(0, BARS_Y, BARS_Z - 1 - MID_Z, ink('G'));
  for (let i = 0; i < 3; i++) for (let x = -1; x <= 1; x++) for (const z of [1, 2]) {
    gear.add(x * c - i * s, FRONT + i * c, z - MID_Z, ink(i === 2 && !x ? 'O' : 'G'));
  }
  return gear;
}
/** Where a hand holds on: -1 for the left grip, 1 for the right. */
export const grip = (side: number, yaw: number): V3 => {
  const i = side * (REACH - 0.6);
  return [i * Math.cos(yaw), BARS_Y + i * Math.sin(yaw), BARS_Z + 0.6];
};

/* ---------- the rider ---------- */

export type V3 = readonly [number, number, number];
export type Pair = readonly [V3, V3];
/**
 * How somebody holds himself, in cubes from the middle of the ski: x right, y back, z up from the keel. Left comes first.
 * Elbows and knees find their own place; `elbow` and `knee` say which way they point.
 */
export interface Body {
  hips: V3; chest: V3; head: V3; hands: Pair; feet: Pair;
  /** The way the visor points, clockwise from straight ahead. */
  look: number;
  elbow: Pair; knee: Pair;
}
const ARM = 5.2, LEG = 6.6;
const rider = new Cubes();

/** The joint between two bones of length `bone` that run from a to b, bent towards `way`. */
export function bend(a: V3, b: V3, bone: number, way: V3): V3 {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz) || 1;
  // only the part of `way` that is square to the limb counts
  const along = (way[0] * dx + way[1] * dy + way[2] * dz) / (len * len);
  const px = way[0] - dx * along, py = way[1] - dy * along, pz = way[2] - dz * along, p = Math.hypot(px, py, pz) || 1;
  const out = Math.sqrt(Math.max(0, bone * bone - (len * len) / 4)) / p;
  return [a[0] + dx / 2 + px * out, a[1] + dy / 2 + py * out, a[2] + dz / 2 + pz * out];
}
/** A row of blocks from one joint to the next. Nothing below `floor` is made. */
function limb(a: V3, b: V3, hx: number, hy: number, hz: number, c: Ink, floor: number): void {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]))));
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = a[2] + (b[2] - a[2]) * t;
    if (z >= floor) rider.block(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z - MID_Z, hx, hy, hz, ink(c));
  }
}

/** A rider. `floor` is where the water starts for a swimmer. The list is used again by the next call. */
export function riderCubes(b: Body, floor = -99): Cubes {
  rider.clear();
  const { hips, chest } = b;
  limb(hips, chest, 2, 1, 1, 'B', floor);
  limb(hips, hips, 2, 1.5, 1, 'N', floor);
  for (const s of [0, 1] as const) {
    const side = s ? 1 : -1, hand = b.hands[s], foot = b.feet[s];
    const shoulder: V3 = [chest[0] + side * 3, chest[1], chest[2] + 0.5], hip: V3 = [hips[0] + side * 1.5, hips[1], hips[2] - 0.5];
    const elbow = bend(shoulder, hand, ARM, b.elbow[s]), knee = bend(hip, foot, LEG, b.knee[s]);
    limb(shoulder, elbow, 0.5, 0.5, 0.5, 'B', floor);
    limb(elbow, hand, 0, 0.5, 0.5, 'S', floor);
    limb(hand, hand, 0.5, 0.5, 0.5, 'W', floor);
    limb(hip, knee, 0.5, 0.5, 0.5, 'N', floor);
    limb(knee, foot, 0.5, 0.5, 0.5, 'S', floor);
    limb(foot, foot, 0.5, 1.5, 0.5, 'b', floor);
  }
  helmet(b.head, b.look);
  return rider;
}
/** Round at the corners, with a dark visor to the front and a light stripe over the top. */
function helmet(at: V3, look: number): void {
  const x0 = Math.round(at[0]), y0 = Math.round(at[1]), z0 = Math.round(at[2] - MID_Z), c = Math.cos(look), s = Math.sin(look);
  for (let x = -2; x <= 2; x++) for (let y = -3; y <= 2; y++) for (let z = -2; z <= 2; z++) {
    const ry = y + 0.5, flat = Math.hypot(x, ry * 0.9);
    if (flat + Math.max(0, Math.abs(z) - 1) * 0.8 > 2.65) continue;
    // where this bit is on a helmet that looks ahead
    const fx = x * c + ry * s, fy = ry * c - x * s;
    const visor = z <= 0 && fy < -0.9 && Math.hypot(x, ry) > 1.6;
    rider.add(x0 + x, y0 + y, z0 + z, ink(visor ? 'V' : z > 0 && Math.abs(fx) < 0.6 ? 'r' : 'R'));
  }
}

/** A round bomb held up in a hand, with its fuse. */
const bomb = new Cubes();
export function bombIn(hand: V3): Cubes {
  bomb.clear();
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) {
    if (Math.hypot(x, y, z) >= 2.4) continue;
    bomb.add(hand[0] + x, hand[1] + y, hand[2] + 2 + z - MID_Z, ink(x === -1 && y === -1 && z > 0 ? 'g' : 's'));
  }
  bomb.add(hand[0], hand[1], hand[2] + 5 - MID_Z, ink('G'));
  bomb.add(hand[0], hand[1], hand[2] + 6 - MID_Z, ink('Y'));
  return bomb;
}
