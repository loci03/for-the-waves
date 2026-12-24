import { OR } from '../core/palette';
import { banner } from './fx';
import { stepCompanion } from './companion';
import { stepCrates } from './crates';
import type { Game } from './types';

export { companionSaves } from './companion';
export { PAINT_NAMES, plantFake } from './crates';

/** Mystery crates and everything that comes out of them. */
export function stepLoot(g: Game, dt: number): void {
  if (g.loot) { g.loot.t += dt; if (g.loot.t >= g.loot.dur) g.loot = null; }
  stepTurbo(g, dt);
  stepCrates(g, dt);
  stepCompanion(g, dt);
}
/** While the overdrive lasts the boost is always on, and free. */
function stepTurbo(g: Game, dt: number): void {
  const r = g.rider;
  if (r.turbo <= 0) return;
  r.turbo = Math.max(0, r.turbo - dt);
  r.boostCd = 0;
  r.boostT = Math.max(r.boostT, 0.25);
  if (r.turbo === 0) banner(g, 'OVERDRIVE OUT', OR, 1.2);
}
