import type { Rng } from '../core/rng';
import { checkFeed, stepDebris, stepFeast } from './shark/feast';
import { heartbeat, stepDeep } from './shark/deep';
import { newRead, stepHunt } from './shark/hunt';
import { spreadTerror } from './shark/terror';
import type { Game, Shark } from './types';

export { endAttack, sharkOnBoost, sharkOnRing, sharkOnTricks, sharkOnWipeout, startAttack } from './shark/hunt';
export { startCharge } from './shark/charge';
export { dread, pressure } from './shark/deep';

export function newShark(rng: Rng): Shark {
  return {
    st: 'deep', read: newRead(1), ambush: false, wx: 0, wy: 200, dist: 0, need: 0, stun: 0, charge: null, rampage: null, cameo: null, amb: null, prowl: null, cwx: 0, cwy: 0,
    lwx: 0, lwy: 0, lungeT: 0, jawRise: 0, jawShut: false, circleT: 0, ca: 0, sub: 0, lost: 0, subT: 5, burstT: 0, snapT: 0,
    missCd: 0, chargeCd: 3, cameoCd: rng.rnd(10, 18), ambCd: rng.rnd(9, 18), prowlCd: 22, spree: 0, kills: 0, snapped: 0, hungry: 0, lastMeal: null, finT: 0, beatT: 0,
    warned: false, close: false, resolved: null,
  };
}

/**
 * The shark's whole day. While the dolphin's sacrifice or a feast plays out it still moves, but stunned:
 * those scenes have the screen, so nothing may strike from behind them.
 */
export function stepShark(g: Game, dt: number): void {
  const K = g.shark;
  K.stun = Math.max(0, K.stun - dt);
  K.missCd = Math.max(0, K.missCd - dt);
  K.snapped = Math.max(0, K.snapped - dt);
  stepFeast(g, dt);
  stepDebris(g, dt);
  spreadTerror(g, dt);
  if (checkFeed(g)) return;
  if (K.st === 'deep') stepDeep(g, dt);
  else stepHunt(g, dt);
  heartbeat(g, dt);
}
