import { CY, FW, OD } from '../core/palette';
import { clamp } from '../core/math';
import type { Painter } from '../gfx/painter';

/** The swell of dark water that rolls over the screen between the menus and the ride. */
export class Wash {
  private t = -1;
  private then: (() => void) | null = null;
  private readonly dur = 0.62;
  get busy(): boolean { return this.t >= 0; }
  /** How far the water has come up, 0 to 1. */
  get rising(): number { return this.busy ? clamp((this.t / this.dur) * 2, 0, 1) : 0; }
  start(then: () => void): void {
    if (this.busy) return;
    this.t = 0; this.then = then;
  }
  update(dt: number): void {
    if (!this.busy) return;
    this.t += dt;
    if (this.then && this.t >= this.dur / 2) { const f = this.then; this.then = null; f(); }
    if (this.t >= this.dur) this.t = -1;
  }
  draw(p: Painter, clock: number): void {
    if (!this.busy) return;
    const q = clamp(this.t / this.dur, 0, 1), span = p.h + 40, step = 6;
    // the front climbs the screen in the first half, the back follows it in the second
    const front = p.h + 20 - clamp(q * 2, 0, 1) * span, back = p.h + 20 - clamp(q * 2 - 1, 0, 1) * span;
    for (let x = 0; x < p.w; x += step) {
      const wob = Math.sin(x * 0.05 + clock * 7) * 7 + Math.sin(x * 0.13 - clock * 5) * 3;
      const y0 = Math.round(front + wob), y1 = Math.round(back + wob);
      if (y1 <= y0) continue;
      p.rect(x, y0, step, y1 - y0, OD);
      p.rect(x, y0 - 2, step, 2, FW);
      p.rect(x, y0, step, 1, CY);
      if (back < p.h) p.rect(x, y1 - 1, step, 1, CY);
    }
  }
}
