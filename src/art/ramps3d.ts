import { KICKER, MEGA, deckAt, type RampShape } from '../core/ramp';
import { Cubes } from '../gfx/voxel';
import { Carver, type Model } from './carve';

/* The floating ramps, as solids: a curved deck on two floats. One cube is one game pixel, the lip to -y, the sea at z = 0. */

/** A cube of height shows as this much of a pixel: the camera looks down at the bay. */
export const SHOWS = 0.514;
/** As bright as the top of a cube. */
export const EVEN = 0.86;
/** Only what stands this far in front of the rest gets a seam: more than one step of the deck. */
export const RAMP_SEAM = 6;

export interface Ramp3d {
  /** The deck goes in with a glow of `EVEN`, or every step up the curve would show. */
  deck: Model;
  under: Model;
  /** The arrows on the deck, from the water up. They light up one after the other. */
  arrows: readonly Cubes[];
  /** Colours of an arrow: unlit, lit. */
  off: Uint32Array; on: Uint32Array;
  /** The corners of the lip, where the flags stand. */
  corner: readonly [number, number, number];
  shape: RampShape;
}

const INKS = {
  Y: '#ffd84a', y: '#f2b41d', H: '#ffdf66', h: '#f7c93c', L: '#f7c02c', l: '#dd9d12', o: '#d8930f', C: '#00f5ff', c: '#0aa7c4', W: '#e8f4ff', w: '#a9bccb', M: '#ff0080', m: '#a80a5c',
  S: '#5f7ba6', s: '#33476b', K: '#17213a', B: '#2fa8ff', b: '#155f9e',
};
/** From the foot to the lip, in the sun more and more, and the gaps between the planks. */
const PAINT = [['L', 'Y', 'H'], ['l', 'y', 'h']] as const;
const deckZ = (s: RampShape, y: number): number => 2 + Math.round(deckAt(s, -y) / SHOWS);

function build(s: RampShape, mega: boolean): Pick<Ramp3d, 'deck' | 'under'> {
  const deck = new Carver(INKS), c = new Carver(INKS), { half, len } = s, rail = mega ? 2 : 1;
  for (let y = -len; y <= len; y++) {
    const top = deckZ(s, y), row = len - y;
    for (let x = 0; x <= half; x++) {
      // planks with a hazard strip down each side, a white lip with a cyan line under it, and a white foot
      const strip = x >= half - (mega ? 6 : 4) && x <= half - (mega ? 4 : 3), lit = row % 8 < 4;
      const ink = y <= -len + 1 || row === 0 ? 'W' : y === -len + 2 || row === 1 ? 'C' : strip ? (lit ? 'M' : 'W') : PAINT[row % 8 === 7 ? 1 : 0]![Math.min(2, Math.floor((row / (2 * len)) * 3))]!;
      deck.pair(x, y, top, ink); deck.pair(x, y, top - 1, x === half ? 'c' : ink);
      // the wall under the lip: warning stripes over a steel frame
      if (y === -len) for (let z = 0; z < top; z++) {
        const down = top - z, stripes = mega ? 7 : 5;
        c.pair(x, y, z, down <= 1 ? 'c' : down <= stripes ? ((x + z) % 6 < 3 ? 'M' : 'W') : frame(x, z, half));
      }
    }
    // the sides: steel lattice under a cyan rail
    for (let z = 0; z < top; z++) c.pair(half, y, z, top - z <= 1 ? 'c' : frame(row, z, len * 2));
    for (let z = 1; z <= rail; z++) deck.pair(half, y, top + z, 'C');
  }
  // a float down each side, in the colours of a swimming lane, and a roller under the wall
  const wide = mega ? 5 : 4;
  for (let y = -len + 1; y <= len - 2; y++) for (let x = 0; x < wide; x++) for (let z = 0; z <= (mega ? 4 : 3); z++) {
    const edge = (x === wide - 1 ? 1 : 0) + (z === (mega ? 4 : 3) ? 1 : 0) + (y === -len + 1 || y === len - 2 ? 1 : 0);
    if (edge < 2) c.pair(half + 1 + x, y, z, (len - y) % 10 < 5 ? (z > 1 ? 'W' : 'w') : (z > 1 ? 'B' : 'b'));
  }
  return { deck: deck.done(), under: c.done() };
}
/** Steel posts with a brace leaning between each two, `u` along the wall and `z` up it. */
function frame(u: number, z: number, long: number): string {
  const a = u % 9;
  return a < 2 || u === long ? 'S' : Math.abs(a - 2 - ((z >> 1) % 7)) < 1 ? 's' : 'K';
}

/** A chevron pointing up the deck, its tip `at` rows from the foot. */
function arrow(s: RampShape, at: number, reach: number, thick: number): Cubes {
  const cubes = new Cubes();
  for (let x = -reach; x <= reach; x++) for (let t = 0; t < thick; t++) {
    const y = s.len - at + Math.abs(x) + t;
    if (y < s.len - 1) for (let down = 0; down < 2; down++) cubes.add(x, y + 0.2, deckZ(s, y) + 0.3 - down, 0);
  }
  return cubes;
}
const ink = (col: string): Uint32Array => new Carver({ a: col }).box;

export const KICKER_3D: Ramp3d = {
  ...build(KICKER, false), shape: KICKER,
  arrows: [11, 19].map((at) => arrow(KICKER, at, 5, 3)), off: ink('#a8480a'), on: ink('#ff5a1a'),
  corner: [KICKER.half, -KICKER.len, deckZ(KICKER, -KICKER.len)],
};
export const MEGA_3D: Ramp3d = {
  ...build(MEGA, true), shape: MEGA,
  arrows: [13, 22, 31].map((at) => arrow(MEGA, at, 8, 4)), off: ink('#7a22cc'), on: ink('#ff3df0'),
  corner: [MEGA.half, -MEGA.len, deckZ(MEGA, -MEGA.len)],
};

/** Pennants on the lip of the big one, flapping. */
const flags = new Cubes();
export const FLAG_BOX = new Carver({ P: '#dfeaf2', M: '#ff0080', C: '#00f5ff', L: '#ffe600' }).box;
export function pennants(t: number): Cubes {
  flags.clear();
  const [cx, cy, cz] = MEGA_3D.corner;
  for (const side of [-1, 1]) {
    const x = side * cx;
    for (let z = 0; z <= 15; z++) flags.add(x, cy, cz + z, 0);
    flags.add(x, cy, cz + 16, 3);
    for (let i = 1; i <= 10; i++) {
      const sway = Math.sin(t * 9 - i * 0.6 + side) * i * 0.16, high = 7 - Math.round(i * 0.65);
      for (let z = 0; z <= high; z++) flags.add(x + sway, cy + i, cz + 15 - (i * 0.3 + z), side < 0 ? 1 : 2);
    }
  }
  return flags;
}
/** Lamps on the lip of the small one. */
export function lamps(): Cubes {
  flags.clear();
  const [cx, cy, cz] = KICKER_3D.corner;
  for (const side of [-1, 1]) for (let z = 1; z <= 3; z++) flags.add(side * cx, cy, cz + z, z === 3 ? 3 : 0);
  return flags;
}
