import { clamp } from '../core/math';
import { finger } from './kit';
import type { Layout } from './layout';

/* Where everything on the title goes. Pure numbers: the scene, the camera and the menus all ask here. */

export interface Stage {
  /** The name on one side and the ride on the other, for screens much wider than high. */
  split: boolean;
  /** Row of the horizon, the middle of the logo and its width, and the row of its top, all from the ride's corner. */
  hor: number; cx: number; logoW: number; logoY: number;
  sunR: number;
  /** Where the ski is. */
  skiX: number; skiY: number;
  /** Row where the instructions begin, from the ride's corner. */
  foot: number;
  /** Size of the words under the logo. */
  sub: number;
}
/** Lines of instructions at a time. */
export const ROWS = 2;
/** The logo is this much as high as it is wide. */
export const LOGO_RATIO = 0.41;
const BIGGEST = 430;
/** How far the sun sticks up over the horizon, in radiuses. */
export const SUN_UP = 1.18;

/** `u` is the size of the small print. */
export function stage(L: Layout, u: number): Stage {
  const { ride } = L, c = { x: L.clear.x - ride.x, y: L.clear.y - ride.y, w: L.clear.w, h: L.clear.h }, end = c.y + c.h;
  const wide = L.shape === 'wide' && !L.deck, side = end - Math.max(36 * u, finger(L) + 6);
  const split = wide && c.w / (side - c.y) > 1.5;
  const foot = L.deck ? end : split ? side : end - finger(L) - (ROWS * 11 + 19) * u, H = foot - c.y;
  // on the open Duo this keeps the name on the left page and the ski on the right one
  const cx = Math.round(c.x + c.w * (split ? 0.255 : 0.5));
  const logoW = Math.floor(Math.min(c.w * (split ? 0.47 : 0.94), H * (split ? 1.2 : 0.95), BIGGEST)), logoH = logoW * LOGO_RATIO;
  const best = L.deck ? 4 : 15 * u;
  const hor = Math.round(Math.max(c.y + best + logoH * 0.93, c.y + H * (split ? 0.44 : 0.4)));
  return {
    split, hor, cx, logoW, foot, sub: Math.max(u, Math.round(logoW / 150)), logoY: Math.round(hor - logoH * 0.9), sunR: Math.floor(clamp(logoW * 0.4, 40, (hor - 3 - c.y - best) / SUN_UP)),
    skiX: split ? Math.round(c.x + c.w * 0.75) : ride.px, skiY: Math.round(hor + (foot - hor) * (split ? 0.66 : 0.58)),
  };
}
