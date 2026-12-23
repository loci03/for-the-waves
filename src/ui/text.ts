import { FW } from '../core/palette';
import { glyph } from '../gfx/font';
import type { Painter } from '../gfx/painter';

export interface TextOpts {
  /** Whole-number size. */
  sc?: number;
  col?: string;
  align?: 'l' | 'c' | 'r';
  /** Outline colour. */
  out?: string | null;
  /** Letters bob by this many pixels; `t` is the clock they bob to. */
  wave?: number;
  t?: number;
  alpha?: number;
}
const ADVANCE = 6;

export const textW = (s: string | number, sc = 1): number => String(s).length * ADVANCE * sc - sc;

/** Writes a line in the game's 5x7 letters. Returns its width. */
export function text(p: Painter, s: string | number, x: number, y: number, o: TextOpts = {}): number {
  const { sc = 1, col = FW, align = 'l', out = null, wave = 0, t = 0, alpha = 1 } = o;
  const str = String(s).toUpperCase(), w = textW(str, sc);
  x = Math.round(align === 'c' ? x - Math.round(w / 2) : align === 'r' ? x - w : x) - 1;
  y = Math.round(y) - 1;
  for (let layer = out ? 0 : 1; layer < 2; layer++) {
    for (let i = 0; i < str.length; i++) {
      if (str[i] === ' ') continue;
      const g = glyph(str[i]!, sc);
      const yy = wave ? y + Math.round(Math.sin(t * 4 + i * 0.8) * wave) : y;
      p.sil(layer ? g.face : g.edge, x + i * ADVANCE * sc, yy, undefined, undefined, layer ? col : out!, alpha);
    }
  }
  return w;
}

/** Breaks a line that is too long for `max` pixels at the space nearest its middle. */
export function wrap(s: string, sc: number, max: number): string[] {
  if (textW(s, sc) <= max) return [s];
  const mid = s.length / 2;
  let cut = -1;
  for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
  return cut < 0 ? [s] : [s.slice(0, cut), ...wrap(s.slice(cut + 1), sc, max)];
}
