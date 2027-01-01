import type { Cubes } from '../gfx/voxel';

/* How to build an animal that bends, out of cubes: a round body along a spine, with fins on it. Head to -y, back up. */

/** A point of a spine: where it is, and how it leans to the side (`yaw`) and nose down (`dip`) there. */
export interface Joint { x: number; y: number; z: number; yaw: number; dip: number }
/**
 * A round body along a spine. For each step from 0 to `len`: `at` puts the spine there, `size` gives half the width and
 * half the height, and `ink` the colour of a spot `a` to the side and `u` up, both -1 to 1: below 0 leaves it open. Bodies
 * bigger than a dolphin can take a `step` of a whole cube.
 */
export function body(out: Cubes, len: number, at: (t: number) => Joint, size: (t: number) => readonly [number, number], ink: (t: number, a: number, u: number) => number, step = 0.7): void {
  for (let t = 0; t <= len; t += step) {
    const j = at(t), [w, h] = size(t), cy = Math.cos(j.yaw), sy = Math.sin(j.yaw), sd = Math.sin(j.dip), cd = Math.cos(j.dip);
    // how fast it widens here: a snout looks forwards, a tail back
    const taper = out.lean ? (size(Math.min(len, t + 1))[0] - size(Math.max(0, t - 1))[0]) / 2 : 0, lean = 1 / Math.sqrt(1 + taper * taper), T = -taper * lean;
    for (let a = -Math.round(w); a <= Math.round(w); a++) for (let u = -Math.round(h); u <= Math.round(h); u++) {
      if ((a / (w + 0.35)) ** 2 + (u / (h + 0.35)) ** 2 > 1) continue;
      // hollow inside
      if ((a / Math.max(0.1, w - 1.2)) ** 2 + (u / Math.max(0.1, h - 1.2)) ** 2 < 1 && w > 1.6 && h > 1.6) continue;
      const c = ink(t, a / Math.max(1, w), u / Math.max(1, h));
      if (c < 0) continue;
      const x = j.x + a * cy, y = j.y + a * sy + u * sd, z = j.z + u * cd;
      if (!out.lean) { out.add(x, y, z, c); continue; }
      const na = a / (w * w + 0.1), nu = u / (h * h + 0.1), n = lean / (Math.sqrt(na * na + nu * nu) || 1), A = na * n, U = nu * n;
      out.hide(x, y, z, c, A * cy - T * sy, A * sy + U * sd + T * cy * cd, U * cd - T * sd);
    }
  }
}
/** A flat fin from `from`, `reach` cubes long towards (dx, dy, dz), `wide` cubes deep at its root and swept back. */
export function fin(out: Cubes, from: readonly [number, number, number], d: readonly [number, number, number], reach: number, wide: number, sweep: number, c: number, tip = c): void {
  for (let i = 0; i <= reach; i++) {
    const w = wide * (1 - i / (reach + 1));
    for (let k = 0; k <= w; k += 0.8) out.add(from[0] + d[0] * i, from[1] + d[1] * i + i * sweep + k, from[2] + d[2] * i, i > reach - 1.5 ? tip : c);
  }
}
