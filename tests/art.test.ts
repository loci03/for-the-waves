import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as art from '../src/art';
import { SHARK_BOX, sail, shark } from '../src/art/shark3d';
import { Live, Px } from '../src/gfx/px';
import { Kiln } from '../src/gfx/voxel';

const all: Record<string, unknown> = { ...art };
/**
 * Taken from the running classic: name -> size and FNV-1a of its RGBA bytes. The people, boats, animals and ramps are
 * not among them any more: they were redrawn as solids, like the jet ski (see cast.test.ts and ramps.test.ts). Neither is
 * anything of the shark: that is a solid too, and its fin is a new picture.
 */
const classic: Record<string, string> =
  JSON.parse(readFileSync(new URL('./fixtures/classic-sprites.json', import.meta.url), 'utf8'));

/** Size and hash of a picture. See-through pixels count as the same whatever colour they hide. */
function print(px: Px): string {
  const b = px.bytes;
  let h = 0x811c9dc5;
  for (let i = 0; i < b.length; i++) h = Math.imul(h ^ (b[i | 3] ? b[i]! : 0), 0x01000193);
  return `${px.w}x${px.h}:${(h >>> 0).toString(16).padStart(8, '0')}`;
}
/** Every picture in the module under its classic name, lists as `NAME[2]`. */
function pictures(name: string, v: unknown): [string, Px][] {
  if (v instanceof Px) return [[name, v]];
  return Array.isArray(v) ? v.flatMap((e, i) => pictures(`${name}[${i}]`, e)) : [];
}
const mine = new Map(Object.entries(all).flatMap(([name, v]) => pictures(name, v)));

describe('the fin', () => {
  /** What the camera sees of it from the side it goes to `spin` on, as columns of every row. */
  const seen = (spin: number): number[][] => {
    const px = new Live(120, 120), k = new Kiln();
    k.begin(px, { spin, pitch: 0, roll: 0 }, 1, 1, 1, 1.2);
    k.add(sail(), SHARK_BOX);
    k.finish(2);
    return Array.from({ length: px.h }, (_, y) => Array.from({ length: px.w }, (_x, x) => x).filter((x) => px.d[y * px.w + x] !== 0)).filter((row) => row.length);
  };
  it('stands up in one piece, broad at its foot', () => {
    const rows = seen(Math.PI / 2);
    expect(rows.length).toBeGreaterThan(36);
    rows.slice(0, 26).forEach((row, y) => expect(row.filter((x, i) => i > 0 && x !== row[i - 1]! + 1), `row ${y}`).toEqual([]));
    expect(rows[30]!.length).toBeGreaterThan(rows[5]!.length * 2);
  });
  it('leans back from wherever it is going', () => {
    const mid = (row: number[]): number => (row[0]! + row.at(-1)!) / 2;
    const right = seen(Math.PI / 2), left = seen(-Math.PI / 2);
    expect(mid(right[2]!)).toBeLessThan(mid(right[28]!));
    expect(mid(left[2]!)).toBeGreaterThan(mid(left[28]!));
  });
});

describe('the skin of the shark', () => {
  it('keeps its colour while it rolls, instead of going from black to grey', () => {
    const k = new Kiln(), light = (roll: number): number => {
      const px = new Live(240, 240);
      k.begin(px, { spin: 1.7, pitch: -0.2, roll }, 1, 1, 1, 0.95);
      k.add(shark({ sway: 1, gape: 0, k: 1.35 }), SHARK_BOX, 0, -24, 0);
      k.finish(2);
      let sum = 0, n = 0;
      for (const c of px.d) if (c) { sum += (c & 255) + ((c >> 8) & 255) + ((c >> 16) & 255); n++; }
      return sum / n / 3;
    };
    const all = Array.from({ length: 24 }, (_, i) => light((i / 24) * 1.4 - 0.7));
    all.slice(1).forEach((l, i) => expect(Math.abs(l - all[i]!), `step ${i}`).toBeLessThan(6));
  });
  it('opens its mouth bit by bit, and nothing of its head jumps', () => {
    const k = new Kiln(), head = (gape: number): boolean[] => {
      const px = new Live(240, 240);
      k.begin(px, { spin: -Math.PI / 2, pitch: 0, roll: 0 }, 1, 1, 1, 1.3);
      k.add(shark({ sway: 1, gape, k: 2.3, upTo: 50, spread: 0 }), SHARK_BOX, 0, 0, 0);
      k.finish(2);
      return Array.from(px.d, (c) => c !== 0);
    };
    const all = Array.from({ length: 26 }, (_, i) => head(i / 50));
    const off = all.slice(1).map((now, i) => now.reduce((n, on, j) => n + (on === all[i]![j] ? 0 : 1), 0));
    expect(Math.max(...off)).toBeLessThan(200);
  });
  it('moves its side fins with every stroke, and tears its gills open for a bite', () => {
    const red = (gape: number): number => { const c = shark({ sway: 1, gape }); let n = 0; for (let i = 0; i < c.n; i++) if (c.ink[i] === 9 && c.at[i * 3 + 1]! > 26 - 34) n++; return n; };
    expect(red(0)).toBe(0);
    expect(red(1)).toBeGreaterThan(40);
    // how low the tip of its left fin hangs
    const tip = (sway: number): number => { const c = shark({ sway, gape: 0 }); let x = 0, z = 0; for (let i = 0; i < c.n; i++) if (c.at[i * 3]! < x && c.at[i * 3 + 1]! < 30) { x = c.at[i * 3]!; z = c.at[i * 3 + 2]!; } return z; };
    const all = Array.from({ length: 12 }, (_, i) => tip(i * 1.1));
    expect(Math.max(...all) - Math.min(...all)).toBeGreaterThan(5);
  });
  it('has no ring round its neck when its mouth is open', () => {
    const c = shark({ sway: 0, gape: 0.6, k: 1.35 });
    // the dark at the back of its throat, ink 10, 25 cubes from the snout: its body is 12.4 to each side there
    const wall = Array.from({ length: c.n }, (_, i) => i).filter((i) => c.ink[i] === 10 && Math.abs(c.at[i * 3 + 1]! - (25 - 34) * 1.35) < 0.01);
    expect(wall.length).toBeGreaterThan(100);
    const x = wall.map((i) => c.at[i * 3]!);
    expect(Math.max(...x) - Math.min(...x)).toBeLessThan(2 * 11.6 * 1.35);
  });
});

describe('classic sprites', () => {
  it('has every one of them', () => {
    expect(Object.keys(classic).filter((name) => !mine.has(name))).toEqual([]);
  });
  it('matches them pixel for pixel', () => {
    const now = Object.fromEntries(Object.keys(classic).map((name) => [name, print(mine.get(name)!)]));
    expect(now).toEqual(classic);
  });
});

