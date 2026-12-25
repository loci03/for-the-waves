import { describe, expect, it } from 'vitest';
import { TAU, wrapPi } from '../src/core/math';
import { deckAt, rampShape } from '../src/core/ramp';
import type { Live } from '../src/gfx/px';
import { nextFrame } from '../src/scene/album';
import { onDeck, shootRamp } from '../src/scene/ramps';
import { startRun, step } from '../src/sim/game';
import { ahead, aside } from '../src/sim/hull';
import { hop } from '../src/sim/rider';
import { queueTrick } from '../src/sim/tricks';
import type { Game, Npc, Ramp } from '../src/sim/types';

const DT = 1 / 120;
/** One ramp in an empty bay, and the rider `back` behind it and `side` to its right, riding `off` its line. */
function facing(mega: boolean, { off = 0, side = 0, back = 60, spd = 185, seed = 1 } = {}): { g: Game; ramp: Ramp } {
  const g = startRun({ seed }), ramp = g.bay.ramps.find((e) => e.mega === mega && !e.onWing)!;
  for (const k of Object.keys(g.bay) as (keyof Game['bay'])[]) g.bay[k] = [];
  Object.assign(g, { npcs: [], barras: [], gators: [], beach: [], crateCd: 1e9, pinkCd: 1e9, raiderCd: 1e9, leapCd: 1e9 });
  g.run.emergCd = g.run.cycleT = g.shark.ambCd = g.shark.cameoCd = g.shark.prowlCd = 1e9;
  g.bay.ramps = [ramp];
  const h = ramp.face + off, sin = Math.sin(h), cos = Math.cos(h);
  Object.assign(g.rider, {
    wx: ramp.wx - sin * back + cos * side, wy: ramp.wy + cos * back + sin * side, h, spd, velx: sin * spd, vely: -cos * spd,
  });
  return { g, ramp };
}
const ride = (g: Game, secs: number, each?: () => boolean | void): void => {
  for (let t = 0; t < secs; t += DT) { step(g, DT); if (each?.()) return; }
};
const said = (g: Game): string[] => g.fx.pops.map((p) => p.t).filter((t) => /AIR!|BUMP!/.test(t));
const along = (g: Game, e: Ramp): number => ahead(e.face, g.rider.wx - e.wx, g.rider.wy - e.wy);
const across = (g: Game, e: Ramp): number => aside(e.face, g.rider.wx - e.wx, g.rider.wy - e.wy);

describe.each([['kicker', false], ['mega ramp', true]] as const)('a %s', (_, mega) => {
  const s = rampShape(mega);
  it.each([['the front', 0, 1], ['the back', Math.PI, -1]] as const)('is ridden up from the foot at %s, and left at the ridge', (_from, off, way) => {
    const { g, ramp } = facing(mega, { off });
    const climb: number[] = [];
    ride(g, 1, () => {
      if (g.rider.ramp) {
        climb.push(g.rider.hgt);
        expect(g.rider.hgt).toBeCloseTo(deckAt(s, along(g, ramp)), 0);
      }
      return g.rider.air;
    });
    expect(climb.length).toBeGreaterThan(10);
    expect(climb).toEqual([...climb].sort((a, b) => a - b));
    const past = along(g, ramp) * way;
    expect(past, 'off the ridge').toBeGreaterThanOrEqual(0);
    expect(past).toBeLessThan(4);
    expect(said(g)).toEqual([mega ? 'PERFECT MEGA AIR!' : 'PERFECT AIR!']);
    expect(g.rider.hgt).toBeGreaterThan(s.high * 0.85);
    expect(g.rider.ramp).toBeNull();
  });
  it('throws you higher, and pays more, if you hit it dead straight', () => {
    const jump = (side: number): { top: number; pts: number; words: string[] } => {
      const { g } = facing(mega, { side });
      ride(g, 1, () => g.rider.air);
      const pts = g.run.score;
      let top = 0;
      ride(g, 1, () => { top = Math.max(top, g.rider.hgt); });
      return { top, pts, words: said(g) };
    };
    const good = jump(0), poor = jump(s.half * 0.8);
    expect(good.words[0]).toMatch(/^PERFECT /);
    expect(poor.words[0]).not.toMatch(/PERFECT/);
    expect(good.top).toBeGreaterThan(poor.top * 1.1);
    expect(good.pts - poor.pts).toBeCloseTo(100, 0);
  });
  it('takes a flick on the way up, for the moment you leave it', () => {
    const { g } = facing(mega);
    ride(g, 1, () => g.rider.ramp !== null);
    expect(queueTrick(g, 'spinR')).toBe('spinR');
    ride(g, 1, () => { if (g.rider.ramp) expect(g.rider.trick).toBeNull(); return g.rider.air; });
    ride(g, 3 * DT);
    expect(g.rider.trick?.type).toBe('spinR');
    ride(g, 2, () => !g.rider.air);
    expect(g.rider.wipeT).toBe(0);
    expect(g.run.bestTrickName).toBe('360');
  });
  it('is no place to hop, and catches you coming down from one', () => {
    const { g } = facing(mega);
    ride(g, 1, () => g.rider.ramp !== null);
    hop(g);
    expect(g.rider.air).toBe(false);
    const low = facing(mega, { back: 118 }).g;
    hop(low);
    let deck = false;
    ride(low, 1.2, () => { deck ||= low.rider.ramp !== null; });
    expect(deck).toBe(true);
    expect(said(low).some((t) => t.includes('AIR!'))).toBe(true);
  });
  it('is the same jump from either end', () => {
    const [a, b] = [0, Math.PI].map((off) => {
      const { g } = facing(mega, { off });
      let top = 0;
      ride(g, 1, () => { top = Math.max(top, g.rider.hgt); });
      return [top, g.run.score];
    });
    expect(b![0]).toBeCloseTo(a![0]!, 0);
    expect(b![1]).toBeCloseTo(a![1]!, 0);
  });
  it('lets you ride down the far slope if you come down on it, back to the water', () => {
    const { g, ramp } = facing(mega, { back: -s.len * 0.3 });
    Object.assign(g.rider, { air: true, hgt: deckAt(s, s.len * 0.3) + 0.5, vh: -170 });
    const down: number[] = [];
    ride(g, 0.6, () => { if (g.rider.ramp) down.push(g.rider.hgt); return !g.rider.ramp && !g.rider.air; });
    expect(down.length).toBeGreaterThan(5);
    expect(down).toEqual([...down].sort((x, y) => y - x));
    expect(along(g, ramp)).toBeGreaterThan(s.len * 0.9);
    expect(g.rider).toMatchObject({ air: false, ramp: null, hgt: 0, wipeT: 0 });
    expect(said(g)).toEqual([]);
  });
  it.each([1.4, Math.PI / 2, 1.8, -Math.PI / 2])('has solid sides: riding at it from %d you slide along it', (off) => {
    const { g, ramp } = facing(mega, { off });
    const from = -Math.sign(off);
    let deepest = 1e9;
    ride(g, 1.2, () => {
      if (Math.abs(along(g, ramp)) < s.len) deepest = Math.min(deepest, across(g, ramp) * from);
      expect(g.rider.air).toBe(false);
      expect(g.rider.ramp).toBeNull();
    });
    expect(said(g)).toEqual(['BUMP!']);
    expect(deepest, 'never over the deck').toBeGreaterThan(s.half);
  });
  it.each([['the front', 1], ['the back', -1]] as const)('throws rivals as well, from %s', (_from, way) => {
    const { g, ramp } = facing(mega, { back: 400 }), h = ramp.face + (way > 0 ? 0 : Math.PI);
    const n: Npc = { ...startRun({ seed: 1 }).npcs[0]!, wx: ramp.wx - Math.sin(h) * 50, wy: ramp.wy + Math.cos(h) * 50, h, spd: 150, ret: 9 };
    n.tx = ramp.wx + Math.sin(h) * 900; n.ty = ramp.wy - Math.cos(h) * 900;
    g.npcs.push(n);
    let deck = false, top = 0;
    ride(g, 1.5, () => { deck ||= n.ramp !== null; if (n.ramp) expect(n.hgt).toBeLessThanOrEqual(s.high); top = Math.max(top, n.hgt); });
    expect(deck).toBe(true);
    expect(top).toBeGreaterThan(s.high * 1.5);
  });
  it('is drawn whole from every side, at rest and rocking', () => {
    const { g, ramp } = facing(mega);
    const whole = ({ box: b, w, h }: Live): boolean => b.w > 5 && b.h > 5 && b.x > 1 && b.y > 1 && b.x + b.w < w - 1 && b.y + b.h < h - 1;
    for (const since of [99, 0, 0.12, 0.24, 0.5]) for (let i = 0; i < 32; i++) {
      nextFrame();
      g.t += 0.21;
      ramp.hitT = g.t - since;
      expect(whole(shootRamp(g, ramp, (i / 32) * TAU)), `side ${i}, ${since} s after a jump`).toBe(true);
    }
  });
  it('tips whoever rides it: nose up from either end, on one ear across', () => {
    const { ramp } = facing(mega), at = (h: number, slope = 1) => {
      const on = -slope * s.len * 0.5;
      return onDeck(ramp, { wx: ramp.wx + Math.sin(ramp.face) * on, wy: ramp.wy - Math.cos(ramp.face) * on, h: wrapPi(ramp.face + h) });
    };
    expect(at(0).pitch).toBeLessThan(-0.2);
    expect(at(Math.PI, -1).pitch).toBeCloseTo(at(0).pitch);
    expect(at(0, -1).pitch, 'nose down on the far slope').toBeGreaterThan(0.2);
    expect(at(0).roll).toBeCloseTo(0);
    expect(at(Math.PI / 2).pitch).toBeCloseTo(0);
    expect(Math.abs(at(Math.PI / 2).roll)).toBeGreaterThan(0.2);
  });
});
