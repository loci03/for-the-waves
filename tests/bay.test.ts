import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { buildBay } from '../src/sim/bay';

/** Every prop of the classic game's bay, dumped from the running original. */
const classic = JSON.parse(readFileSync(new URL('./fixtures/classic-bay.json', import.meta.url), 'utf8'));

describe('the bay', () => {
  const bay = buildBay(new Rng(1));
  const same: [string, { wx: number; wy: number }[]][] = [
    ['cp', bay.cps], ['island', bay.isles], ['ring', bay.rings], ['ramp', bay.ramps], ['buoy', bay.buoys], ['log', bay.logs],
    ['kelp', bay.kelp], ['pod', bay.pods], ['swim', bay.swimmers], ['wreck', bay.wrecks], ['plane', bay.planes],
    ['sail', bay.sails], ['fish', bay.fish], ['boat', bay.boats], ['skiboat', bay.skiboats],
  ];
  it.each(same)('puts every %s exactly where it always was', (kind, now) => {
    const was = classic[kind];
    expect(now.length).toBe(was.length);
    was.forEach((w: Record<string, number>, i: number) => {
      for (const key of Object.keys(w)) {
        const v = (now[i] as unknown as Record<string, unknown>)[key];
        if (typeof w[key] === 'number') expect(v, `${kind} ${i} ${key}`).toBeCloseTo(w[key]!, 3);
        else expect(v, `${kind} ${i} ${key}`).toBe(w[key]);
      }
    });
  });
});
