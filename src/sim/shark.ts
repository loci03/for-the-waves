import type { Rng } from '../core/rng';
import type { Game, Shark } from './types';
export function newShark(rng: Rng): Shark {
  return {
    st: 'deep', dist: 0, wx: 0, wy: 200, need: 0, stun: 0, charge: null, rampage: null, cameo: null, cwx: 0, cwy: 0, amb: null,
    lwx: 0, lwy: 0, lungeT: 0, circleT: 0, ca: 0, sub: 0, subT: 5, burstT: 0, snapT: 0, missCd: 0, chargeCd: 3,
    cameoCd: rng.rnd(35, 60), ambCd: 0, warned: false, close: false, resolved: null,
  };
}
export function stepShark(_g: Game, _dt: number): void {}
export function startAttack(_g: Game, _title: string, _sub: string): void {}
/** It dives: the meter and the clock start over. */
export function endAttack(_g: Game, _hurdled: boolean): void {}
/** Called by rings.ts whenever a ring goes into the meter. */
export function sharkOnRing(_g: Game): void {}
/** Landed tricks push it back; `n` is how many were in the jump. */
export function sharkOnTricks(_g: Game, _n: number): void {}
export function sharkOnWipeout(_g: Game): void {}
export function sharkOnBoost(_g: Game): void {}
/** 0 calm .. 1 it is here: how loud the danger should be in the mix (see app/mood.ts). */
export function dread(_g: Game): number { return 0; }
