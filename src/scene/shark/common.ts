import { FW, INK, MG } from '../../core/palette';
import { TAU, clamp, wrapPi } from '../../core/math';
import { PEAK, sail, SCARRED_BOX, SHARK_BOX } from '../../art/shark3d';
import type { Painter } from '../../gfx/painter';
import type { Game } from '../../sim/types';
import { text } from '../../ui/text';
import { Album, shoot } from '../album';
import type { DrawAt, View } from '../view';

/** The red of a strike that can no longer change its mind. */
export const RED = '#ff2030';
export const SHADOW = '#03101e';

/** What lies round it on the water is drawn a third bigger than it was meant, so it is not dwarfed by the speedboats. */
const SIZE = 1.34;

/** 0 at first, 1 after thirteen laps: the same shark, but bigger, and scarred from level 6. */
export const menace = (g: Game): number => clamp((g.run.laps - 3) / 10, 0, 1);

/** It grows with the laps, and all of it at once: body, head and fin. */
export const grown = (g: Game, k: number): number => k * (1 + menace(g) * 0.25);

/* ---------- which way it is going ---------- */

/** Radians a second it can come about in the picture, and how soon its body lies in the bend. */
const HELM = 6.5;
const helms = new WeakMap<object, { t: number; h: number; bend: number }>();
/**
 * It is far too long to turn on the spot. `want` is the bearing it is going to in the bay; what comes back is the one it is
 * drawn at, and how much it lies in the turn. Only for the picture: the strikes know nothing of it.
 */
export function helm(g: Game, who: object, want: number): { h: number; bend: number } {
  const was = helms.get(who), dt = was ? g.t - was.t : -1;
  if (!was || dt < 0 || dt > 0.3) { const now = { t: g.t, h: want, bend: 0 }; helms.set(who, now); return now; }
  if (dt > 0) {
    const go = clamp(wrapPi(want - was.h), -HELM * dt, HELM * dt);
    was.h += go; was.t = g.t;
    was.bend += (clamp(go / dt / 3.2, -1, 1) - was.bend) * Math.min(1, dt * 9);
  }
  return was;
}

/* ---------- how it moves ---------- */

/** Strokes of the tail in radians a second: gliding, and as fast as it goes. */
const GLIDE = 7.6, RUSH = 13.6;
const tails = new WeakMap<object, { t: number; at: number; rate: number }>();
/** Where its tail is in its stroke. `haste`, 0 to 1, is how much of a hurry it is in: it takes a moment to get up to it. */
export function stroke(g: Game, who: object, haste?: number): number {
  const was = tails.get(who), dt = was ? g.t - was.t : -1, want = GLIDE + (RUSH - GLIDE) * (haste ?? 0);
  if (!was || dt < 0 || dt > 0.3) { tails.set(who, { t: g.t, at: g.t * GLIDE, rate: want }); return g.t * GLIDE; }
  if (dt > 0) {
    if (haste !== undefined) was.rate += (want - was.rate) * Math.min(1, dt * 5);
    was.at += was.rate * dt; was.t = g.t;
  }
  return was.at;
}

/** How fast its jaws go: all the way open in an eighth of a second, and shut in half of that. */
const OPENS = 8, SHUTS = 16;
const jaws = new WeakMap<object, { t: number; gape: number }>();
/** How far its jaws are open, on the way to `want`: nothing that heavy is open in one picture and shut in the next. */
export function gaping(g: Game, who: object, want: number): number {
  const was = jaws.get(who), dt = was ? g.t - was.t : -1;
  if (!was || dt < 0 || dt > 0.3) { jaws.set(who, { t: g.t, gape: want }); return want; }
  was.gape += clamp(want - was.gape, -SHUTS * dt, OPENS * dt); was.t = g.t;
  return was.gape;
}

/* ---------- the fin ---------- */

/** The camera for the fin stands lower than that of the game, or you would look down on the edge of it. */
const LOOK = 1.2, PIXELS = new Album(120), TAILS = new Album(56);
/** Swimming straight at you or away it would be a line: it always shows this much of one side, in radians. */
const BROAD = 0.72, sides = new WeakMap<object, { t: number; side: number; a: number }>();
/** The way it is turned for its picture. It changes sides late, and swings over. */
function shown(g: Game, who: object, turn: number): number {
  const s = Math.sin(turn), was = sides.get(who), side = was && s * was.side > -0.3 ? was.side : s < 0 ? -1 : 1;
  const off = Math.max(BROAD, Math.asin(clamp(s * side, 0, 1))), want = Math.cos(turn) >= 0 ? side * off : Math.PI - side * off;
  if (!was || g.t < was.t || g.t - was.t > 0.3) { sides.set(who, { t: g.t, side, a: want }); return want; }
  was.a += clamp(wrapPi(want - was.a), -9 * (g.t - was.t), 9 * (g.t - was.t));
  was.side = side; was.t = g.t;
  return was.a;
}
/** Broken water along both sides of its foot; `near` is the side this side of it. */
function wash(p: Painter, g: Game, x: number, y: number, turn: number, k: number, near: boolean): void {
  const fx = Math.sin(turn), fy = -Math.cos(turn) * 0.8, n = Math.max(12, Math.round(74 * k));
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU, along = Math.cos(t) * 20 * k, off = Math.sin(t) * (along > 0 ? 5 : 7) * k, dy = fy * along + fx * off * 0.8;
    if (dy >= 0 !== near) continue;
    const wave = Math.sin(i * 1.7 + g.t * 19) + Math.sin(i * 0.7 - g.t * 13), high = Math.max(0, Math.round(((along > 9 * k ? 2.4 : 1) + wave * 0.9) * k));
    const wx = Math.round(x + fx * along + fy * off), wy = Math.round(y + dy);
    p.rect(wx, wy - high, 1, high + 1, FW);
    p.rect(wx, wy + 1, 1, 2, '#9fc8d8', 0.75);
  }
}
/** Its fin with the foot at (x, y) on the water, going to `turn` from straight up the screen, `size` times as big as close up. */
export function fin(p: Painter, g: Game, who: object, x: number, y: number, turn: number, size: number, book = PIXELS): void {
  const k = Math.round(grown(g, size) * 16) / 16, spin = (Math.round((shown(g, who, turn) / TAU) * 64) / 64) * TAU;
  const pic = shoot(book, who, `${Math.round((spin / TAU) * 64)},${k},${menace(g) > 0.18}`, { turn: { spin, pitch: 0, roll: 0 }, size: 1, tilt: LOOK }, (kiln) => {
    kiln.add(sail(k), menace(g) > 0.18 ? SCARRED_BOX : SHARK_BOX);
  });
  wash(p, g, x, y, spin, k, false);
  p.live(pic, Math.round(x), Math.round(y));
  wash(p, g, x, y, spin, k, true);
}
/** Where the tip of that fin is, from its foot. */
export function peak(g: Game, who: object, turn: number, size: number): [number, number] {
  const k = grown(g, size), a = shown(g, who, turn), y = PEAK[1] * k;
  return [-Math.sin(a) * y, Math.cos(a) * y * Math.cos(LOOK) - PEAK[2] * k * Math.sin(LOOK)];
}
export const bigFin = (p: Painter, g: Game, who: object, x: number, y: number, turn: number): void => fin(p, g, who, x, y + 2, turn, 0.94);
/** And the tip of its tail, a body's length behind that, beating from side to side. */
export function tailTip(p: Painter, g: Game, who: object, x: number, y: number, turn: number, bend = 0, size = 1): void {
  const far = grown(g, 60 * size), off = (Math.sin(stroke(g, who)) * 5 - bend * 12) * size;
  fin(p, g, who, x - Math.sin(turn) * far + Math.cos(turn) * off, y + (Math.cos(turn) * far + Math.sin(turn) * off) * 0.86, turn, 0.36 * size, TAILS);
}

/** Is it holding this one in its teeth? Then that is where to look for them, and nowhere else. */
export const inJaws = (g: Game, who: object): boolean => g.shark.rampage?.phase === 'breach' && g.shark.rampage.tgt === who;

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
