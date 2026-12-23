import type { Rng } from '../core/rng';
import { TAU } from '../core/math';
import type { Game, Npc } from './types';
export function newNpc(rng: Rng, i: number): Npc {
  const a = (i / 4) * TAU + 0.5, d = 500 + i * 240;
  return {
    wx: Math.sin(a) * d, wy: -Math.cos(a) * d, h: rng.angle(), spd: rng.rnd(115, 150), tx: 0, ty: 0, ret: 0, after: null,
    air: false, hgt: 0, vh: 0, spin: 0, spinV: 0, wakeT: 0, skin: i % 4, td: null, eek: false, passed: false, fleeT: 0, fleeX: 0, fleeY: 0,
  };
}
/** The rivals riding for fun, and what happens when you hit one on the turbo. */
export function stepNpcs(_g: Game, _dt: number): void {}
export function stepTitleNpcs(_g: Game, _dt: number): void {}
