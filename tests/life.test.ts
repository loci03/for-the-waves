import { describe, expect, it } from 'vitest';
import { level } from '../src/core/levels';
import { bearingOf } from '../src/core/math';
import { Rng } from '../src/core/rng';
import { HOME } from '../src/sim/bay';
import { coastR } from '../src/sim/land';
import { advance, startRun, step } from '../src/sim/game';
import { companionSaves, plantFake } from '../src/sim/loot';
import { boost, hop, launch } from '../src/sim/rider';
import { loseRings, seedRingBloom, stepRings } from '../src/sim/rings';
import { queueOffSki, queueTrick, trickForSwipe } from '../src/sim/tricks';
import { scareBeach, seedBarras, seedBeach, seedGators } from '../src/sim/wild';
import type { Barra, BeachPerson, Crate, Game, Gator, LootKind, Ring, Swimmer } from '../src/sim/types';

const FRAME = 1 / 60;
const ride = (g: Game, secs: number, each?: (g: Game) => void): void => {
  for (let i = 0; i < Math.round(secs * 60); i++) { each?.(g); advance(g, FRAME); }
};
/** Open water with nobody in it, in the middle of the bay, and the shark a long way off. */
function empty(seed = 1): Game {
  const g = startRun({ seed });
  const { isles, cps } = g.bay;
  for (const list of Object.values(g.bay)) if (list !== isles && list !== cps) list.length = 0;
  g.npcs = []; g.gators = []; g.barras = []; g.beach = [];
  g.crateCd = g.raiderCd = g.pinkCd = g.run.cycleT = 9999;
  g.shark.cameoCd = g.shark.prowlCd = 9999;
  return g;
}
/** Holds the rider still on a spot. */
const stay = (wx = 0, wy = 0) => (g: Game): void => { Object.assign(g.rider, { wx, wy, spd: 0, velx: 0, vely: 0 }); };
const putRing = (g: Game, wx: number, wy: number, air = false): Ring => {
  const ring: Ring = { k: 'ring', wx, wy, air, taken: false, rT: 0, bloom: false, temp: false };
  g.bay.rings.push(ring);
  return ring;
};
const putCrate = (g: Game, fake: boolean): Crate => {
  const crate: Crate = { k: 'crate', wx: g.rider.wx, wy: g.rider.wy, taken: false, fake, mine: null };
  g.bay.crates.push(crate);
  return crate;
};
const said = (g: Game, words: string): boolean =>
  g.fx.pops.some((p) => p.t === words) || g.fx.banner?.t === words || g.fx.bannerNext?.t === words;

describe('rings', () => {
  it('fill the meter, pay, and climb a streak', () => {
    const g = empty();
    for (let i = 0; i < 5; i++) putRing(g, 0, -60 - i * 26);
    const before = g.run.score;
    ride(g, 1.6);
    expect(g.run.rings).toBe(5);
    expect(g.run.ringStreak).toBe(5);
    expect(g.run.score - before).toBeGreaterThan(5 * 100 + 500);
    const notes = g.cues.flatMap((c) => (c.k === 'sfx' && c.id === 'ring' ? [c.a] : []));
    expect(notes).toEqual([1, 2, 3, 4, 5]);
    ride(g, 1.5);
    expect(g.run.ringStreak).toBe(0);
  });
  it('in the air need air, and pay more', () => {
    const g = empty();
    const ring = putRing(g, 0, 0, true);
    ride(g, 0.5, stay());
    expect(ring.taken).toBe(false);
    launch(g, false);
    const before = g.run.score;
    ride(g, 0.4, stay());
    expect(ring.taken).toBe(true);
    expect(g.run.score - before).toBeGreaterThanOrEqual(250);
  });
  it('make the shark wait once the meter is full', () => {
    const g = empty();
    g.run.rings = g.run.quota - 1;
    expect(g.run.meterFull).toBe(false);
    putRing(g, 0, 0);
    ride(g, 0.1, stay());
    expect(g.run.meterFull).toBe(true);
    expect(said(g, 'METER FULL')).toBe(true);
    loseRings(g, 1, 0, 0);
    expect(g.run.meterFull).toBe(false);
  });
  it('grow back only behind your back', () => {
    const g = empty();
    const ring = putRing(g, 0, 0);
    ride(g, 0.1, stay());
    expect(ring.rT).toBeGreaterThan(55);
    ring.rT = 0.5;
    ride(g, 2, stay(200));
    expect(ring.taken, 'still in sight').toBe(true);
    ride(g, 0.1, stay(301));
    expect(ring.taken).toBe(false);
  });
  it('fly out when you are bitten, and bring feeding time closer', () => {
    const g = empty();
    g.run.rings = 8; g.run.cycleT = 60;
    g.fx.parts.length = 0;
    loseRings(g, 5, 0, 0);
    expect(g.run.rings).toBe(3);
    expect(g.run.cycleT).toBe(54);
    expect(g.fx.parts.length).toBe(15);
    ride(g, 0.3, stay());
    expect(g.fx.parts.filter((p) => Math.hypot(p.wx, p.wy) > 8).length).toBeGreaterThan(10);
    loseRings(g, 50, 0, 0);
    expect(g.run.rings).toBe(0);
    g.run.cycleT = 5;
    loseRings(g, 5, 0, 0);
    expect(g.run.cycleT, 'never quite now').toBe(4);
    g.run.cycleT = 2;
    loseRings(g, 5, 0, 0);
    expect(g.run.cycleT, 'and never later').toBe(2);
  });
  it('turn up ahead of you when you are hunted with nothing around, and go when it does', () => {
    const g = empty();
    Object.assign(g.shark, { st: 'attack', need: 20 });
    stepRings(g, FRAME);
    expect(g.bay.rings).toHaveLength(4);
    for (const ring of g.bay.rings) expect(ring.wy).toBeLessThan(-250);
    stepRings(g, FRAME);
    expect(g.bay.rings, 'not twice in a row').toHaveLength(4);
    Object.assign(g.rider, { wx: g.bay.rings[0]!.wx, wy: g.bay.rings[0]!.wy });
    stepRings(g, FRAME);
    expect(g.run.rings).toBe(1);
    g.shark.st = 'deep';
    stepRings(g, FRAME);
    expect(g.bay.rings).toHaveLength(3);
  });
  it('bloom afresh each level', () => {
    const g = startRun({ seed: 3 });
    const seeded = g.bay.rings.filter((r) => !r.bloom).length;
    expect(g.bay.rings, 'from the start').toHaveLength(seeded + 60);
    for (const laps of [5, 20]) {
      g.run.laps = laps;
      seedRingBloom(g, level(laps).bloom);
      const bloom = g.bay.rings.filter((r) => r.bloom);
      expect(bloom).toHaveLength(level(laps).bloom);
      expect(g.bay.rings).toHaveLength(seeded + bloom.length);
    }
  });
});

/** Opens crates on fresh runs until one holds what we are after. */
function winning(kind: LootKind, setup?: (g: Game) => void): Game {
  for (let seed = 1; seed < 80; seed++) {
    const g = empty(seed);
    setup?.(g);
    putCrate(g, false);
    ride(g, 0.05, stay());
    expect(g.bay.crates, 'a box opens once').toHaveLength(0);
    if (g.loot?.kind === kind) return g;
  }
  throw new Error('no crate ever held ' + kind);
}

describe('mystery crates', () => {
  it('drift in one at a time, and her fakes do not hold the next one up', () => {
    const g = empty();
    plantFake(g, 0, 900);
    g.crateCd = 0;
    ride(g, 0.1, stay());
    expect(g.bay.crates.filter((c) => !c.fake)).toHaveLength(1);
    g.crateCd = 0;
    ride(g, 0.1, stay());
    expect(g.bay.crates.filter((c) => !c.fake)).toHaveLength(1);
  });
  it('turbo: ten seconds of free boost', () => {
    const g = winning('turbo');
    ride(g, 9, stay());
    expect(g.rider.boostT).toBeGreaterThan(0);
    boost(g);
    expect(g.rider.boostCd).toBe(0);
    ride(g, 3, stay());
    expect(g.rider.turbo).toBe(0);
    expect(g.rider.boostT).toBe(0);
  });
  it('paint: a new look that nobody recognises', () => {
    const g = winning('paint', (gg) => { gg.run.heat = 6; });
    expect(g.rider.paint).toBeGreaterThanOrEqual(0);
    expect(g.loot!.sub).not.toBe('');
    expect(g.run.heat).toBe(0);
  });
  it('engine: MK2 for good, then an MK3 on loan', () => {
    const cruise = (g: Game): number => { ride(g, 4, (gg) => { gg.in.steer = 0.4; }); return g.rider.spd; };
    const g = winning('engine');
    expect(g.rider.engine).toBe(1);
    expect(cruise(g)).toBeGreaterThan(cruise(empty()) * 1.05);
    const loan = winning('engine', (gg) => { gg.rider.engine = 1; });
    expect(loan.loot!.name).toBe('MK3 TURBO');
    expect(loan.rider.engine).toBe(1);
    ride(loan, 21, stay());
    expect(loan.rider.mk3).toBeGreaterThan(0);
    ride(loan, 2, stay());
    expect(loan.rider.mk3).toBe(0);
  });
  it('dolphin friend: two minutes at your shoulder', () => {
    const g = winning('comp');
    let highest = 0;
    ride(g, 60, (gg) => { gg.in.steer = 0.5; highest = Math.max(highest, gg.comp!.arc); });
    expect(highest).toBeGreaterThan(20);
    expect(Math.hypot(g.comp!.wx - g.rider.wx, g.comp!.wy - g.rider.wy)).toBeLessThan(75);
    ride(g, 58);
    expect(g.comp).not.toBeNull();
    ride(g, 3);
    expect(g.comp).toBeNull();
  });
  it('dolphin friend: takes one bite for you, and only one', () => {
    const g = winning('comp');
    expect(companionSaves(g)).toBe(true);
    expect(g.shark.stun).toBeGreaterThan(2);
    expect(companionSaves(g)).toBe(false);
    ride(g, 1.5, stay());
    expect(g.sac).not.toBeNull();
    ride(g, 3, stay());
    expect(g.sac).toBeNull();
    expect(g.comp).toBeNull();
    expect(companionSaves(g)).toBe(false);
  });
});

describe('her crates', () => {
  it('cost fourteen rings and one nasty surprise, and there are four of those', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 40 && seen.size < 4; seed++) {
      const g = empty(seed);
      g.run.rings = 30;
      putCrate(g, true);
      ride(g, 0.05, stay());
      expect(g.bay.crates).toHaveLength(0);
      expect(said(g, 'TEEHEE!')).toBe(true);
      expect(g.run.rings).toBe(said(g, 'WE ARE DONE!') ? 0 : 16);
      for (const s of ['BLOOP!', 'WE ARE DONE!', 'HELLO OFFICER?']) if (said(g, s)) seen.add(s);
      if (g.pink) seen.add('she comes over');
      if (!said(g, 'BLOOP!')) continue;
      expect(g.rider.drowsy).toBeGreaterThan(7);
      ride(g, 8.2, stay());
      expect(g.rider.drowsy, 'the slime wears off').toBe(0);
    }
    expect(seen.size).toBe(4);
  });
  it('are mines from level 8: the fuse burns wherever you are and only the ring is deadly', () => {
    const spring = (): { g: Game; crate: Crate } => {
      const g = empty();
      g.run.laps = 7;
      const crate = putCrate(g, true);
      ride(g, 0.05, stay());
      expect(crate.mine).not.toBeNull();
      return { g, crate };
    };
    const dead = spring().g;
    ride(dead, 0.8, stay(150));
    expect(dead.mode).toBe('play');
    ride(dead, 0.3, stay(150));
    expect(dead.over.why).toBe('BLOWN UP');
    const close = spring().g, before = close.run.score;
    ride(close, 1.1, stay(180));
    expect(close.mode).toBe('play');
    expect(close.run.score - before).toBeGreaterThanOrEqual(600);
    const far = spring();
    ride(far.g, 1.1, stay(1000));
    expect(far.g.mode).toBe('play');
    expect(far.g.bay.crates).toHaveLength(0);
    expect(said(far.g, 'CLOSE ONE! +600')).toBe(false);
  });
});

describe('the hunters', () => {
  const gatorAt = (g: Game, wx: number, wy: number): Gator => {
    seedGators(g, 1);
    return Object.assign(g.gators[0]!, { wx, wy, hx: wx, hy: wy });
  };
  it('a gator comes off the beach, bites, and swims home', () => {
    const g = empty();
    const a = gatorAt(g, 150, 0);
    g.run.rings = 9;
    ride(g, 0.6, stay());
    expect(a.st).toBe('chase');
    let thrown = false;
    ride(g, 2, (gg) => { if (gg.rider.wipeT > 0) thrown = true; else stay()(gg); });
    expect(thrown).toBe(true);
    expect(g.run.rings).toBe(4);
    ride(g, 6, stay(0, 400));
    expect(a.st).toBe('bask');
    expect([a.wx, a.wy]).toEqual([150, 0]);
  });
  it('a gator finds its way home from any side', () => {
    const g = empty();
    for (let i = 0; i < 24; i++) {
      const a = gatorAt(g, 3000, 0);
      Object.assign(a, { st: 'return', wx: 3000 + 8 + i * 4, h: i, cd: 99 });
      ride(g, 9, stay());
      expect(a.st, `from ${8 + i * 4} away, heading ${i}`).toBe('bask');
    }
  });
  it('a gator can be jumped', () => {
    const g = empty();
    const a = gatorAt(g, 150, 0);
    while (Math.hypot(a.wx, a.wy) > 45) ride(g, FRAME, stay());
    hop(g);
    let nearest = Infinity;
    while (g.rider.air) {
      ride(g, FRAME, stay());
      nearest = Math.min(nearest, Math.hypot(a.wx, a.wy));
    }
    expect(nearest, 'it went right under').toBeLessThan(13);
    expect(g.rider.wipeT).toBe(0);
  });
  it('a barracuda coils, leaps and bites; hop it and it pays', () => {
    const meet = (dodge: boolean): Game => {
      const g = empty();
      seedBarras(g, 1);
      g.barras.length = 1;
      const b: Barra = Object.assign(g.barras[0]!, { wx: 0, wy: 55, hx: 0, hy: 55, st: 'follow', cd: 0, h: 0 });
      g.run.rings = 9;
      const seen = new Set<string>();
      ride(g, 1, (gg) => {
        if (gg.rider.wipeT <= 0) stay()(gg);
        seen.add(b.st);
        if (dodge && b.st === 'leap' && b.t > 0.1) hop(gg);
      });
      expect([...seen]).toEqual(expect.arrayContaining(['wind', 'leap']));
      return g;
    };
    const bitten = meet(false);
    expect(bitten.rider.wipeT).toBeGreaterThan(0);
    expect(bitten.run.rings).toBe(4);
    const clear = meet(true);
    expect(clear.run.rings).toBe(9);
    expect(clear.rider.wipeT).toBe(0);
    expect(said(clear, 'MISSED! +250')).toBe(true);
  });
  it('the dolphin friend chases barracudas off', () => {
    const g = winning('comp', (gg) => { seedBarras(gg, 1); });
    const b = Object.assign(g.barras[0]!, { wx: g.comp!.wx + 30, wy: g.comp!.wy, st: 'follow' as const });
    ride(g, 0.05, stay());
    expect(b.st).toBe('patrol');
  });
});

describe('everybody else', () => {
  it('baitfish bolt when you come through', () => {
    const g = empty();
    g.bay.fish.push({ k: 'fish', wx: 80, wy: 0, h: 0, t: 0, n: 6, scatter: 0, seed: 1, gone: 0 });
    ride(g, 1.5, stay());
    expect(g.bay.fish[0]!.wx).toBeGreaterThan(180);
  });
  it('a swimmer paddles out of your way, and running into one costs you speed', () => {
    const g = empty();
    const s: Swimmer = { k: 'swim', wx: 0, wy: -80, hx: 0, hy: -80, ph: 0, cd: 0, look: 0, panic: 0, said: false, hide: 0 };
    g.bay.swimmers.push(s);
    ride(g, 0.3);
    expect(s.wy).toBeLessThan(-80);
    Object.assign(g.rider, { wx: s.wx, wy: s.wy, spd: 150 });
    advance(g, FRAME);
    expect(g.rider.spd).toBeLessThan(90);
    expect(said(g, 'WHOA! SWIMMER!')).toBe(true);
    ride(g, 20, stay(600));
    expect(Math.hypot(s.wx - s.hx, s.wy - s.hy), 'and drifts back').toBeLessThan(1);
  });
  it('the birds overhead are flying to your next flag', () => {
    const g = empty();
    g.run.cpIdx = 3;
    g.flockCd = 0;
    ride(g, 0.05, stay());
    const f = g.flock!, flag = g.bay.cps[3]!;
    expect(Math.atan2(f.by - f.ay, f.bx - f.ax)).toBeCloseTo(Math.atan2(flag.wy, flag.wx), 5);
  });
  it('dolphins leap over you in open water, but not while you are hunted', () => {
    const g = empty();
    g.leapCd = 0;
    ride(g, 0.6);
    expect(said(g, 'SPLASH!')).toBe(true);
    ride(g, 1);
    expect(g.leap).toBeNull();
    g.leapCd = 0;
    Object.assign(g.shark, { st: 'attack', need: 20, dist: 250 });
    ride(g, 0.1);
    expect(g.leap).toBeNull();
  });
});

describe('the beach', () => {
  /** How far up or down the beach somebody is: 1 is the waterline. */
  const share = (p: BeachPerson): number => {
    const dx = p.wx - p.isl.wx, dy = p.wy - p.isl.wy;
    return Math.hypot(dx, dy) / coastR(p.isl, dx, dy);
  };
  const crowd = (g: Game): BeachPerson[] => g.beach.filter((p) => p.isl.home);
  it('keeps everyone between the trees and the shallows, scared or not', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const g = empty(seed);
      seedBeach(g);
      expect(crowd(g)).toHaveLength(7);
      const check = (): void => {
        for (const p of g.beach) {
          expect(share(p)).toBeGreaterThan(0.3);
          expect(share(p)).toBeLessThan(1.15);
          if (p.kind === 'wade' && p.scare <= 0) expect(share(p), 'waders have wet feet').toBeGreaterThan(1);
        }
      };
      check();
      ride(g, 5, stay()); check();
      scareBeach(g, HOME.wx, HOME.wy, 300, true);
      ride(g, 2, stay()); check();
      ride(g, 3, stay()); check();
    }
  });
  it('runs from a ski that roars past and calms down again', () => {
    const g = empty();
    seedBeach(g);
    const wader = crowd(g).find((p) => p.kind === 'wade')!, out = bearingOf(wader.wx - wader.isl.wx, wader.wy - wader.isl.wy);
    Object.assign(g.rider, { wx: wader.wx + Math.sin(out) * 60, wy: wader.wy - Math.cos(out) * 60, spd: 150 });
    advance(g, FRAME);
    expect(wader.scare).toBeGreaterThan(2);
    ride(g, 1.5, stay());
    expect(share(wader)).toBeLessThan(0.6);
    ride(g, 3, stay());
    expect(crowd(g).every((p) => p.scare <= 0)).toBe(true);
    expect(share(wader)).toBeGreaterThan(1);
  });
});

describe('a whole run', () => {
  const lists = (g: Game): Record<string, number> => ({
    crates: g.bay.crates.length, gulls: g.gulls.length, hearts: g.hearts.length, timers: g.timers.length,
    plumes: g.fx.plumes.length, shocks: g.fx.shocks.length, gators: g.gators.length, barras: g.barras.length,
  });
  /** Looks at every number the game holds. */
  function noNaN(o: object, path = 'game', seen = new Set<object>()): void {
    if (seen.has(o)) return;
    seen.add(o);
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'number') { if (Number.isNaN(v)) throw new Error(`${path}.${k} is NaN`); }
      else if (v && typeof v === 'object') noNaN(v, path + '.' + k, seen);
    }
  }
  function flail(g: Game, r: Rng): void {
    if (r.chance(0.05)) g.in.steer = r.rnd(-1, 1);
    // nobody who rides out of the bay lasts long
    if (Math.hypot(g.rider.wx, g.rider.wy) > 1900) g.rider.h = bearingOf(-g.rider.wx, -g.rider.wy);
    if (r.chance(0.02)) hop(g);
    if (r.chance(0.01)) boost(g);
    if (r.chance(0.01)) launch(g, r.chance(0.5));
    if (r.chance(0.04)) queueTrick(g, trickForSwipe(r.rnd(-90, 90), r.rnd(-90, 90), 90, false));
    if (r.chance(0.01)) queueOffSki(g);
    g.in.hold = r.chance(0.5);
  }
  it.each([0, 10, 20])('holds together for three minutes of flailing at level %i', (laps) => {
    const lv = level(laps);
    for (let seed = 1; seed <= 10; seed++) {
      const g = startRun({ seed }), r = new Rng(seed * 77);
      g.run.laps = laps;
      seedGators(g, lv.gators);
      seedBarras(g, lv.barras);
      if (laps) seedRingBloom(g, lv.bloom);
      const rings = g.bay.rings.length;
      for (let i = 0; i < 180 * 60 && g.over.t < 2; i++) {
        flail(g, r);
        // every other rider keeps the shark fed, to see how the bay fares over a long run
        if (seed % 2) g.run.rings = g.run.quota;
        step(g, FRAME);
        g.cues.length = 0;
      }
      noNaN(g);
      expect(g.bay.rings.length - rings).toBeLessThan(200);
      for (const [name, n] of Object.entries(lists(g))) expect(n, name).toBeLessThan(60);
      expect(g.fx.parts.length).toBeLessThanOrEqual(900);
    }
  }, 30000);
});
