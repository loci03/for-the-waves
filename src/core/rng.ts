import { TAU } from './math';

/**
 * Seeded random numbers. The game keeps two streams: `rng` decides anything that
 * changes how a run plays out, `crng` is for looks and sounds only. Cosmetic code
 * must never draw from `rng`, or adding a spark would change where the shark goes.
 */
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  /** 0 <= x < 1 */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** rnd() -> 0..1, rnd(a) -> 0..a, rnd(a, b) -> a..b */
  rnd(a = 1, b?: number): number {
    return b === undefined ? this.next() * a : a + this.next() * (b - a);
  }
  /** Whole number from a to b, both included. */
  int(a: number, b: number): number {
    return Math.floor(this.rnd(a, b + 1));
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)]!;
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  angle(): number {
    return this.next() * TAU;
  }
  sign(): 1 | -1 {
    return this.next() < 0.5 ? 1 : -1;
  }
  get state(): number {
    return this.s >>> 0;
  }
  set state(v: number) {
    this.s = v >>> 0;
  }
}
