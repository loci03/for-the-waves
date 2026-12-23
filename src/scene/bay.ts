import type { Painter } from '../gfx/painter';
import type { Game } from '../sim/types';
import type { View } from './view';

export function underBay(_p: Painter, _v: View, _g: Game): void {}
export function queueBay(_v: View, _g: Game): void {}
export function overBay(_p: Painter, _v: View, _g: Game): void {}
