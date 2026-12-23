import { stepBarras } from './barras';
import { scareBeach, stepBeach } from './beach';
import { stepGators } from './gators';
import { stepSeaLife } from './sea-life';
import { stepSkyLife } from './sky-life';
import type { Game } from './types';

export { scareBeach, seedBeach } from './beach';
export { seedBarras } from './barras';
export { seedGators } from './gators';

/** Everything alive in the bay that is not on an engine. */
export function stepWild(g: Game, dt: number): void {
  if (g.mode !== 'play') return;
  stepSeaLife(g, dt);
  stepBarras(g, dt);
  stepGators(g, dt);
  stepBeach(g, dt);
  // a ski roaring past the shallows sends the waders scrambling
  const r = g.rider;
  if (!r.air && r.spd > 120 && r.wipeT <= 0) scareBeach(g, r.wx, r.wy, 70, false);
  stepSkyLife(g, dt);
}
export function stepTitleWild(g: Game, dt: number): void {
  stepBeach(g, dt);
}
