import { coastR } from '../../sim/land';
import type { Game } from '../../sim/types';

/** The trees start at this share of the way from an island's middle to the waterline, and stand this many pixels tall. */
export const TREES = 0.62, TREE_TALL = 6;

/** How far out from the nearest island's middle a spot is: 1 is the waterline, less is land, Infinity is open sea. */
export function shore(g: Game, wx: number, wy: number): number {
  for (const isle of g.bay.isles) {
    const dx = wx - isle.wx, dy = wy - isle.wy, reach = isle.r * 1.5;
    if (dx * dx + dy * dy < reach * reach) return Math.hypot(dx, dy) / coastR(isle, dx, dy);
  }
  return Infinity;
}
