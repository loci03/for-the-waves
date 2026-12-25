import { describe, expect, it } from 'vitest';
import { mood } from '../src/app/mood';
import { level } from '../src/core/levels';
import { advance, startRun } from '../src/sim/game';
import { CRUISE, boost, hop, launch, wipeout } from '../src/sim/rider';
import { queueTrick } from '../src/sim/tricks';
import type { Game, TrickId } from '../src/sim/types';

/*
 * The ride by the numbers, read off the running classic game, put through the same moves. The exceptions are speed and
 * steering: since 23 December the ski cruises at 185 instead of 150, comes round quicker and digs its edge in, so those
 * were read off this game.
 */

/** Rides for `secs`, always in the middle of the bay. Stops early when `each` says false. */
const ride = (g: Game, secs: number, each?: () => boolean | void): number => {
  const n = Math.round(secs * 60);
  for (let i = 0; i < n; i++) {
    if (each?.() === false) return i / 60;
    g.rider.wx = g.rider.wy = 0;
    advance(g, 1 / 60);
  }
  return secs;
};
/** Nothing out there, and no feeding time, so only the rider decides what happens. */
const openWater = (spd = CRUISE): Game => {
  const g = startRun({ seed: 1 });
  for (const k of Object.keys(g.bay) as (keyof Game['bay'])[]) g.bay[k] = [];
  Object.assign(g, { npcs: [], barras: [], gators: [], beach: [], crateCd: 1e9, pinkCd: 1e9, raiderCd: 1e9, leapCd: 1e9 });
  g.run.emergCd = g.run.cycleT = 1e9;
  g.shark.ambCd = g.shark.cameoCd = g.shark.prowlCd = 1e9;
  g.rider.spd = spd;
  return g;
};
const near = (now: number, was: number, share: number, what: string): void =>
  expect(Math.abs(now / was - 1), `${what}: ${now} for ${was}`).toBeLessThan(share);

describe('speed', () => {
  it('builds from a standstill, then creeps up with the length of the run', () => {
    const g = openWater(0);
    let t = 0;
    for (const [at, was] of [[0.5, 120.9], [1, 162.8], [2, 182.5], [4, 185.3], [40, 189]] as const) {
      ride(g, at - t);
      t = at;
      near(g.rider.spd, was, 0.015, `after ${at} s`);
    }
    near(g.run.score, 369.6, 0.005, 'points for 40 seconds of riding');
  });
  it('jumps with a boost, which lasts 1.6 seconds and is back after 5.5', () => {
    const g = openWater();
    ride(g, 3);
    boost(g);
    expect(g.rider.boostT).toBeCloseTo(1.6);
    expect(g.rider.boostCd).toBeCloseTo(5.5);
    ride(g, 0.5);
    near(g.rider.spd, 260.6, 0.005, 'boosting');
    ride(g, 1.5);
    near(g.rider.spd, 236.9, 0.01, 'afterwards');
  });
  it('is lost in a crash, along with the streak, but no rings and no points', () => {
    const g = openWater();
    ride(g, 3);
    Object.assign(g.run, { rings: 9, streak: 2, combo: 2, trickyT: 5 });
    const score = g.run.score;
    wipeout(g);
    expect([g.rider.wipeT, g.rider.invT]).toEqual([1.15, 2.2]);
    expect(g.run).toMatchObject({ rings: 9, streak: 0, combo: 0, trickyT: 0, score });
    ride(g, 1);
    near(g.rider.spd, 76.7, 0.02, 'in the water');
    ride(g, 1);
    near(g.rider.spd, 166.7, 0.02, 'back up');
  });
});

describe('turning', () => {
  it.each([[0.3, 0.823, 1.647], [0.5, 1.432, 2.874], [1, 3.369, 6.851]])('at %d of the way over', (steer, one, two) => {
    const g = openWater(), h = g.rider.h;
    ride(g, 3);
    g.in.steer = steer;
    ride(g, 1);
    near(g.rider.h - h, one, 0.01, 'one second');
    ride(g, 1);
    near(g.rider.h - h, two, 0.01, 'two seconds');
  });
  it('is slow in the air', () => {
    const g = openWater(), h = g.rider.h;
    launch(g, true);
    g.in.steer = 1;
    ride(g, 1);
    near(g.rider.h - h, 0.961, 0.01, 'one second');
  });
});

describe('the edge', () => {
  const held = (secs: number, steer: number, g = openWater()): Game => { g.in.steer = steer; ride(g, secs); return g; };
  it('digs in while a turn is held, and starts again in the next one', () => {
    expect(held(0.5, 0.35).rider.carveHold, 'a small correction').toBe(0);
    const g = held(0.15, 1);
    expect(g.rider.carveHold).toBeGreaterThan(0.3);
    expect(held(0.4, 1, g).rider.carveHold).toBe(1);
    expect(held(0.05, -1, g).rider.carveHold, 'thrown the other way').toBeLessThan(0.2);
    expect(held(0.05, 0, g).rider.carveHold, 'let go').toBe(0);
  });
  it('holds on the water, and lets the ski sail on in the air', () => {
    // what is left of a shove sideways after a fifth of a second
    const left = (g: Game): number => {
      const r = g.rider;
      r.velx = Math.cos(r.h) * 100; r.vely = Math.sin(r.h) * 100;
      ride(g, 0.2);
      return (r.velx * Math.cos(r.h) + r.vely * Math.sin(r.h)) / 100;
    };
    const up = openWater();
    launch(up, true);
    expect(left(openWater())).toBeLessThan(0.25);
    expect(left(up)).toBeGreaterThan(0.6);
  });
  it('throws spray off the outside of the turn, and more of it the harder you lean', () => {
    const drops = (steer: number): [number, number] => {
      const g = openWater();
      ride(g, 1);
      g.in.steer = steer;
      ride(g, 0.35);
      g.fx.parts.length = 0;
      ride(g, 0.2);
      const r = g.rider, side = g.fx.parts.filter((p) => p.z > 0 || p.vz !== 0).map((p) => p.vx * Math.cos(r.h) + p.vy * Math.sin(r.h));
      return [side.filter((s) => s < 0).length, side.filter((s) => s > 0).length];
    };
    const hard = drops(1), soft = drops(0.7);
    expect(hard[0], 'turning right it goes left').toBeGreaterThan(hard[1] * 3);
    expect(hard[0]).toBeGreaterThan(soft[0]);
  });
});

describe('a landing', () => {
  const after = (mega: boolean | null): Game => {
    const g = openWater();
    if (mega === null) hop(g); else launch(g, mega);
    ride(g, 3, () => g.rider.air);
    return g;
  };
  it('skims after a hop, and goes deep and bounces off a big ramp', () => {
    const small = after(null), big = after(true);
    expect(big.rider.squash).toBeGreaterThan(small.rider.squash + 0.3);
    expect(big.rider.rebound).toBeGreaterThan(small.rider.rebound + 0.2);
    ride(big, 0.2);
    expect(big.rider).toMatchObject({ squash: 0, rebound: 0 });
    expect(big.rider.stretch).toBeGreaterThan(0.1);
  });
  it('costs a little speed, unless there was a trick in it', () => {
    const plain = openWater(), trick = openWater();
    for (const g of [plain, trick]) launch(g, true);
    queueTrick(trick, 'spinR');
    for (const g of [plain, trick]) ride(g, 3, () => g.rider.air);
    expect(plain.rider.spd).toBeLessThan(CRUISE * 0.96);
    expect(trick.rider.spd).toBeGreaterThan(CRUISE);
  });
});

describe('air', () => {
  it.each([
    ['hop', 150, 0.667, 18.1], ['ramp', 80, 0.983, 38.6], ['ramp', 150, 1.067, 45.6], ['ramp', 220, 1.15, 53.3],
    ['mega ramp', 80, 1.283, 66.5], ['mega ramp', 150, 1.383, 78.7], ['mega ramp', 250, 1.55, 97.9],
  ] as const)('off a %s at %d', (from, spd, secs, peak) => {
    const g = openWater(spd);
    if (from === 'hop') hop(g);
    else launch(g, from === 'mega ramp');
    let top = 0;
    const t = ride(g, 3, () => { top = Math.max(top, g.rider.hgt); return g.rider.air; });
    expect(Math.abs(t - secs), 'in the air').toBeLessThan(0.02);
    near(top, peak, 0.03, 'peak');
  });
  it.each<[string, number, TrickId[]]>([
    ['360', 500, ['spinR']], ['720 TORNADO', 1400, ['spinR', 'spinR']], ['BACKFLIP', 800, ['back']],
    ['FRONTFLIP', 800, ['front']], ['BARREL ROLL', 1200, ['rollL']], ['ONE-HANDER', 950, ['oneH']],
    ['MISTY FLIP', 2200, ['misty']], ['CORKSCREW', 2400, ['cork']], ['TABLETOP', 1500, ['table']],
    ['NAC-NAC', 1700, ['nac']], ['RODEO 540', 3200, ['rodeo']], ['DOUBLE CORK', 3800, ['dcork']], ['NAC ROTO', 2900, ['nacro']],
    // the new names for what used to be the three SUPERMAN tricks
    ['FLYING FISH', 1900, ['superB']], ['PELICAN DIVE', 1900, ['superF']], ['MANTA RAY', 2600, ['stable']],
  ])('pays for a %s', (name, pts, moves) => {
    const g = openWater(200);
    launch(g, true);
    for (const m of moves) expect(queueTrick(g, m)).toBe(m);
    ride(g, 2.6);
    expect(g.rider.wipeT).toBe(0);
    expect(g.run).toMatchObject({ bestTrick: pts, bestTrickName: name });
  });
  it('pays nothing for a jump that ends in a slam, not even on the next landing', () => {
    const g = openWater(200);
    launch(g, true);
    queueTrick(g, 'back');
    ride(g, 3, () => { if (g.rider.airTricks && g.rider.air) wipeout(g); });
    const before = g.run.score;
    hop(g);
    ride(g, 1);
    near(g.run.score - before, 9.11, 0.002, 'a plain hop');
    expect(g.rider).toMatchObject({ airTricks: 0, trickPts: 0 });
  });
});

describe('what you feel', () => {
  /** The knocks since the last look. */
  const felt = (g: Game): (number | number[])[] => g.cues.splice(0).flatMap((c) => (c.k === 'buzz' ? [c.ms] : []));
  it('is every ring, but a whole row of them purrs rather than drills', () => {
    const g = openWater();
    felt(g);
    let knocks = 0;
    const at = (n: number): void => {
      for (let i = 0; i < n; i++) g.bay.rings.push({ k: 'ring', wx: 0, wy: 0, air: false, taken: false, rT: 0, bloom: false, temp: true });
    };
    at(1); ride(g, 1 / 60);
    expect(felt(g)).toEqual([6]);
    ride(g, 0.2);
    for (let i = 0; i < 30; i++) { at(1); ride(g, 1 / 60); knocks += felt(g).length; }
    expect(g.run.ringsTotal).toBe(31);
    expect(knocks).toBeGreaterThanOrEqual(5);
    expect(knocks).toBeLessThanOrEqual(7);
  });
  it('is a full meter, and not the ring that filled it', () => {
    const g = openWater();
    felt(g);
    g.run.rings = g.run.quota - 1;
    g.bay.rings.push({ k: 'ring', wx: 0, wy: 0, air: false, taken: false, rT: 0, bloom: false, temp: true });
    ride(g, 1 / 60);
    expect(felt(g)).toEqual([[15, 30, 25]]);
  });
  it('is the boost', () => {
    const g = openWater();
    felt(g);
    boost(g);
    expect(felt(g)).toEqual([32]);
    boost(g);
    expect(felt(g), 'nothing while it cools').toEqual([]);
  });
});

describe('the levels', () => {
  it('ask for more and send more, all the way to the last', () => {
    const row = (i: number): number[] => {
      const L = level(i);
      return [L.quota, L.cycle, L.bloom, L.gators, L.barras, L.raiderGap, L.sharkClose, L.pounce, L.tempo];
    };
    const was: [number, number[]][] = [
      [0, [50, 120, 60, 3, 4, 40, 30, 0.65, 1]],
      [10, [110, 120, 350, 10, 9, 29, 43, 0.8, 1.07]],
      [20, [170, 120, 640, 17, 14, 18, 56, 0.95, 1.14]],
    ];
    for (const [i, all] of was) row(i).forEach((v, k) => expect(v, `level ${i + 1}, column ${k}`).toBeCloseTo(all[k]!, 6));
    for (let i = 0; i < 21; i++) expect(level(i)).toMatchObject({ quota: 50 + 6 * i, music: i });
  });
});

describe('the music', () => {
  it('sinks as feeding time comes near, but the band plays on until the shark is there', () => {
    const g = openWater();
    g.run.cycleT = 60;
    expect(mood(g)).toMatchObject({ music: 0.5, danger: 0, over: false });
    g.run.cycleT = 15;
    expect(mood(g).music).toBeCloseTo(0.35);
    expect(mood(g).danger, 'danger is what sends the band home').toBe(0);
    g.run.cycleT = 0.01;
    ride(g, 0.1);
    expect(mood(g)).toMatchObject({ music: 0.06, danger: 0.9 });
  });
});
