import { describe, expect, it } from 'vitest';
import { TAU } from '../src/core/math';
import { footing } from '../src/scene/life/beach';
import { TREES, shore } from '../src/scene/life/shore';
import { View } from '../src/scene/view';
import { onCoast } from '../src/sim/beach';
import { startRun } from '../src/sim/game';
import type { BeachKind, BeachPerson, Game, Isle } from '../src/sim/types';

const g = startRun({ seed: 3 });

function person(isl: Isle, kind: BeachKind, a: number, rad: number): BeachPerson {
  return { isl, kind, a, rad, ...onCoast(isl, a, rad), t: 0, scare: 0, hide: 0, look: 0, dir: 1 };
}
/** How far out on its island a spot on the screen is. */
function outAt(game: Game, v: View, x: number, y: number): number {
  const dx = x - v.px, dy = y - v.py;
  return shore(game, v.wx + dx * v.cos - dy * v.sin, v.wy + dx * v.sin + dy * v.cos);
}
/** Everyone who could be on any beach, seen from every side: hands over the four corners of their footprint. */
function everybody(kind: BeachKind, rads: number[], hw: number, hh: number, check: (out: number, isle: string) => void): void {
  const v = new View();
  for (const isl of g.bay.isles) for (const rad of rads) for (let i = 0; i < 16; i++) {
    const who = person(isl, kind, (i / 16) * TAU, rad);
    for (let h = 0; h < 8; h++) {
      v.aim(isl.wx + 90, isl.wy + 120, (h / 8) * TAU + 0.2);
      const [x, y] = footing(v, who, hw, hh);
      for (const cx of [-hw, hw]) for (const cy of [-hh, hh]) check(outAt(g, v, x + cx, y + cy), `${isl.id} at ${who.a.toFixed(1)}, view ${h}`);
    }
  }
}

describe('the beach', () => {
  it('keeps feet on the sand whichever way you look, even running for the trees', () => {
    everybody('walk', [0.45, 0.72, 0.9], 2, 1, (out, where) => {
      expect(out, where).toBeLessThan(1);
      expect(out, where).toBeGreaterThan(TREES - 0.02);
    });
  });
  it('keeps towels out of the water', () => {
    everybody('sun', [0.72, 0.9], 4, 6, (out, where) => expect(out, where).toBeLessThan(1.04));
  });
  it('keeps waders off the sand', () => {
    everybody('wade', [1.02, 1.12], 5, 4, (out, where) => expect(out, where).toBeGreaterThan(0.96));
  });
});
