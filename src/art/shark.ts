import { FW } from '../core/palette';
import type { Px } from '../gfx/px';
import { Sketch } from './sketch';

/* All of the shark that is still a flat picture: the rest is art/shark3d.ts. */

/** Out of its back edge, from the tip down: where, and how deep. Something bigger did that, or a propeller. */
const BITES = [[0.3, 3.4], [0.5, 2.2], [0.72, 4.2]] as const;
/** The fin that cuts the surface, as big as it is drawn close up: tall, raked back and ragged, with foam at its foot. */
function finned(): Px {
  const s = new Sketch(44, 50), foot = 42, WET = '#9fc8d8';
  for (let y = 0; y <= foot; y++) {
    const q = y / foot, a = 25 - 23 * Math.pow(q, 0.86), b = 27.5 + 8.5 * Math.pow(q, 1.5) - Math.sin(q * Math.PI) * 4.2;
    const torn = BITES.reduce((most, [at, deep]) => Math.max(most, deep * (1 - Math.abs(q - at) * 15)), 0);
    for (let x = Math.round(a); x <= Math.round(b - torn); x++) {
      const at = (x - a) / Math.max(1, b - a);
      s.dot(x, y, at < 0.13 ? '#40515f' : at < 0.45 ? '#222e39' : '#18212a');
    }
  }
  s.keyline('#090d12');
  // light along its front edge, and the scars of a net
  for (let y = 3; y < foot - 4; y++) if (y % 7 !== 2) s.over(Math.round(26.4 - 23 * Math.pow(y / foot, 0.86)), y, '#6f8795');
  for (const [x, y, n] of [[13, 27, 6], [12, 32, 7], [20, 17, 4]] as const) for (let k = 0; k < n; k++) s.over(x + k, y + Math.round(k * 0.6), '#4c5f6d');
  for (let x = 0; x < 42; x++) {
    const in01 = Math.sin((x / 41) * Math.PI), y = Math.round(foot + in01 * 3.4), high = 1 + Math.round(in01 * 2 + Math.sin(x * 1.7) * 1.1);
    for (let k = -high; k <= 1 + Math.round(in01 * 2); k++) s.dot(x, y + k, k > in01 ? WET : FW);
  }
  return s;
}
export const sprFin = finned();
