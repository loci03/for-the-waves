import { afterEach, describe, expect, it, vi } from 'vitest';
import { canVibrate, vibrate } from '../src/app/native';

afterEach(() => vi.unstubAllGlobals());
/** An iPhone with the app round the game, or a browser that can or cannot shake. */
function phone(kind: 'app' | 'browser' | 'safari'): number[] {
  const felt: number[] = [], feel = (ms: number): void => { felt.push(ms); };
  vi.stubGlobal('window', kind === 'app' ? { webkit: { messageHandlers: { haptic: { postMessage: feel } } } } : {});
  vi.stubGlobal('navigator', kind === 'browser' ? { vibrate: feel } : {});
  return felt;
}

describe('vibration', () => {
  it.each(['app', 'browser'] as const)('is off, light or full: %s', (kind) => {
    const felt = phone(kind);
    expect(canVibrate()).toBe(true);
    for (const level of [0, 1, 2] as const) vibrate(50, level);
    expect(felt).toEqual([21, 50]);
  });
  it('makes one knock of a pattern, as long as its longest, and never less than one', () => {
    const felt = phone('app');
    vibrate([40, 90, 60, 90, 20], 2); vibrate([15, 30, 25], 1); vibrate(1, 1); vibrate(0, 2); vibrate([], 2);
    expect(felt).toEqual([60, 11, 1]);
  });
  it('is nothing on an iPhone without the app', () => {
    phone('safari');
    expect(canVibrate()).toBe(false);
    expect(() => vibrate(30, 2)).not.toThrow();
  });
});
