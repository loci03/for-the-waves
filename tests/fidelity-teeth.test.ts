import { describe, expect, it } from 'vitest';
import { advance, startRun } from '../src/sim/game';
import { seedBarras, seedGators } from '../src/sim/wild';
import { startPursuit } from '../src/sim/law';
import { throwBomb } from '../src/sim/raider';
import { boost, hop, wipeout } from '../src/sim/rider';
import { startAttack, startCharge } from '../src/sim/shark';
import type { ChargeMode, Game } from '../src/sim/types';

/*
 * The rebuilt game has to play like the one it replaces. Every number here was measured by running the old
 * page (with the shark tuning) next to this one, with the same rider in the same spot.
 */

const FRAME = 1 / 60;
const ride = (g: Game, secs: number, each?: (g: Game) => void): void => {
  for (let i = 0; i < Math.round(secs * 60); i++) { each?.(g); advance(g, FRAME); }
};
/** Rides until something happens and says how many seconds that took; Infinity if it never did. */
function until(g: Game, done: (g: Game) => boolean, limit: number, each?: (g: Game) => void): number {
  for (let i = 0; i < limit * 60; i++) {
    if (done(g)) return i * FRAME;
    each?.(g);
    advance(g, FRAME);
  }
  return Infinity;
}
/** Open water, a rider at cruising speed going straight, and nobody who turns up uninvited. */
function alone(seed = 1, laps = 0): Game {
  const g = startRun({ seed });
  for (const k of Object.keys(g.bay) as (keyof Game['bay'])[]) g.bay[k] = [];
  g.npcs = []; g.gators = []; g.barras = []; g.beach = [];
  g.raiderCd = g.pinkCd = g.crateCd = g.leapCd = g.run.emergCd = 1e9;
  g.run.laps = laps;
  ride(g, 2.5);
  g.shark.ambCd = g.shark.cameoCd = g.shark.prowlCd = 1e9;
  g.rider.invT = 0;
  return g;
}
const ahead = (g: Game, d: number, across = 0): { wx: number; wy: number } => {
  const { wx, wy, h } = g.rider, s = Math.sin(h), c = Math.cos(h);
  return { wx: wx + s * d + c * across, wy: wy - c * d + s * across };
};
const banners = (g: Game): string[] => [g.fx.banner, g.fx.bannerNext].flatMap((b) => (b ? [b.t + ' ' + b.sub] : []));

describe('the shark, as it always was', () => {
  it('gives every level the same two minutes, the last thirty seconds of them cold', () => {
    for (const laps of [0, 10, 20]) {
      const g = alone(3, laps);
      // resting the clock keeps the test short; nothing else may touch it
      const start = g.run.cycleT + g.run.t;
      expect(start).toBeCloseTo(120, 0);
      g.run.cycleT = 31;
      expect(until(g, () => g.shark.warned, 9)).toBeCloseTo(1, 1);
      expect(banners(g)).toContain('THE WATER FEELS COLD... FEED THE METER OR ELSE');
      g.run.cycleT = 1;
      expect(until(g, () => g.shark.st === 'attack', 9)).toBeCloseTo(1, 1);
      expect(until(g, () => g.shark.st !== 'attack', 9), 'time to read the banner').toBeCloseTo(2.5, 1);
    }
  });

  it('asks for four in ten of the rings you are short, never under 8 or over 30', () => {
    const owed = [[50, 0, 20], [50, 20, 12], [50, 40, 8], [65, 0, 26], [80, 10, 28], [110, 0, 30], [170, 160, 8]] as const;
    const g = alone();
    for (const [quota, rings, need] of owed) {
      g.run.quota = quota; g.run.rings = rings;
      startAttack(g, '', '');
      expect(g.shark.need, `${rings} of ${quota}`).toBe(need);
    }
  });

  it('gains on you by the same amount, whatever you do about it', () => {
    // units of gap lost in 1.4 seconds: riding on, on the turbo, and thrown off
    const lostOn = [[0, 45.5, 9.1, 79.5], [10, 63.7, 27.3, 97.7], [20, 81.9, 45.5, 115.9]] as const;
    for (const [laps, cruise, turbo, thrown] of lostOn) {
      const lost = (act?: (g: Game) => void): number => {
        const g = alone(1, laps);
        startAttack(g, '', '');
        act?.(g);
        const from = g.shark.dist;
        ride(g, 1.4);
        return from - g.shark.dist;
      };
      expect(lost()).toBeCloseTo(cruise, 0);
      expect(lost(boost)).toBeCloseTo(turbo, 0);
      expect(Math.abs(lost(wipeout) - thrown)).toBeLessThan(1);
    }
  });

  it('picks its strikes as often: a maw one in four, more leaps and fewer dashes as the levels go by', () => {
    const share = (laps: number): Record<ChargeMode, number> => {
      const g = alone(5, laps), n = { maw: 0, sweep: 0, pounce: 0, dash: 0 };
      for (let i = 0; i < 4000; i++) { startCharge(g); n[g.shark.charge!.mode] += 1 / 40; }
      return n;
    };
    const first = share(0), last = share(20);
    for (const [got, want] of [
      [first.maw, 26], [first.sweep, 22], [first.pounce, 34], [first.dash, 18],
      [last.maw, 26], [last.sweep, 22], [last.pounce, 49], [last.dash, 3],
    ] as const) expect(Math.abs(got - want)).toBeLessThan(3);
  });

  /** One strike from a dash's length behind. Returns the seconds until it bit, or null if it did not. */
  function strike(mode: ChargeMode, answer?: (g: Game, t: number) => void): { bitten: number | null; pts: number } {
    const g = alone(4);
    startAttack(g, '', '');
    const K = g.shark, back = ahead(g, -110);
    K.wx = back.wx; K.wy = back.wy; K.dist = 110;
    startCharge(g, mode);
    let score = 0, t = 0;
    while (t < 4 && K.st === 'charge') {
      answer?.(g, t);
      const was = g.run.score;
      advance(g, FRAME); t += FRAME;
      // the ride itself pays a trickle
      if (g.run.score - was > 100) score += Math.round((g.run.score - was) / 100) * 100;
    }
    return { bitten: K.st === 'eat' ? t : null, pts: score };
  }
  const once = (when: (g: Game) => boolean, act: (g: Game) => void): ((g: Game) => void) => {
    let done = false;
    return (g) => { if (!done && when(g)) { done = true; act(g); } };
  };
  const phase = (g: Game): string => g.shark.charge?.phase ?? '';

  it('catches a rider who holds the line, on the same beat', () => {
    expect(strike('dash').bitten).toBeCloseTo(1.5, 1);
    expect(strike('sweep').bitten).toBeCloseTo(1.65, 1);
    expect(strike('pounce').bitten).toBeCloseTo(1.77, 1);
    expect(strike('maw').bitten, 'at speed the maw comes up in your wake').toBeNull();
    expect(strike('maw', (g) => { Object.assign(g.rider, { spd: 0, velx: 0, vely: 0 }); }).bitten).toBeCloseTo(1.43, 1);
  });

  it('is beaten by the same answers, for the same money', () => {
    const near = (g: Game): boolean => Math.hypot(g.rider.wx - g.shark.wx, g.rider.wy - g.shark.wy) < 70;
    expect(strike('dash', once((g) => phase(g) === 'dash' && near(g), hop))).toEqual({ bitten: null, pts: 1000 });
    expect(strike('sweep', once((g) => phase(g) === 'sweepRise', hop))).toEqual({ bitten: null, pts: 1000 });
    expect(strike('sweep', once((g) => phase(g) === 'sweep', boost))).toEqual({ bitten: null, pts: 500 });
    const falling = (g: Game): boolean => phase(g) === 'leap' && g.shark.charge!.t < 0.3;
    expect(strike('pounce', once(falling, hop))).toEqual({ bitten: null, pts: 1000 });
    const weave = (g: Game, t: number): void => { g.in.steer = Math.sin(t * 4); };
    expect(strike('pounce', weave)).toEqual({ bitten: null, pts: 500 });
    expect(strike('dash', weave).bitten).toBeNull();
    expect(strike('sweep', weave).bitten, 'a weave does not get you out of its lane').not.toBeNull();
  });
});

describe('the law, as it always was', () => {
  it('shows up as far off, and as much faster than you as before', () => {
    const company = (stars: number): string[] => {
      const g = alone();
      g.run.stars = stars;
      startPursuit(g);
      return g.cops.map((c) => `${c.kind} ${Math.round(Math.hypot(c.wx - g.rider.wx, c.wy - g.rider.wy))} ${c.top}`);
    };
    expect(company(0)).toEqual(['police 520 222']);
    expect(company(2)).toEqual(['police 520 222']);
    expect(company(3)).toEqual(['police 520 231', 'police 520 231']);
    expect(company(4)).toEqual(['military 520 236', 'heli 620 248']);
  });

  it('writes the same tickets, and takes what you have if you cannot pay', () => {
    const fined = (stars: number, tickets: number, rings: number): [string, number] => {
      const g = alone();
      Object.assign(g.run, { stars, tickets, rings, quota: 999 });
      startPursuit(g);
      Object.assign(g.cops[0]!, ahead(g, 5));
      ride(g, 0.1);
      return [banners(g).find((b) => b.includes('RINGS')) ?? '', rings - g.run.rings];
    };
    expect(fined(0, 0, 400)).toEqual(['TICKET! -50 RINGS', 50]);
    expect(fined(0, 1, 400)).toEqual(['REPEAT OFFENDER! -100 RINGS  (CAUGHT AGAIN)', 100]);
    expect(fined(4, 0, 400)).toEqual(['DETAINED! -100 RINGS', 100]);
    expect(fined(4, 1, 400)).toEqual(['DETAINED! -150 RINGS  (CAUGHT AGAIN)', 150]);
    expect(fined(0, 0, 12)[1]).toBe(12);
  });
});

describe('the bomber, as he always was', () => {
  it('lets a bomb fly 0.85 seconds and fizz for 1.15, and kills up to forty units off', () => {
    const boom = (off: number): { secs: number; dead: boolean } => {
      const g = alone();
      Object.assign(g.rider, { spd: 0, velx: 0, vely: 0 });
      throwBomb(g, g.rider.wx, g.rider.wy - 200, g.rider.wx + off, g.rider.wy);
      const secs = until(g, () => !g.bombs.length, 4, () => Object.assign(g.rider, { spd: 0, velx: 0, vely: 0 }));
      return { secs, dead: g.over.why === 'BLOWN UP' };
    };
    expect(boom(38)).toEqual({ secs: expect.closeTo(2, 1) as number, dead: true });
    expect(boom(42).dead).toBe(false);
  });

  it('makes four to seven attacks, then leaves you alone for about the time the level says', () => {
    const attacks = new Set<number>(), g = alone(1, 1);
    for (let visit = 1; visit <= 40; visit++) {
      g.raiderCd = 0;
      ride(g, 0.05);
      attacks.add(g.raider!.maxAttacks);
      expect(Math.hypot(g.raider!.wx - g.rider.wx, g.raider!.wy - g.rider.wy)).toBeCloseTo(460, -2);
      Object.assign(g.raider!, { st: 'leave', t: 12 });
      ride(g, 0.05);
      expect(g.raider).toBeNull();
      expect(g.raiderCd).toBeGreaterThan(38.9 * 0.8 - 0.1);
      expect(g.raiderCd).toBeLessThan(38.9 * 1.4);
    }
    expect([...attacks].sort()).toEqual([4, 5, 6, 7]);
  });
});

describe('the small teeth, as they always were', () => {
  it('see you coming from as far off, and further on the last level', () => {
    const noticed = (laps: number, kind: 'gators' | 'barras', d: number): boolean => {
      const g = startRun({ seed: 2 });
      g[kind] = [];
      (kind === 'gators' ? seedGators : seedBarras)(g, 1);
      const beast = g[kind][0]!, r = g.rider;
      g.run.laps = laps;
      beast.cd = 0;
      Object.assign(r, { wx: beast.wx + d, wy: beast.wy, spd: 0, velx: 0, vely: 0, invT: 9 });
      g.shark.ambCd = g.shark.cameoCd = g.shark.prowlCd = 1e9;
      advance(g, FRAME);
      return beast.st !== 'bask' && beast.st !== 'patrol' && beast.st !== 'stalk';
    };
    expect([180, 192].map((d) => noticed(0, 'gators', d))).toEqual([true, false]);
    expect([328, 340].map((d) => noticed(20, 'gators', d))).toEqual([true, false]);
    expect([325, 340].map((d) => noticed(0, 'barras', d))).toEqual([true, false]);
  });
});
