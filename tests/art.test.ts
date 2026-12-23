import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as art from '../src/art';
import { Px } from '../src/gfx/px';

const all: Record<string, unknown> = { ...art };
/** Taken from the running classic: name -> size and FNV-1a of its RGBA bytes. (Not sprMilitary: its wash had a missing colour.) */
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

describe('classic sprites', () => {
  it('has every one of them', () => {
    expect(Object.keys(classic).filter((name) => !mine.has(name))).toEqual([]);
  });
  it('matches them pixel for pixel', () => {
    const now = Object.fromEntries(Object.keys(classic).map((name) => [name, print(mine.get(name)!)]));
    expect(now).toEqual(classic);
  });
});

describe('tricks off the seat', () => {
  const poses = [art.sprSkiSkydive, art.sprSkiCancan, art.sprSkiHeel, art.sprSkiNothing];
  const solid = (px: Px): string => [...px.d].map((c) => (c ? 1 : 0)).join('');
  it('keeps the poses the owner approved', () => {
    // each was checked against its approved picture, texel by texel, before its hash went in here
    expect(poses.map(print)).toEqual(['15x30:3cd9e1a9', '18x26:cda0d1ba', '15x26:a1edd8bf', '23x36:cc32e495']);
  });
  it('draws them with the colours of the seated rider', () => {
    // plus the shoes and the seat, which only show when he leaves it
    const known = new Set([...art.sprSki.d, 0xffc44e1c, 0xff191310]);
    for (const px of poses) expect([...px.d].filter((c) => !known.has(c))).toEqual([]);
  });
  it('leaves the same ski behind when he lets go', () => {
    expect(solid(art.sprSkiEmpty)).toBe(solid(art.sprSki));
  });
  it('starts the loose rider with his helmet where it sits', () => {
    const helmet = (px: Px): [number, number] => {
      const i = px.d.indexOf(0xff3a28e0);
      return [i % px.w, Math.floor(i / px.w)];
    };
    const [x, y] = helmet(art.sprRiderNothing), [sx, sy] = helmet(art.sprSki);
    expect([art.RIDER_SEAT.x + x, art.RIDER_SEAT.y + y]).toEqual([sx - 7, sy - 13]);
  });
});
