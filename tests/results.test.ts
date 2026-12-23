import { describe, expect, it } from 'vitest';
import { advance, startRun } from '../src/sim/game';
import { ROWS_AT, ROW_STEP, endRun, resultCount } from '../src/sim/progress';
import { resultRows } from '../src/ui/screens';
import type { Game } from '../src/sim/types';

/** Lets the results play out and returns the sounds they made. */
function hear(g: Game): string[] {
  const heard: string[] = [];
  g.cues.length = 0;
  for (let t = 0; t < 3; t += 1 / 60) {
    advance(g, 1 / 60);
    for (const c of g.cues) if (c.k === 'sfx') heard.push(c.id); else if (c.k === 'buzz') heard.push('buzz');
    g.cues.length = 0;
  }
  return heard;
}

describe('the results', () => {
  it('tick once for every line that is shown', () => {
    const g = startRun({ seed: 3, hi: 1e9 });
    g.run.bestTrickName = 'MANTA RAY'; g.run.stars = 2;
    endRun(g, 'EATEN');
    expect(resultCount(g.run)).toBe(resultRows(g).length);
    expect(hear(g)).toEqual(Array(resultCount(g.run)).fill('close'));
  });
  it('end with a fanfare for a new best', () => {
    const g = startRun({ seed: 3, hi: 10 });
    g.run.score = 5000;
    endRun(g, 'EATEN');
    expect(hear(g).slice(-3)).toEqual(['close', 'reward', 'buzz']);
    expect(g.over.t).toBeGreaterThan(ROWS_AT + ROW_STEP * resultCount(g.run));
  });
});
