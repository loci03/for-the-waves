import { describe, expect, it } from 'vitest';
import { advance, startRun } from '../src/sim/game';
import { completeLap, resultCount, resultsIn } from '../src/sim/progress';
import type { Game } from '../src/sim/types';
import { ROBOTS, Referee, findBad, steady, uneven, type Frames, type RobotName } from './robot';

/** A run already on level `lv`, with its crowd, as if the laps before it had been ridden. */
function start(seed: number, lv: number): Game {
  const g = startRun({ seed });
  for (let i = 1; i < lv; i++) completeLap(g);
  g.run.score = 0; g.fx.slow = 0;
  g.timers.length = 0; g.cues.length = 0;
  return g;
}
/** Lets a robot play for `secs`, or until it is eaten, and the results after that. */
function play(
  name: RobotName, seed: number, lv: number, secs: number, frames: Frames, each?: (g: Game) => void,
): [Game, Referee] {
  const g = start(seed, lv), bot = ROBOTS[name](seed), ref = new Referee();
  const frame = (): void => { advance(g, frames()); ref.look(g); each?.(g); g.cues.length = 0; };
  while (g.mode === 'play' && g.run.t < secs) { bot(g); frame(); }
  for (let i = 0; i < 150 && g.mode === 'over'; i++) frame();
  return [g, ref];
}
/** Everything the game knows, as text. */
const all = (g: Game): string => JSON.stringify(g);

describe('robots play whole runs', () => {
  it.each<[RobotName, number, number, number, string, Frames]>([
    ['racer', 11, 1, 80, 'at 60 Hz', steady(60)],
    ['showoff', 7, 1, 45, 'at 120 Hz', steady(120)],
    ['rammer', 5, 6, 80, 'on a phone that stutters', uneven(5)],
    ['idle', 3, 1, 60, 'at 30 Hz', steady(30)],
    ['masher', 9, 12, 60, 'on a phone that stutters', uneven(9)],
    ['tourist', 21, 16, 60, 'at 60 Hz', steady(60)],
  ])('%s (seed %i, from level %i, %i s) %s', (name, seed, lv, secs, _how, frames) => {
    const [g, ref] = play(name, seed, lv, secs, frames);
    expect([...ref.faults]).toEqual([]);
    expect(findBad(g, true)).toBeNull();
    if (g.mode === 'over') expect(resultsIn(g)).toBe(resultCount(g.run));
  });

  it('keeps the shark in the water, whoever it is after', () => {
    const faults = new Set<string>();
    for (const [name, lv] of [['racer', 1], ['tourist', 1], ['showoff', 6]] as const) {
      for (let seed = 31; seed < 35; seed++) for (const f of play(name, seed, lv, 90, steady(30))[1].faults) faults.add(f);
    }
    expect([...faults].filter((f) => f.includes('shark'))).toEqual([]);
  });

  it('eats whoever does nothing, but never in the first seconds of a hunt', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const [g, ref] = play('idle', seed, 1, 60, steady(60));
      expect(g.over.why).toBe('EATEN');
      expect(ref.death!.hunt).toBeGreaterThan(4);
    }
  });

  it('gives a showoff rails to slide and tricks off the ski', () => {
    let slides = 0, off = 0, was = false;
    const [g] = play('showoff', 7, 1, 90, steady(60), (h) => {
      const on = h.rider.grind?.on.k === 'rail';
      if (on && !was) slides++;
      was = on;
      off = Math.max(off, h.rider.throwOut);
    });
    expect(slides).toBeGreaterThan(1);
    expect(off).toBeGreaterThan(0.95);
    expect(g.run.bestTrick).toBeGreaterThan(1000);
  });

  it('can climb all 21 levels and keep going', () => {
    const g = startRun({ seed: 4 }), bot = ROBOTS.tourist(4), ref = new Referee();
    let frames = 0;
    while (g.run.laps < 24 && frames < 60 * 420) {
      // only the climb is on trial here: a fed shark, no bombs, and the last flag and the first stand for a lap
      g.run.rings = g.run.quota; g.bombs.length = 0; g.bay.crates.length = 0;
      if (g.run.cpIdx === 1) g.run.cpIdx = 7;
      bot(g);
      advance(g, 1 / 60);
      if (frames++ % 10 === 0) ref.look(g);
      g.cues.length = 0;
    }
    expect(g.mode).toBe('play');
    expect(g.run.laps).toBe(24);
    expect([...ref.faults]).toEqual([]);
  });
});

describe('the same seed is the same run', () => {
  it('replays a run to the last drop of water', () => {
    const [a] = play('masher', 13, 9, 25, uneven(2)), [b] = play('masher', 13, 9, 25, uneven(2));
    expect(all(b) === all(a)).toBe(true);
  });
  it('does not care how often the screen refreshes', () => {
    const at = (hz: number): string[] => {
      const g = start(6, 5), seen: string[] = [];
      for (let i = 0; i < 30 * hz; i++) {
        g.in.steer = Math.sin(Math.floor((i * 30) / hz) * 0.05) * 0.5;
        advance(g, 1 / hz);
        g.cues.length = 0;
        if ((i + 1) % hz === 0) seen.push(all(g));
      }
      return seen;
    };
    const slow = at(30);
    expect(slow).toHaveLength(30);
    expect(at(60).every((s, i) => s === slow[i])).toBe(true);
    expect(at(120).every((s, i) => s === slow[i])).toBe(true);
  });
  it('is not touched by another game on the table', () => {
    const alone = play('rammer', 17, 7, 20, steady(60))[0];
    const g = start(17, 7), bot = ROBOTS.rammer(17), other = start(18, 14), noise = ROBOTS.masher(18);
    while (g.mode === 'play' && g.run.t < 20) {
      bot(g); noise(other);
      advance(g, 1 / 60); advance(other, 1 / 60);
      g.cues.length = 0; other.cues.length = 0;
    }
    expect(all(g) === all(alone)).toBe(true);
  });
});
