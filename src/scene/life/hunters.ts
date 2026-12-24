import { AG, INK } from '../../core/palette';
import type { Painter } from '../../gfx/painter';
import type { Barra, Game, Gator } from '../../sim/types';
import { text } from '../../ui/text';
import type { View } from '../view';
import { lap, wakeBehind } from '../foam';
import { shootBarra, shootGator, shootSunken } from './beasts';
import { TREES, shore } from './shore';

/* The small predators: alligators and barracudas. */

/* ---------- alligators ---------- */

/** In the water only its eyes and ridges show; the rest is a shape below, and a wake. */
export function underGators(p: Painter, v: View, g: Game): void {
  for (const a of g.gators) {
    if (a.st === 'bask' || !v.sees(a.wx, a.wy, 24) || shore(g, a.wx, a.wy) < 1) continue;
    wakeBehind(p, v, g, a, 2, 2, 9);
    p.live(shootSunken(g, a, v.head), Math.round(v.sx(a.wx, a.wy)), Math.round(v.sy(a.wx, a.wy)) + 2, 1, 1, 0.42);
  }
}
export function queueGators(v: View, g: Game): void {
  for (const a of g.gators) v.queue(a.wx, a.wy, 24, drawGator, a);
}
function drawGator(p: Painter, v: View, g: Game, a: Gator, x: number, y: number): void {
  // it comes and goes through the trees
  const out = a.st === 'bask' ? 1 : shore(g, a.wx, a.wy);
  if (out < TREES + 0.1) return;
  const dry = a.st === 'bask' || out < 1;
  if (dry) { p.rect(x - 8, y + 2, 18, 3, '#4a3010', 0.25); p.live(shootGator(g, a, v.head, true), x, y); return; }
  p.live(shootGator(g, a, v.head, false), x, y);
  lap(p, v, g, x, y, 5);
}

/* ---------- barracudas ---------- */

/** They only hunt during a run. */
const hunting = (g: Game): boolean => g.mode !== 'title';

export function underBarras(p: Painter, v: View, g: Game): void {
  if (!hunting(g)) return;
  for (const b of g.barras) {
    if (!v.sees(b.wx, b.wy, 20)) continue;
    const x = Math.round(v.sx(b.wx, b.wy)), y = Math.round(v.sy(b.wx, b.wy));
    if (b.st === 'leap') { p.rect(x - 5, y, 11, 2, '#000', 0.3); continue; }
    if (shore(g, b.wx, b.wy) < 1) continue;
    if (b.st !== 'patrol') wakeBehind(p, v, g, b, 6, 1, 6);
    p.live(shootBarra(g, b, v.head), x, y + Math.round(Math.sin(g.t * 9 + b.ph) * 0.8), 1, 1, b.st === 'patrol' ? 0.75 : 1);
  }
}
export function queueBarras(v: View, g: Game): void {
  if (!hunting(g)) return;
  for (const b of g.barras) if (b.st === 'leap') v.queue(b.wx, b.wy, 40, drawStrike, b);
}
/** Jaws open, along the line of its strike, with the water still running off it. */
function drawStrike(p: Painter, v: View, g: Game, b: Barra, x: number, y: number): void {
  const high = y - Math.round(b.arc);
  p.live(shootBarra(g, b, v.head), x, high);
  for (let i = 0; i < 7; i++) {
    const q = (g.t * 4 + i * 0.37) % 1;
    p.rect(x - 9 + ((i * 7) % 19), Math.round(high + 4 + q * b.arc), 1, 2, v.water.foam, 0.8 * (1 - q));
  }
}
export function warnBarras(p: Painter, v: View, g: Game): void {
  if (!hunting(g) || Math.floor(g.t * 12) % 2) return;
  for (const b of g.barras) {
    if (b.st === 'wind' && v.sees(b.wx, b.wy, 20)) {
      text(p, '!', v.sx(b.wx, b.wy), v.sy(b.wx, b.wy) - 20, { sc: 2, col: AG, align: 'c', out: INK });
    }
  }
}
