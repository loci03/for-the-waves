import { FW } from '../core/palette';
import type { Game } from '../sim/types';
import type { Painter } from '../gfx/painter';

export type DrawAt<E> = (p: Painter, v: View, g: Game, e: E, x: number, y: number) => void;
interface Item { y: number; draw: DrawAt<never>; e: unknown; sx: number; sy: number }
export interface Light { x: number; y: number; r: number; col: string; k: number }
export const MAX_LIGHTS = 12;

/**
 * Where the rider looks from: a rectangle of the screen, in game pixels, turned so the
 * rider always faces up. Sizes change with the device and how it is folded.
 */
export class View {
  /** The ride's rectangle on screen. (0, 0) for scene code is its top-left corner. */
  x = 0; y = 0; w = 270; h = 480;
  /** Row where the sea starts, and where the rider sits. */
  hor = 92; px = 135; py = 362;
  /** How much of each side a camera bar or a rounded corner covers. */
  padL = 0; padR = 0; padB = 0;
  /** The rider's place in the world and the way it faces. */
  wx = 0; wy = 0; head = 0; cos = 1; sin = 0;
  /** The colours of the sea right now: the lit side of a wave, the dark under it, and foam. */
  water = { lit: '#1b78a6', trough: '#061222', foam: FW };
  readonly lights: Light[] = [];
  nLights = 0;
  private items: Item[] = [];
  private n = 0;

  aim(wx: number, wy: number, head: number): void {
    this.wx = wx; this.wy = wy; this.head = head;
    this.cos = Math.cos(head); this.sin = Math.sin(head);
    this.nLights = 0; this.n = 0;
  }
  sx(wx: number, wy: number): number { return this.px + (wx - this.wx) * this.cos + (wy - this.wy) * this.sin; }
  sy(wx: number, wy: number): number { return this.py - (wx - this.wx) * this.sin + (wy - this.wy) * this.cos; }
  to(wx: number, wy: number): [number, number] { return [this.sx(wx, wy), this.sy(wx, wy)]; }
  /** Is this spot on screen, give or take `m` pixels? */
  sees(wx: number, wy: number, m = 40): boolean {
    const x = this.sx(wx, wy);
    if (x < -m || x > this.w + m) return false;
    const y = this.sy(wx, wy);
    return y > this.hor - m && y < this.h + m;
  }
  /** Adds something that stands on the sea. Everything queued is drawn far to near; `back` counts it as that much further off. */
  queue<E>(wx: number, wy: number, m: number, draw: DrawAt<E>, e: E, back = 0): void {
    const x = this.sx(wx, wy), y = this.sy(wx, wy);
    if (x < -m || x > this.w + m || y < this.hor - m || y > this.h + m) return;
    const it = (this.items[this.n++] ??= { y: 0, draw, e, sx: 0, sy: 0 } as Item);
    it.y = y - back; it.draw = draw as DrawAt<never>; it.e = e; it.sx = Math.round(x); it.sy = Math.round(y);
  }
  drawQueue(p: Painter, g: Game): void {
    // sorted by hand, in place, so that no list is made and thrown away for every frame
    const list = this.items, n = this.n;
    for (let i = 1; i < n; i++) {
      const it = list[i]!;
      let j = i;
      for (; j > 0 && list[j - 1]!.y > it.y; j--) list[j] = list[j - 1]!;
      list[j] = it;
    }
    for (let i = 0; i < n; i++) {
      const it = list[i]!;
      (it.draw as DrawAt<unknown>)(p, this, g, it.e, it.sx, it.sy);
    }
  }
  /** A coloured light for this frame: tints the water and shaded sprites near it. */
  light(wx: number, wy: number, r: number, col: string, k: number): void {
    if (this.nLights >= MAX_LIGHTS || k <= 0.01 || !this.sees(wx, wy, r)) return;
    const l = (this.lights[this.nLights++] ??= { x: 0, y: 0, r: 0, col, k: 0 });
    l.x = this.sx(wx, wy); l.y = this.sy(wx, wy); l.r = r; l.col = col; l.k = k;
  }
}
