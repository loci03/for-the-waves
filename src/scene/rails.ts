import { parseColor } from '../core/color';
import { FW } from '../core/palette';
import { TAU } from '../core/math';
import { RAIL, sprRailPost } from '../art';
import type { Painter } from '../gfx/painter';
import { Px } from '../gfx/px';
import type { Game, Rail } from '../sim/types';
import type { View } from './view';

/* Grind rails: a pipe on posts, a little above the water. The pipe follows its bends one whole pixel at a time. */

/** Pixels from the waterline up to the middle of the pipe. */
const LIFT = 9;
const POST_GAP = 42, POST_INSET = 7;
/** The key light comes from the upper left, so the shadow lies this far to the lower right of the pipe's footprint. */
const SHADOW_X = 6, SHADOW_Y = 1;

/** A rail as it looks from the current heading: every pixel its middle passes through, seen from its middle. */
class Trace {
  n = 0;
  readonly xs: Int16Array;
  readonly ys: Int16Array;
  /** Posts, in world units from the middle. */
  readonly posts: { x: number; y: number }[] = [];
  private cos = NaN;
  private sin = NaN;

  constructor(private readonly rail: Rail) {
    const most = Math.ceil(rail.len) + rail.pts.length * 3 + 8;
    this.xs = new Int16Array(most); this.ys = new Int16Array(most);
    const count = Math.max(1, Math.round((rail.len - POST_INSET * 2) / POST_GAP));
    for (let i = 0, seg = 0; i <= count; i++) {
      const along = POST_INSET + ((rail.len - POST_INSET * 2) * i) / count;
      while (seg < rail.pts.length - 2 && rail.cum[seg + 1]! < along) seg++;
      const a = rail.pts[seg]!, b = rail.pts[seg + 1]!, k = (along - rail.cum[seg]!) / (rail.cum[seg + 1]! - rail.cum[seg]!);
      this.posts.push({ x: a.x + (b.x - a.x) * k - rail.wx, y: a.y + (b.y - a.y) * k - rail.wy });
    }
  }

  /** Plots the pipe again if the view has turned. Moving alone never changes its pixels, so it does not shimmer. */
  turn(v: View): this {
    if (v.cos === this.cos && v.sin === this.sin) return this;
    this.cos = v.cos; this.sin = v.sin;
    this.n = 0;
    const { pts, wx, wy } = this.rail;
    let x0 = 0, y0 = 0;
    for (let i = 0; i < pts.length; i++) {
      const dx = pts[i]!.x - wx, dy = pts[i]!.y - wy;
      const x = dx * v.cos + dy * v.sin, y = dy * v.cos - dx * v.sin;
      if (i) this.plot(x0, y0, x, y);
      x0 = x; y0 = y;
    }
    return this;
  }
  /** One straight part: a pixel per row if it is steep, per column if it is flat. */
  private plot(x0: number, y0: number, x1: number, y1: number): void {
    const dx = x1 - x0, dy = y1 - y0;
    if (Math.abs(dx) >= Math.abs(dy)) {
      const way = dx < 0 ? -1 : 1, end = Math.round(x1);
      for (let x = Math.round(x0); x !== end + way; x += way) this.add(x, Math.round(y0 + ((x - x0) * dy) / dx));
    } else {
      const way = dy < 0 ? -1 : 1, end = Math.round(y1);
      for (let y = Math.round(y0); y !== end + way; y += way) this.add(Math.round(x0 + ((y - y0) * dx) / dy), y);
    }
  }
  private add(x: number, y: number): void {
    const { xs, ys } = this;
    // a step sideways and then down is one step on the diagonal: corners would make the pipe look knotted
    if (this.n > 1 && near(x - xs[this.n - 2]!) && near(y - ys[this.n - 2]!)) this.n--;
    while (this.n && !(near(x - xs[this.n - 1]!) && near(y - ys[this.n - 1]!))) {
      const px = xs[this.n - 1]!, py = ys[this.n - 1]!;
      xs[this.n] = px + Math.sign(x - px); ys[this.n++] = py + Math.sign(y - py);
    }
    if (this.n && xs[this.n - 1] === x && ys[this.n - 1] === y) return;
    xs[this.n] = x; ys[this.n++] = y;
  }
}
const near = (d: number): boolean => d >= -1 && d <= 1;

const traces = new WeakMap<Rail, Trace>();
function trace(rail: Rail, v: View): Trace {
  let t = traces.get(rail);
  if (!t) traces.set(rail, (t = new Trace(rail)));
  return t.turn(v);
}

/** How much of the sea around its middle a rail can cover. */
export const railReach = (rail: Rail): number => rail.len / 2 + 20;

/* ---------- on the water ---------- */

export function drawRailShadow(p: Painter, v: View, g: Game, rail: Rail): void {
  const t = trace(rail, v), ax = Math.round(v.sx(rail.wx, rail.wy)), ay = Math.round(v.sy(rail.wx, rail.wy));
  sweep(p, t, ax + SHADOW_X, ay + SHADOW_Y, '#020c18', 0.34);
  for (let i = 0; i < t.posts.length; i++) {
    const o = t.posts[i]!, x = ax + turnedX(v, o), y = ay + turnedY(v, o);
    if (y < v.hor) continue;
    // the post's reflection breaks up on the ripples
    for (let k = 0; k < 3; k++) {
      const wide = 7 - k * 2, sway = Math.round(Math.sin(g.t * 3 + i * 2.1 + k * 1.4));
      p.rect(x - (wide >> 1) + sway, y + 5 + k * 2, wide, 1, k ? '#9da2b2' : FW, 0.42 - k * 0.1);
    }
  }
}
const turnedX = (v: View, o: { x: number; y: number }): number => Math.round(o.x * v.cos + o.y * v.sin);
const turnedY = (v: View, o: { x: number; y: number }): number => Math.round(o.y * v.cos - o.x * v.sin);

const BRUSH = 5;
/** Drags a see-through square along the pipe, painting only what each step newly covers. */
function sweep(p: Painter, t: Trace, ax: number, ay: number, col: string, alpha: number): void {
  const r = BRUSH >> 1;
  p.rect(ax + t.xs[0]! - r, ay + t.ys[0]! - r, BRUSH, BRUSH, col, alpha);
  for (let i = 1; i < t.n; i++) {
    const x = t.xs[i]!, y = t.ys[i]!, dx = x - t.xs[i - 1]!, dy = y - t.ys[i - 1]!;
    if (dx) p.rect(ax + x + (dx > 0 ? r : -r), ay + y - r, 1, BRUSH, col, alpha);
    if (dy) p.rect(ax + x - r + (dx < 0 ? 1 : 0), ay + y + (dy > 0 ? r : -r), dx ? BRUSH - 1 : BRUSH, 1, col, alpha);
  }
}

/* ---------- above it ---------- */

export function drawRail(p: Painter, v: View, g: Game, rail: Rail, ax: number, ay: number): void {
  const t = trace(rail, v);
  for (const o of t.posts) p.img(sprRailPost, ax + turnedX(v, o) - 6, ay + turnedY(v, o) - LIFT);
  ay -= LIFT;
  layer(p, v, t, ax, ay, Coat.Edge);
  layer(p, v, t, ax, ay, Coat.Base);
  layer(p, v, t, ax, ay, Coat.Light);
  layer(p, v, t, ax, ay, Coat.Shine);
  cap(p, t, ax, ay, 0, Math.min(6, t.n - 1));
  cap(p, t, ax, ay, t.n - 1, Math.max(0, t.n - 7));
  glint(p, t, g, rail, ax, ay);
}

const enum Coat { Edge, Base, Light, Shine }
/** Paints one coat along the whole pipe. Straight stretches go down as one bar. */
function layer(p: Painter, v: View, t: Trace, ax: number, ay: number, coat: Coat): void {
  const { xs, ys, n } = t;
  for (let i = 0; i < n;) {
    const x = xs[i]!, y = ys[i]!;
    let j = i;
    while (j + 1 < n && xs[j + 1] === x) j++;
    if (j === i) while (j + 1 < n && ys[j + 1] === y) j++;
    const x1 = xs[j]!, y1 = ys[j]!;
    const left = ax + Math.min(x, x1), top = ay + Math.min(y, y1), w = Math.abs(x1 - x) + 1, h = Math.abs(y1 - y) + 1;
    if (left < v.w + 4 && left + w > -4 && top < v.h + 4 && top + h > v.hor - 6) bar(p, coat, left, top, w, h);
    i = j + 1;
  }
}
/**
 * A stretch of pipe is `w` by `h` along its middle, fattened by a round brush: seven pixels across, one of
 * them edge on either side. The light falls on the upper left of it, whichever way it runs.
 */
function bar(p: Painter, coat: Coat, x: number, y: number, w: number, h: number): void {
  switch (coat) {
    case Coat.Edge:
      p.rect(x - 3, y - 1, w + 6, h + 2, RAIL.edge);
      p.rect(x - 2, y - 2, w + 4, h + 4, RAIL.edge);
      p.rect(x - 1, y - 3, w + 2, h + 6, RAIL.edge);
      break;
    case Coat.Base:
      p.rect(x - 2, y - 1, w + 4, h + 2, RAIL.base);
      p.rect(x - 1, y - 2, w + 2, h + 4, RAIL.base);
      break;
    case Coat.Light:
      p.rect(x - 2, y - 1, w + 2, h > 1 ? h + 2 : h + 1, RAIL.light);
      p.rect(x - 1, y - 2, w > 1 ? w + 2 : w + 1, h + 2, RAIL.light);
      break;
    case Coat.Shine:
      p.rect(x, y, w, h, RAIL.shine);
  }
}
/** The flared end, facing on the way the last few pixels of pipe were going. */
function cap(p: Painter, t: Trace, ax: number, ay: number, end: number, before: number): void {
  const x = t.xs[end]!, y = t.ys[end]!;
  const turn = Math.round((Math.atan2(x - t.xs[before]!, t.ys[before]! - y) / TAU) * FLARES);
  p.img(flare((turn + FLARES) % FLARES), ax + x - FLARE_R, ay + y - FLARE_R);
}
const FLARES = 16, FLARE_R = 7;
const flares: Px[] = [];
/**
 * `sprRailEnd` pointing in one of sixteen directions, plotted again for each so that its pixels stay square
 * and its light stays on the upper left.
 */
function flare(turn: number): Px {
  return (flares[turn] ??= plotFlare((turn / FLARES) * TAU));
}
function plotFlare(a: number): Px {
  const s = new Px(FLARE_R * 2 + 1, FLARE_R * 2 + 1), sin = Math.sin(a), cos = Math.cos(a);
  const out = (dx: number, dy: number): number => dx * sin - dy * cos;
  const across = (dx: number, dy: number): number => dx * cos + dy * sin;
  const inside = (dx: number, dy: number): boolean => {
    const u = out(dx, dy);
    return u > -1.6 && u < 3.5 && Math.abs(across(dx, dy)) < (u < 0.5 ? 2.5 : u < 2.5 ? 4.5 : 3.5);
  };
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const dx = x - FLARE_R, dy = y - FLARE_R, w = across(dx, dy);
    if (inside(dx, dy)) {
      // the way to this side of the pipe is (cos, sin) * w: towards the light, that is up and to the left
      s.set(x, y, parseColor(Math.abs(w) < 0.5 ? RAIL.shine : (cos + sin) * w < 0 ? RAIL.light : RAIL.base));
    } else if (out(dx, dy) > -1 && (inside(dx - 1, dy) || inside(dx + 1, dy) || inside(dx, dy - 1) || inside(dx, dy + 1))) {
      s.set(x, y, parseColor(RAIL.edge));
    }
  }
  return s;
}
/** Every so often a spark of light runs down the pipe: it catches the eye from afar. */
function glint(p: Painter, t: Trace, g: Game, rail: Rail, ax: number, ay: number): void {
  const at = Math.floor((g.t * 220 + rail.id * 131) % (t.n + 380));
  for (let i = Math.max(4, at - 7); i < Math.min(t.n - 4, at); i++) p.rect(ax + t.xs[i]! - 1, ay + t.ys[i]! - 1, 2, 2, '#ffffff');
}
