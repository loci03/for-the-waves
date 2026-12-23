import type { Painter } from '../gfx/painter';
import type { Game } from '../sim/types';
import type { View } from './view';

export function underRivals(_p: Painter, _v: View, _g: Game): void {}
export function queueRivals(_v: View, _g: Game): void {}
export function overRivals(_p: Painter, _v: View, _g: Game): void {}
