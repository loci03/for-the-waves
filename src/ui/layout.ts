import { clamp } from '../core/math';

/* Where everything goes, for any screen and any way of holding or folding it. Pure numbers, no DOM. */

export interface Rect { x: number; y: number; w: number; h: number }
export interface Insets { t: number; r: number; b: number; l: number }
export interface Fold extends Rect {
  /** 'v' is a crease running up and down, like a book's spine. */
  axis: 'v' | 'h';
  /** Half folded right now, rather than lying flat. */
  active: boolean;
}
/** What the device tells us, in points (CSS pixels). */
export interface Device {
  w: number; h: number;
  /** Screen pixels per point. */
  dpr: number;
  safe: Insets;
  fold: Fold | null;
  /** The player asked for the table layout: browsers cannot feel the fold. */
  table: boolean;
}

export type Shape = 'tall' | 'wide' | 'square';
export interface Layout {
  /** Screen pixels per game pixel, and buffer pixels per game pixel. */
  scale: number; k: number;
  /** Whole frame in game pixels. */
  w: number; h: number;
  /** Game pixels per point. */
  perPt: number;
  /** Where the ride is shown, with its horizon and the rider's place inside it. */
  ride: Rect & { hor: number; px: number; py: number };
  /** The part of the ride no camera, bar or rounded corner covers, in frame pixels. */
  clear: Rect;
  /** The second half of a half-folded screen: chart, gauges and buttons. Null when the screen is one piece. */
  deck: Rect | null;
  /** Where the deck sits, seen from the ride. */
  deckSide: 'below' | 'right' | null;
  shape: Shape;
  /** True when it makes sense to offer the table layout. */
  canTable: boolean;
}

/** The ride has to show at least this much sea ahead of the ski, or the shark is not fair. */
const LOOK_AHEAD = 180;
/** Biggest game pixel, in points, by the short side of the screen: in one hand, an open Duo, an iPad. (The classic: 1.46.) */
const BIGGEST: readonly (readonly [side: number, pt: number])[] = [[760, 2], [600, 1.75], [0, 1.5]];
const NARROWEST = 236;

/** Horizon row and rider's distance from the bottom edge for a ride this tall. */
export function frame(h: number, safeTop: number): { hor: number; below: number } {
  return {
    hor: Math.round(clamp(h * 0.157, 42, 112) + clamp(safeTop - 30, 0, 14)),
    below: Math.round(clamp(h * 0.2, 50, 128)),
  };
}

export function layout(d: Device): Layout {
  const split = splitOf(d);
  const half = split ? split.ride : { x: 0, y: 0, w: d.w, h: d.h };
  const scale = pixelSize(d, half);
  const px = (pt: number): number => Math.round((pt * d.dpr) / scale);
  const w = Math.ceil((d.w * d.dpr) / scale), h = Math.ceil((d.h * d.dpr) / scale);
  const rect = (r: Rect): Rect => {
    const x = px(r.x), y = px(r.y);
    const right = r.x + r.w >= d.w - 0.5 ? w : px(r.x + r.w), bottom = r.y + r.h >= d.h - 0.5 ? h : px(r.y + r.h);
    return { x, y, w: right - x, h: bottom - y };
  };
  const ride = rect(half);
  const safe = { t: px(d.safe.t), r: px(d.safe.r), b: px(d.safe.b), l: px(d.safe.l) };
  const clear = inset(ride, {
    t: safe.t, l: safe.l,
    r: split?.side === 'right' ? 0 : safe.r,
    b: split?.side === 'below' ? 0 : safe.b,
  });
  const { hor, below } = frame(ride.h, clear.y - ride.y);
  let mid = Math.round(clear.x - ride.x + clear.w / 2);
  // keep the ski off the crease of an open Duo: the two look better beside each other
  if (!split && d.fold?.axis === 'v') {
    const crease = px(d.fold.x + d.fold.w / 2), gap = 24;
    if (Math.abs(mid - crease) < gap) mid = crease - gap;
  }
  const deck = split && inset(rect(split.deck), {
    t: split.side === 'below' ? 0 : safe.t, r: safe.r, b: safe.b, l: split.side === 'right' ? 0 : safe.l,
  });
  const ratio = ride.w / ride.h;
  return {
    scale, k: bufferScale(scale), w, h, perPt: d.dpr / scale,
    ride: { ...ride, hor, px: mid, py: ride.h - below }, clear, deck, deckSide: split?.side ?? null,
    shape: ratio > 1.25 ? 'wide' : ratio < 0.8 ? 'tall' : 'square',
    canTable: d.fold !== null,
  };
}

/** Half folded, the ride takes the half that stands up (or the left page) and the deck takes the other. */
function splitOf(d: Device): { ride: Rect; deck: Rect; side: 'below' | 'right' } | null {
  const f = d.fold;
  if (!f || !(f.active || d.table)) return null;
  if (f.axis === 'h') {
    return { side: 'below', ride: { x: 0, y: 0, w: d.w, h: f.y }, deck: { x: 0, y: f.y + f.h, w: d.w, h: d.h - f.y - f.h } };
  }
  return { side: 'right', ride: { x: 0, y: 0, w: f.x, h: d.h }, deck: { x: f.x + f.w, y: 0, w: d.w - f.x - f.w, h: d.h } };
}

/** The biggest whole number of screen pixels per game pixel that still shows enough sea. */
function pixelSize(d: Device, half: Rect): number {
  const cap = BIGGEST.find(([side]) => Math.min(d.w, d.h) >= side)![1];
  const most = Math.max(2, Math.floor(cap * d.dpr + 1e-6)), least = Math.max(1, Math.round(d.dpr));
  for (let s = most; s > least; s--) {
    const w = (half.w * d.dpr) / s, h = (half.h * d.dpr) / s, f = frame(h, (d.safe.t * d.dpr) / s);
    if (w >= NARROWEST && h - f.below - f.hor >= LOOK_AHEAD) return s;
  }
  return least;
}

/** The ski and boats are drawn one and a half size: an even buffer scale keeps their pixels equal. */
const bufferScale = (scale: number): number => (scale % 2 === 0 ? 2 : scale);

export const inset = (r: Rect, i: Insets): Rect => ({ x: r.x + i.l, y: r.y + i.t, w: r.w - i.l - i.r, h: r.h - i.t - i.b });

/**
 * A browser cannot see the fold, but an open iPhone Duo is the only screen of its size,
 * so its crease can be worked out. The app gets the real thing from iOS instead.
 */
export function guessFold(screenW: number, screenH: number, w: number, h: number): Fold | null {
  const long = Math.max(screenW, screenH), short = Math.min(screenW, screenH);
  if (Math.abs(long - 951) > 2 || Math.abs(short - 669) > 2) return null;
  if (w > h && Math.abs(w - long) < 3) return { x: w / 2, y: 0, w: 0, h, axis: 'v', active: false };
  if (h > w && Math.abs(w - short) < 3) return { x: 0, y: clamp(h - long / 2, 0, h), w, h: 0, axis: 'h', active: false };
  return null;
}
