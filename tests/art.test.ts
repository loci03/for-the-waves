import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as art from '../src/art';
import { Px } from '../src/gfx/px';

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
  it('stands up in one piece out of its foam, with nothing stray around it', () => {
    const { sprFin: s } = art, at = (x: number, y: number): boolean => s.get(x, y) !== 0;
    expect([s.w, s.h]).toEqual([44, 50]);
    const spans = Array.from({ length: s.h }, (_, y) => Array.from({ length: s.w }, (_x, x) => x).filter((x) => at(x, y)));
    for (let y = 0; y < 38; y++) {
      const row = spans[y]!, gaps = row.filter((x, i) => i > 0 && x !== row[i - 1]! + 1);
      expect(row.length, `row ${y}`).toBeGreaterThan(0);
      expect(gaps, `row ${y}`).toEqual([]);
    }
    expect(spans[39]!.length).toBeGreaterThan(spans[6]!.length * 3);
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

