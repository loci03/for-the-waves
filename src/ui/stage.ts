import { clamp } from '../core/math';
import { finger } from './kit';
import type { Layout } from './layout';

/* Where everything on the title goes. Pure numbers: the scene, the camera and the menus all ask here. */

export interface Stage {
  /** A screen much wider than high: the options go beside the instructions, not under them. */
  low: boolean;
  /** Row of the horizon, the middle of the logo and its width, and the row of its top, all from the ride's corner. */
  hor: number; cx: number; logoW: number; logoY: number;
  sunR: number;
  /** Where the ski is: right under the name. */
  skiX: number; skiY: number;
  /** Row where the instructions begin, from the ride's corner. */
  foot: number;
  /** Size of the words under the logo, and of TAP TO RIDE. */
  sub: number; call: number;
}
/** Lines of instructions at a time. */
export const ROWS = 2;
/** The logo is this much as high as it is wide. */
export const LOGO_RATIO = 0.41;
const BIGGEST = 430;
/** How far the sun sticks up over the horizon, in radiuses. */
export const SUN_UP = 1.18;

/** How high TAP TO RIDE stands over the foot, in its own pixels. */
export const CALL_UP = 13;
/** From the middle of the ski to its ends, with the camera as close as it is here. */
const SKI_HALF = 32;

/** `u` is the size of the small print. Everything is centred on the part of the screen that nothing covers. */
export function stage(L: Layout, u: number): Stage {
  const { ride } = L, c = { x: L.clear.x - ride.x, y: L.clear.y - ride.y, w: L.clear.w, h: L.clear.h }, end = c.y + c.h;
  const wide = L.shape === 'wide' && !L.deck, side = end - Math.max(36 * u, finger(L) + 6);
  const low = wide && c.w / (side - c.y) > 1.5;
  const foot = L.deck ? end : low ? side : end - finger(L) - (ROWS * 11 + 19) * u, H = foot - c.y;
  const cx = Math.round(c.x + c.w / 2);
  // a phone on its side has little height: a smaller name leaves room for the ski under it
  const share = low ? clamp(0.8 + (H - 240) * 0.0015, 0.8, 0.95) : 0.95;
  const logoW = Math.floor(Math.min(c.w * 0.94, H * share, BIGGEST)), logoH = logoW * LOGO_RATIO;
  const best = L.deck ? 4 : 15 * u, sub = Math.max(u, Math.round(logoW / 150)), call = low && H < 300 ? 2 * u : 3 * u;
  const hor = Math.round(Math.max(c.y + best + logoH * 0.93, c.y + H * (low ? 0.36 : 0.4)));
  // the ski rides halfway between the words above it and the words below
  const over = hor + logoH * 0.1 + 3 + 8 * sub, under = foot - (L.deck ? 6 : (CALL_UP + 1) * call);
  const skiY = Math.round(low ? Math.max(over + SKI_HALF, (over + under) / 2) : hor + (foot - hor) * 0.58);
  return {
    low, hor, cx, logoW, foot, sub, call, logoY: Math.round(hor - logoH * 0.9),
    sunR: Math.floor(clamp(logoW * 0.4, 40, (hor - 3 - c.y - best) / SUN_UP)), skiX: cx, skiY,
  };
}
