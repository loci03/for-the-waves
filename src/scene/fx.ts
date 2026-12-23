import type { Pal } from '../core/palette';
import type { Painter } from '../gfx/painter';
import type { Game } from '../sim/types';
import type { View } from './view';

export function underFx(_p: Painter, _v: View, _g: Game, _pal: Pal): void {}
export function overFx(_p: Painter, _v: View, _g: Game): void {}
