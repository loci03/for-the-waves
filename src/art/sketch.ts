import { parseColor } from '../core/color';
import { Px } from '../gfx/px';

/** A picture that sprite generators plot on. Dots land on the nearest pixel and replace what is there. */
export class Sketch extends Px {
  dot(x: number, y: number, col: string): void {
    this.set(Math.round(x), Math.round(y), parseColor(col));
  }
  /** Is this pixel already part of the shape? */
  has(x: number, y: number): boolean {
    return this.get(x, y) !== 0;
  }
  /** Recolours a pixel only where the shape already is. */
  over(x: number, y: number, col: string): void {
    if (this.has(x, y)) this.dot(x, y, col);
  }
  /** Fills from one corner pixel to the other, both included. */
  block(x0: number, y0: number, x1: number, y1: number, col: string): void {
    const xa = Math.round(x0), xb = Math.round(x1), yb = Math.round(y1);
    for (let y = Math.round(y0); y <= yb; y++) for (let x = xa; x <= xb; x++) this.dot(x, y, col);
  }
  tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, col: string): void {
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (!area) return;
    const x1 = Math.ceil(Math.max(ax, bx, cx)), y1 = Math.ceil(Math.max(ay, by, cy));
    for (let y = Math.floor(Math.min(ay, by, cy)); y <= y1; y++) for (let x = Math.floor(Math.min(ax, bx, cx)); x <= x1; x++) {
      const u = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
      const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area;
      // a hair of slack, so that thin fins stay solid
      if (u >= -0.03 && v >= -0.03 && 1 - u - v >= -0.03) this.dot(x, y, col);
    }
  }
  /** Turns the outermost pixels into one hard outline: that is what makes a shape read at any size. */
  keyline(col: string): this {
    const edge: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const inside = this.has(x, y - 1) && this.has(x, y + 1) && this.has(x - 1, y) && this.has(x + 1, y);
      if (this.has(x, y) && !inside) edge.push(x, y);
    }
    for (let i = 0; i < edge.length; i += 2) this.dot(edge[i]!, edge[i + 1]!, col);
    return this;
  }
}

/** Lays a see-through colour over one pixel with the rounding of a browser canvas, so that foam and scars match the classic. */
export function glaze(px: Px, x: number, y: number, col: string): void {
  const src = parseColor(col), dst = px.get(x, y), a = src >>> 24;
  const mix = (shift: number): number => {
    const c = Math.round((((src >>> shift) & 255) * a) / 255);
    return (dst ? c + ((((dst >>> shift) & 255) * (256 - a)) >> 8) : Math.ceil((c * 255) / a - 0.5)) << shift;
  };
  px.set(x, y, (((dst ? 255 : a) << 24) | mix(16) | mix(8) | mix(0)) >>> 0);
}

/** A fish-shaped body lying along x: a spine line with a half-thickness, both given for 0 (tail) to 1 (nose). */
export class Torso {
  constructor(
    readonly x0: number, readonly x1: number,
    private readonly spineAt: (t: number) => number,
    private readonly halfAt: (t: number) => number,
    /** How deep the belly hangs compared to the back. */
    private readonly sag: number,
  ) {}
  half(x: number): number { return this.halfAt((x - this.x0) / (this.x1 - this.x0)); }
  spine(x: number): number { return this.spineAt((x - this.x0) / (this.x1 - this.x0)); }
  top(x: number): number { return this.spine(x) - this.half(x); }
  bottom(x: number): number { return this.spine(x) + this.half(x) * this.sag; }
  /** `tone` gets 0 at the back to 1 at the belly. Slices thinner than `min` are left out. */
  fill(s: Sketch, min: number, tone: (f: number) => string): void {
    for (let x = this.x0; x <= this.x1; x++) {
      if (this.half(x) < min) continue;
      const top = this.top(x), bottom = this.bottom(x);
      for (let y = Math.round(top); y <= Math.round(bottom); y++) s.dot(x, y, tone((y - top) / Math.max(0.001, bottom - top)));
    }
  }
}
