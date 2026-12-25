import { parseColor } from '../core/color';
import { clamp } from '../core/math';
import { Cubes } from '../gfx/voxel';
import { body, type Joint } from './spine';

/*
 * The shark: one solid animal for every picture of it, from the shape under your ski to the teeth that close on you. Head to
 * -y, back up, its middle at the shoulder. One cube is one game pixel, however big it is asked for.
 *
 * It is an old great white, not a cartoon of one: near black above, a dirty white below, flat eyes that roll back when it
 * bites, a jaw that comes out of its head, a torn fin, and a harpoon somebody left in it long ago.
 */

const enum Ink { Back, Side, Flank, Belly, Under, Gill, Eye, White, Tooth, Gum, Throat, Scar, Blood, Iron }
const COATS = [
  '#151e27', '#293742', '#566975', '#d3dad6', '#94a5aa', '#080d12', '#010203', '#c9d2cc', '#f4efdc', '#8a1a2a', '#16040a', '#293742',
  '#a5182c', '#5b4a42',
];
const boxOf = (cols: readonly string[]): Uint32Array => Uint32Array.from(cols, parseColor);
/** From level 6 on the marks of a fight or two show. */
export const SHARK_BOX = boxOf(COATS), SCARRED_BOX = boxOf(COATS.map((c, i) => (i === Ink.Scar ? '#9fb2ba' : c)));
/** Below the surface: the sea takes the colour out of it. */
export const DEEP_BOX = boxOf([
  '#10222f', '#0b1a26', '#07131d', '#07131d', '#07131d', '#020a12', '#010409', '#1c3442', '#1c3442', '#07131d', '#010409', '#284a5b',
  '#07131d', '#1b2f36',
]);

/** From the snout to the fork of the tail, where the shoulder is, and where the corners of the mouth are. */
const LONG = 104, SHOULDER = 34, MOUTH = 24;
/** The middle of the open mouth: along the body and up, for a shark of its own size. */
export const BITE_Y = 11 - SHOULDER, BITE_Z = -5;
const WIDE = 13;

/** Half its width `t` cubes from the snout: a blunt cone, a bull's shoulders, and nothing but muscle down to the tail. */
const girth = (t: number): number => {
  if (t < 32) return 1.6 + (WIDE - 1.6) * Math.sin((Math.PI / 2) * Math.pow(t / 32, 0.72));
  if (t < 40) return WIDE;
  return 1.9 + (WIDE - 1.9) * Math.pow(clamp(1 - (t - 40) / (LONG - 44), 0, 1), 1.12);
};
/** And half its height: flat on the head, deep behind the gills. */
const depth = (t: number): number => girth(t) * (t < 34 ? 0.78 + 0.2 * (t / 34) : 0.98);

const out = new Cubes();
export interface SharkShape {
  /** Runs on with every stroke of the tail. */
  sway: number;
  /** How far the jaws are open, 0 to 1. */
  gape: number;
  /** Cubes per cube: the head that comes up under you is not that of a shark in the distance. */
  k?: number;
  /** Only the front of it, up to here (from the snout). */
  upTo?: number;
  /** It has eaten: there is blood round its mouth. */
  fed?: boolean;
  /** How far it bends its whole body to one side, -1 to 1. */
  curl?: number;
}
export function shark({ sway, gape, k = 1, upTo = LONG, fed = false, curl = 0 }: SharkShape): Cubes {
  out.clear();
  const bend = (t: number): number => {
    const q = t / LONG;
    return Math.sin(sway - 5.4 * q) * (0.6 + q * q * 12) + curl * 26 * (q - 0.33) * Math.abs(q - 0.33) * 2.2;
  };
  // everything is worked out for a shark of its own size, and comes out `k` times as big
  const at = (t: number): Joint => {
    const s = t / k, slope = bend(s + 0.5) - bend(s - 0.5), nod = gape * Math.max(0, 34 - s);
    return { x: bend(s) * k, y: (s - SHOULDER) * k, z: nod * Math.max(0, 34 - s) * 0.0088 * k, yaw: -Math.atan(slope), dip: nod * 0.017 };
  };
  const step = k > 1.2 ? 1 : 0.7, long = Math.min(LONG - 4, upTo) * k, rolled = gape > 0.5;

  body(out, long, at, (t) => [girth(t / k) * k, depth(t / k) * k], (t, a, u) => {
    const s = t / k, edge = Math.abs(a);
    if (s < MOUTH && u < -0.18) {
      if (gape > 0.08) return u < -0.3 - 0.5 / k / WIDE ? -1 : Ink.Gum;
      // shut, its teeth still show
      if (u > -0.36 && s > 3) return Math.floor(s * k) % 3 ? Ink.Gill : Ink.Tooth;
      return fed && Math.sin(s * 2.1 + a * 7) > 0.35 ? Ink.Blood : Ink.Belly;
    }
    // a small flat eye, sunk under a ridge that slants down to the snout
    const e = s - 12.6;
    if (edge > 0.62 && Math.abs(e) < 2.7 && u > 0.06 && u < 0.62 + e * 0.06) {
      if (Math.abs(e) < 1.7 && u > 0.14 && u < 0.46 + e * 0.05) return rolled ? Ink.White : Ink.Eye;
      return Ink.Gill;
    }
    if (s > 3 && s < 4.4 && edge > 0.42 && edge < 0.78 && u > 0) return Ink.Eye;
    // five long gills
    if (s > 26 && s < 38 && u > -0.62 && u < 0.36 && edge > 0.5 && ((s - 26) / 2.4) % 1 < 0.42) return Ink.Gill;
    // what hooks, nets and others of its kind have left
    if (u > 0.25 && a > -0.5 && a < 0.72 && Math.abs(((s - 13 - a * 5) % 5.2) - 2.6) < 0.55 && s > 14 && s < 27) return Ink.Scar;
    if (u > 0.05 && a < -0.35 && s > 52 && s < 72 && Math.abs(((s + u * 9) % 6) - 3) < 0.6) return Ink.Scar;
    // dark above and white below, with a torn edge between
    const line = u + Math.sin(s * 0.8) * 0.05 + Math.sin(s * 2.9 + a) * 0.05;
    if (fed && s < 30 && line < 0.05 && Math.sin(s * 1.7 + u * 6) + Math.sin(a * 9 + s) > 0.95) return Ink.Blood;
    return line > 0.36 ? Ink.Back : line > 0 ? Ink.Side : line > -0.24 ? Ink.Flank : u < -0.82 ? Ink.Under : Ink.Belly;
  }, step);
  if (gape > 0.08) mouth(gape, k, at, step, fed);

  const blade = (t: number, side: number, up: number, d: readonly [number, number, number], reach: number, wide: number, sweep: number, c: number, torn = 0): void => {
    if (t > upTo) return;
    const j = at(t * k);
    fin([j.x + side * girth(t) * k * 0.85, j.y, j.z + up * depth(t) * k], d, reach * k, wide * k, sweep, c, torn);
  };
  // as thick as two cubes, or they would vanish seen from the edge
  for (const s of [-1, 1]) for (const thick of [0, 1, 2]) {
    blade(33 + thick, s, -0.32 - thick * 0.08, [s * 0.94, 0, -0.3], 29 - thick * 2, 15 - thick, 0.78, thick === 2 ? Ink.Flank : thick ? Ink.Side : Ink.Back, s < 0 ? 2 : 0);
    blade(70 + thick, s, -0.5, [s * 0.88, 0, -0.34], 8, 6, 0.7, Ink.Side);
  }
  blade(41, 0, 0.8, [0, 0, 1], 21, 18, 0.72, Ink.Back, 3);
  blade(41, 0.09, 0.8, [0, 0, 1], 19, 17, 0.72, Ink.Side, 3);
  blade(80, 0, 0.8, [0, 0, 1], 4, 5, 0.8, Ink.Back);
  harpoon(k, at, upTo);
  if (upTo >= LONG) {
    // the tail leans over with the beat, so it shows from above as well
    const j = at((LONG - 5) * k), whip = Math.cos(sway - 5.4) * 0.85;
    for (const thick of [0, 1]) {
      fin([j.x + thick, j.y - 2 * k, j.z], [whip, 0.42, 0.88], 24 * k, 9 * k, 0.42, Ink.Back, 2);
      fin([j.x + thick, j.y - 2 * k, j.z], [-whip * 0.8, 0.42, -0.84], 18 * k, 8 * k, 0.34, Ink.Side, 0);
    }
  }
  return out;
}

/** A blade of a fin, `reach` long, `wide` at its root and swept back. `torn` is how many bites are out of its back edge. */
function fin(from: readonly [number, number, number], d: readonly [number, number, number], reach: number, wide: number, sweep: number, c: number, torn: number): void {
  for (let i = 0; i <= reach; i++) {
    const q = i / (reach + 1), hollow = 0.16 * Math.sin(q * Math.PI);
    let w = wide * (Math.pow(1 - q, 0.9) - hollow);
    for (let n = 0; n < torn; n++) {
      const off = Math.abs(q - (0.3 + n * 0.23)) * 9;
      if (off < 1) w -= wide * 0.24 * (1 - off) * (n % 2 ? 1 : 0.7);
    }
    for (let m = 0; m <= Math.max(1, w); m += 0.8) {
      out.add(from[0] + d[0] * i, from[1] + d[1] * i + i * sweep + m, from[2] + d[2] * i, m > w - 1.4 && i > 3 ? Ink.Gill : c);
    }
  }
}

/** Snapped off short, and healed in behind the fin. */
function harpoon(k: number, at: (t: number) => Joint, upTo: number): void {
  if (upTo < 62) return;
  const j = at(58 * k), z = j.z + depth(58) * k * 0.8, x = j.x + 3 * k;
  for (let i = 0; i < 10 * k; i += 0.8) for (const o of [0, 1]) out.add(x + i * 0.3 + o, j.y + i * 0.62, z + i * 0.72, Ink.Iron);
}

/** The lower jaw on its hinge, the upper one pushed out under the snout, and the dark behind them. */
function mouth(gape: number, k: number, at: (t: number) => Joint, step: number, fed: boolean): void {
  const hinge = at(MOUTH * k), drop = 0.1 + gape * 1.02, c = Math.cos(drop), s = Math.sin(drop), long = 21;
  const hz = hinge.z - 0.32 * WIDE * k, jaw = (t: number): Joint => ({
    x: hinge.x, y: hinge.y - c * t, z: hz - s * t, yaw: hinge.yaw, dip: -drop,
  });
  const wide = (t: number): number => girth(MOUTH - (t / k) * 0.98) * 0.86;
  body(out, long * k, jaw, (t) => [wide(t) * k, (2.4 + (1 - t / k / long) * 3.4) * k], (t, a, u) => {
    const edge = Math.abs(a);
    if (u > 0.1) return edge > 0.6 ? Ink.Gum : Ink.Throat;
    if (fed && Math.sin(t * 1.3 / k + a * 8) > 0.25) return Ink.Blood;
    return u > -0.3 && edge > 0.8 ? Ink.Flank : u < -0.75 ? Ink.Under : Ink.Belly;
  }, step);
  // the upper jaw comes forward and down as it opens: gums first
  const push = gape * 3.2 * k;
  for (let t = 1.5 * k; t < MOUTH * k; t += step) {
    const j = at(t), w = (girth(t / k) - 0.6) * k, z = j.z - 0.2 * girth(t / k) * k;
    for (let a = -Math.round(w); a <= w; a++) {
      const lip = Math.abs(a) > w * 0.7;
      out.add(j.x + a, j.y, z, lip ? Ink.Gum : Ink.Throat);
      if (lip) for (let d = 1; d <= push; d++) out.add(j.x + a, j.y - d * 0.35, z - d, Ink.Gum);
    }
  }
  // you never see out of the back of it
  const back = at((MOUTH + 1) * k), r = girth(MOUTH + 1) * k;
  for (let a = -r; a <= r; a++) for (let u = -r * 1.1; u <= r * 0.3; u++) if (a * a + u * u < r * r * 1.1) out.add(back.x + a, back.y, back.z + u, Ink.Throat);

  /** A blade, wide at the gum and ragged: no two are as long, and here and there one is missing. */
  const tooth = (x: number, y: number, z: number, dy: number, dz: number, n: number): void => {
    for (let i = 0; i < n; i++) {
      const half = ((n - i) / n) * 1.25 * Math.sqrt(k);
      for (let b = -Math.round(half); b <= Math.round(half); b++) out.add(x, y + b * 0.9 + dy * i, z + dz * i, Ink.Tooth);
    }
  };
  let i = 0;
  for (let t = 1.6; t < MOUTH - 3; t += 3.1 / Math.sqrt(k), i++) {
    const rag = [1, 0.62, 0.86, 0.7, 1.08, 0.55][i % 6]!, up = at(t * k), w = girth(t) * k * 0.88;
    const tall = Math.max(2, Math.round(4.6 * k * rag * (0.55 + 0.45 * gape)));
    for (const side of [-1, 1]) {
      if ((i + (side > 0 ? 2 : 0)) % 7 !== 5) tooth(up.x + side * w, up.y - push * 0.35, up.z - 0.3 * girth(t) * k - push, 0, -1, tall);
      const f = Math.min(long - 1, MOUTH - t - 1), low = jaw(f * k), lw = wide(f * k) * k * 0.84;
      if ((i + (side > 0 ? 3 : 1)) % 6 !== 4) tooth(low.x + side * lw, low.y - s * 2 * k, low.z + c * 2 * k, -s, c, Math.max(2, Math.round(tall * 0.8)));
    }
  }
  // the long ones, across the front
  const tip = at(1.6 * k), end = jaw((long - 0.6) * k);
  for (let a = -2; a <= 2; a++) {
    tooth(tip.x + a * 1.5 * k, tip.y - push * 0.35, tip.z - 1.4 * k - push, 0, -1, Math.round((a % 2 ? 4.2 : 3.4) * k));
    tooth(end.x + a * 1.5 * k, end.y - s * 2 * k, end.z + c * 1.8 * k, -s, c, Math.round((a % 2 ? 3 : 3.8) * k));
  }
}
