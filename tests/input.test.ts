import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Input } from '../src/app/input';
import type { TrickId } from '../src/sim/types';

/* Thumbs on glass, on a clock that is turned by hand. The limits are the classic's, measured by playing both games the same
   movements: lock 61 points, tap 230 ms and 13 points, flick 38 points in 150 ms. tools/e2e.mjs does it in a real browser. */

type Listener = (e: unknown) => void;
class Glass {
  private on = new Map<string, Listener[]>();
  addEventListener(type: string, fn: Listener): void { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  setPointerCapture(): void {}
  fire(type: string, e: object): void { for (const fn of this.on.get(type) ?? []) fn({ preventDefault() {}, ...e }); }
}

let clock = 0, air = false, said: string[] = [], glass: Glass, keys: Glass, hands: Input;
const spots = new Map<number, [number, number]>();
const touch = (type: string, id: number, x: number, y: number): void => {
  glass.fire(type, { pointerId: id, offsetX: x, offsetY: y, timeStamp: clock });
};
function down(id: number, x: number, y: number): void {
  spots.set(id, [x, y]);
  touch('pointerdown', id, x, y);
  glass.fire('touchstart', { touches: [...spots] });
}
/** Glides to a spot `dx`, `dy` away in `ms`, sixty times a second. */
function glide(id: number, dx: number, dy: number, ms: number): void {
  const [x, y] = spots.get(id)!, n = Math.max(1, Math.round(ms / 16.7));
  for (let i = 1; i <= n; i++) { rest(ms / n); touch('pointermove', id, x + (dx * i) / n, y + (dy * i) / n); }
  spots.set(id, [x + dx, y + dy]);
  hands.update(0); // the frame that sees the last bit of it
}
function up(id: number, type = 'pointerup'): void {
  touch(type, id, ...spots.get(id)!);
  spots.delete(id);
}
/** Lets time pass, with the game running. */
function rest(ms: number): void {
  for (let left = ms; left > 0; left -= 8) { clock += Math.min(8, left); hands.update(Math.min(8, left) / 1000); }
}
const tricks = (): string[] => said.filter((s) => s !== 'hop');

beforeEach(() => {
  clock = 1000; air = false; said = []; spots.clear(); glass = new Glass(); keys = new Glass();
  vi.stubGlobal('performance', { now: () => clock });
  vi.stubGlobal('addEventListener', (type: string, fn: Listener) => keys.addEventListener(type, fn));
  hands = new Input(glass as unknown as HTMLElement, {
    press: () => false, airborne: () => air, steered() {}, key: () => false, boost: () => said.push('boost'),
    tap: () => said.push('hop'), trick: (wish: TrickId[]) => said.push(wish[0]!), offSki: () => said.push('off'),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('steering', () => {
  it('turns as far as the thumb has moved, and lets go with it', () => {
    down(1, 200, 500); touch('pointermove', 1, 230.5, 500); hands.update(0);
    expect(hands.steer).toBeCloseTo(0.5);
    touch('pointermove', 1, 100, 500); hands.update(0);
    expect(hands.steer).toBe(-1);
    up(1); hands.update(0);
    expect(hands.steer).toBe(0);
  });
  it('straightens out under a thumb that stays where it is', () => {
    down(1, 200, 500); glide(1, 50, 0, 60); rest(1500);
    expect(Math.abs(hands.steer)).toBeLessThan(0.05);
  });
  it('passes to the other thumb without a jerk', () => {
    down(1, 100, 500); down(2, 300, 500); glide(2, -80, 0, 100); up(1); hands.update(0);
    expect(hands.steer).toBe(0);
    glide(2, 40, 0, 30);
    expect(hands.steer).toBeGreaterThan(0.5);
  });
  it('comes back when iOS swallowed the end of a touch', () => {
    down(1, 100, 500); spots.clear();
    rest(500); down(2, 200, 500); glide(2, 50, 0, 30);
    expect(hands.steer).toBeGreaterThan(0.6);
  });
});

describe('tapping', () => {
  it.each([
    [60, 0, true], [225, 0, true], [240, 0, false], [60, 12, true], [60, 16, false],
  ])('%i ms and %i points: %s', (ms, far, hops) => {
    down(1, 200, 500); glide(1, far, 0, ms); up(1);
    expect(said).toEqual(hops ? ['hop'] : []);
  });
  it('goes by when the finger moved, not by when the phone got round to it', () => {
    down(1, 200, 500);
    const lifted = clock + 70;
    clock += 400;
    glass.fire('pointerup', { pointerId: 1, offsetX: 200, offsetY: 500, timeStamp: lifted });
    expect(said).toEqual(['hop']);
  });
  it('is not what the system meant when it takes a touch away', () => {
    down(1, 200, 500); rest(50); up(1, 'pointercancel');
    expect(said).toEqual([]);
  });
});

describe('flicking in the air', () => {
  beforeEach(() => { air = true; });

  it.each([
    [0, -60, 'back'], [0, 60, 'front'], [-60, 0, 'spinL'], [60, 0, 'spinR'],
    [60, -60, 'misty'], [-60, -60, 'cork'], [60, 60, 'table'], [-60, 60, 'nac'],
  ])('by %i, %i is a %s, with either thumb', (dx, dy, trick) => {
    down(1, 200, 500); glide(1, dx, dy, 80); up(1);
    rest(300); said = [];
    down(1, 100, 500); down(2, 300, 400); glide(2, dx, dy, 80); up(2);
    expect(tricks()).toEqual([trick]);
  });
  it('is a trick at 38 points in 150 ms, and steering when slower', () => {
    down(1, 200, 500); glide(1, 60, 0, 200); up(1);
    expect(tricks()).toEqual(['spinR']);
    said = []; rest(300);
    down(1, 200, 500); glide(1, 60, 0, 300); up(1);
    expect(tricks()).toEqual([]);
  });
  it('upwards stays a backflip when the thumb swings round at the end', () => {
    down(1, 200, 500); glide(1, 5, -45, 40); glide(1, 40, -20, 40); up(1);
    expect(tricks()).toEqual(['back']);
  });
  it('upwards and then away with the app is nothing', () => {
    down(1, 200, 500); glide(1, 0, -60, 60); up(1, 'pointercancel');
    expect(tricks()).toEqual([]);
  });
});

describe('swiping up and holding', () => {
  beforeEach(() => { air = true; });

  it('leaves the ski for as long as that finger is down, whatever the other thumb does', () => {
    down(1, 100, 500); glide(1, 20, 0, 60);
    down(2, 300, 500); glide(2, 0, -60, 60); rest(200);
    expect(tricks()).toEqual(['off']);
    expect(hands.hold).toBe(true);
    up(2);
    expect(hands.hold).toBe(false);
    down(2, 300, 500); up(2); up(1);
    expect(tricks()).toEqual(['off']);
  });
  it('goes on when the steering thumb lets go first', () => {
    down(1, 100, 500); down(2, 300, 500); glide(2, 0, -60, 60); rest(200); up(1);
    expect(hands.hold).toBe(true);
    up(2);
    expect(hands.hold).toBe(false);
  });
  it('works with the up key too', () => {
    keys.fire('keydown', { code: 'ArrowUp' }); rest(60); keys.fire('keyup', { code: 'ArrowUp' });
    expect(tricks()).toEqual(['back']);
    said = []; keys.fire('keydown', { code: 'ArrowUp' }); rest(200);
    expect([tricks(), hands.hold]).toEqual([['off'], true]);
    keys.fire('keyup', { code: 'ArrowUp' });
    expect(hands.hold).toBe(false);
  });
});
