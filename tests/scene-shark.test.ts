import { describe, expect, it } from 'vitest';
import type { Painter } from '../src/gfx/painter';
import { overShark, queueShark, underShark } from '../src/scene/shark';
import { gaping, helm, rowOf, stroke } from '../src/scene/shark/common';
import { View } from '../src/scene/view';
import { befriend } from '../src/sim/companion';
import { advance, startRun } from '../src/sim/game';
import { startAttack, startCharge } from '../src/sim/shark';
import type { ChargeMode, ChargePhase, Game } from '../src/sim/types';

function screen(w: number, h: number, hor: number, below: number): View {
  const v = new View();
  Object.assign(v, { w, h, hor, px: w / 2, py: h - below });
  v.aim(0, 0, 0);
  return v;
}
const tall = (): View => screen(295, 639, 114, 128), wide = (): View => screen(543, 382, 60, 76);

/** Counts what is drawn, and how the painter was left. */
function counter(): { p: Painter; drawn: () => number; depth: () => number; alpha: () => number } {
  let n = 0, depth = 0;
  const draw = (): void => { n++; }, skip = (): void => {};
  const p = {
    alpha: 1, push: () => { depth++; }, pop: () => { depth--; },
    translate: skip, rotate: skip, scale: skip, clip: skip, unclip: skip,
    rect: draw, img: draw, live: draw, lit: draw, sil: draw, part: draw, line: draw,
  };
  return { p: p as unknown as Painter, drawn: () => n, depth: () => depth, alpha: () => p.alpha };
}
function show(g: Game, v: View): number {
  const c = counter(), r = g.rider;
  v.aim(r.wx, r.wy, r.h);
  queueShark(v, g);
  underShark(c.p, v, g);
  v.drawQueue(c.p, g);
  overShark(c.p, v, g);
  expect(c.depth()).toBe(0);
  expect(c.alpha()).toBe(1);
  return c.drawn();
}
function hunted(seed: number): Game {
  const g = startRun({ seed });
  startAttack(g, 'FEEDING TIME', '');
  g.shark.need = 99;
  g.shark.dist = 90;
  g.shark.wx = g.rider.wx - Math.sin(g.rider.h) * 90;
  g.shark.wy = g.rider.wy + Math.cos(g.rider.h) * 90;
  return g;
}

describe('strike warnings', () => {
  it('sit where they are on a tall screen', () => {
    const v = tall();
    for (const ahead of [320, 150, 0, -100]) expect(rowOf(v, 0, -ahead)).toBe(v.py - ahead);
  });
  it('wait at the edge of a wide one instead of falling outside it', () => {
    const v = wide();
    expect(rowOf(v, 0, -320)).toBe(v.hor + 12);
    expect(rowOf(v, 0, 110)).toBe(v.h - 8);
  });
  it('slide out of the picture without a jump', () => {
    const v = wide();
    for (let d = -160; d < 500; d++) expect(Math.abs(rowOf(v, 0, -d - 1) - rowOf(v, 0, -d))).toBeLessThanOrEqual(1);
  });
});

describe('the shark on screen', () => {
  const phases: Record<ChargeMode, ChargePhase[]> = {
    maw: ['tele', 'maw'], dash: ['tele', 'dash'], pounce: ['tele', 'dive', 'leap'], sweep: ['tele', 'sweep', 'sweepRise'],
  };
  for (const mode of Object.keys(phases) as ChargeMode[]) {
    it(`shows every moment of a ${mode}, on a wide screen too`, () => {
      const g = hunted(7), seen = new Set<string>(), views = [tall(), wide()];
      startCharge(g, mode);
      for (let i = 0; i < 400 && g.shark.st === 'charge'; i++) {
        seen.add(g.shark.charge!.phase);
        for (const v of views) expect(show(g, v)).toBeGreaterThan(0);
        advance(g, 1 / 60);
      }
      expect([...seen]).toEqual(phases[mode]);
    });
  }
  it('comes about, and does not turn on the spot', () => {
    const g = hunted(4), who = {};
    expect(helm(g, who, 0).h).toBe(0);
    let was = 0;
    for (let i = 0; i < 60; i++) {
      g.t += 1 / 60;
      const { h, bend } = helm(g, who, Math.PI * 0.9);
      expect(h - was).toBeLessThan(0.12);
      expect(helm(g, who, Math.PI * 0.9).h).toBe(h);
      if (i === 12) expect(bend, 'it lies in the turn').toBeGreaterThan(0.5);
      was = h;
    }
    expect(was).toBeCloseTo(Math.PI * 0.9);
  });
  it('opens and shuts its jaws, instead of having them open and then shut', () => {
    const g = hunted(4), who = {};
    expect(gaping(g, who, 0)).toBe(0);
    let was = 0;
    for (let i = 0; i < 40; i++) {
      g.t += 1 / 60;
      const now = gaping(g, who, i < 20 ? 1 : 0);
      expect(Math.abs(now - was)).toBeLessThan(0.28);
      expect(gaping(g, who, i < 20 ? 1 : 0), 'twice in a picture').toBe(now);
      if (i === 12) expect(now).toBe(1);
      was = now;
    }
    expect(was).toBe(0);
  });
  it('beats its tail faster in a hurry, without missing a stroke', () => {
    const g = hunted(4), who = {}, beats = (haste: number): number => {
      const from = stroke(g, who, haste);
      let was = from;
      for (let i = 0; i < 60; i++) { g.t += 1 / 60; const now = stroke(g, who, haste); expect(now - was).toBeGreaterThan(0); expect(now - was).toBeLessThan(0.25); was = now; }
      return was - from;
    };
    const slow = beats(0);
    expect(beats(1)).toBeGreaterThan(slow * 1.4);
  });
  it('comes up from below where you can see it, on a tall screen', () => {
    const g = hunted(7), v = tall(), r = g.rider;
    startCharge(g, 'maw');
    let seen = 0, all = 0;
    for (let i = 0; i < 300 && g.shark.st === 'charge'; i++) {
      v.aim(r.wx, r.wy, r.h);
      const C = g.shark.charge!;
      if (C.phase === 'maw') { all++; if (v.sy(C.aimX, C.aimY) < v.h) seen++; }
      advance(g, 1 / 60);
    }
    expect(all).toBeGreaterThan(20);
    expect(seen / all).toBeGreaterThan(0.95);
    expect(g.shark.st, 'and it is no surer to catch you').not.toBe('eat');
  });
  it('is there from the first fin to the last bite', () => {
    const g = hunted(3), v = tall();
    for (let i = 0; i < 3000 && g.mode === 'play'; i++) { expect(show(g, v)).toBeGreaterThan(0); advance(g, 1 / 60); }
    expect(g.shark.st).toBe('eat');
    expect(show(g, v)).toBeGreaterThan(0);
  });
  it('steps aside for the dolphin that takes the bite', () => {
    const g = hunted(7), v = tall();
    befriend(g);
    startCharge(g, 'dash');
    for (let i = 0; i < 400 && !g.sac; i++) advance(g, 1 / 60);
    expect(g.sac).not.toBeNull();
    g.shark.st = 'deep'; g.shark.amb = null;
    expect(show(g, v)).toBeGreaterThan(0);
  });
  it('is only looked at: drawing it changes nothing in the game', () => {
    const drawn = hunted(5), not = hunted(5);
    for (let i = 0; i < 600; i++) { show(drawn, tall()); advance(drawn, 1 / 60); advance(not, 1 / 60); }
    expect([drawn.rider.wx, drawn.shark, drawn.fx.parts]).toEqual([not.rider.wx, not.shark, not.fx.parts]);
  });
});
