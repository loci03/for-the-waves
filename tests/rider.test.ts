import { describe, expect, it } from 'vitest';
import { advance, createGame, pauseGame, resumeGame, startRun } from '../src/sim/game';
import { boost, hop, launch } from '../src/sim/rider';
import { queueOffSki, queueTrick, trickForSwipe } from '../src/sim/tricks';
import type { Game } from '../src/sim/types';

const ride = (g: Game, secs: number, each?: (g: Game) => void): void => {
  for (let i = 0; i < Math.round(secs * 60); i++) { each?.(g); advance(g, 1 / 60); }
};

/** The ride without the furniture, so only the rider decides what happens. */
const openWater = (): Game => {
  const g = startRun({ seed: 1 });
  Object.assign(g.bay, { isles: [], ramps: [], rails: [], buoys: [], logs: [], kelp: [], swimmers: [], sails: [], boats: [], skiboats: [] });
  Object.assign(g, { npcs: [], barras: [], gators: [], beach: [], crateCd: 999, pinkCd: 999, raiderCd: 999 });
  return g;
};

describe('riding', () => {
  it('cruises on the title without anyone touching it', () => {
    const g = createGame({ seed: 5 });
    ride(g, 60);
    expect(g.rider.dist).toBeGreaterThan(2000);
    expect(g.mode).toBe('title');
  });
  it('gets up to cruising speed and turns where you steer', () => {
    const g = openWater();
    ride(g, 3);
    expect(g.rider.spd).toBeGreaterThan(145);
    const h = g.rider.h;
    g.in.steer = 1;
    ride(g, 1);
    expect(g.rider.h - h).toBeGreaterThan(2);
  });
  it('rides the same at 60 and 120 frames a second', () => {
    const at = (hz: number): Game => {
      const g = openWater();
      for (let i = 0; i < 8 * hz; i++) { g.in.steer = Math.sin((i / hz) * 0.9) * 0.8; advance(g, 1 / hz); }
      return g;
    };
    const a = at(60).rider, b = at(120).rider;
    expect(Math.hypot(a.wx - b.wx, a.wy - b.wy)).toBeLessThan(12);
  });
  it('lands a backflip off a mega ramp and banks it', () => {
    const g = openWater();
    ride(g, 2);
    launch(g, true);
    expect(queueTrick(g, trickForSwipe(0, -40, 40, false))).toBe('back');
    const before = g.run.score;
    ride(g, 2);
    expect(g.rider.air).toBe(false);
    expect(g.rider.wipeT).toBe(0);
    expect(g.run.score).toBeGreaterThan(before + 800);
  });
  it('never lets a hop pay for a trick there is no air for', () => {
    const g = openWater();
    ride(g, 2);
    hop(g);
    ride(g, 0.4);
    expect(queueTrick(g, ['superB', 'back'])).toBeNull();
    ride(g, 1);
    expect(g.rider.wipeT).toBe(0);
  });
  it('holds an off-the-ski trick for as long as the finger does, and always gets back on', () => {
    const score = (hold: boolean): number => {
      const g = openWater();
      ride(g, 2);
      launch(g, true);
      expect(queueOffSki(g)).toBe('skydive');
      g.in.hold = hold;
      let out = 0;
      ride(g, 2.2, () => { out = Math.max(out, g.rider.throwOut); });
      expect(out).toBeGreaterThan(0.95);
      expect(g.rider.wipeT, 'never a slam').toBe(0);
      return g.run.bestTrick;
    };
    expect(score(true)).toBeGreaterThan(score(false) + 700);
  });
  it('gets back on in time for a flick made while the other thumb still holds', () => {
    const g = openWater();
    ride(g, 2);
    launch(g, true);
    queueOffSki(g);
    g.in.hold = true;
    ride(g, 0.45);
    expect(queueTrick(g, 'back')).toBe('back');
    let tricks = 0;
    ride(g, 2, () => { tricks = Math.max(tricks, g.rider.airTricks); });
    expect(tricks).toBe(2);
    expect(g.rider.wipeT, 'never a slam').toBe(0);
  });
  it('shows all four off-the-ski tricks in turn', () => {
    const g = openWater();
    const seen = [0, 1, 2, 3].map(() => { launch(g, true); g.rider.vh = 240; const t = queueOffSki(g); ride(g, 2.5); return t; });
    expect(new Set(seen).size).toBe(4);
  });
  it('makes the turbo recharge', () => {
    const g = openWater();
    ride(g, 2);
    const v = g.rider.spd;
    boost(g);
    ride(g, 0.5);
    expect(g.rider.spd).toBeGreaterThan(v + 40);
    ride(g, 2);
    const t = g.rider.boostT;
    boost(g);
    expect(g.rider.boostT).toBe(t);
  });
});

describe('pausing', () => {
  it('in slow motion keeps it for later and still counts you back in at the usual pace', () => {
    const g = openWater();
    g.fx.slow = 1;
    pauseGame(g);
    ride(g, 3);
    expect(g.fx.slow).toBe(1);
    resumeGame(g);
    ride(g, 0.8);
    expect(g.mode).toBe('pause');
    ride(g, 0.2);
    expect(g.mode).toBe('play');
  });
});
