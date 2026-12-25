import { describe, expect, it } from 'vitest';
import { advance, createGame, startRun, step } from '../src/sim/game';
import { afloat } from '../src/sim/land';
import { Rng } from '../src/core/rng';
import { addHeat, startPursuit } from '../src/sim/law';
import { sendPinkToSlime } from '../src/sim/pink';
import { BLAST_R, throwBomb } from '../src/sim/raider';
import { boost, hop, launch } from '../src/sim/rider';
import type { Bay, Game, Npc, Raider } from '../src/sim/types';

const FRAME = 1 / 60;
const ride = (g: Game, secs: number, each?: (g: Game) => void): void => {
  for (let i = 0; i < Math.round(secs * 60); i++) { each?.(g); advance(g, FRAME); }
};
/** Rides until something happens, and says how many seconds that took. */
const until = (g: Game, done: (g: Game) => boolean, limit: number, each?: (g: Game) => void): number => {
  let t = 0;
  while (!done(g)) {
    if (t > limit) throw new Error('nothing happened in ' + limit + ' s');
    each?.(g);
    advance(g, FRAME);
    t += FRAME;
  }
  return t;
};
/** Empties the bay of scenery and wildlife, except the kinds named. */
const clearOut = (g: Game, keep: (keyof Bay)[] = []): void => {
  for (const k of Object.keys(g.bay) as (keyof Bay)[]) if (!keep.includes(k)) g.bay[k].length = 0;
  g.gators = []; g.barras = []; g.beach = [];
};
/** Open water with nobody about but whoever the test invites, and a rider already up to speed. */
const openWater = (seed = 1): Game => {
  const g = startRun({ seed });
  clearOut(g);
  g.npcs = [];
  g.crateCd = 1e9;
  g.run.cycleT = 1e9;
  g.run.rings = 400;
  Object.assign(g.rider, { wy: 1500, spd: 170, vely: -170 });
  return g;
};
const anchor = (g: Game): void => { Object.assign(g.rider, { wx: 0, wy: 0, spd: 0, velx: 0, vely: 0 }); };
const fullTurbo = (g: Game): void => { g.rider.boostT = 1; };

const rival = (g: Game, ahead: number): Npc => {
  const n = { ...createGame({ seed: 1 }).npcs[0]!, wx: g.rider.wx, wy: g.rider.wy - ahead, h: 0, spd: 120, ret: 9, ty: -9999 };
  g.npcs.push(n);
  return n;
};
const raider = (g: Game, st: Raider['st'], ahead: number): Raider => {
  g.run.laps = 1; g.raiderCd = 0;
  until(g, () => g.raider !== null, 1);
  return Object.assign(g.raider!, { wx: g.rider.wx, wy: g.rider.wy - ahead, h: Math.PI, st, t: 0 });
};
const banners = (g: Game): string[] => [g.fx.banner?.t ?? '', g.fx.bannerNext?.t ?? ''];

describe('rivals', () => {
  it('go swimming when you hit them on the turbo, and a chain of them pays more each time', () => {
    const g = openWater();
    boost(g);
    const first = rival(g, 10);
    const before = g.run.score;
    advance(g, FRAME);
    expect(first.td).not.toBeNull();
    expect(banners(g)).toContain('TAKEDOWN!');
    expect(g.run.score - before).toBeCloseTo(1500, -2);
    expect(g.run.heat, 'worth two witnesses').toBe(2);
    rival(g, 10);
    advance(g, FRAME);
    expect(g.run.score - before).toBeCloseTo(4500, -2);
    ride(g, 5);
    expect(first.td, 'he gets back on').toBeNull();
    expect(first.spd).toBeGreaterThanOrEqual(90);
  });
  it('only cost you some speed without it', () => {
    const g = openWater();
    const n = rival(g, 10), before = g.run.score, spd = g.rider.spd;
    advance(g, FRAME);
    expect(n.td).toBeNull();
    expect(banners(g)).toContain('TRAFFIC!');
    expect(g.rider.spd).toBeLessThan(spd * 0.7);
    expect(g.run.score - before).toBeLessThan(5);
  });
  it('use the ramps, and never end up on a beach', () => {
    let jumps = 0, ashore = 0;
    for (const seed of [1, 4, 9]) {
      const g = createGame({ seed }), up = g.npcs.map(() => false);
      g.mode = 'play';
      ride(g, 40, () => {
        anchor(g); g.rider.invT = 1; g.run.cycleT = 60;
        g.npcs.forEach((n, i) => {
          if (n.air && !up[i]) jumps++;
          up[i] = n.air;
          if (!afloat(g, n.wx, n.wy, 0)) ashore++;
        });
      });
    }
    expect(jumps).toBeGreaterThan(0);
    expect(ashore).toBe(0);
  });
});

describe('the harbour patrol', () => {
  it('comes out after ten complaints, with a warning at seven', () => {
    const g = openWater();
    for (let i = 0; i < 7; i++) addHeat(g);
    expect(banners(g)).toContain('PEOPLE ARE COMPLAINING');
    for (let i = 0; i < 2; i++) addHeat(g);
    expect(g.cops).toHaveLength(0);
    addHeat(g);
    expect(g.cops.map((c) => c.kind)).toEqual(['police']);
  });
  it('sends worse company for every star', () => {
    const who = (stars: number): string[] => {
      const g = openWater();
      g.run.stars = stars;
      startPursuit(g);
      return g.cops.map((c) => c.kind);
    };
    expect(who(2)).toEqual(['police']);
    expect(who(3)).toEqual(['police', 'police']);
    expect(who(4)).toEqual(['military', 'heli']);
  });
  it('gives up and leaves you a star if you outrun it', () => {
    const g = openWater();
    // a long way to go before the open deep has something to say as well
    g.rider.wy = 2600;
    startPursuit(g);
    Object.assign(g.cops[0]!, { wx: 0, wy: g.rider.wy + 400, h: 0 });
    until(g, () => g.cops.length === 0, 40, fullTurbo);
    expect(g.run.stars).toBe(1);
    expect(g.run.tickets).toBe(0);
    ride(g, 3);
    expect(banners(g)).toContain('STAR EARNED');
  });
  it('fines you when it catches you, and more the second time', () => {
    const g = openWater();
    const getCaught = (): number => {
      const had = g.run.rings;
      startPursuit(g);
      Object.assign(g.cops[0]!, { wx: g.rider.wx, wy: g.rider.wy + 60, h: 0 });
      until(g, () => g.cops.length === 0, 10);
      return had - g.run.rings;
    };
    expect(getCaught()).toBe(50);
    expect(getCaught()).toBe(100);
    expect(g.run.tickets).toBe(2);
    expect(g.run.stars).toBe(0);
  });
  it('can be led onto the sand', () => {
    const g = openWater();
    g.bay.isles = createGame({ seed: 1 }).bay.isles;
    startPursuit(g);
    const isle = g.bay.isles[0]!;
    Object.assign(g.cops[0]!, { wx: isle.wx, wy: isle.wy });
    advance(g, FRAME);
    expect(g.cops).toHaveLength(0);
    expect(g.run.stars).toBe(1);
  });
});

describe('razor wire', () => {
  const lay = (g: Game, ahead: number): void => {
    g.wires.push({ wx: g.rider.wx, wy: g.rider.wy - ahead, ang: 0, t: 0, life: 11, warn: 0 });
  };
  it('stops a rider on the water', () => {
    const g = openWater();
    lay(g, 60);
    until(g, () => g.rider.wipeT > 0, 1);
    expect(banners(g)).toContain('BARBED WIRE!');
    expect(g.wires).toHaveLength(0);
  });
  it('can be jumped', () => {
    const g = openWater();
    lay(g, 60);
    hop(g);
    ride(g, 1.5);
    expect(g.rider.air).toBe(false);
    expect(g.rider.wipeT).toBe(0);
    expect(g.wires, 'it is still there').toHaveLength(1);
  });
  it('fouls their own boats too', () => {
    const g = openWater();
    startPursuit(g);
    const cop = Object.assign(g.cops[0]!, { wx: 0, wy: g.rider.wy + 200, h: 0 });
    g.wires.push({ wx: cop.wx, wy: cop.wy, ang: 0, t: 0, life: 11, warn: 0 });
    advance(g, FRAME);
    expect(cop.snarl).toBeGreaterThan(0);
    expect(g.wires).toHaveLength(0);
  });
});

describe('the bomb raider', () => {
  it('turns up from level 2 and throws bombs, and goes away again', () => {
    const g = openWater();
    raider(g, 'close', 300);
    const thrown = new Set<object>();
    const safe = (): void => { anchor(g); g.rider.invT = 1; g.mode = 'play'; g.bombs.forEach((b) => thrown.add(b)); };
    until(g, () => g.raider === null, 90, safe);
    expect(thrown.size).toBeGreaterThan(0);
    expect(g.raiderCd).toBeGreaterThan(5);
  });
  it('throws bombs that go off after their fuse and kill only inside the circle', () => {
    const blast = (off: number): Game => {
      const g = openWater();
      anchor(g);
      throwBomb(g, 300, 0, off, 0);
      ride(g, 1.9, anchor);
      expect(g.mode, 'still ticking').toBe('play');
      expect(g.bombs).toHaveLength(1);
      ride(g, 0.2, anchor);
      expect(g.bombs).toHaveLength(0);
      return g;
    };
    expect(blast(BLAST_R - 4).over.why).toBe('BLOWN UP');
    expect(blast(BLAST_R + 4).mode).toBe('play');
  });
  it('rams the rings out of you, unless you meet him on the turbo', () => {
    const hit = openWater();
    raider(hit, 'ram', 60);
    until(hit, () => hit.rider.wipeT > 0, 2);
    expect(hit.run.rings).toBe(395);
    const g = openWater();
    raider(g, 'ram', 60);
    const before = g.run.score;
    until(g, () => g.raider === null, 3, (gg) => { fullTurbo(gg); gg.raider!.dodgeCd = 1; });
    expect(banners(g)).toContain('BOMBER DOWN!');
    expect(g.run.score - before).toBeGreaterThanOrEqual(4000);
    expect(g.run.score - before).toBeLessThan(4100);
    expect(g.rider.wipeT).toBe(0);
  });
});

describe('the pink rider', () => {
  it('makes you dizzy for a while if you let her get alongside', () => {
    const g = openWater();
    sendPinkToSlime(g);
    until(g, () => g.rider.drowsy > 0, 10);
    expect(banners(g)).toContain('SLIMED!');
    expect(until(g, () => g.rider.drowsy === 0, 15)).toBeGreaterThan(9);
  });
  it('lines you up for a drive-by even if her last one was cut short', () => {
    const g = openWater();
    sendPinkToSlime(g);
    Object.assign(g.pink!, { st: 'flyby', passedClose: true, hooted: true });
    sendPinkToSlime(g);
    Object.assign(g.pink!, { st: 'come', wx: g.rider.wx + 240, wy: g.rider.wy });
    g.rng.chance = () => true;
    let nearest = Infinity, passed = false;
    until(g, () => passed && g.pink!.st !== 'flyby', 12, () => {
      const p = g.pink!;
      if (p.st !== 'flyby') return;
      passed = true;
      nearest = Math.min(nearest, Math.hypot(p.wx - g.rider.wx, p.wy - g.rider.wy));
    });
    expect(nearest).toBeLessThan(62);
  });
  it('gives up if you keep her off for ten seconds', () => {
    const g = openWater();
    sendPinkToSlime(g);
    const before = g.run.score;
    until(g, () => g.pink!.st !== 'slime', 12, () => { g.pink!.wx = g.rider.wx + 150; });
    expect(g.rider.drowsy).toBe(0);
    expect(banners(g)).toContain('DODGED THE SLIME!');
    expect(g.run.score - before).toBeGreaterThan(2500);
  });
  it('drops by from level 4 with hearts, and plants fake crates once you cannot see her', () => {
    const g = openWater(3);
    g.run.laps = 3; g.pinkCd = 0; g.raiderCd = 1e9;
    let hearts = 0, near = Infinity;
    const known = new Set<object>();
    ride(g, 120, () => {
      anchor(g); g.rider.invT = 1;
      hearts = Math.max(hearts, g.hearts.length);
      for (const c of g.bay.crates) {
        if (!known.has(c)) near = Math.min(near, Math.hypot(c.wx, c.wy));
        known.add(c);
      }
    });
    expect(hearts).toBeGreaterThan(3);
    expect(g.bay.crates.every((c) => c.fake)).toBe(true);
    expect(known.size).toBeGreaterThan(1);
    expect(near).toBeGreaterThan(330);
  });
  it('lends you her engine if you catch her on the turbo', () => {
    const g = openWater();
    sendPinkToSlime(g);
    Object.assign(g.pink!, { wx: g.rider.wx, wy: g.rider.wy - 8, h: 0 });
    fullTurbo(g);
    advance(g, FRAME);
    expect(g.pink).toBeNull();
    expect(g.rider.mk3).toBeGreaterThan(20);
  });
});

describe('everybody at once', () => {
  const finite = (o: object): boolean => Object.values(o).every((v) => typeof v !== 'number' || Number.isFinite(v));
  it('survives thirty wild three-minute runs without a crash, a NaN or a leak', () => {
    let pursuits = 0;
    for (let run = 0; run < 30; run++) {
      const g = startRun({ seed: 100 + run }), hand = new Rng(run);
      g.run.laps = [0, 10, 20][run % 3]!;
      g.run.stars = 3;
      // the first three get the whole bay, the rest just what these characters can meet: land and ramps
      if (run >= 3) clearOut(g, ['isles', 'ramps', 'cps', 'crates']);
      for (let i = 0; i < 180 * 30; i++) {
        g.mode = 'play'; // dying would end the experiment early
        g.cues.length = 0;
        if (hand.chance(0.04)) g.in.steer = hand.rnd(-1, 1);
        if (hand.chance(0.02)) boost(g);
        if (hand.chance(0.02)) hop(g);
        if (hand.chance(0.004)) launch(g, true);
        if (hand.chance(0.02)) addHeat(g);
        if (Math.hypot(g.rider.wx, g.rider.wy) > 2300) g.rider.h = Math.atan2(-g.rider.wx, g.rider.wy);
        if (g.cops.length) pursuits++;
        step(g, 1 / 30); // coarse steps: harsher than the real thing, and four times as quick
      }
      const everyone = [g.rider, g.run, ...g.npcs, ...g.cops, ...g.wires, ...g.bombs, ...g.hearts, g.raider ?? {}, g.pink ?? {}];
      expect(everyone.every(finite), 'run ' + run).toBe(true);
      expect(g.npcs).toHaveLength(4);
      for (const list of [g.cops, g.wires, g.bombs]) expect(list.length).toBeLessThanOrEqual(8);
      expect(g.hearts.length).toBeLessThanOrEqual(45);
    }
    expect(pursuits).toBeGreaterThan(0);
  }, 30000);
});
