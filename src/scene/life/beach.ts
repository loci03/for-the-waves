import { FW, INK, OR } from '../../core/palette';
import { BEACH_RUN, BEACH_SIT, BEACH_SUN, BEACH_SWM, BEACH_WLK } from '../../art';
import type { Painter } from '../../gfx/painter';
import type { BeachPerson, Game } from '../../sim/types';
import { text } from '../../ui/text';
import type { View } from '../view';
import { TREES, TREE_TALL } from './shore';

/* Everybody on the sand and in the shallows. The bay turns under them, but they always stand upright. */

export function queueBeach(v: View, g: Game): void {
  for (const who of g.beach) if (who.hide <= 0) v.queue(who.wx, who.wy, 20, drawPerson, who);
}

const paddling = (who: BeachPerson): boolean => who.kind === 'wade' && who.rad > 1;

/**
 * Where to draw somebody so that a footprint `hw` by `hh` pixels to either side stays off the trees and out of
 * the water, or for a wader, off the sand. The game only knows people as points, and which way "off the sand"
 * is on screen changes as you turn.
 */
export function footing(v: View, who: BeachPerson, hw: number, hh: number): [number, number] {
  const mx = v.sx(who.isl.wx, who.isl.wy), my = v.sy(who.isl.wx, who.isl.wy);
  const dx = v.sx(who.wx, who.wy) - mx, dy = v.sy(who.wx, who.wy) - my, d = Math.hypot(dx, dy) || 1;
  const coast = d / who.rad, half = (Math.abs(dx) * hw + Math.abs(dy) * hh) / d;
  // trees hide the sand just behind them, on the far side of the island
  const trees = coast * TREES + (Math.max(0, -dy) / d) * TREE_TALL + half + 1;
  const at = paddling(who) ? Math.max(d, coast + half + 1) : Math.min(Math.max(d, trees), coast - half - 2);
  return [Math.round(mx + (dx / d) * at), Math.round(my + (dy / d) * at)];
}
const feet = (v: View, who: BeachPerson): [number, number] => footing(v, who, 2, 1);

function drawPerson(p: Painter, v: View, g: Game, who: BeachPerson): void {
  const look = who.look, scared = who.scare > 0;
  if (paddling(who)) {
    const [x, y] = footing(v, who, 5, 4);
    p.img(BEACH_SWM[look]![Math.floor(g.t * (scared ? 9 : 3) + who.t) % 2]!, x - 6, y - 4 + Math.round(Math.sin(g.t * 2.4 + who.t) * 1.2));
  } else if (who.kind === 'sun' && !scared) {
    const [x, y] = footing(v, who, 4, 6);
    p.img(BEACH_SUN[look]!, x - 4, y - 6);
  } else {
    const [x, y] = feet(v, who);
    const drink = who.kind === 'drink' && !scared;
    p.img(scared ? BEACH_RUN[look]! : drink ? BEACH_SIT[look]! : BEACH_WLK[look]![who.kind === 'walk' ? Math.floor(g.t * 4 + who.a * 3) & 1 : 0]!,
      x - 4, y - 9);
    // a raised drink catches the light
    if (drink && Math.floor(g.t * 0.7 + who.t) % 4 === 0) p.rect(x + 4, y - 7, 1, 1, FW);
  }
}

export function drawAlarm(p: Painter, v: View, g: Game): void {
  if (Math.floor(g.t * 8) % 2) return;
  for (const who of g.beach) {
    if (who.scare <= 0 || who.hide > 0 || !v.sees(who.wx, who.wy, 0)) continue;
    const [x, y] = feet(v, who);
    text(p, '!', x, y - 18, { col: OR, align: 'c', out: INK });
  }
}
