import { FW, INK } from '../../core/palette';
import { clamp } from '../../core/math';
import type { Painter } from '../../gfx/painter';
import type { Game } from '../../sim/types';
import { text } from '../../ui/text';
import { GULLS } from '../life/flocks';
import { peak } from './common';

/* A gull takes the fin for a post. It has a good look round, then down, and then it has somewhere else to be. */

const NOTICES = 0.52, LEAVES = 0.6;
/** Sits on the tip of a fin of this `size` that goes to `turn` with its foot at (x, y), `q` of the way through what the shark is doing. */
export function gullOn(p: Painter, g: Game, who: { t: number }, fin: object, q: number, x: number, y: number, turn: number, size: number): void {
  if (q < 0.06 || q > 0.98) return;
  const [dx, dy] = peak(g, fin, turn, size), tx = Math.round(x + dx), ty = Math.round(y + dy);
  const away = clamp((q - LEAVES) / (1 - LEAVES), 0, 1), down = clamp((0.14 - q) / 0.08, 0, 1), flies = away > 0 || down > 0;
  const page = GULLS.page(flies ? who.t * (away > 0 ? 4 : 1.6) : 0.95, away > 0 ? 0.7 : Math.PI / 2);
  const gx = tx + Math.round(away * 90 - down * 30), gy = ty - 3 - Math.round(away * 110 + down * 40);
  p.img(page, gx - (page.w >> 1), gy - (page.h >> 1));
  if (q > NOTICES && q < LEAVES + 0.12) text(p, '!', gx + 1, gy - 18, { sc: 2, col: FW, align: 'c', out: INK });
}
