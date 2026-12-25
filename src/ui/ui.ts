import type { Pal } from '../core/palette';
import type { Painter } from '../gfx/painter';
import { View } from '../scene/view';
import type { Game } from '../sim/types';
import { drawDeck } from './deck';
import { drawHud } from './hud';
import { drawDial, type Tuned } from './radio';
import { smallPrint, type Action, type Button, type Kit, type Options } from './kit';
import type { Layout } from './layout';
import { drawOver, drawOverDeck, drawPause, drawPauseDeck, drawTitle } from './screens';

export type { Action, Button, Options } from './kit';

const SILENT: Tuned = { open: false, at: 0, song: '', by: '', since: Infinity, more: false };

/** Draws the gauges, menus and deck, and says what was tapped. Coordinates are frame pixels. */
export class Ui {
  opts: Options = { sound: true, guide: false, table: false, left: false, haptics: null, radio: SILENT, asleep: false };
  /** Rebuilt by every draw: whatever can be tapped right now. */
  readonly buttons: Button[] = [];
  private eye = new View();

  draw(p: Painter, g: Game, L: Layout, _pal: Pal, _dt: number): void {
    this.buttons.length = 0;
    const { eye } = this, { ride } = L, r = g.rider;
    eye.x = ride.x; eye.y = ride.y; eye.w = ride.w; eye.h = ride.h; eye.hor = ride.hor; eye.px = ride.px; eye.py = ride.py;
    eye.aim(r.wx, r.wy, r.h);
    const k: Kit = { p, g, L, opts: this.opts, buttons: this.buttons, t: g.t, u: smallPrint(L), mid: ride.x + ride.px, eye };
    switch (g.mode) {
      case 'title': drawTitle(k); break;
      case 'play':
        drawHud(k);
        if (L.deck) drawDeck(k);
        break;
      case 'pause':
        drawHud(k);
        drawPause(k);
        if (L.deck) { if (g.pause.resume > 0) drawDeck(k); else drawPauseDeck(k); }
        break;
      case 'over':
        // the gauges fade as the results come up
        p.alpha = Math.max(0, 1 - g.over.t / 0.4);
        if (p.alpha > 0) drawHud(k);
        p.alpha = 1;
        drawOver(k);
        if (L.deck) drawOverDeck(k);
        break;
    }
    if (this.opts.radio.open) drawDial(k);
  }
  /** The button under a touch, fat fingers included. */
  hit(x: number, y: number): Action | null {
    for (const b of this.buttons) if (x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) return b.act;
    return null;
  }
}
