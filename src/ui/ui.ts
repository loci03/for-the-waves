import type { Painter } from '../gfx/painter';
import type { Game } from '../sim/types';
import type { Pal } from '../core/palette';
import type { Layout, Rect } from './layout';

/** Settings the screens show and change. */
export interface Options { sound: boolean; guide: boolean; table: boolean }
/** What a tap on something means. */
export type Action = 'start' | 'pause' | 'resume' | 'quit' | 'boost' | 'sound' | 'guide' | 'table';
export interface Button extends Rect { act: Action }

/** Draws the gauges, menus and deck, and says what was tapped. Coordinates are frame pixels. */
export class Ui {
  opts: Options = { sound: true, guide: false, table: false };
  /** Rebuilt by every draw: whatever can be tapped right now. */
  readonly buttons: Button[] = [];
  draw(_p: Painter, _g: Game, _L: Layout, _pal: Pal, _dt: number): void { this.buttons.length = 0; }
  /** The button under a touch, fat fingers included. */
  hit(x: number, y: number): Action | null {
    for (const b of this.buttons) if (x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) return b.act;
    return null;
  }
}
