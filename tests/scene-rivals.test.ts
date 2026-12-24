import { describe, expect, it } from 'vitest';
import type { Painter } from '../src/gfx/painter';
import { overRivals, queueRivals, underRivals } from '../src/scene/rivals';
import { View } from '../src/scene/view';
import { startPursuit } from '../src/sim/law';
import { sendPinkToSlime } from '../src/sim/pink';
import { throwBomb } from '../src/sim/raider';
import { startRun } from '../src/sim/game';
import type { Game } from '../src/sim/types';

interface Box { x: number; y: number; w: number; h: number }
/** Notes where letters and sprites land instead of drawing them. */
class Notes {
  alpha = 1;
  letters: Box[] = [];
  hulls: { x: number; y: number }[] = [];
  private x = 0; private y = 0;
  push(): void {}
  pop(): void { this.x = this.y = 0; }
  translate(x: number, y: number): void { this.x += x; this.y += y; }
  rotate(): void {}
  scale(): void {}
  rect(): void {}
  img(): void {}
  lit(): void {}
  part(): void {}
  live(_: unknown, x: number, y: number): void { this.hulls.push({ x: this.x + x, y: this.y + y }); }
  sil(s: { w: number; h: number }, x: number, y: number): void { this.letters.push({ x, y, w: s.w, h: s.h }); }
}
const SCREENS = [{ w: 285, h: 620, hor: 105 }, { w: 639, h: 295, hor: 46 }, { w: 236, h: 380, hor: 60 }];
const look = (g: Game, s: (typeof SCREENS)[number]): { v: View; seen: Notes } => {
  const v = Object.assign(new View(), s, { px: s.w / 2, py: s.h - 60 }), seen = new Notes(), p = seen as unknown as Painter;
  v.aim(g.rider.wx, g.rider.wy, g.rider.h);
  queueRivals(v, g); underRivals(p, v, g); v.drawQueue(p, g); overRivals(p, v, g);
  return { v, seen };
};
const g = startRun({ seed: 3 });
g.npcs = [];
g.run.stars = 4;
startPursuit(g);
/** Puts the army `dist` away from the rider on bearing `a`, sweeping its lamps. */
const armyAt = (a: number, dist: number): Game => {
  const { wx, wy } = g.rider;
  for (const c of g.cops) Object.assign(c, { wx: wx + Math.sin(a) * dist, wy: wy - Math.cos(a) * dist, st: 'search' });
  return g;
};

describe('chasers on any screen', () => {
  it('stay in sight at its edge, with words you can read in full', () => {
    let words = 0;
    for (const s of SCREENS) for (let i = 0; i < 24; i++) {
      const { seen } = look(armyAt((i / 24) * Math.PI * 2, 200 + i * 25), s);
      expect(seen.hulls).toHaveLength(2);
      for (const h of seen.hulls) {
        expect(h.x).toBeGreaterThanOrEqual(0); expect(h.x).toBeLessThanOrEqual(s.w);
        expect(h.y).toBeGreaterThanOrEqual(0); expect(h.y).toBeLessThanOrEqual(s.h);
      }
      for (const l of seen.letters) {
        expect(l.x).toBeGreaterThanOrEqual(0); expect(l.x + l.w).toBeLessThanOrEqual(s.w);
        expect(l.y).toBeGreaterThanOrEqual(0); expect(l.y + l.h).toBeLessThanOrEqual(s.h);
      }
      words += seen.letters.length;
    }
    expect(words).toBeGreaterThan(0);
  });
  it('are not shown once they are far behind', () => {
    expect(look(armyAt(1, 1300), SCREENS[0]!).seen.hulls).toHaveLength(0);
  });
  it('light up the water', () => {
    const { v } = look(armyAt(0.2, 150), SCREENS[0]!);
    expect(v.nLights).toBeGreaterThan(2);
  });
});

it('looking at everybody changes nothing in the game', () => {
  armyAt(0.4, 120);
  sendPinkToSlime(g);
  throwBomb(g, g.rider.wx, g.rider.wy - 100, g.rider.wx, g.rider.wy);
  const before = JSON.stringify(g);
  for (const s of SCREENS) look(g, s);
  expect(JSON.stringify(g)).toBe(before);
});
