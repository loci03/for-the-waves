import type { Live } from './px';

/** A shape made of little cubes. Each has a place, in cubes from the shape's middle, and a colour from its paint box. */
export class Cubes {
  n = 0;
  private room = 512;
  /** x (right), y (back) and z (up) of every cube. */
  at = new Float32Array(this.room * 3);
  ink = new Uint8Array(this.room);
  /** Which way the skin of a rounded animal looks at every cube, or null for things that are made of flat sides. */
  lean: Float32Array | null = null;

  clear(): this { this.n = 0; return this; }
  /** From here on every cube is lit by the way its skin looks, and not by its own three faces. */
  round(): this { this.lean ??= new Float32Array(this.room * 3); return this; }
  /** A cube of a skin that looks along (nx, ny, nz) there. */
  hide(x: number, y: number, z: number, ink: number, nx: number, ny: number, nz: number): void {
    const i = this.n * 3;
    this.add(x, y, z, ink);
    if (this.lean) { this.lean[i] = nx; this.lean[i + 1] = ny; this.lean[i + 2] = nz; }
  }
  add(x: number, y: number, z: number, ink: number): void {
    if (this.n === this.room) this.grow();
    const i = this.n++ * 3;
    this.at[i] = x; this.at[i + 1] = y; this.at[i + 2] = z;
    this.ink[i / 3] = ink;
    if (this.lean) this.lean[i] = this.lean[i + 1] = this.lean[i + 2] = 0;
  }
  private grow(): void {
    this.room *= 2;
    const at = new Float32Array(this.room * 3), ink = new Uint8Array(this.room);
    at.set(this.at); ink.set(this.ink);
    this.at = at; this.ink = ink;
    if (this.lean) { const lean = new Float32Array(this.room * 3); lean.set(this.lean); this.lean = lean; }
  }
  /** A block round a point, reaching `hx`, `hy` and `hz` to each side. Left and right come out as mirror images. */
  block(x: number, y: number, z: number, hx: number, hy: number, hz: number, ink: number): void {
    const w = Math.round(hx * 2), d = Math.round(hy * 2), h = Math.round(hz * 2);
    const x0 = x < 0 ? -Math.ceil(-x - hx - 0.5) - w : Math.ceil(x - hx - 0.5), y0 = Math.round(y - hy), z0 = Math.round(z - hz);
    for (let c = 0; c <= h; c++) for (let b = 0; b <= d; b++) for (let a = 0; a <= w; a++) this.add(x0 + a, y0 + b, z0 + c, ink);
  }
}

export interface Turn {
  /** Seen from above, clockwise. */
  spin: number;
  /** Nose down. */
  pitch: number;
  /** Right side down. */
  roll: number;
}

/** How far the camera leans back from straight above. */
export const TILT = 0.54;
/** Where the light comes from, on screen: the upper left, and mostly from above. */
const LIGHT = [-0.46, -0.42, 0.78] as const;
const HI = [255, 246, 226] as const, LO = [20, 22, 46] as const, OUTLINE = 0xff140e0a;
const FAR = -4096;
/** Wet skin: how dark its shadow side is, and the cold light that runs along its back. One flat shade for each step of the light. */
const DEEP = [4, 9, 20] as const, SHEEN = [158, 190, 210] as const;
const STEPS = [-0.12, 0.3, 0.74, 0.93] as const, TINTS = [-0.52, -0.26, 0, 0.12, 0.3] as const;

/**
 * Takes a picture of cubes from the game's camera, one game pixel at a time: every pixel is one face of one cube, in one
 * of a few flat shades. An outline goes round the whole and a darker seam where one part stands in front of another.
 */
export class Kiln {
  private px!: Live;
  private near = new Float32Array(0);
  private m = new Float64Array(9);
  private shades = new Uint32Array(256 * 3);
  private wet = new Uint32Array(256 * TINTS.length);
  private lit: [number, number, number] = [0, 0, 0];
  private sx = 1; private sy = 1; private sz = 1;

  /**
   * Starts a new picture, with the shape's middle at its middle. Sizes are game pixels per cube, across, along and up.
   * `tilt` is the camera's: more of it shows small things that stand up from the front, the way sprites always have.
   */
  begin(px: Live, t: Turn, across: number, along = across, up = across, tilt = TILT): void {
    if (this.near.length < px.w * px.h) this.near = new Float32Array(px.w * px.h);
    this.px = px;
    px.d.fill(0); this.near.fill(FAR, 0, px.w * px.h);
    this.sx = across; this.sy = along; this.sz = up;
    const cs = Math.cos(t.spin), ss = Math.sin(t.spin), cp = Math.cos(t.pitch), sp = Math.sin(t.pitch);
    const cr = Math.cos(t.roll), sr = Math.sin(t.roll), ct = Math.cos(tilt), st = Math.sin(tilt);
    // roll, then pitch, then spin; the camera last
    const X = [cr, 0, sr], Y = [sr * sp, cp, -cr * sp], Z = [-sr * cp, sp, cr * cp];
    for (let i = 0; i < 3; i++) {
      const x = X[i]! * cs - Y[i]! * ss, y = X[i]! * ss + Y[i]! * cs, z = Z[i]!;
      this.m[i] = x;
      this.m[3 + i] = y * ct - z * st;
      this.m[6 + i] = y * st + z * ct;
    }
    for (let i = 0; i < 3; i++) {
      const face = Math.sign(this.m[6 + i]!) || 1;
      const d = face * (this.m[i]! * LIGHT[0] + this.m[3 + i]! * LIGHT[1] + this.m[6 + i]! * LIGHT[2]);
      // in steps, so that nothing shimmers while it turns slowly
      this.lit[i] = Math.round(d * 7) / 7;
    }
  }

  /** Where a point of the shape is, in game pixels from the middle of the picture. */
  spot(x: number, y: number, z: number): [number, number] {
    const m = this.m, a = x * this.sx, b = y * this.sy, c = z * this.sz;
    return [m[0]! * a + m[1]! * b + m[2]! * c, m[3]! * a + m[4]! * b + m[5]! * c];
  }

  /**
   * Adds cubes, painted from `box` and moved by (ox, oy, oz) cubes. Nothing below `floor` shows. No side is darker than
   * `glow`: 0.72 is a colour as it is in the box, for lamps and for cloth with the sun behind it.
   */
  add(cubes: Cubes, box: Uint32Array, ox = 0, oy = 0, oz = 0, floor = -Infinity, glow = -1): void {
    this.mix(box, glow);
    const { lean } = cubes, wet = this.wet;
    if (lean) this.soak(box);
    const m = this.m, { near, shades } = this, size = this.px.w, mid = size >> 1, d = this.px.d, { at, ink, n } = cubes;
    const hx = this.sx / 2 + 0.02, hy = this.sy / 2 + 0.02, hz = this.sz / 2 + 0.02;
    const m0 = m[0]!, m1 = m[1]!, m2 = m[2]!, m3 = m[3]!, m4 = m[4]!, m5 = m[5]!, m6 = m[6]!, m7 = m[7]!, m8 = m[8]!;
    const wide = Math.abs(m0) * hx + Math.abs(m1) * hy + Math.abs(m2) * hz;
    const tall = Math.abs(m3) * hx + Math.abs(m4) * hy + Math.abs(m5) * hz;
    const inv = (v: number): number => 1 / (Math.abs(v) < 1e-5 ? 1e-5 : v);
    const i6 = inv(m6), i7 = inv(m7), i8 = inv(m8), a6 = Math.abs(i6) * hx, a7 = Math.abs(i7) * hy, a8 = Math.abs(i8) * hz;
    // the light and the eye, as the shape sees them
    const sun = [0, 1, 2].map((i) => m[i]! * LIGHT[0] + m[3 + i]! * LIGHT[1] + m[6 + i]! * LIGHT[2]) as [number, number, number];
    for (let i = 0; i < n; i++) {
      const up = at[i * 3 + 2]! + oz;
      if (up < floor) continue;
      const x = (at[i * 3]! + ox) * this.sx, y = (at[i * 3 + 1]! + oy) * this.sy, z = up * this.sz;
      const cx = m0 * x + m1 * y + m2 * z + mid, cy = m3 * x + m4 * y + m5 * z + mid, cz = m6 * x + m7 * y + m8 * z;
      const x0 = Math.max(0, Math.ceil(cx - wide - 0.5)), x1 = Math.min(size - 1, Math.floor(cx + wide - 0.5));
      const y0 = Math.max(0, Math.ceil(cy - tall - 0.5)), y1 = Math.min(size - 1, Math.floor(cy + tall - 0.5));
      let skin = 0;
      if (lean) {
        const a = lean[i * 3]!, b = lean[i * 3 + 1]!, c = lean[i * 3 + 2]!;
        let light = a * sun[0] + b * sun[1] + c * sun[2], tint = 0;
        // the back of a fin is lit from its own side
        if (a * m6 + b * m7 + c * m8 < -0.5) light = -light;
        if (a === 0 && b === 0 && c === 0) tint = 2;
        else while (tint < 4 && light > STEPS[tint]!) tint++;
        skin = wet[ink[i]! * TINTS.length + tint]!;
      }
      for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
        const u = px + 0.5 - cx, v = py + 0.5 - cy;
        // the line of sight through this pixel, and where it leaves each pair of faces
        const bx = -(u * m0 + v * m3) * i6, by = -(u * m1 + v * m4) * i7, bz = -(u * m2 + v * m5) * i8;
        let face = 0, out = bx + a6;
        if (by + a7 < out) { out = by + a7; face = 1; }
        if (bz + a8 < out) { out = bz + a8; face = 2; }
        if (out < bx - a6 || out < by - a7 || out < bz - a8) continue;
        const j = py * size + px;
        if (cz + out <= near[j]!) continue;
        near[j] = cz + out;
        d[j] = lean ? skin : shades[ink[i]! * 3 + face]!;
      }
    }
  }
  /** Every colour of a paint box on each of the three faces that show. */
  private mix(box: Uint32Array, glow: number): void {
    for (let c = 0; c < box.length; c++) for (let f = 0; f < 3; f++) {
      const l = Math.max(glow, this.lit[f]!), k = l > 0.72 ? (l - 0.72) * 0.9 : (l - 0.72) * 0.42;
      const to = k > 0 ? HI : LO, a = Math.abs(k), col = box[c]!;
      const ch = (s: number, i: number): number => Math.round(((col >> s) & 255) * (1 - a) + to[i]! * a) << s;
      this.shades[c * 3 + f] = (0xff000000 | ch(16, 2) | ch(8, 1) | ch(0, 0)) >>> 0;
    }
  }

  /** Every colour of a paint box, wet, in each step of the light. */
  private soak(box: Uint32Array): void {
    for (let c = 0; c < box.length; c++) for (let f = 0; f < TINTS.length; f++) {
      const a = Math.abs(TINTS[f]!), to = TINTS[f]! > 0 ? SHEEN : DEEP, col = box[c]!;
      const ch = (s: number, i: number): number => Math.round(((col >> s) & 255) * (1 - a) + to[i]! * a) << s;
      this.wet[c * TINTS.length + f] = (0xff000000 | ch(16, 2) | ch(8, 1) | ch(0, 0)) >>> 0;
    }
  }

  /** Seams and the outline. `gap` is how much nearer, in game pixels, a part has to be to stand out. */
  finish(gap: number): Live {
    const { near, px } = this, { w, h, d, box } = px;
    let x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, z = near[i]!;
      const front = Math.max(near[i - 1]!, near[i + 1]!, near[i - w]!, near[i + w]!);
      if (z !== FAR) { if (front - z > gap) d[i] = dim(d[i]!); continue; }
      if (front === FAR) continue;
      d[i] = OUTLINE;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    box.x = x0; box.y = y0; box.w = Math.max(0, x1 - x0 + 1); box.h = Math.max(0, y1 - y0 + 1);
    px.rev++;
    return px;
  }
}
/** Six tenths of the way to the outline's colour. */
const dim = (c: number): number =>
  (0xff000000 | mixCh(c, 16, 0x14) | mixCh(c, 8, 0x0e) | mixCh(c, 0, 0x0a)) >>> 0;
const mixCh = (c: number, s: number, to: number): number => Math.round(((c >> s) & 255) * 0.42 + to * 0.58) << s;
