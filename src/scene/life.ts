import type { Painter } from '../gfx/painter';
import type { Game } from '../sim/types';
import type { View } from './view';
import { overFlock, overLeap, underFlock, underLeap } from './life/air';
import { drawAlarm, queueBeach } from './life/beach';
import { queueBarras, queueGators, underBarras, underGators, warnBarras } from './life/hunters';
import { queuePods, queueSwimmers, underFish, underPods } from './life/water';

/** Everything alive in the bay that is not on an engine. */
export function underLife(p: Painter, v: View, g: Game): void {
  underFish(p, v, g);
  underBarras(p, v, g);
  underGators(p, v, g);
  underPods(p, v, g);
  underLeap(p, v, g);
  underFlock(p, v, g);
}
export function queueLife(v: View, g: Game): void {
  queuePods(v, g);
  queueSwimmers(v, g);
  queueBeach(v, g);
  queueGators(v, g);
  queueBarras(v, g);
}
export function overLife(p: Painter, v: View, g: Game): void {
  drawAlarm(p, v, g);
  warnBarras(p, v, g);
  overLeap(p, v, g);
  overFlock(p, v, g);
}
