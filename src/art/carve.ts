import { parseColor } from '../core/color';
import { Live, Px } from '../gfx/px';
import { Cubes, Kiln, type Turn } from '../gfx/voxel';

/** How far, in cubes, one part has to stand in front of another to get a dark seam. */
export const SEAM = 2.8;

/** Something made of cubes, and the colours they are painted in. */
export interface Model { cubes: Cubes; box: Uint32Array }

const key = (x: number, y: number, z: number): number => ((x + 128) << 16) | ((y + 128) << 8) | (z + 128);

/** Puts a solid shape together cube by cube: x to the right, y to the back, z up. What is put last counts. */
export class Carver {
  private cells = new Map<number, number>();
  readonly box: Uint32Array;
  private readonly names: string;
  /** One letter for each colour. */
  constructor(inks: Readonly<Record<string, string>>) {
    this.names = Object.keys(inks).join('');
    this.box = Uint32Array.from(Object.values(inks), parseColor);
  }
  put(x: number, y: number, z: number, c: string): void {
    this.cells.set(key(Math.round(x), Math.round(y), Math.round(z)), this.names.indexOf(c));
  }
  /** The same on the left and on the right. */
  pair(x: number, y: number, z: number, c: string): void { this.put(x, y, z, c); this.put(-x, y, z, c); }
  /** From one corner to the other, both included. */
  block(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: string): void {
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.put(x, y, z, c);
  }
  /** Blocks on both sides, `x0` to `x1` from the middle. */
  blocks(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: string): void {
    this.block(x0, y0, z0, x1, y1, z1, c); this.block(-x1, y0, z0, -x0, y1, z1, c);
  }
  cut(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.cells.delete(key(x, y, z));
  }
  has(x: number, y: number, z: number): boolean { return this.cells.has(key(x, y, z)); }
  /** Only the cubes that can be seen: `afloat` says that nobody ever looks at it from below. */
  done(afloat = true): Model {
    const cubes = new Cubes();
    for (const [k, c] of this.cells) {
      const x = (k >> 16) - 128, y = ((k >> 8) & 255) - 128, z = (k & 255) - 128;
      const hidden = this.has(x - 1, y, z) && this.has(x + 1, y, z) && this.has(x, y - 1, z) && this.has(x, y + 1, z)
        && this.has(x, y, z + 1) && (afloat || this.has(x, y, z - 1));
      if (!hidden) cubes.add(x, y, z, c);
    }
    return { cubes, box: this.box };
  }
}

/** A still picture, cut to size, of whatever `pose` puts in front of the camera: for places where one flat sprite does. */
export function still(room: number, size: number, turn: Turn, pose: (k: Kiln) => void, tilt?: number): Px {
  const live = new Live(room, room), kiln = new Kiln();
  kiln.begin(live, turn, size, size, size, tilt);
  pose(kiln);
  const { box } = kiln.finish(size * SEAM), out = new Px(box.w, box.h);
  for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) out.d[y * box.w + x] = live.get(box.x + x, box.y + y);
  return out;
}
