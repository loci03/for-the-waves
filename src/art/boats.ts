import { Px } from '../gfx/px';
import { Sketch } from './sketch';

const OUT = '#0b1017', GLASS = '#9fd8f0', GLARE = '#dff2ff', SEAT = '#2b3b4d';

/** Half-width of a powered hull from bow (0) to stern (1): fine point, full beam two thirds back, square transom. */
function hullHalf(t: number, beam: number): number {
  if (t < 0) return 0;
  if (t < 0.3) return beam * Math.pow(t / 0.3, 0.62);
  if (t < 0.8) return beam;
  return beam * (1 - ((t - 0.8) / 0.2) * 0.1);
}

/** A powerboat from above, bow up: the deck and gunwale are in, the rest is up to the caller. */
class Hull extends Sketch {
  readonly mid: number;
  constructor(w: number, h: number, private readonly beam: number, deck: string, gunwale: string) {
    super(w, h);
    this.mid = w / 2 - 0.5;
    for (let y = 1; y < h - 1; y++) {
      const half = this.half(y);
      if (half < 0.6) continue;
      for (let x = Math.round(this.mid - half); x <= Math.round(this.mid + half); x++) {
        this.dot(x, y, Math.abs(x - this.mid) / half > 0.86 ? gunwale : deck);
      }
    }
  }
  half(y: number): number { return hullHalf((y - 1) / (this.h - 3), this.beam); }
  /** Rows y0 to y1 of the hull, kept `inset` pixels inside the edge. */
  well(y0: number, y1: number, inset: number, col: string): void {
    for (let y = y0; y <= y1; y++) this.block(this.mid - this.half(y) + inset, y, this.mid + this.half(y) - inset, y, col);
  }
  /** A box `reach` pixels either side of the keel. */
  box(y0: number, y1: number, reach: number, col: string): void {
    this.block(this.mid - reach, y0, this.mid + reach, y1, col);
  }
  pinstripe(y0: number, y1: number, col: string): void {
    for (let y = y0; y <= y1; y++) {
      this.dot(this.mid - this.half(y) + 1, y, col);
      this.dot(this.mid + this.half(y) - 1, y, col);
    }
  }
}

/** Somebody sitting in a boat, seen from above: a head narrower than the shoulders, arms, and a bit of lap. */
function seated(s: Sketch, x: number, y: number, shirt: string, hair: string, driving = true): void {
  const skin = '#e8a878';
  s.dot(x, y - 1, hair);
  s.block(x - 1, y, x + 1, y, hair);
  s.block(x - 1, y + 1, x + 1, y + 1, skin);
  s.dot(x, y + 2, skin);
  s.block(x - 2, y + 3, x + 2, y + 4, shirt);
  s.block(x - 1, y + 5, x + 1, y + 5, shirt);
  for (const m of [-1, 1]) {
    if (driving) {
      s.dot(x + 3 * m, y + 4, shirt);
      s.block(x + 3 * m, y + 5, x + 3 * m, y + 6, skin);
    } else s.dot(x + 2 * m, y + 5, skin);
    s.dot(x + m, y + 6, '#3a4655');
    s.dot(x + m, y + 7, '#2c3644');
  }
}

function speedboat(): Px {
  const s = new Hull(24, 58, 10.2, '#e6edf4', '#c3d0dc');
  s.well(22, 43, 2.6, '#4a5c6e');
  s.box(21, 21, 5, GLASS);
  s.box(20, 20, 4, GLARE);
  s.box(26, 28, 4, SEAT);
  s.box(33, 35, 4, SEAT);
  seated(s, Math.round(s.mid - 3), 23, '#2a6df0', '#f2f7fa');          // skipper in a white cap
  seated(s, Math.round(s.mid + 3), 30, '#ff2f6e', '#6a4a2a', false);
  s.box(39, 43, 5, '#c3d0dc');                                         // engine
  s.pinstripe(8, 51, '#39b6ff');
  // the yellow stern ramp you jump off
  for (let y = 45; y < 57; y++) {
    const rung = y % 3 === 0;
    s.well(y, y, 1, rung ? '#ffd84a' : '#f2b41d');
    if (rung) { s.dot(s.mid - 2, y, '#a87a08'); s.dot(s.mid + 2, y, '#a87a08'); }
  }
  return s.keyline(OUT);
}

/** The boat that pulls a skier: cream hull, and a tow tower wider than the hull so that it shows from afar. */
function towBoat(): Px {
  const s = new Hull(23, 55, 9.6, '#efe6c9', '#c9b98f'), ORANGE = '#ff5a1f';
  s.well(20, 39, 2.4, '#5b6a56');
  s.box(19, 19, 4, GLASS);
  s.box(18, 18, 4, GLARE);
  s.box(23, 25, 3, SEAT);
  seated(s, Math.round(s.mid - 3), 20, '#f2b41d', '#1c1410');
  seated(s, Math.round(s.mid + 3), 28, '#00c2a8', '#7a4a1e', false);   // watching the skier
  for (const m of [-12, 12]) s.block(s.mid + m, 34, s.mid + m, 42, '#c8d6e2');
  s.box(34, 34, 12, '#e8f2fa');
  s.box(35, 35, 12, '#8fa2b4');
  s.block(s.mid, 30, s.mid, 34, ORANGE);
  s.block(s.mid - 1, 31, s.mid + 1, 31, ORANGE);
  s.box(44, 52, 5, '#c9b98f');
  s.pinstripe(6, 48, ORANGE);
  return s.keyline(OUT);
}

/** Fine at both ends, with the sail filled out to starboard: that is what you see from a distance. */
function sailboat(): Px {
  const s = new Sketch(26, 64), mid = 9;
  const half = (t: number): number => (t <= 0 || t >= 1 ? 0 : 6.2 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.92)), 0.62));
  for (let y = 2; y < 60; y++) {
    const hw = half((y - 2) / 57);
    if (hw < 0.6) continue;
    for (let x = Math.round(mid - hw); x <= Math.round(mid + hw); x++) {
      const f = Math.abs(x - mid) / hw;
      s.dot(x, y, f > 0.85 ? '#5d4a33' : f > 0.5 ? '#a8865c' : '#c8a878');   // teak, so that it shows against a white sail
    }
  }
  for (let y = 40; y < 52; y++) {
    const hw = half((y - 2) / 52) - 2;
    s.block(mid - hw, y, mid + hw, y, '#3c4d5e');                            // cockpit
  }
  s.block(mid, 4, mid, 57, '#e8d8b0');
  seated(s, mid, 43, '#e84a2f', '#efe6c9');                                  // at the helm in a sun hat
  for (let y = 12; y < 52; y++) {
    const w = Math.round(1 + 9 * Math.sin(Math.PI * Math.pow((y - 12) / 40, 0.8)));
    for (let i = 1; i <= w; i++) s.dot(mid + 5 + i, y, i > w - 2 ? '#b9c9d8' : i < 4 ? '#ffffff' : '#edf3f9');
  }
  s.block(mid + 4, 9, mid + 4, 54, '#3a2f22');                               // mast
  s.block(mid + 4, 52, mid + 13, 52, '#3a2f22');                             // boom
  return s.keyline(OUT);
}

export const sprBoatBig = speedboat(), sprSkiBoat = towBoat(), sprSailBig = sailboat();
