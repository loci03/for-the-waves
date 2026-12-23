import type { Px } from './px';

/** Draws the frame in game pixels. See docs/CONTRACT.md. */
export declare class Painter {
  /** Multiplies everything drawn until it is set back to 1. */
  alpha: number;
  push(): void;
  pop(): void;
  translate(x: number, y: number): void;
  rotate(a: number): void;
  scale(x: number, y: number): void;
  rect(x: number, y: number, w: number, h: number, col: string, alpha?: number): void;
  /** A sprite as it is. */
  img(s: Px, x: number, y: number, w?: number, h?: number, alpha?: number): void;
  /** A sprite shaded by the world's key light, whatever way it is turned. */
  lit(s: Px, x: number, y: number, w?: number, h?: number, alpha?: number): void;
  /** A one-colour stamp of a sprite's shape: shadows, flashes, smears. */
  sil(s: Px, x: number, y: number, w?: number, h?: number, col?: string, alpha?: number): void;
  /** Part of a sprite, flat. */
  part(s: Px, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w?: number, h?: number, alpha?: number): void;
  /** A straight run of single pixels. */
  line(x0: number, y0: number, x1: number, y1: number, col: string, alpha?: number): void;
  /** Keep what follows inside a rectangle (ride pixels, ignores the transform). */
  clip(x: number, y: number, w: number, h: number): void;
  unclip(): void;
}
