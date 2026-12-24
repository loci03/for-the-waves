import type { Painter } from '../gfx/painter';
import type { Game } from '../sim/types';
import type { View } from './view';
import { front } from './shark/common';
import { queueHunt, underHunt } from './shark/hunt';
import { queueIdle, underIdle } from './shark/idle';
import { queueMeal } from './shark/meals';
import { debris, drawFeast, drawSacrifice } from './shark/scenes';

/** A feast and the dolphin's sacrifice have the shark to themselves: whatever else it was up to is not shown. */
const elsewhere = (g: Game): boolean => g.feast !== null || g.sac !== null;

export function underShark(p: Painter, v: View, g: Game): void {
  debris(p, v, g);
  if (elsewhere(g)) return;
  if (g.shark.st === 'deep') underIdle(p, v, g);
  else underHunt(p, v, g);
}
export function queueShark(v: View, g: Game): void {
  if (g.feast) front(v, drawFeast, g.feast);
  else if (g.sac) front(v, drawSacrifice, g.sac);
  else if (g.shark.st !== 'deep') queueHunt(v, g);
  else { queueIdle(v, g); queueMeal(v, g); }
}
/** Nothing of it is ever above the ski, not even in the air: you always see where you are. */
export function overShark(_p: Painter, _v: View, _g: Game): void {}
