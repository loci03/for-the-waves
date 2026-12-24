import { INK, OR } from '../../core/palette';
import type { Painter } from '../../gfx/painter';
import type { BeachPerson, Game } from '../../sim/types';
import { text } from '../../ui/text';
import { lap } from '../foam';
import type { View } from '../view';
import { shootLounger, shootStroller, shootSunbather, shootWader, towelSpin } from './folk';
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

/** How far a towel reaches to its ends and to its sides. */
const LONG = 10, WIDE = 4;
function drawPerson(p: Painter, v: View, g: Game, who: BeachPerson): void {
  const scared = who.scare > 0;
  if (paddling(who)) {
    const [x, y] = footing(v, who, 5, 4);
    p.live(shootWader(g, who, v.head), x, y);
    lap(p, v, g, x, y, 4);
  } else if (who.kind === 'sun' && !scared) {
    const a = towelSpin(who, v.head), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    const [x, y] = footing(v, who, Math.max(WIDE, s * LONG), Math.max(WIDE, c * LONG));
    p.live(shootSunbather(g, who, v.head), x, y);
  } else if (who.kind === 'drink' && !scared) {
    const [x, y] = footing(v, who, 5, 3);
    shade(p, x, y, 6);
    p.live(shootLounger(g, who, v.head), x, y);
  } else {
    const [x, y] = feet(v, who);
    shade(p, x, y, 3);
    p.live(shootStroller(g, who, v.head), x, y);
  }
}
/** Shadows on the sand fall to the lower right. */
function shade(p: Painter, x: number, y: number, half: number): void {
  p.rect(x - half + 1, y, half * 2 + 1, 1, '#4a3010', 0.3);
  p.rect(x - half + 3, y + 1, half * 2 + 1, 1, '#4a3010', 0.3);
}

export function drawAlarm(p: Painter, v: View, g: Game): void {
  if (Math.floor(g.t * 8) % 2) return;
  for (const who of g.beach) {
    if (who.scare <= 0 || who.hide > 0 || !v.sees(who.wx, who.wy, 0)) continue;
    const [x, y] = feet(v, who);
    text(p, '!', x, y - 24, { col: OR, align: 'c', out: INK });
  }
}
