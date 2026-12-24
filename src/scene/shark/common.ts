import { FW, INK, MG } from '../../core/palette';
import { TAU, clamp } from '../../core/math';
import { MAW_F, MAW_S, ROLL_F, ROLL_S, sprFin, sprLeapBig, sprLeapScar } from '../../art';
import type { Painter } from '../../gfx/painter';
import type { Px } from '../../gfx/px';
import type { Game } from '../../sim/types';
import { text } from '../../ui/text';
import type { DrawAt, View } from '../view';

/** The red of a strike that can no longer change its mind. */
export const RED = '#ff2030';
/** The gums, wherever teeth close over something. */
export const GUM = '#8c1734';
export const SHADOW = '#03101e';

/** It is drawn a third bigger than its pictures, so it is not dwarfed by the speedboats. */
const SIZE = 1.34;

/* ---------- the animal ---------- */

/** 0 at first, 1 after thirteen laps: the same shark, but bigger, and scarred from level 6. */
export const menace = (g: Game): number => clamp((g.run.laps - 3) / 10, 0, 1);
const scarred = (g: Game): boolean => menace(g) > 0.18;
export const rolling = (g: Game, i: number): Px => (scarred(g) ? ROLL_S : ROLL_F)[Math.min(5, i)]!;
export const maw = (g: Game, i: number): Px => (scarred(g) ? MAW_S : MAW_F)[Math.min(2, i)]!;
export const leaping = (g: Game): Px => (scarred(g) ? sprLeapScar : sprLeapBig);

/** One of its pictures, placed from the current origin. The offset grows with it, or it would slide off its shadow. */
export function beast(p: Painter, s: Px, x: number, y: number, w = s.w, h = s.h): void {
  p.lit(s, x * SIZE, y * SIZE, w * SIZE, h * SIZE);
}
/** An upright fin at (x, y) on the water; (ax, ay) is its top left corner as seen from there. */
export function fin(p: Painter, x: number, y: number, ax: number, ay: number, w: number, h: number): void {
  p.lit(sprFin, x + Math.round(ax * SIZE), y + Math.round(ay * SIZE), Math.round(w * SIZE), Math.round(h * SIZE));
}
export const bigFin = (p: Painter, x: number, y: number): void => fin(p, x, y, -13, -21, 27, 29);
/** Turns a side view along `line` on screen, back up whichever way it goes, with `dive` more towards the water. */
export function flying(p: Painter, line: number, dive: number): void {
  const flip = Math.cos(line) < 0;
  p.rotate(line + (flip ? -dive : dive));
  if (flip) p.scale(1, -1);
}

/* ---------- the water round it ---------- */

export function blot(p: Painter, x: number, y: number, rw: number, rh: number, col: string, a: number): void {
  for (let dy = 1 - rh; dy < rh; dy++) {
    const half = Math.round(rw * Math.sqrt(1 - (dy * dy) / (rh * rh)));
    p.rect(x - half, y + dy, half * 2, 1, col, a);
  }
}
/** The dark of its body just under the surface. */
export function shadow(p: Painter, x: number, y: number, rw: number, rh: number, a: number): void {
  blot(p, x, y, rw * SIZE, Math.round(rh * SIZE), SHADOW, a);
}
/** Bars of foam opening out behind a fin. */
export function trail(p: Painter, x: number, y: number, n: number, a: number): void {
  for (let i = 1; i <= n; i++) p.rect(x - i, y + i * 2, i * 2, 1, FW, a);
}
/** Broken water left behind, thinning out. */
export function churn(p: Painter, g: Game, x: number, y: number, dx: number, dy: number, n: number, a: number): void {
  for (let i = 1; i <= n; i++) {
    p.rect(Math.round(x - dx * i + flicker(g, i) * 6 - 3), Math.round(y - dy * i + flicker(g, i + 40) * 4 - 2),
      2, 2, FW, a * (1 - i / 10));
  }
}
/** `n` flecks on a circle lying on the water; `flat` 1 is a full circle, less lies down. */
export function circleOf(p: Painter, x: number, y: number, r: number, flat: number, n: number, w: number, h: number,
  col: string, a = 1): void {
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU;
    p.rect(Math.round(x + Math.cos(t) * r), Math.round(y + Math.sin(t) * r * flat), w, h, col, a);
  }
}

/* ---------- time and warnings ---------- */

export const blink = (g: Game, rate: number): boolean => Math.floor(g.t * rate) % 2 === 0;
/** Spray that jumps about: 0..1, new for every `i` sixty times a second. A drawing may not touch the game's dice. */
export function flicker(g: Game, i: number): number {
  const n = Math.sin(Math.floor(g.t * 60) * 12.9898 + i * 78.233) * 43758.5453;
  return n - Math.floor(n);
}
export function alarm(p: Painter, x: number, y: number, sc: number, col = MG): void {
  text(p, '!', x, y, { sc, col, align: 'c', out: INK });
}

/* ---------- where it goes in the picture ---------- */

const FRONT = 4000;
/**
 * Draws after everything else that stands on the sea, but still behind the ski: nothing may hide a strike.
 * `draw` works out its own place on screen.
 */
export function front<E>(v: View, draw: DrawAt<E>, e: E): void {
  v.queue(v.wx - Math.sin(v.head) * FRONT, v.wy + Math.cos(v.head) * FRONT, FRONT * 2, draw, e);
}
/** The strikes are timed for a picture with this much sea ahead of the ski, and behind it. */
const AHEAD = 375, BEHIND = 118;
/**
 * Row on screen for anything to do with a strike. A wide screen shows less sea: what a tall one would still have
 * shown waits at the edge, so no warning is lost.
 */
export function rowOf(v: View, wx: number, wy: number): number {
  const y = v.sy(wx, wy), top = v.hor + 12, bottom = v.h - 8;
  if (y < top) return Math.round(Math.min(top, y + Math.max(0, AHEAD - (v.py - v.hor))));
  if (y > bottom) return Math.round(Math.max(bottom, y - Math.max(0, BEHIND - (v.h - v.py))));
  return Math.round(y);
}
/** What comes out of the water at row `y` may stand against the sky, unless that is beyond the horizon. End with `settle`. */
export function rear(p: Painter, v: View, y: number): void {
  if (y >= v.hor) p.unclip();
}
/** Hides what follows below row `y`, as the water would. `top` is 0 for something that stands against the sky. */
export function sinkBelow(p: Painter, v: View, y: number, top = v.hor - 2): void {
  p.clip(0, top, v.w, Math.min(y, v.h) - top);
}
/** Back to what the sea may cover: everything below the horizon. */
export const settle = (p: Painter, v: View): void => sinkBelow(p, v, v.h);
