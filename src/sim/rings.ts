import type { Game, Ring } from './types';
/** Picking rings up, letting them grow back, and the ocean's emergency drops while you are hunted. */
export function stepRings(_g: Game, _dt: number): void {}
export function collectRing(_g: Game, _ring: Ring): void {}
/** Knocks up to `n` rings out of the meter, flying from (wx, wy). */
export function loseRings(_g: Game, _n: number, _wx: number, _wy: number): void {}
/** Extra ring lines for the busier late levels; replaces the last bloom. */
export function seedRingBloom(_g: Game, _n: number): void {}
