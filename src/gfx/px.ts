import { parseColor } from '../core/color';

/**
 * A little picture made of whole pixels, with just enough drawing to build sprites.
 * No DOM: the same code runs in the game, in tests and in tools.
 */
export class Px {
  readonly w: number;
  readonly h: number;
  /** One number per pixel, 0xAABBGGRR. */
  readonly d: Uint32Array;
  constructor(w: number, h: number, d?: Uint32Array) {
    this.w = w; this.h = h;
    this.d = d ?? new Uint32Array(w * h);
  }
  /** Rows of characters, one colour per character. '.' and ' ' are see-through. */
  static rows(rows: readonly string[], pal: Readonly<Record<string, string>>): Px {
    const px = new Px(rows[0]!.length, rows.length);
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x]!;
        if (ch !== '.' && ch !== ' ') px.d[y * px.w + x] = parseColor(pal[ch] ?? '#f0f');
      }
    });
    return px;
  }
  /** The same pixels as r, g, b, a bytes. */
  get bytes(): Uint8ClampedArray {
    return new Uint8ClampedArray(this.d.buffer as ArrayBuffer, this.d.byteOffset, this.d.byteLength);
  }
  get(x: number, y: number): number {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]!;
  }
  set(x: number, y: number, c: number): void {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c;
  }
  /** Solid rectangle; whole pixels only. A colour with alpha is blended over what is there. */
  fill(x: number, y: number, w: number, h: number, col: string): this {
    const c = parseColor(col), a = c >>> 24;
    const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.w, Math.round(x + w)), y1 = Math.min(this.h, Math.round(y + h));
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
      const i = yy * this.w + xx;
      this.d[i] = a === 255 ? c : over(this.d[i]!, c);
    }
    return this;
  }
  /** Stamps another picture on this one, optionally stretched (nearest pixel). */
  draw(src: Px, x: number, y: number, w = src.w, h = src.h): this {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const c = src.d[Math.floor(((yy + 0.5) * src.h) / h) * src.w + Math.floor(((xx + 0.5) * src.w) / w)]!;
      const a = c >>> 24;
      if (!a) continue;
      const X = x + xx, Y = y + yy;
      if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue;
      const i = Y * this.w + X;
      this.d[i] = a === 255 ? c : over(this.d[i]!, c);
    }
    return this;
  }
  clone(): Px { return new Px(this.w, this.h, this.d.slice()); }
  flipX(): Px {
    const o = new Px(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) o.d[y * this.w + x] = this.d[y * this.w + this.w - 1 - x]!;
    return o;
  }
  scaled(w: number, h: number): Px { return new Px(w, h).draw(this, 0, 0, w, h); }
}

/** A picture that is made anew all the time, with its light already on it. Only what is inside `box` counts. */
export class Live extends Px {
  /** Goes up with every new version. */
  rev = 0;
  readonly box = { x: 0, y: 0, w: 0, h: 0 };
}

function over(dst: number, src: number): number {
  const sa = (src >>> 24) / 255, da = (dst >>> 24) / 255, oa = sa + da * (1 - sa);
  if (oa <= 0) return 0;
  const ch = (s: number): number =>
    Math.round((((src >>> s) & 255) * sa + ((dst >>> s) & 255) * da * (1 - sa)) / oa) << s;
  return ((Math.round(oa * 255) << 24) | ch(16) | ch(8) | ch(0)) >>> 0;
}
