import type { Painter } from '../gfx/painter';
import type { Game } from '../sim/types';
import { sprSki } from '../art';
import type { View } from './view';

export function underRider(_p: Painter, _v: View, _g: Game): void {}
export function drawRider(p: Painter, v: View, g: Game): void {
  p.push();
  p.translate(v.px, v.py - Math.round(g.rider.hgt));
  p.rotate(g.rider.bank * 0.2 + g.rider.spin);
  p.scale(1.5, 1.5);
  p.lit(sprSki, -7, -13);
  p.pop();
}
