import { describe, expect, it } from 'vitest';
import type { Painter } from '../src/gfx/painter';
import { overShark, queueShark, underShark } from '../src/scene/shark';
import { View } from '../src/scene/view';
import { advance, startRun } from '../src/sim/game';
import { hop } from '../src/sim/rider';
import { startAttack } from '../src/sim/shark';
import { startRampage } from '../src/sim/shark/rampage';
import { EPITAPHS } from '../src/ui/screens';
import type { Game, MealStyle, Prey, SharkIdle } from '../src/sim/types';

/* The shark when it is not feeding time: what it does to the bay, and to you in passing. */

const ride = (g: Game, secs: number, each?: (g: Game) => void): void => {
  for (let i = 0; i < Math.round(secs * 60); i++) { each?.(g); advance(g, 1 / 60); }
};
const ahead = (g: Game, far: number, right = 0): { wx: number; wy: number } => {
  const { wx, wy, h } = g.rider, sin = Math.sin(h), cos = Math.cos(h);
  return { wx: wx + sin * far + cos * right, wy: wy - cos * far + sin * right };
};
/** The bay with nothing in it but you and the shark, which has no plans of its own. */
function alone(seed = 1): Game {
  const g = startRun({ seed });
  for (const k of Object.keys(g.bay) as (keyof Game['bay'])[]) g.bay[k] = [];
  g.npcs = []; g.gators = []; g.barras = []; g.beach = [];
  g.raiderCd = g.pinkCd = g.crateCd = g.leapCd = g.run.emergCd = 1e9;
  g.shark.prowlCd = g.shark.ambCd = g.shark.cameoCd = 1e9;
  ride(g, 3);
  return g;
}
const banners = (g: Game): string => [g.fx.banner, g.fx.bannerNext].map((b) => JSON.stringify(b)).join();
const said = (g: Game): string => JSON.stringify(g.fx.pops);

describe('it passes under you', () => {
  /** A shape under the ski that comes back up, `then` you do something about it. */
  function struck(then: (g: Game, t: number) => void): { g: Game; crashed: boolean; warned: number } {
    const g = alone();
    g.run.laps = 3; g.run.rings = 9;
    g.shark.prowlCd = 0;
    ride(g, 0.05);
    g.shark.prowl!.strikes = true;
    let crashed = false, warned = 0;
    ride(g, 5, () => {
      const P = g.shark.prowl;
      if (P?.phase === 'rise') { warned += 1 / 60; then(g, P.t); }
      if (g.rider.wipeT > 0) crashed = true;
    });
    return { g, crashed, warned };
  }
  it('and has your ski if you sit still for it, but not your run', () => {
    const { g, crashed, warned } = struck(() => {});
    expect(warned).toBeGreaterThan(1);
    expect(crashed).toBe(true);
    expect(g.run.rings).toBe(4);
    expect(g.mode).toBe('play');
    expect(g.shark.prowl).toBeNull();
  });
  it('and misses if you cut away once you see the ring', () => {
    const { g, crashed } = struck((h) => { h.in.steer = 1; });
    expect(crashed).toBe(false);
    expect(g.run.rings).toBe(9);
  });
  it('and pays if you go over the top of it', () => {
    const quiet = struck((h) => { h.in.steer = 1; }).g.run.score;
    const { g, crashed } = struck((h, t) => { if (t > 0.86) hop(h); });
    expect(crashed).toBe(false);
    expect(g.run.score).toBeGreaterThan(quiet + 3000);
  });
  it('and only shows itself on the first level', () => {
    for (let seed = 1; seed < 9; seed++) {
      const g = alone(seed);
      g.shark.prowlCd = 0;
      ride(g, 0.05);
      expect(g.shark.prowl!.strikes).toBe(false);
    }
  });
});

describe('it goes out of sight', () => {
  it('for a moment in a hunt, and strikes as soon as you have wondered where it is', () => {
    const g = alone(4);
    startAttack(g, 'FEEDING TIME', '');
    g.shark.need = 99;
    let lost = 0, after = 0;
    ride(g, 60, () => {
      const K = g.shark;
      K.dist = Math.max(K.dist, 100);
      if (!lost && K.lost > 0) { lost = g.run.t; K.missCd = 0; }
      // nothing else of it comes your way until then
      if (!lost) { K.chargeCd = 9; K.missCd = 1; K.read.nextPass = 99; }
      if (lost && !after && K.lost <= 0) after = g.run.t;
      if (after && g.run.t - after < 1 && K.st !== 'attack') after = -1;
    });
    expect(lost).toBeGreaterThan(0);
    expect(after).toBe(-1);
  });
});

const STYLES: Record<Prey['type'], readonly MealStyle[]> = {
  npc: ['crosswise', 'toss', 'leap', 'swat', 'sprint'], boat: ['capsize'], skier: ['drag', 'tow', 'leap'], fish: ['gulp'],
  gator: ['deathroll', 'toss'], wader: ['drag'], pod: ['deathroll', 'leap'], swim: ['drag', 'toss'], police: ['crosswise'],
  raider: ['crosswise', 'toss', 'leap'],
};
/** The full bay, and one of everything in it. */
function victim(g: Game, type: Prey['type']): Prey | null {
  const { bay } = g;
  const one = { npc: g.npcs[0], boat: bay.boats[0], skier: bay.skiboats[0], fish: bay.fish[0], gator: g.gators[0], wader: g.beach.find((e) => e.kind === 'wade'),
    pod: bay.pods[0], swim: bay.swimmers[0], police: undefined, raider: undefined }[type];
  return one ? { type, tgt: one } as Prey : null;
}
function screen(): View {
  const v = new View();
  Object.assign(v, { w: 295, h: 639, hor: 114, px: 147, py: 511 });
  return v;
}
/** Paints a frame on nothing, and says how much there was to paint. */
function show(g: Game, v: View): number {
  let n = 0, depth = 0;
  const draw = (): void => { n++; }, skip = (): void => {};
  const p = {
    alpha: 1, push: () => { depth++; }, pop: () => { depth--; }, translate: skip, rotate: skip, scale: skip, clip: skip, unclip: skip,
    rect: draw, img: draw, live: draw, lit: draw, sil: draw, part: draw, line: draw,
  } as unknown as Painter;
  v.aim(g.rider.wx, g.rider.wy, g.rider.h);
  queueShark(v, g); underShark(p, v, g); v.drawQueue(p, g); overShark(p, v, g);
  expect([depth, p.alpha]).toEqual([0, 1]);
  return n;
}
/** It takes `prey` right in front of you, now. */
function taken(g: Game, prey: Prey, style: MealStyle): void {
  // the people on the beach stay where they are: you go to them
  if (prey.type === 'wader') { const { wx, wy } = prey.tgt; Object.assign(g.rider, { wx: wx - 60, wy: wy + 190, h: 0.3, velx: 0, vely: 0, spd: 0 }); }
  const at = prey.type === 'wader' ? { wx: prey.tgt.wx, wy: prey.tgt.wy } : ahead(g, 235);
  Object.assign(prey.tgt, at);
  if (prey.type === 'skier') Object.assign(prey.tgt, { skx: at.wx, sky: at.wy });
  g.shark.rampage = { ...prey, ...at, phase: 'chase', t: 9, dur: 2.2, bx: at.wx, by: at.wy, style, rise: 0, chomp: false, kill: 0, vx: 0, vy: 0 };
}

describe('it eats somebody else', () => {
  for (const [type, styles] of Object.entries(STYLES) as [Prey['type'], readonly MealStyle[]][]) {
    for (const style of styles) {
      it(`${type}: ${style}, seen from start to finish`, () => {
        const g = startRun({ seed: 7 }), v = screen();
        ride(g, 2);
        const prey = victim(g, type);
        if (!prey) { expect(['police', 'raider']).toContain(type); return; }
        taken(g, prey, style);
        let least = Infinity, secs = 0;
        ride(g, 4, () => {
          const R = g.shark.rampage;
          if (R?.phase !== 'breach' || R.tgt !== prey.tgt) return;
          secs = R.t;
          if (R.t > 0.1 && R.t < R.dur * 0.7) least = Math.min(least, show(g, v)); else show(g, v);
        });
        expect(secs).toBeGreaterThan(1.3);
        expect(least).toBeGreaterThan(0);
        expect(g.shark.kills).toBeGreaterThan(0);
        // and he is out of it for good: the next one like him starts afresh, far away
        if (type === 'npc') expect([g.npcs[0]!.air && g.npcs[0]!.hgt > 60, Math.hypot(g.npcs[0]!.wx - g.rider.wx, g.npcs[0]!.wy - g.rider.wy) > 250]).toEqual([false, true]);
      });
    }
  }
  it('only where you will see it', () => {
    for (let seed = 1; seed < 12; seed++) {
      const g = startRun({ seed });
      ride(g, 6);
      if (!startRampage(g)) continue;
      const { h, wx, wy } = g.rider, R = g.shark.rampage!;
      // nobody taken from behind your back
      expect((R.tgt.wx - wx) * Math.sin(h) - (R.tgt.wy - wy) * Math.cos(h)).toBeGreaterThan(0);
    }
  });
  it('and never the same way twice running, if there is another', () => {
    const g = alone(), seen = new Set<MealStyle>();
    let last: MealStyle | null = null;
    const full = startRun({ seed: 3 });
    for (let i = 0; i < 40; i++) {
      const n = full.npcs[0]!;
      Object.assign(n, ahead(g, 300), { h: g.rider.h + Math.PI, spd: 0, td: null });
      g.npcs = [n];
      expect(startRampage(g)).toBe(true);
      const { style } = g.shark.rampage!;
      expect(style).not.toBe(last);
      last = style; seen.add(style);
      g.shark.rampage = null;
    }
    expect([...seen].sort()).toEqual([...STYLES.npc].sort());
  });
  it('a boat is gone for a while, and then there is another somewhere else', () => {
    const g = startRun({ seed: 7 });
    ride(g, 2);
    const boat = g.bay.boats[0]!;
    taken(g, { type: 'boat', tgt: boat }, 'capsize');
    ride(g, 0.1);
    expect(boat.gone).toBeGreaterThan(10);
    let back = false;
    g.in.steer = 0.4;
    ride(g, 26, () => { g.rider.invT = 1; back ||= boat.gone <= 0; });
    expect(back).toBe(true);
  });
  it('and leaves the helmet, or the trunks', () => {
    for (const [type, style, what] of [['npc', 'crosswise', 'lid'], ['swim', 'drag', 'trunks']] as const) {
      const g = startRun({ seed: 7 });
      ride(g, 2);
      taken(g, victim(g, type)!, style);
      ride(g, 1.8);
      expect(g.debris.filter((d) => d.what === what)).toHaveLength(1);
      expect(said(g)).toMatch(/PTOO|BURP/);
    }
  });
  it('and has something to say about it, once you have seen it', () => {
    const g = startRun({ seed: 7 });
    ride(g, 2);
    taken(g, victim(g, 'npc')!, 'swat');
    ride(g, 1);
    expect(banners(g)).not.toContain('HOME RUN!');
    ride(g, 0.5);
    expect(banners(g)).toContain('HOME RUN!');
  });
});

describe('it shows off', () => {
  for (const [kind, dur] of [['cruise', 3.6], ['tail', 1.5], ['spy', 2.4], ['leap', 1.4], ['chomp', 2.2]] as [SharkIdle['kind'], number][]) {
    it(kind, () => {
      const g = alone(), v = screen();
      g.rider.spd = 0;
      g.shark.amb = { kind, t: 0, dur, ang: 1, up: 0, ...ahead(g, 200, 20) };
      let shown = 0, frames = 0;
      ride(g, dur + 0.2, () => { frames++; if (show(g, v) > 0) shown++; });
      expect(shown / frames).toBeGreaterThan(0.6);
      expect(g.shark.amb).toBeNull();
    });
  }
  it('and drawing any of it changes nothing in the game', () => {
    const run = (drawn: boolean): unknown => {
      const g = startRun({ seed: 12 }), v = screen();
      ride(g, 45, () => { g.rider.invT = 1; if (drawn) show(g, v); });
      return [g.rider.wx, g.shark, g.fx.parts, g.debris];
    };
    expect(run(true)).toEqual(run(false));
  });
});

it('has the last word, in few enough of them for the smallest screen', () => {
  for (const words of EPITAPHS) expect(words.length, words).toBeLessThanOrEqual(EPITAPHS[0]!.length);
});
