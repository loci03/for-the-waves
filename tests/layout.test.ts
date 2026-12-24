import { describe, expect, it } from 'vitest';
import { guessFold, layout, type Device, type Fold } from '../src/ui/layout';
import { DEVICES } from '../tools/devices.mjs';

const make = (d: (typeof DEVICES)[string]): Device => ({ w: d.w, h: d.h, dpr: d.dpr, safe: d.safe, fold: (d.fold ?? null) as Fold | null, table: false });
const all = Object.entries(DEVICES);

describe('every screen, held every way', () => {
  it.each(all)('%s fills the screen with even pixels and enough sea', (_name, dev) => {
    const d = make(dev), L = layout(d);
    expect(Number.isInteger(L.scale)).toBe(true);
    expect(L.w * L.scale).toBeGreaterThanOrEqual(Math.round(d.w * d.dpr));
    expect(L.h * L.scale).toBeGreaterThanOrEqual(Math.round(d.h * d.dpr));
    const ahead = L.ride.py - L.ride.hor;
    expect(ahead, 'sea ahead of the ski').toBeGreaterThanOrEqual(180);
    expect(L.ride.w, 'width').toBeGreaterThanOrEqual(230);
    expect(L.scale / d.dpr, 'pixel size in points').toBeLessThanOrEqual(2);
    expect(L.scale / d.dpr).toBeGreaterThanOrEqual(0.9);
  });
  it.each(all)('%s keeps the ski clear of the edges, the bars and the crease', (_name, dev) => {
    const d = make(dev), L = layout(d), x = L.ride.x + L.ride.px;
    expect(x).toBeGreaterThan(L.clear.x + L.clear.w * 0.35);
    expect(x).toBeLessThan(L.clear.x + L.clear.w * 0.65);
    expect(L.ride.y + L.ride.py + 40).toBeLessThanOrEqual(L.ride.y + L.ride.h);
    if (d.fold?.axis === 'v' && !L.deck) expect(Math.abs(x - (d.fold.x * d.dpr) / L.scale)).toBeGreaterThanOrEqual(23);
  });
  it('gives a half-folded screen a ride and a deck that do not overlap or cross the fold', () => {
    for (const [name, dev] of all) {
      if (!dev.fold?.active) continue;
      const L = layout(make(dev));
      expect(L.deck, name).not.toBeNull();
      if (L.deckSide === 'below') expect(L.deck!.y).toBeGreaterThanOrEqual(L.ride.y + L.ride.h);
      else expect(L.deck!.x).toBeGreaterThanOrEqual(L.ride.x + L.ride.w);
    }
  });
  it('knows an open Duo from its size, and nothing else', () => {
    expect(guessFold(951, 669, 951, 585)?.axis).toBe('v');
    expect(guessFold(669, 951, 669, 880)?.axis).toBe('h');
    expect(guessFold(393, 852, 393, 720)).toBeNull();
    expect(guessFold(951, 669, 385, 669)).toBeNull();
    expect(guessFold(1440, 900, 951, 669)).toBeNull();
  });
});
