import { Px } from './px';
import { relief } from './relief';
import { texture, type GL } from './gl';

export interface Spot { x: number; y: number; w: number; h: number }
const SIZE = 1024;
/** Sprites start on multiples of four so the 4x4 dither lines up with their own pixels. */
const GRID = 4;

/** Every sprite in use, packed on three textures: colours, relief and keyline tints. */
export class Atlas {
  readonly white: Spot;
  private spots = new Map<Px, Spot>();
  private shelves: { y: number; h: number; x: number }[] = [];
  private bottom = 0;
  private tex: WebGLTexture[] = [];
  private blank = new Px(4, 4).fill(0, 0, 4, 4, '#ffffff');

  /** `onFull` has to draw all that waits for the sprites on it, because they are about to go. */
  constructor(private gl: GL, private onFull: () => void) {
    this.white = this.wipe();
  }
  /** Starts with nothing but the white square, which is always in the same place. */
  private wipe(): Spot {
    for (const t of this.tex) this.gl.deleteTexture(t);
    this.tex = [0, 1, 2].map(() => texture(this.gl, SIZE, SIZE));
    this.spots.clear();
    this.shelves = []; this.bottom = 0;
    return this.add(this.blank);
  }
  /** Where a sprite lives; the first time, it is worked out and uploaded. */
  spot(px: Px): Spot {
    return this.spots.get(px) ?? this.add(px);
  }
  private add(px: Px): Spot {
    const w = Math.ceil((px.w + 1) / GRID) * GRID, h = Math.ceil((px.h + 1) / GRID) * GRID;
    let shelf = this.shelves.filter((s) => s.h >= h && s.x + w <= SIZE).sort((a, b) => a.h - b.h)[0];
    if (!shelf || shelf.h > h * 1.6) {
      if (this.bottom + h <= SIZE) { shelf = { y: this.bottom, h, x: 0 }; this.shelves.push(shelf); this.bottom += h; }
      else if (!shelf) {
        // every size of letter this window has ever had is on here: start over with what is in use now
        this.onFull();
        this.wipe();
        return this.add(px);
      }
    }
    const at: Spot = { x: shelf.x, y: shelf.y, w: px.w, h: px.h };
    shelf.x += w;
    const r = relief(px), gl = this.gl;
    const colours = new Uint8Array(px.d.buffer as ArrayBuffer, px.d.byteOffset, px.d.byteLength);
    [colours, r.shape, r.tint].forEach((data, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.tex[i]!);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, at.x, at.y, px.w, px.h, gl.RGBA, gl.UNSIGNED_BYTE, data);
    });
    this.spots.set(px, at);
    return at;
  }
  bind(): void {
    const gl = this.gl;
    for (let i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[i]!); }
  }
}
