import { describe, expect, it } from 'vitest';
import { SEATED } from '../src/art/poses';
import type { Body, V3 } from '../src/art/ski3d';
import { climbing, pinkAct, raiderAct, rivalAct } from '../src/scene/moves/crew';
import { stanceOf } from '../src/scene/moves/rider';
import { shootSki } from '../src/scene/ski';
import { createGame, startRun, step } from '../src/sim/game';
import { boost, hop, launch, newRider, wipeout } from '../src/sim/rider';
import { newShow } from '../src/sim/show';
import { startAttack } from '../src/sim/shark/hunt';
import { TRICKS, queueTrick } from '../src/sim/tricks';
import type { Game, Grind, Npc, Pink, Raider, TrickId } from '../src/sim/types';

const DT = 1 / 60;
const g0 = createGame({ seed: 7 }), rival0 = { ...g0.npcs[0]! };
/** The same bay every time, with everybody back where they were. */
function riding(): Game {
  g0.mode = 'play'; g0.t = 20; g0.show = newShow();
  g0.rider = { ...newRider(), spd: 180 };
  g0.npcs[0] = { ...rival0 };
  Object.assign(g0.shark, { st: 'deep', dist: 250 });
  Object.assign(g0.run, { t: 9, combo: 0, tdChainT: 0 });
  return g0;
}
const joints = (b: Body): V3[] => [b.hips, b.chest, b.head, ...b.hands, ...b.feet];
const apart = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** How far the joint that differs most is from where it is on somebody just sitting there. */
const moved = (b: Body, from: Body = SEATED): number => Math.max(...joints(b).map((j, i) => apart(j, joints(from)[i]!)));

/** Everything the ski can be doing, and what sets it off. */
const ACTIONS: Record<string, (g: Game) => void> = {
  'a wave from the title': (g) => { g.mode = 'title'; g.show.t = 4.6; },
  'a look at a rival on the title': (g) => { g.mode = 'title'; g.show.t = 0.4; },
  'a look back on the title': (g) => { g.mode = 'title'; g.show.t = 7; g.show.hunter = { wx: 0, wy: 0, right: 0, back: 80, up: 1, leap: 0 }; },
  'steering': (g) => { g.rider.bank = g.rider.steer = 1; },
  'a long carve': (g) => { g.rider.bank = g.rider.steer = g.rider.carveHold = g.rider.hang = 1; },
  'a slap from a wave': (g) => { g.rider.chop = 5.5; },
  'the kick of the turbo': (g) => { g.rider.boostT = 1.4; g.rider.boostCd = 5.3; },
  'the turbo': (g) => { g.rider.boostT = 0.8; g.rider.boostCd = 4.7; },
  'dropping off the turbo': (g) => { g.rider.boostCd = 3.6; },
  'a hop': (g) => { Object.assign(g.rider, { air: true, airT: 0.2, vh: 40, hgt: 15, airPeak: 18 }); },
  'a ramp': (g) => { Object.assign(g.rider, { air: true, airT: 0.02, vh: 200, hgt: 2, stretch: 1 }); },
  'the top of a jump': (g) => { Object.assign(g.rider, { air: true, airT: 0.6, vh: 0, hgt: 60, airPeak: 60 }); },
  'a landing': (g) => { g.rider.squash = 1; },
  'a clean trick': (g) => { g.rider.celebT = 0.45; g.run.combo = 1; },
  'a filthy one': (g) => { g.rider.celebT = 0.45; g.run.combo = 3; },
  'a rail': (g) => { g.rider.air = true; g.rider.grind = { on: { k: 'rail' }, t: 1 } as Grind; },
  'a boat': (g) => { g.rider.air = true; g.rider.grind = { on: { k: 'sail' }, t: 1 } as Grind; },
  'the shark behind': (g) => { g.shark.st = 'attack'; g.shark.dist = 80; g.t = 21.4; },
  'the shark circling': (g) => { g.shark.st = 'circle'; g.shark.ca = g.rider.h + 2; },
  'the slime': (g) => { g.rider.drowsy = 5; },
  'a knock': (g) => { g.rider.bumpCd = 1.15; },
  'a rival sent swimming': (g) => { g.run.tdChainT = 4.6; },
  'shaking the water off': (g) => { g.rider.invT = 0.9; g.t = 20.02; },
};

describe('every action has a movement of its own', () => {
  const still = riding(), base = stanceOf(still).body, plain = shootSki(still, 1).d.join();
  it.each(Object.entries(ACTIONS))('%s', (_name, set) => {
    const g = riding();
    set(g);
    expect(moved(stanceOf(g).body, base) + Math.abs(stanceOf(g).body.look - base.look)).toBeGreaterThan(0.4);
    expect(shootSki(g, 1).d.join()).not.toBe(plain);
  });
  it('and no two look the same', () => {
    const pictures = Object.values(ACTIONS).map((set) => { const g = riding(); set(g); return shootSki(g, 1).d.join(); });
    expect(new Set(pictures).size).toBe(pictures.length);
  });
});

describe('the tricks', () => {
  const at = (type: TrickId, p: number): Body => {
    const g = riding(), T = TRICKS[type];
    Object.assign(g.rider, { air: true, airT: 1, airPeak: 80, hgt: 60, trick: { type, t: p * T.dur, dur: T.dur, reps: 1, held: 0, back: false } });
    return stanceOf(g).body;
  };
  const types = Object.keys(TRICKS) as TrickId[];
  it.each(types)('%s starts and ends on the ski, and leaves the seat in between', (type) => {
    const start = at(type, 0), mid = at(type, 0.5), end = at(type, 1);
    for (const b of [start, end]) {
      for (const i of [0, 1] as const) {
        expect(apart(b.hands[i], SEATED.hands[i])).toBeLessThan(1);
        expect(apart(b.feet[i], SEATED.feet[i])).toBeLessThan(1);
      }
    }
    expect(moved(mid, start)).toBeGreaterThan(3);
  });
  it('are 21 different ones', () => {
    expect(new Set(types.map((t) => JSON.stringify([at(t, 0.14), at(t, 0.5)]))).size).toBe(21);
  });
});

describe('the movements', () => {
  it('flow: nothing jumps from one frame to the next, except when something hits', () => {
    const g = startRun({ seed: 7 });
    let last = stanceOf(g).body, tricks = 0;
    for (let i = 0; i < 60 * 9; i++) {
      g.in.steer = Math.sin(i / 40);
      if (i === 60) boost(g);
      if (i === 170) hop(g);
      if (i % 200 === 230 % 200 && i > 200 && !g.rider.air) launch(g, true);
      if (g.rider.air && !g.rider.trick && g.rider.airT > 0.2 && g.rider.airT < 0.3) tricks += queueTrick(g, 'superB') ? 1 : 0;
      const before = { squash: g.rider.squash, wipe: g.rider.wipeT, bump: g.rider.bumpCd };
      g.npcs.length = 0; g.rider.invT = 0;
      step(g, DT);
      const now = stanceOf(g).body, r = g.rider;
      const hit = r.squash > before.squash || r.wipeT > 0 || before.wipe > 0 || r.bumpCd > 0 || r.stretch > 0.1;
      if (!hit) expect(moved(now, last), `frame ${i}`).toBeLessThan(5);
      last = now;
    }
    expect(tricks).toBeGreaterThan(0);
  });
  it('are only for show: looking at a ride does not change it', () => {
    const play = (look: boolean): string => {
      const g = startRun({ seed: 7 });
      for (let i = 0; i < 600; i++) {
        g.in.steer = Math.sin(i / 50);
        if (i === 100) launch(g, true);
        if (i === 115) queueTrick(g, 'rodeo');
        if (i === 300) wipeout(g);
        if (i === 420) startAttack(g, 'A', 'B');
        step(g, DT);
        if (look) { stanceOf(g); for (const n of g.npcs) rivalAct(g, n, 0); }
      }
      return JSON.stringify([g.rider, g.run.score, g.npcs, g.rng.next(), g.crng.next()]);
    };
    expect(play(true)).toBe(play(false));
  });
});

describe('the others', () => {
  const rival = (g: Game, o: Partial<Npc>): Body => {
    const n = g.npcs[0]!;
    Object.assign(n, { wx: g.rider.wx + 40, wy: g.rider.wy, h: 0, ...o });
    return rivalAct(g, n, 0).body!;
  };
  it('lean into their turns', () => {
    const g = riding(), n = g.npcs[0]!;
    n.h = 0;
    let act = rivalAct(g, n, 0);
    const chest = act.body!.chest[0];
    for (let i = 0; i < 20; i++) { g.t += DT; n.h += 1.7 * DT; act = rivalAct(g, n, 0); }
    expect(act.body!.chest[0]).toBeGreaterThan(chest + 1.5);
    expect(act.turn.roll).toBeGreaterThan(0.2);
  });
  it('panic, flee, shake a fist and show off', () => {
    const calm = rival(riding(), {});
    expect(moved(rival(riding(), { eek: true }), calm)).toBeGreaterThan(5);
    expect(moved(rival(riding(), { fleeT: 1 }), calm)).toBeGreaterThan(3);
    const g = riding();
    g.rider.bumpCd = 1;
    expect(moved(rival(g, {}), calm)).toBeGreaterThan(5);
    const jumps = [0, 1, 2, 3].map((skin) => JSON.stringify(rival(riding(), { skin, air: true, hgt: 40 })));
    expect(new Set(jumps).size).toBe(4);
  });
  it('wave as they come past', () => {
    const g = riding(), n = g.npcs[0]!;
    const calm = rival(g, { passed: false });
    n.passed = true;
    for (let i = 0; i < 20; i++) { g.t += DT; rivalAct(g, n, 0); }
    expect(moved(rivalAct(g, n, 0).body!, calm)).toBeGreaterThan(5);
  });
  it('climb back on after a swim', () => {
    expect(moved(climbing(1, 0))).toBeGreaterThan(5);
    expect(moved(climbing(1, 1))).toBeLessThan(0.01);
  });
  it('gives the pink rider something to do in every mood', () => {
    const seen = (['come', 'flyby', 'admire', 'slime', 'slip'] as const).map((st) => {
      const g = riding(), k = { wx: 40, wy: 5, h: 0, st, cooCd: 1, bob: 1, t: 1 } as Pink;
      g.t = 20.05;
      return JSON.stringify(pinkAct(g, k, 0).body);
    });
    expect(new Set(seen).size).toBe(5);
  });
  it('puts a bomb in the raider\'s hand while he aims, and not after', () => {
    const g = riding(), R = { wx: 40, wy: 5, h: 0, st: 'aim', aim: 0.1, bob: 1, t: 1, tauntCd: 3, jink: 0, attacks: 1, cool: 1 } as Raider;
    expect(raiderAct(g, R, 0).bomb).toBe(true);
    R.st = 'stalk'; R.t = 0;
    const thrown = raiderAct(g, R, 0);
    expect(thrown.bomb).toBeUndefined();
    expect(thrown.body!.hands[1][1]).toBeLessThan(-8);
  });
});
