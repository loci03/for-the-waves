import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { MAX_LEVEL } from '../src/core/levels';
import { advance, startRun, step } from '../src/sim/game';
import { boost, hop, launch, wipeout } from '../src/sim/rider';
import { queueOffSki, queueTrick, trickForSwipe } from '../src/sim/tricks';
import { throwBomb } from '../src/sim/raider';
import { dread, newShark, pressure, sharkOnRing, startAttack, startCharge } from '../src/sim/shark';
import { bite } from '../src/sim/shark/common';
import type { ChargeMode, Game, Raider } from '../src/sim/types';

const ride = (g: Game, secs: number, each?: (g: Game) => void): void => {
  for (let i = 0; i < Math.round(secs * 60); i++) { each?.(g); advance(g, 1 / 60); }
};
/** Open water with nobody on it, so only the shark can happen to you. */
function alone(seed = 1): Game {
  const g = startRun({ seed });
  for (const k of Object.keys(g.bay) as (keyof Game['bay'])[]) g.bay[k] = [];
  g.npcs = []; g.gators = []; g.barras = []; g.beach = [];
  g.raiderCd = g.pinkCd = g.crateCd = g.leapCd = g.run.emergCd = 1e9;
  // round in wide circles, or a long test ends up beyond the bay
  g.in.steer = 0.25;
  g.shark.prowlCd = 1e9;
  ride(g, 2);
  return g;
}
/** A hunt under way, with the shark `dist` behind and no strike of its own coming. */
function hunted(dist: number, seed = 1): Game {
  const g = alone(seed);
  g.in.steer = 0;
  startAttack(g, 'FEEDING TIME', '');
  g.shark.read.nextPass = 99;
  ride(g, 2, () => { g.shark.chargeCd = 9; g.shark.dist = dist; });
  // and no sprint, or it might go out of sight
  g.shark.sub = 0; g.shark.subT = 99;
  return g;
}
const saw = (g: Game, id: string): number => g.cues.filter((c) => c.k === 'sfx' && c.id === id).length;

describe('feeding time', () => {
  it('hunts a rider with an empty meter, and eats one who does nothing about it', () => {
    const g = alone();
    g.run.cycleT = 1;
    ride(g, 1.2);
    expect(g.shark.st).toBe('attack');
    expect(g.shark.need).toBe(20);
    let bitten = 0;
    ride(g, 60, () => { if (g.shark.st === 'eat' && !bitten) bitten = g.run.t; });
    expect(g.mode).toBe('over');
    expect(g.over.why).toBe('EATEN');
    expect(g.deathJaw).not.toBeNull();
    expect(bitten, 'time to read the banner first').toBeGreaterThan(5);
    expect(Math.hypot(g.rider.wx - g.shark.lwx, g.rider.wy - g.shark.lwy), 'the jaws stay on screen').toBeLessThan(60);
  });

  it('is not fooled by a lazy curve, only by a real turn', () => {
    /** Seconds until half of the riders who hold the bars like this have been eaten. */
    const lives = (steer: number): number => {
      const all = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((seed) => {
        const g = alone(seed);
        g.run.cycleT = 0.1;
        ride(g, 60, () => { g.in.steer = steer; });
        return g.run.t;
      });
      return all.sort((x, y) => x - y)[4]!;
    };
    expect(lives(0)).toBeLessThan(15);
    expect(lives(0.25)).toBeLessThan(15);
    expect(lives(1)).toBeGreaterThan(20);
  });

  it('dives when it gets its rings, and the meter and clock start over', () => {
    const g = alone();
    g.run.cycleT = 0.5; g.run.rings = 20;
    ride(g, 1);
    expect(g.shark.need).toBe(12);
    for (let i = 0; i < 11; i++) sharkOnRing(g);
    expect(g.shark.st).toBe('attack');
    sharkOnRing(g);
    expect(g.shark.st).toBe('deep');
    expect(g.run.rings).toBe(0);
    expect(g.run.cycleT).toBeCloseTo(120, 0);
    ride(g, 5);
    expect(g.shark.st).toBe('deep');
  });

  it('will not bite once it is fed, even with a strike already on its way', () => {
    const g = hunted(100);
    startCharge(g, 'pounce');
    ride(g, 1.3);
    expect(g.shark.charge?.phase).toBe('leap');
    g.shark.need = 1;
    sharkOnRing(g);
    ride(g, 1.5);
    expect(g.mode).toBe('play');
    expect(g.shark.st).toBe('deep');
  });

  it('is banked without a hunt when the quota was met early', () => {
    const g = alone();
    g.run.cycleT = 3; g.run.rings = g.run.quota;
    const { score, quota } = g.run;
    ride(g, 4, () => expect(g.shark.st).toBe('deep'));
    expect(g.run.score).toBeGreaterThan(score + 2500);
    expect(g.run).toMatchObject({ rings: 0, cycle: 2, fedBanks: 1, quota: quota + 15 });
    expect(g.run.cycleT).toBeGreaterThan(110);
  });
});

describe('in its jaws', () => {
  const HANDS = ['hop', 'boost', 'trick', 'trickDone', 'grind', 'land'];
  it('nothing you press does anything any more', () => {
    const g = hunted(100);
    bite(g);
    g.cues.length = 0;
    const score = g.run.score;
    ride(g, 4, () => { hop(g); boost(g); queueTrick(g, 'spinR'); });
    expect(g.over.why).toBe('EATEN');
    expect(HANDS.filter((id) => saw(g, id))).toEqual([]);
    expect(g.run.score - score).toBeLessThan(20);
  });
  it('a slide along a rail is over', () => {
    const g = startRun({ seed: 1 }), [a, b] = g.bay.rails[0]!.pts, h = Math.atan2(b!.x - a!.x, a!.y - b!.y);
    Object.assign(g.rider, { wx: a!.x, wy: a!.y, h, spd: 200, velx: Math.sin(h) * 200, vely: -Math.cos(h) * 200, air: true, hgt: 12 });
    ride(g, 0.2);
    expect(g.rider.grind).not.toBeNull();
    startAttack(g, 'FEEDING TIME', '');
    bite(g);
    g.cues.length = 0;
    ride(g, 1);
    expect(g.shark.st).toBe('eat');
    expect(saw(g, 'grind')).toBe(0);
  });
  it('a bomb cannot kill you a second time', () => {
    const g = hunted(100);
    bite(g);
    throwBomb(g, g.rider.wx, g.rider.wy, g.rider.wx, g.rider.wy);
    Object.assign(g.bombs[0]!, { st: 'fuse', t: 1.1 });
    ride(g, 4);
    expect(g.bombs).toHaveLength(0);
    expect(g.over.why).toBe('EATEN');
  });
});

describe('the dread before it', () => {
  it('builds up only while the meter is short, and lifts the moment it is full', () => {
    const g = alone();
    g.run.cycleT = 45;
    ride(g, 10);
    expect(dread(g)).toBe(0);
    expect(saw(g, 'heartbeat')).toBe(0);
    ride(g, 20);
    expect(dread(g)).toBeCloseTo(0.5, 1);
    expect(saw(g, 'heartbeat')).toBeGreaterThan(8);
    g.run.rings = g.run.quota;
    expect(dread(g)).toBe(0);
    g.cues.length = 0;
    ride(g, 5);
    expect(saw(g, 'heartbeat')).toBe(0);
  });

  it('beats faster and louder, with fins that come closer', () => {
    const g = alone();
    g.shark.ambCd = g.shark.cameoCd = 1e9;
    g.run.cycleT = 30;
    const fins: number[] = [];
    let last = g.shark.amb;
    const beats = (secs: number): number[] => {
      g.cues.length = 0;
      ride(g, secs, () => {
        const a = g.shark.amb;
        if (a && a !== last) fins.push(Math.hypot(a.wx - g.rider.wx, a.wy - g.rider.wy));
        last = a;
      });
      return g.cues.flatMap((c) => (c.k === 'sfx' && c.id === 'heartbeat' ? [c.a ?? 0] : []));
    };
    const early = beats(10);
    beats(9.5);
    const late = beats(10);
    expect(late.length).toBeGreaterThan(early.length * 1.5);
    expect(late.at(-1)!).toBeGreaterThan(early[0]! + 0.5);
    expect(fins.length).toBeGreaterThanOrEqual(3);
    expect(fins.at(-1)!).toBeLessThan(fins[0]! - 60);
  });
});

describe('getting over its jaws', () => {
  /** Keeps the rider at `hgt` right above the place where the jaws come up. */
  const over = (hgt: number): Game => {
    const g = hunted(100);
    g.run.score = 0;
    g.shark.st = 'lunge'; g.shark.lungeT = 0.02;
    while (g.shark.st === 'lunge' || g.shark.st === 'breach') {
      Object.assign(g.rider, { air: true, hgt, vh: 0 });
      g.shark.lwx = g.rider.wx; g.shark.lwy = g.rider.wy;
      advance(g, 1 / 60);
    }
    return g;
  };
  it('from a real launch is the SHARK HURDLE: 50,000 and the hunt is over', () => {
    const g = over(32);
    expect(g.run.score).toBeGreaterThan(50000);
    expect(g.run.bestTrickName).toBe('SHARK HURDLE');
    expect(g.shark.st).toBe('deep');
  });
  it('from a hop pays 5,000 and it keeps coming', () => {
    const g = over(20);
    expect(g.run.score).toBeGreaterThan(5000);
    expect(g.run.score).toBeLessThan(6000);
    expect(g.shark.st).toBe('attack');
  });
  it('fails on the water', () => { expect(over(0).shark.st).toBe('eat'); });
});

describe('pushing it back', () => {
  it('a turbo and landed tricks shake it off, a wipeout brings it closer', () => {
    const g = hunted(150);
    boost(g);
    expect(g.shark.dist).toBeGreaterThan(165);
    launch(g, true);
    queueOffSki(g);
    while (g.rider.air) { Object.assign(g.shark, { chargeCd: 9, dist: 100 }); advance(g, 1 / 60); }
    const before = g.shark.dist;
    expect(before).toBeGreaterThan(135);
    wipeout(g);
    expect(g.shark.dist).toBeCloseTo(before - 44);
  });

  it('a stunned shark holds its next charge and hardly gains on you', () => {
    const wait = (stun: number): number => {
      const g = hunted(150);
      Object.assign(g.shark, { stun, chargeCd: 0 });
      let t = 0;
      while (g.shark.st === 'attack' && t < 10) { advance(g, 1 / 60); t += 1 / 60; }
      return t;
    };
    expect(wait(0)).toBeLessThan(0.1);
    expect(wait(2)).toBeGreaterThan(2.7);
    expect(wait(2)).toBeLessThan(4);
    const gain = (stun: number): number => {
      const g = hunted(200);
      Object.assign(g.shark, { stun, chargeCd: 9, subT: 9, burstT: 9 });
      const from = g.shark.dist;
      ride(g, 1);
      return from - g.shark.dist;
    };
    expect(gain(1.5)).toBeCloseTo(gain(0) / 5, 0);
  });

  it('takes a chaser that strays across it instead of you', () => {
    const g = hunted(80);
    startCharge(g, 'dash');
    const { wx, wy } = g.shark;
    g.raider = { wx, wy, h: 0, spd: 0, st: 'stalk', t: 0, cool: 9, bob: 0, jink: 0, dodgeCd: 9, tauntCd: 9 } as Raider;
    const score = g.run.score;
    advance(g, 1 / 60);
    expect(g.raider).toBeNull();
    expect(g.feast).toMatchObject({ kind: 'raider', label: 'RAIDER EATEN' });
    expect(g.run.score).toBeGreaterThanOrEqual(score + 3000);
    expect(g.shark.dist).toBeGreaterThan(180);
    while (g.feast) { expect(g.shark.st).toBe('attack'); advance(g, 1 / 60); }
    expect(g.debris.length).toBeGreaterThan(0);
  });
});

describe('before it strikes', () => {
  /** Where it is, seen from you: to your right, and ahead. */
  const seen = (g: Game): [number, number] => {
    const { wx, wy, h } = g.rider, dx = g.shark.wx - wx, dy = g.shark.wy - wy;
    return [dx * Math.cos(h) + dy * Math.sin(h), dx * Math.sin(h) - dy * Math.cos(h)];
  };
  it('comes up beside you, cuts across your bow and dives away, and never bites doing it', () => {
    for (const lean of [-0.4, 0.4]) {
      const g = alone(4);
      startAttack(g, 'FEEDING TIME', '');
      let near = Infinity, front = -Infinity, sides = 0, n = 0, over = 0;
      ride(g, 2.4, () => {
        g.in.steer = lean;
        if (g.shark.read.pass === null) { if (n) over++; return; }
        const [right, ahead] = seen(g);
        near = Math.min(near, Math.hypot(right, ahead)); front = Math.max(front, ahead);
        sides += right; n++;
        expect(g.shark.st).toBe('attack');
      });
      expect(n / 60).toBeCloseTo(1.62, 1);
      expect(over).toBeGreaterThan(5);
      expect(near).toBeLessThan(60);
      expect(front, 'ahead of you for a moment').toBeGreaterThan(10);
      expect(Math.sign(sides), 'on the side you lean to').toBe(Math.sign(lean));
    }
  });
  /** Hunted, riding dead straight until it comes up in front. */
  const surprised = (seed = 1): Game => {
    const g = hunted(150, seed);
    g.shark.chargeCd = 0;
    ride(g, 0.1);
    expect(g.shark).toMatchObject({ st: 'lunge', ambush: true });
    return g;
  };
  it('comes up ahead of a rider who holds a line, and picks its spot at once', () => {
    const g = surprised(), at = [g.shark.lwx, g.shark.lwy];
    expect(seen({ ...g, shark: { ...g.shark, wx: at[0]!, wy: at[1]! } } as Game)[1]).toBeGreaterThan(120);
    ride(g, 0.7);
    expect([g.shark.lwx, g.shark.lwy]).toEqual(at);
    ride(g, 1);
    expect(g.shark.st, 'and has you if you go on').toBe('eat');
  });
  it('misses when you cut away, and does something else the next time', () => {
    const g = surprised();
    g.in.steer = 1;
    ride(g, 1.6);
    expect(g.shark).toMatchObject({ st: 'attack', ambush: false });
    g.in.steer = 0;
    ride(g, 2, () => { g.shark.chargeCd = 1; g.shark.dist = 150; g.shark.read.nextPass = 9; });
    g.shark.chargeCd = 0; g.shark.sub = 0;
    ride(g, 0.1);
    expect(g.shark.st).toBe('charge');
  });
  it('leaves somebody who keeps turning to its other tricks', () => {
    const g = alone();
    startAttack(g, 'FEEDING TIME', '');
    ride(g, 2.4, () => { g.in.steer = Math.sin(g.t * 4) > 0 ? 0.6 : -0.6; g.shark.dist = 150; });
    ride(g, 1, () => { expect(g.shark.ambush).toBe(false); });
  });
  it('breaks off a surprise too, once you have fed it', () => {
    const g = surprised();
    g.shark.need = 0;
    ride(g, 0.05);
    expect(g.shark).toMatchObject({ st: 'deep', ambush: false });
  });
});

describe('the nerves', () => {
  it('climb with the cold, jump when it comes, and are all it takes at the bite', () => {
    const g = alone();
    expect(pressure(g)).toBe(0);
    g.run.cycleT = 15;
    const cold = pressure(g);
    expect(cold).toBeGreaterThan(0.05);
    g.run.cycleT = 0.5;
    expect(pressure(g)).toBeGreaterThan(cold);
    const far = pressure(hunted(240)), close = pressure(hunted(60));
    expect(far).toBeGreaterThan(0.25);
    expect(close).toBeGreaterThan(far + 0.3);
    const mouth = hunted(60);
    mouth.shark.st = 'breach';
    expect(pressure(mouth)).toBe(1);
    mouth.shark.st = 'attack'; mouth.shark.stun = 1;
    expect(pressure(mouth), 'driven off').toBe(0);
  });
  it('are a heartbeat in your hand, two knocks at a time, faster and harder as it closes in', () => {
    const knocks = (dist: number): number[] => {
      const g = hunted(dist);
      g.shark.beatT = 0;
      const felt: number[] = [];
      ride(g, 4, () => {
        Object.assign(g.shark, { dist, chargeCd: 9, burstT: 9, sub: 0, subT: 9 });
        for (const c of g.cues) if (c.k === 'buzz' && typeof c.ms === 'number') felt.push(c.ms);
        g.cues.length = 0;
      });
      return felt;
    };
    const far = knocks(240), near = knocks(60);
    expect(near.length).toBeGreaterThan(far.length * 1.4);
    expect(Math.max(...near)).toBeGreaterThan(Math.max(...far) + 8);
    expect(near[0]!, 'the second knock is the softer one').toBeGreaterThan(near[1]! * 2);
  });
  it('are still while nothing is after you', () => {
    const g = alone();
    ride(g, 3);
    expect(g.cues.filter((c) => c.k === 'buzz')).toEqual([]);
  });
  it('see fins that keep pace with you, and are gone once you have fed it', () => {
    const g = alone(2);
    g.run.cycleT = 29;
    const gap: number[] = [];
    ride(g, 5, () => { const A = g.shark.amb; if (A?.stalk) gap.push(Math.hypot(A.wx - g.rider.wx, A.wy - g.rider.wy)); });
    expect(gap.length).toBeGreaterThan(60);
    expect(gap[60]!, 'after a second it is still near').toBeLessThan(330);
    Object.assign(g.shark, { finT: 0, amb: null });
    ride(g, 0.2);
    expect(g.shark.amb?.stalk).toBeDefined();
    g.run.rings = g.run.quota;
    ride(g, 0.05);
    expect(g.shark.amb).toBeNull();
  });
});

describe('its strikes', () => {
  /** Plays one strike out. True if you live. */
  const survive = (mode: ChargeMode, seed: number, answer: (g: Game) => void): boolean => {
    const g = hunted(70 + seed * 20, seed);
    startCharge(g, mode);
    let warning = 0;
    while (g.shark.charge) {
      if (g.shark.charge.phase === 'tele') warning += 1 / 60;
      answer(g);
      advance(g, 1 / 60);
    }
    expect(warning, 'a warning before every strike').toBeGreaterThan(0.85);
    return g.shark.st !== 'eat';
  };
  const seeds = [1, 3, 5];
  const turn = (g: Game): void => { if (g.shark.charge?.locked) g.in.steer = 1; };

  it.each(['dash', 'sweep', 'pounce', 'maw'] as const)('%s: turning away once its aim is fixed saves you', (mode) => {
    for (const s of seeds) expect(survive(mode, s, turn), `seed ${s}`).toBe(true);
  });
  it.each(['dash', 'sweep', 'pounce'] as const)('%s: doing nothing gets you eaten', (mode) => {
    for (const s of seeds) expect(survive(mode, s, () => {}), `seed ${s}`).toBe(false);
  });
  it.each(['dash', 'sweep'] as const)('%s: a hop at the right moment goes over it', (mode) => {
    const jump = (g: Game): void => {
      const K = g.shark, live = K.charge && K.charge.phase !== 'tele';
      if (live && Math.hypot(K.wx - g.rider.wx, K.wy - g.rider.wy) < 70) hop(g);
    };
    for (const s of seeds) expect(survive(mode, s, jump), `seed ${s}`).toBe(true);
  });
  it('sweep: the turbo outruns it, for a bonus', () => {
    for (const s of seeds) {
      let g!: Game;
      expect(survive('sweep', s, (now) => { g = now; if (now.shark.charge?.phase === 'sweep') boost(now); })).toBe(true);
      expect(g.fx.banner?.t).toBe('OUTRAN IT!');
    }
  });
  it('the lunge leads you: holding your line is death, a turn or a timed hop is not', () => {
    const lunged = (answer: (g: Game) => void): string => {
      const g = hunted(100);
      g.shark.dist = 28;
      while (g.shark.st !== 'lunge') { g.shark.chargeCd = 9; advance(g, 1 / 60); }
      while (g.shark.st === 'lunge' || g.shark.st === 'breach') {
        answer(g);
        advance(g, 1 / 60);
      }
      return g.shark.st;
    };
    expect(lunged(() => {})).toBe('eat');
    expect(lunged((g) => { if (g.shark.lungeT < 0.5) g.in.steer = 1; })).toBe('attack');
    expect(lunged((g) => { if (g.shark.st === 'lunge' && g.shark.lungeT < 0.2) hop(g); })).toBe('attack');
  });
});

describe('whatever you do', () => {
  const RUNS = 40, SECONDS = 240;
  const finite = (o: object): boolean => Object.values(o).every((v) => typeof v !== 'number' || !Number.isNaN(v));

  it('never breaks and never gets stuck, on any level', () => {
    const seen = new Set<string>(), open = alone();
    for (let n = 0; n < RUNS; n++) {
      const rnd = new Rng(1000 + n), level = n % MAX_LEVEL;
      // the whole bay with everyone in it is slow to run, so most of these share one stretch of open water
      const g = n % 20 === 0 ? startRun({ seed: n }) : open;
      const another = (): void => { Object.assign(g, { mode: 'play', shark: newShark(g.rng), deathJaw: null }); };
      another();
      g.rng.state = n;
      Object.assign(g.rider, { wx: 0, wy: 0 });
      Object.assign(g.run, { laps: level, cycleT: rnd.rnd(5, 60), rings: 0 });
      let was = '', since = 0;
      for (let i = 0; i < SECONDS * 60; i++) {
        const t = i / 60;
        if (g.mode === 'over') another();
        if (rnd.chance(1 / 30)) g.in.steer = rnd.rnd(-1.2, 1.2);
        if (rnd.chance(1 / 90)) hop(g);
        if (rnd.chance(1 / 120)) sharkOnRing(g);
        if (rnd.chance(1 / 200)) boost(g);
        if (rnd.chance(1 / 400)) launch(g, rnd.chance(0.5));
        if (g.rider.air && rnd.chance(1 / 40)) {
          queueTrick(g, trickForSwipe(rnd.rnd(-90, 90), rnd.rnd(-90, 90), rnd.rnd(20, 90), false));
        }
        step(g, 1 / 60);
        g.cues.length = 0;
        const K = g.shark, now = K.st + K.need;
        seen.add(K.charge?.phase ?? K.st);
        if (now !== was) { was = now; since = t; }
        if (K.st !== 'deep' && t - since > 60) throw new Error(`level ${level}: stuck in '${K.st}'`);
        if (i % 60 === 0 && ![K, g.rider, g.run, K.charge ?? {}].every(finite)) throw new Error(`level ${level}: NaN at ${t} s`);
      }
    }
    for (const m of ['deep', 'attack', 'tele', 'dash', 'sweepRise', 'leap', 'maw', 'circle', 'lunge', 'breach', 'eat']) {
      expect(seen, m).toContain(m);
    }
  }, 30000);
});
