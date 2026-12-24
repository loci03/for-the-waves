import { parseColor } from '../core/color';
import { Cubes } from '../gfx/voxel';
import { body, fin, type Joint } from './spine';

/* The shark as a solid that swims and bites. Head to -y, back up, its middle at the shoulder. One cube is one game pixel. */

const enum Ink { Back, Side, Flank, Belly, Under, Gill, Eye, Glint, Tooth, Gum, Throat, Scar }
const COATS = ['#2b3d51', '#46607a', '#8fa8bb', '#f6fafc', '#cbdae5', '#1c2b3b', '#04060a', '#fffde8', '#ffffff', '#b02a41', '#260c24', '#46607a'];
const boxOf = (cols: readonly string[]): Uint32Array => Uint32Array.from(cols, parseColor);
/** The colours it has in all its flat pictures. From level 6 on it has been in a fight or two. */
export const SHARK_BOX = boxOf(COATS), SCARRED_BOX = boxOf([...COATS.slice(0, 11), '#a9c3d4']);
/** Below the surface: the sea takes the colour out of it. */
export const DEEP_BOX = boxOf(['#17324a', '#10253a', '#0c1d30', '#0c1d30', '#0c1d30', '#050f1c', '#02060c', '#24415a', '#24415a', '#0c1d30', '#02060c', '#2f5672']);

/** From the snout to the root of the tail, where the shoulder is, and where the corners of the mouth are. */
const LONG = 86, SHOULDER = 28, MOUTH = 21;
/** The middle of the open mouth: along the body and up, for a shark of its own size. */
export const BITE_Y = 11 - SHOULDER, BITE_Z = -3;
const WIDE = 11.5;

/** Half the width of the body `t` cubes from the snout. */
const girth = (t: number): number =>
  (t < 26 ? WIDE * Math.sqrt(Math.max(0, 1 - ((t - 26) / 27.5) ** 2)) : 1.3 + (WIDE - 1.3) * Math.pow(1 - (t - 26) / (LONG - 26), 1.15));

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
}
export function shark({ sway, gape, k = 1, upTo = LONG }: SharkShape): Cubes {
  out.clear();
  const bend = (t: number): number => {
    const q = t / LONG;
    return Math.sin(sway - 5.4 * q) * (0.7 + q * q * 11);
  };
  // everything is worked out for a shark of its own size, and comes out `k` times as big
  const at = (t: number): Joint => {
    const s = t / k, slope = bend(s + 0.5) - bend(s - 0.5), nod = gape * Math.max(0, 32 - s);
    return { x: bend(s) * k, y: (s - SHOULDER) * k, z: nod * Math.max(0, 32 - s) * 0.0085 * k, yaw: -Math.atan(slope), dip: nod * 0.016 };
  };
  const step = k > 1.2 ? 1 : 0.7, long = Math.min(LONG, upTo) * k;

  body(out, long, at, (t) => { const w = girth(t / k); return [w * k, w * 0.94 * k]; }, (t, a, u) => {
    const s = t / k, edge = Math.abs(a);
    if (s < MOUTH && u < -0.22) return gape > 0.08 ? (u < -0.22 - 0.5 / k / WIDE - 0.12 ? -1 : Ink.Gum) : u > -0.34 && edge > 0.55 && s > 4 ? Ink.Gill : Ink.Belly;
    if (edge > 0.72 && s > 9.2 && s < 11.8 && u > 0.12 && u < 0.42) return s < 10.2 && u > 0.25 ? Ink.Glint : Ink.Eye;
    if (s > 1.6 && s < 2.8 && edge > 0.45 && edge < 0.8 && u > 0.1) return Ink.Eye;
    // five gills, and what the hooks and the nets have left
    if (s > 22.5 && s < 33 && u > -0.45 && u < 0.34 && edge > 0.6 && (s * 0.5) % 1 < 0.42) return Ink.Gill;
    if (u > 0.3 && ((s > 14 && s < 15.2) || (s > 17.4 && s < 18.4)) && a > 0.05 && a < 0.85) return Ink.Scar;
    // dark above and white below, with a ragged edge between
    const line = u + Math.sin(s * 0.9) * 0.05;
    return line > 0.42 ? Ink.Back : line > 0.02 ? Ink.Side : line > -0.2 ? Ink.Flank : u < -0.8 ? Ink.Under : Ink.Belly;
  }, step);
  if (gape > 0.08) mouth(gape, k, at, step);

  const fan = (t: number, side: number, up: number, d: readonly [number, number, number], reach: number, wide: number, sweep: number, c: number): void => {
    if (t > upTo) return;
    const j = at(t * k), w = girth(t);
    fin(out, [j.x + side * w * k * 0.85, j.y, j.z + up * w * k], d, Math.round(reach * k), wide * k, sweep, c, Ink.Gill);
  };
  // as thick as two cubes, or they would vanish seen from the edge
  for (const s of [-1, 1]) for (const thick of [0, 1]) {
    fan(27 + thick, s, -0.35, [s * 0.95, 0, -0.26], 21, 13, 0.72, Ink.Side);
    fan(58 + thick, s, -0.5, [s * 0.9, 0, -0.3], 6, 5, 0.7, Ink.Side);
  }
  fan(33, 0, 0.8, [0, 0, 1], 14, 14, 0.8, Ink.Back);
  fan(66, 0, 0.8, [0, 0, 1], 3, 4, 0.8, Ink.Back);
  if (upTo >= LONG) {
    // it leans over with the beat, so it shows from above as well
    const j = at(LONG * k), whip = Math.cos(sway - 5.4) * 0.8;
    for (const thick of [0, 1]) {
      fin(out, [j.x + thick, j.y - 3 * k, j.z], [whip, 0.25, 0.9], Math.round(17 * k), 7 * k, 0.55, Ink.Back, Ink.Gill);
      fin(out, [j.x + thick, j.y - 3 * k, j.z], [-whip * 0.8, 0.3, -0.85], Math.round(11 * k), 6 * k, 0.4, Ink.Side, Ink.Gill);
    }
  }
  return out;
}

/** The lower jaw on its hinge, gums, teeth, and the dark behind them. */
function mouth(gape: number, k: number, at: (t: number) => Joint, step: number): void {
  const hinge = at(MOUTH * k), drop = 0.12 + gape * 0.95, c = Math.cos(drop), s = Math.sin(drop), long = 19;
  const hz = hinge.z - 0.3 * WIDE * k, jaw = (t: number): Joint => ({
    x: hinge.x, y: hinge.y - c * t, z: hz - s * t, yaw: hinge.yaw, dip: -drop,
  });
  const wide = (t: number): number => girth(MOUTH - (t / k) * 0.94) * 0.9;
  body(out, long * k, jaw, (t) => [wide(t) * k, (2.6 + (1 - t / k / long) * 3) * k], (_t, a, u) =>
    (u > 0.1 ? (Math.abs(a) > 0.55 ? Ink.Gum : Ink.Throat) : u > -0.3 && Math.abs(a) > 0.8 ? Ink.Flank : u < -0.75 ? Ink.Under : Ink.Belly), step);
  // the roof of it
  for (let t = 1.5 * k; t < MOUTH * k; t += step) {
    const j = at(t), w = (girth(t / k) - 0.8) * k, z = j.z - 0.24 * girth(t / k) * k;
    for (let a = -Math.round(w); a <= w; a++) out.add(j.x + a, j.y, z, Math.abs(a) > w * 0.66 ? Ink.Gum : Ink.Throat);
  }
  // you never see out of the back of it
  const back = at((MOUTH + 1) * k), r = girth(MOUTH + 1) * k;
  for (let a = -r; a <= r; a++) for (let u = -r; u <= r * 0.3; u++) if (a * a + u * u < r * r) out.add(back.x + a, back.y, back.z + u, Ink.Throat);

  const fang = (x: number, y: number, z: number, dy: number, dz: number, n: number): void => {
    for (let i = 0; i < n; i++) {
      out.add(x, y + dy * i, z + dz * i, Ink.Tooth);
      if (i < n * 0.55) out.add(x, y + 1 + dy * i, z + dz * i, Ink.Tooth);
    }
  };
  let i = 0;
  for (let t = 1.2; t < MOUTH - 3; t += 2.7 / Math.sqrt(k), i++) {
    const up = at(t * k), w = girth(t) * k * 0.88, tall = Math.round((i % 2 ? 2.4 : 3.6) * k * (0.6 + 0.4 * gape));
    for (const side of [-1, 1]) fang(up.x + side * w, up.y, up.z - 0.36 * girth(t) * k, 0, -1, tall);
    const f = Math.min(long - 1, MOUTH - t - 1), low = jaw(f * k), lw = wide(f * k) * k * 0.86;
    for (const side of [-1, 1]) fang(low.x + side * lw, low.y - s * 2 * k, low.z + c * 2 * k, -s, c, Math.max(2, tall - 1));
  }
  // and across the front
  const tip = at(1.4 * k), end = jaw((long - 0.6) * k);
  for (let a = -3; a <= 3; a += 2) {
    fang(tip.x + a * k, tip.y, tip.z - 1.2 * k, 0, -1, Math.round(2.6 * k));
    fang(end.x + a * k, end.y - s * 2 * k, end.z + c * 1.6 * k, -s, c, Math.round(2.4 * k));
  }
}
