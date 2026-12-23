import type { Painter } from '../gfx/painter';
import type { Game } from '../sim/types';
import type { View } from './view';

export function underShark(_p: Painter, _v: View, _g: Game): void {}
export function queueShark(_v: View, _g: Game): void {}
export function overShark(_p: Painter, _v: View, _g: Game): void {}
