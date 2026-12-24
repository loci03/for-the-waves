import { describe, expect, it } from 'vitest';
import { mood } from '../src/app/mood';
import { level } from '../src/core/levels';
import { advance, startRun } from '../src/sim/game';
import { CRUISE, boost, hop, launch, wipeout } from '../src/sim/rider';
import { queueTrick } from '../src/sim/tricks';
import type { Game, TrickId } from '../src/sim/types';

/*
 * The ride by the numbers, read off the running classic game, put through the same moves. The exceptions are speed and
 * steering: since 23 December the ski cruises at 185 instead of 150 and comes round a little quicker, so those were read
 * off this game.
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
  g.shark.ambCd = g.shark.cameoCd = 1e9;
  g.rider.spd = spd;
  return g;
};
const near = (now: number, was: number, share: number, what: string): void =>
  expect(Math.abs(now / was - 1), `${what}: ${now} for ${was}`).toBeLessThan(share);

describe('speed', () => {
  it('builds from a standstill, then creeps up with the length of the run', () => {
    const g = openWater(0);
    let t = 0;
    for (const [at, was] of [[0.5, 110.3], [1, 154.9], [2, 180.2], [4, 185.2], [40, 188.9]] as const) {
      ride(g, at - t);
      t = at;
      near(g.rider.spd, was, 0.015, `after ${at} s`);
    }
    near(g.run.score, 368.8, 0.005, 'points for 40 seconds of riding');
  });
  it('jumps with a boost, which lasts 1.6 seconds and is back after 5.5', () => {
    const g = openWater();
    ride(g, 3);
    boost(g);
    expect(g.rider.boostT).toBeCloseTo(1.6);
    expect(g.rider.boostCd).toBeCloseTo(5.5);
    ride(g, 0.5);
    near(g.rider.spd, 259.2, 0.005, 'boosting');
    ride(g, 1.5);
    near(g.rider.spd, 225.2, 0.01, 'afterwards');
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
    near(g.rider.spd, 161.1, 0.02, 'back up');
  });
});

describe('turning', () => {
  it.each([[0.3, 0.784, 1.569], [0.5, 1.307, 2.615], [1, 3.052, 6.235]])('at %d of the way over', (steer, one, two) => {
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
    near(g.rider.h - h, 0.915, 0.01, 'one second');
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
    near(g.run.score - before, 9.02, 0.002, 'a plain hop');
    expect(g.rider).toMatchObject({ airTricks: 0, trickPts: 0 });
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
