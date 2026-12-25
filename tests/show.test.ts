import { describe, expect, it } from 'vitest';
import { JUMP, THEME } from '../src/audio/radio/theme';
import { mood } from '../src/app/mood';
import { coastR } from '../src/sim/land';
import { FIN, LEAP } from '../src/sim/show';
import { advance, createGame } from '../src/sim/game';
import type { Game, TrickId } from '../src/sim/types';

/* The little film behind the title: it runs for as long as nobody taps. */
const watch = (g: Game, secs: number, each: (g: Game) => void): void => {
  for (let i = 0; i < Math.round(secs * 60); i++) { advance(g, 1 / 60); each(g); }
};

describe('the title', () => {
  it('has jumps, tricks, rivals and the shark in every round, and never touches a beach', () => {
    const g = createGame({ seed: 7, hi: 5000 }), tricks = new Set<TrickId>(), heard: string[] = [], rounds = new Map<number, { jumps: number; leaps: number; close: number; longest: number }>();
    let air = false, leap = false, ashore = 0, wiped = 0, wait = 0, was = 0;
    watch(g, 600, () => {
      const { rider: r, show: s } = g;
      let R = rounds.get(s.round);
      if (!R) { R = { jumps: 0, leaps: 0, close: Infinity, longest: 0 }; rounds.set(s.round, R); }
      if (r.air && !air) R.jumps++;
      if (r.trick) tricks.add(r.trick.type);
      if (s.hunter?.leap && !leap) R.leaps++;
      for (const n of g.npcs.slice(0, 2)) R.close = Math.min(R.close, Math.hypot(n.wx - r.wx, n.wy - r.wy));
      wait = s.t === was ? wait + 1 / 60 : 0;
      R.longest = Math.max(R.longest, wait);
      air = r.air; leap = !!s.hunter?.leap; was = s.t;
      for (const c of g.cues) heard.push(c.k === 'sfx' ? `${c.id} ${c.a}` : c.k);
      g.cues.length = 0;
      for (const o of g.bay.isles) if (Math.hypot(r.wx - o.wx, r.wy - o.wy) < coastR(o, r.wx - o.wx, r.wy - o.wy) + 8) ashore++;
      if (r.wipeT > 0) wiped++;
    });
    const whole = [...rounds.values()].slice(0, -1);
    expect(whole.length).toBeGreaterThan(40);
    for (const R of whole) {
      expect(R).toMatchObject({ jumps: 2, leaps: 1 });
      expect(R.close, 'a rival right beside him').toBeLessThan(90);
      expect(R.longest, 'seconds of waiting for open water').toBeLessThan(4);
    }
    expect(tricks.size, 'different tricks').toBeGreaterThan(9);
    expect({ ashore, wiped }).toEqual({ ashore: 0, wiped: 0 });
    // every sound is one of the title's own, in the order of the film, and quieter once you have seen it
    const film = ['introWave', 'introJump', 'introSplash', 'introFin', 'introTurbo', 'introJump', 'introLeap', 'introJaws', 'introSplash', 'introSplash'];
    expect(heard.slice(0, 12).sort()).toEqual(['introRoll', 'introLand', ...film].map((id) => id + ' 1').sort());
    expect(heard.slice(12, 22).sort()).toEqual(film.map((id) => id + ' 0.45').sort());
    expect(g.run).toMatchObject({ score: 0, hi: 5000, rings: 0 });
    expect(g.mode).toBe('title');
  });
  it('has the shark in the air while he is over it', () => {
    const g = createGame({ seed: 7 });
    let least = Infinity;
    watch(g, 11, () => {
      const { hunter } = g.show;
      if (!hunter?.leap || hunter.leap < 0.25 || hunter.leap > 0.75) return;
      least = Math.min(least, g.rider.hgt);
    });
    expect(least).toBeGreaterThan(40);
    expect(least).toBeLessThan(300);
  });
  it('starts the same way each time, whatever the frame rate', () => {
    const at = (hz: number): Game => { const g = createGame({ seed: 7 }); for (let i = 0; i < 4 * hz; i++) advance(g, 1 / hz); return g; };
    const a = at(60), b = at(120);
    expect(Math.abs(a.show.t - b.show.t)).toBeLessThan(0.1);
    expect(Math.hypot(a.rider.wx - b.rider.wx, a.rider.wy - b.rider.wy)).toBeLessThan(25);
    expect(FIN).toBeLessThan(LEAP);
  });
  it('is timed to its music: the shark jumps on the bar that waits for it', () => {
    const g = createGame({ seed: 7 });
    let at = -1;
    for (let i = 0; i < 1200 && at < 0; i++) { advance(g, 1 / 60); if (g.cues.some((c) => c.k === 'sfx' && c.id === 'introLeap')) at = i / 60; g.cues.length = 0; expect(mood(g).waiting).toBe(at < 0); }
    const beat = 60 / THEME.bpm / 4;
    expect(Math.abs(at - JUMP * beat)).toBeLessThan(0.3);
  });
  it('plays its music, without an engine or an alarm', () => {
    const g = createGame({ seed: 7 });
    watch(g, 8, () => { const m = mood(g); expect(m.running).toBe(true); expect(m.danger + m.engine.gain).toBe(0); });
  });
});
