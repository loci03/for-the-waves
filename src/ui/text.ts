import { FW } from '../core/palette';
import { glyph } from '../gfx/font';
import type { Painter } from '../gfx/painter';

export interface TextOpts {
  /** Whole-number size. */
  sc?: number;
  col?: string;
  align?: 'l' | 'c' | 'r';
  /** Outline colour, and how many pixels wide it is. */
  out?: string | null;
  rim?: number;
  /** Letters bob by this many pixels; `t` is the clock they bob to. */
  wave?: number;
  t?: number;
  alpha?: number;
}
const ADVANCE = 6;
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

export const textW = (s: string | number, sc = 1): number => String(s).length * ADVANCE * sc - sc;

/** Writes a line in the game's 5x7 letters. Returns its width. */
export function text(p: Painter, s: string | number, x: number, y: number, o: TextOpts = {}): number {
  const { sc = 1, col = FW, align = 'l', out = null, rim = 1, wave = 0, t = 0, alpha = 1 } = o;
  const str = String(s).toUpperCase(), w = textW(str, sc);
  x = Math.round(align === 'c' ? x - Math.round(w / 2) : align === 'r' ? x - w : x) - 1;
  y = Math.round(y) - 1;
  for (let layer = out ? 0 : 1; layer < 2; layer++) {
    for (let i = 0; i < str.length; i++) {
      if (str[i] === ' ') continue;
      const g = glyph(str[i]!, sc);
      const yy = wave ? y + Math.round(Math.sin(t * 4 + i * 0.8) * wave) : y;
      const xx = x + i * ADVANCE * sc;
      if (layer) { p.sil(g.face, xx, yy, undefined, undefined, col, alpha); continue; }
      const edge = (dx: number, dy: number): void => p.sil(g.edge, xx + dx, yy + dy, undefined, undefined, out!, alpha);
      edge(0, 0);
      for (let n = 1; n < rim; n++) for (const [dx, dy] of SIDES) edge(dx * n, dy * n);
    }
  }
  return w;
}

/** Breaks a line that is too long for `max` pixels: at its dash if it has one, or else near its middle. */
export function wrap(s: string, sc: number, max: number): string[] {
  if (textW(s, sc) <= max) return [s];
  const dash = s.split(' - ');
  if (dash.length === 2) return dash.flatMap((part) => wrap(part.trim(), sc, max));
  const mid = s.length / 2;
  let cut = -1;
  for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
  if (cut < 0) return [s];
  // a dash that ends up at the break has done its job
  return [s.slice(0, cut), s.slice(cut + 1)].flatMap((part) => wrap(part.replace(/^- | -$/g, ''), sc, max));
}

export interface Fitted { lines: string[]; sc: number }
/** The biggest size up to `sc` at which the words fit `max` pixels in at most `rows` lines. */
export function fit(s: string, sc: number, max: number, rows = 2): Fitted {
  for (let size = sc; size > 1; size--) {
    const lines = wrap(s, size, max);
    if (lines.length <= rows && lines.every((ln) => textW(ln, size) <= max)) return { lines, sc: size };
  }
  return { lines: wrap(s, 1, max), sc: 1 };
}
