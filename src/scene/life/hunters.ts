import { AG, INK } from '../../core/palette';
import { sprBarra, sprBarraSide, sprGator, sprGatorLurk } from '../../art';
import type { Painter } from '../../gfx/painter';
import type { Barra, Game, Gator } from '../../sim/types';
import { text } from '../../ui/text';
import type { View } from '../view';
import { TREES, shore } from './shore';

/* The small predators: alligators and barracudas. */

const FOAM = 'rgba(232,244,255,0.45)';

/* ---------- alligators ---------- */

const sway = (g: Game, a: Gator): number => Math.sin(g.t * 7 + a.hx) * 0.05;

/** In the water only its eyes show; the rest is a shape below, and a wake. */
export function underGators(p: Painter, v: View, g: Game): void {
  for (const a of g.gators) {
    if (a.st === 'bask' || !v.sees(a.wx, a.wy, 24) || shore(g, a.wx, a.wy) < 1) continue;
    p.push();
    p.translate(Math.round(v.sx(a.wx, a.wy)), Math.round(v.sy(a.wx, a.wy)));
    p.rotate(a.h - v.head + sway(g, a));
    for (let i = 1; i < 5; i++) p.rect(-i, 7 + i * 2, i * 2, 1, FOAM);
    p.lit(sprGator, -4, -11, undefined, undefined, 0.45);
    p.pop();
  }
}
export function queueGators(v: View, g: Game): void {
  for (const a of g.gators) v.queue(a.wx, a.wy, 24, drawGator, a);
}
function drawGator(p: Painter, v: View, g: Game, a: Gator, x: number, y: number): void {
  // it comes and goes through the trees
  const out = a.st === 'bask' ? 1 : shore(g, a.wx, a.wy);
  if (out < TREES + 0.1) return;
  p.push();
  p.translate(x, y);
  p.rotate(a.h - v.head + (a.st === 'bask' ? 0 : sway(g, a)));
  if (a.st === 'bask' || out < 1) p.lit(sprGator, -4, -11);
  else {
    p.lit(sprGatorLurk, -4, -10);
    // its eyes flare while it is after you
    if (a.st === 'chase' && Math.floor(g.t * 6) % 2 === 0) { p.rect(-2, -7, 1, 1, '#ffd23a'); p.rect(2, -7, 1, 1, '#ffd23a'); }
  }
  p.pop();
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
    p.push();
    p.translate(x, y + Math.round(Math.sin(g.t * 9 + b.ph) * 0.8));
    p.rotate(b.h - v.head);
    p.lit(sprBarra, -3, -10, undefined, undefined, b.st === 'patrol' ? 0.75 : 1);
    p.pop();
  }
}
export function queueBarras(v: View, g: Game): void {
  if (!hunting(g)) return;
  for (const b of g.barras) if (b.st === 'leap') v.queue(b.wx, b.wy, 40, drawStrike, b);
}
/** Side on, nose along the line of its strike. */
function drawStrike(p: Painter, v: View, _g: Game, b: Barra, x: number, y: number): void {
  p.push();
  p.translate(x, y - Math.round(b.arc));
  p.rotate(Math.atan2(b.tx - b.lx, b.ly - b.ty) - v.head - Math.PI / 2);
  p.lit(sprBarraSide, -11, -4);
  p.pop();
}
export function warnBarras(p: Painter, v: View, g: Game): void {
  if (!hunting(g) || Math.floor(g.t * 12) % 2) return;
  for (const b of g.barras) {
    if (b.st === 'wind' && v.sees(b.wx, b.wy, 20)) {
      text(p, '!', v.sx(b.wx, b.wy), v.sy(b.wx, b.wy) - 20, { sc: 2, col: AG, align: 'c', out: INK });
    }
  }
}
