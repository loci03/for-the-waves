import type { Painter } from '../gfx/painter';
import type { Game } from '../sim/types';
import type { View } from './view';

export function underLife(_p: Painter, _v: View, _g: Game): void {}
export function queueLife(_v: View, _g: Game): void {}
export function overLife(_p: Painter, _v: View, _g: Game): void {}
