import type { Painter } from '../gfx/painter';
import type { Game } from '../sim/types';
import type { View } from './view';

export function underLoot(_p: Painter, _v: View, _g: Game): void {}
export function queueLoot(_v: View, _g: Game): void {}
export function overLoot(_p: Painter, _v: View, _g: Game): void {}
