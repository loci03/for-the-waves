import { parseColor } from '../core/color';
import { Cubes } from '../gfx/voxel';

/* The animals of the bay as solids that bend: head to -y, back up. One cube is one game pixel. */

const boxOf = (...cols: string[]): Uint32Array => Uint32Array.from(cols, parseColor);

const out = new Cubes();
/** A point of a spine: where it is, and how it leans to the side (`yaw`) and nose down (`dip`) there. */
interface Joint { x: number; y: number; z: number; yaw: number; dip: number }
/**
 * A round body along a spine. For each step from 0 to `len`: `at` puts the spine there, `size` gives half the width and
 * half the height, and `ink` the colour of a spot `a` to the side and `u` up, both -1 to 1.
 */
function body(len: number, at: (t: number) => Joint, size: (t: number) => readonly [number, number], ink: (t: number, a: number, u: number) => number): void {
  for (let t = 0; t <= len; t += 0.7) {
    const j = at(t), [w, h] = size(t), cy = Math.cos(j.yaw), sy = Math.sin(j.yaw), sd = Math.sin(j.dip), cd = Math.cos(j.dip);
    for (let a = -Math.round(w); a <= Math.round(w); a++) for (let u = -Math.round(h); u <= Math.round(h); u++) {
      if ((a / (w + 0.35)) ** 2 + (u / (h + 0.35)) ** 2 > 1) continue;
      // hollow inside
      if ((a / Math.max(0.1, w - 1.2)) ** 2 + (u / Math.max(0.1, h - 1.2)) ** 2 < 1 && w > 1.6 && h > 1.6) continue;
      out.add(j.x + a * cy, j.y + a * sy + u * sd, j.z + u * cd, ink(t, a / Math.max(1, w), u / Math.max(1, h)));
    }
  }
}
/** A flat fin from `from`, `reach` cubes long towards (dx, dy, dz), `wide` cubes deep at its root and swept back. */
function fin(from: readonly [number, number, number], d: readonly [number, number, number], reach: number, wide: number, sweep: number, c: number, tip = c): void {
  for (let i = 0; i <= reach; i++) {
    const w = wide * (1 - i / (reach + 1));
    for (let k = 0; k <= w; k += 0.8) out.add(from[0] + d[0] * i, from[1] + d[1] * i + i * sweep + k, from[2] + d[2] * i, i > reach - 1.5 ? tip : c);
  }
}

/* ---------- dolphins ---------- */

const enum Dol { Back, Side, Belly, Dark, Eye, Shine }
export const DOLPHIN_BOX = boxOf('#3f6a92', '#6f9cc4', '#eef0ea', '#2e4a66', '#05070c', '#a8cfe8');
const DOLPHIN = 27;
/** `arch` above 0 curls nose and tail down, as at the top of a leap. `beat` -1 to 1 is where the tail is in its stroke. */
export function dolphin(arch: number, beat: number): Cubes {
  out.clear();
  const at = (t: number): Joint => {
    const q = t / DOLPHIN - 0.45, tail = Math.max(0, q - 0.2);
    return { x: 0, y: q * DOLPHIN, z: -arch * 14 * q * q + beat * tail * tail * 26, yaw: 0, dip: -arch * q * 1.1 };
  };
  body(DOLPHIN, at, (t) => {
    const q = t / DOLPHIN;
    const r = q < 0.12 ? 0.7 + q * 3 : q < 0.42 ? 1.6 + 2.2 * Math.sin(((q - 0.12) / 0.3) * Math.PI * 0.5) : 3.8 * Math.pow(1 - (q - 0.42) / 0.62, 1.05) + 0.3;
    return [r * 0.95, r];
  }, (t, a, u) => {
    const q = t / DOLPHIN;
    if (q > 0.19 && q < 0.23 && Math.abs(a) > 0.7 && u > -0.4 && u < 0.4) return Dol.Eye;
    if (q < 0.13) return u < 0 ? Dol.Belly : Dol.Side;
    if (u > 0.55 && Math.abs(a) < 0.3 && q > 0.25 && q < 0.7) return Math.round(t) % 3 ? Dol.Back : Dol.Shine;
    return u > 0.3 ? Dol.Back : u > -0.35 || q > 0.8 ? Dol.Side : Dol.Belly;
  });
  const mid = at(DOLPHIN * 0.46), side = at(DOLPHIN * 0.33), end = at(DOLPHIN);
  fin([0, mid.y - 2, mid.z + 3.4], [0, 0.35, 1], 4, 4.5, 0.5, Dol.Dark);
  for (const s of [-1, 1]) {
    fin([s * 2.6, side.y - 1, side.z - 1.6], [s * 0.85, 0, -0.5], 5, 3, 0.7, Dol.Dark);
    fin([s * 0.5, end.y - 2.2, end.z], [s, 0, beat * 0.12], 5, 3.4, 0.55, Dol.Dark);
  }
  return out;
}

/* ---------- alligators ---------- */

const enum Gat { Back, Dark, Ridge, Belly, Eye, Pupil, Tooth, Mouth }
export const GATOR_BOX = boxOf('#3a7a45', '#1f4a2a', '#57a35f', '#b9b878', '#ffd23a', '#0e1f14', '#fbf7e4', '#d8566a');
/** Its eyes while it is after you. */
export const GATOR_MAD = boxOf('#3a7a45', '#1f4a2a', '#57a35f', '#b9b878', '#ff5a2a', '#0e1f14', '#fbf7e4', '#d8566a');
/** The water comes up to here on one that swims: eyes, snout and ridges are all that is left. */
export const GATOR_FLOAT = 3.6;
const GATOR = 36;
/** `sway` runs on with every stroke of the tail. `gape` 0 to 1 opens the jaws, `walk` is on its feet. */
export function gator(sway: number, gape: number, walk: number): Cubes {
  out.clear();
  const at = (t: number): Joint => {
    const back = Math.max(0, (t - 13) / (GATOR - 13)), x = Math.sin(sway - back * 3.4) * back * 5.5, head = t < 11 ? Math.sin(sway) * (11 - t) * 0.05 : 0;
    return { x: x + head, y: t - 16, z: 3 - back * 1.2, yaw: -Math.cos(sway - back * 3.4) * back * 0.6, dip: 0 };
  };
  // the lower jaw first, then the rest from the snout back
  body(10, (t) => ({ ...at(t), z: 1.6 }), (t) => [t < 6 ? 1.3 + t * 0.1 : 2.3, 0.4], (t, a) => (gape > 0.1 && Math.abs(a) < 0.7 && t > 1 ? Gat.Mouth : Gat.Belly));
  body(GATOR, (t) => { const j = at(t); return t < 9 ? { ...j, z: 3.2 + gape * (9 - t) * 0.75 } : j; }, (t) => {
    if (t < 7) return [1.4 + (t < 2 ? 0.3 : 0) + t * 0.08, 0.8];
    if (t < 11) return [2.6, 1.5];
    if (t < 21) return [3 + Math.sin(((t - 11) / 10) * Math.PI) * 1.3, 2.2];
    return [3 * (1 - (t - 21) / 16.5), 2 * (1 - (t - 21) / 18)];
  }, (t, a, u) => {
    if (u < -0.4) return t < 9 && gape > 0.1 ? Gat.Mouth : Gat.Belly;
    const plate = Math.round(t) % 3 === 0;
    return t < 9 ? (plate ? Gat.Dark : Gat.Back) : plate && Math.abs(a) < 0.75 ? Gat.Ridge : Math.abs(a) > 0.8 ? Gat.Dark : Gat.Back;
  });
  // two rows of scales that become one along the tail
  for (let t = 11; t < GATOR - 1; t += 1.6) {
    const j = at(t), top = j.z + (t < 21 ? 2.6 : 2.4 * (1 - (t - 21) / 20) + 0.6);
    if (t < 23) for (const s of [-1.4, 1.4]) out.add(j.x + s, j.y, top, Gat.Dark); else out.add(j.x, j.y, top + 0.4, Gat.Ridge);
  }
  const brow = at(8.5);
  for (const s of [-1, 1]) {
    out.add(brow.x + s * 1.8, brow.y, 5.2 + gape * 0.6, Gat.Back); out.add(brow.x + s * 1.8, brow.y - 0.9, 5.4 + gape * 0.6, Gat.Eye);
    out.add(brow.x + s * 1.8, brow.y - 0.4, 6.1 + gape * 0.6, Gat.Pupil);
    out.add(brow.x * 0.4 + s, -15.6, 4.2 + gape * 6, Gat.Dark);  // nostrils
    for (let t = 0.6; t < 7; t += 1.9) {
      const j = at(t);
      out.add(j.x + s * 1.7, j.y, 2.6 + gape * (9 - t) * 0.75, Gat.Tooth);
      if (gape > 0.1) out.add(j.x + s * 1.5, j.y + 0.9, 2.4, Gat.Tooth);
    }
    for (const [t, phase] of [[13, 0], [20, Math.PI]] as const) {
      const j = at(t), swing = Math.sin(sway * 2 + phase + (s > 0 ? Math.PI : 0)) * walk;
      for (let i = 0; i <= 4; i++) for (let w = 0; w < 2; w++) out.add(j.x + s * (3.4 + i * 0.8), j.y + swing * i * 0.8 + w, 2.6 - i * 0.6, i > 3 ? Gat.Dark : Gat.Back);
    }
  }
  return out;
}

/* ---------- barracudas ---------- */

const enum Bar { Back, Side, Belly, Dark, Eye, Tooth }
export const BARRA_BOX = boxOf('#3f7a63', '#94c9ad', '#eef7f0', '#1c3a30', '#0b0f0d', '#ffffff');
const BARRA = 26;
/** `sway` runs on with every stroke of the tail, `gape` 0 to 1 opens the jaws. */
export function barracuda(sway: number, gape: number): Cubes {
  out.clear();
  const at = (t: number): Joint => {
    const q = t / BARRA, k = 0.25 + q * q * 2.6;
    return { x: Math.sin(sway - q * 4.2) * k, y: t - 12, z: 0, yaw: -Math.cos(sway - q * 4.2) * q * 0.5, dip: 0 };
  };
  body(BARRA, at, (t) => {
    const q = t / BARRA;
    return q < 0.24 ? [0.7 + q * 3, 0.8 + q * 5] : [1.5 * Math.pow(1 - (q - 0.24) / 0.8, 0.5), 2.1 * Math.pow(1 - (q - 0.24) / 0.82, 0.55)];
  }, (t, a, u) => {
    if (t > 5 && t < 6.2 && Math.abs(a) > 0.6 && u > -0.2) return Bar.Eye;
    if (t < 5 && u < 0 && gape > 0.1) return Bar.Tooth;
    if (u > 0.4) return Bar.Back;
    return u < -0.4 ? Bar.Belly : t > 7 && Math.round(t) % 3 === 0 ? Bar.Back : Bar.Side;
  });
  // the lower jaw sticks out, and drops
  for (let t = -1; t < 6; t += 0.8) { const j = at(Math.max(0, t)); out.add(j.x, t - 12, -1.2 - gape * (6 - t) * 0.6, t < 5 && gape > 0.1 && Math.round(t) % 2 === 0 ? Bar.Tooth : Bar.Belly); }
  const f1 = at(10), f2 = at(17), end = at(BARRA);
  fin([f1.x, f1.y, 2], [0, 0, 1], 2, 3, 0.8, Bar.Dark); fin([f2.x, f2.y, 1.6], [0, 0, 1], 2, 3, 0.8, Bar.Dark); fin([f2.x, f2.y, -1.6], [0, 0, -1], 2, 3, 0.8, Bar.Dark);
  for (const s of [-1, 1]) { fin([end.x, end.y - 1, 0], [s * 0.35, 0.9, s * 0.8], 4, 2, 0.1, Bar.Dark); fin([f1.x + s * 1.4, f1.y - 3, -0.6], [s * 0.8, 0, -0.3], 2, 2, 0.8, Bar.Dark); }
  return out;
}

/* ---------- gulls and baitfish ---------- */

const enum Gull { White, Grey, Black, Beak }
export const GULL_BOX = boxOf('#ffffff', '#9fb0c4', '#20262e', '#ffa21f');
/** `flap` -1 to 1: wings down, wings up. */
export function gull(flap: number): Cubes {
  out.clear();
  body(9, (t) => ({ x: 0, y: t - 4.5, z: 0, yaw: 0, dip: 0 }), (t) => (t < 2 ? [1, 1] : t < 7 ? [1.3, 1.2] : [1, 0.4]), () => Gull.White);
  out.add(0, -5.6, 0, Gull.Beak); out.add(0, -6.4, -0.3, Gull.Beak);
  for (const s of [-1, 1]) {
    out.add(s, -3.6, 0.8, Gull.Black);
    // the hand follows the arm a little late
    const arm = flap * 0.75 + 0.12, hand = flap * 0.35 - 0.15;
    let x = 1, z = 0.6;
    for (let i = 0; i < 10; i++) {
      const bend = i < 5 ? arm : hand;
      x += Math.cos(bend); z += Math.sin(bend);
      const back = i < 4 ? -i * 0.4 : (i - 6) * 0.8, deep = i < 5 ? 3 : i < 8 ? 2 : 1;
      for (let k = 0; k <= deep; k++) out.add(s * x, -1.6 + back + k, z, i > 7 ? Gull.Black : k === 0 ? Gull.White : Gull.Grey);
    }
  }
  return out;
}

export const FISH_BOX = boxOf('#2f7f96', '#7fd4e8', '#f2fcff', '#0b2a38');
/** `tail` -1 to 1. */
export function baitfish(tail: number): Cubes {
  out.clear();
  body(9, (t) => ({ x: Math.max(0, t - 4) ** 2 * 0.06 * tail, y: t - 4.5, z: 0, yaw: 0, dip: 0 }), (t) => (t < 6 ? [0.9 + Math.sin((t / 6) * Math.PI) * 0.7, 1.4] : [0.3, 0.6]),
    (t, a, u) => (t > 0.6 && t < 2 && Math.abs(a) > 0.6 ? 3 : u > 0.4 && Math.abs(a) < 0.5 ? 0 : u > -0.4 ? 1 : 2));
  for (const s of [-1, 1]) fin([1.5 * tail, 3.6, 0], [s * 0.6, 0.8, s * 0.5], 2, 1.2, 0, 0);
  return out;
}
