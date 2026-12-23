import { describe, expect, it } from 'vitest';
import { RAIL } from '../src/art';
import type { Painter } from '../src/gfx/painter';
import { overFx } from '../src/scene/fx';
import { drawRail } from '../src/scene/rails';
import { drawSky } from '../src/scene/sky';
import { View } from '../src/scene/view';
import { overWeather } from '../src/scene/weather';
import { pop } from '../src/sim/fx';
import { startRun } from '../src/sim/game';
import { buildPal, type Pal } from '../src/core/palette';

interface Rect { x: number; y: number; w: number; h: number; col: string }
/** A painter that only remembers which rectangles and letters it was asked for. */
function recorder(): { p: Painter; rects: Rect[]; letters: Rect[] } {
  const rects: Rect[] = [], letters: Rect[] = [];
  const skip = (): void => {};
  const p = {
    alpha: 1, push: skip, pop: skip, translate: skip, rotate: skip, scale: skip, img: skip, lit: skip, part: skip, line: skip,
    clip: skip, unclip: skip,
    rect: (x: number, y: number, w: number, h: number, col: string) => rects.push({ x, y, w, h, col }),
    sil: (s: { w: number; h: number }, x: number, y: number) => letters.push({ x, y, w: s.w, h: s.h, col: '' }),
  };
  return { p: p as unknown as Painter, rects, letters };
}
function look(w: number, h: number): View {
  const v = new View();
  v.w = w; v.h = h; v.hor = Math.round(h * 0.16); v.px = w >> 1; v.py = Math.round(h * 0.8);
  return v;
}

describe('grind rails', () => {
  it('draws one unbroken line of whole pixels at every angle and round every bend', () => {
    const rails = [1, 2, 3].flatMap((seed) => startRun({ seed }).bay.rails);
    const v = look(900, 900);
    v.hor = 0; v.py = 450;
    for (const rail of rails) for (let turn = 0; turn < 24; turn++) {
      const { p, rects } = recorder(), head = turn * 0.2618 + 0.01;
      v.aim(rail.wx, rail.wy, head);
      drawRail(p, v, { t: 0 } as Parameters<typeof drawRail>[2], { ...rail, id: 0 }, 450, 450);
      const line = rects.filter((r) => r.col === RAIL.shine);
      const seen = new Set<string>();
      let length = 0;
      line.forEach((r, i) => {
        expect(Number.isInteger(r.x) && Number.isInteger(r.y) && Math.min(r.w, r.h) === 1).toBe(true);
        length += Math.max(r.w, r.h);
        for (let k = 0; k < Math.max(r.w, r.h); k++) seen.add(`${r.x + (r.w > 1 ? k : 0)},${r.y + (r.h > 1 ? k : 0)}`);
        const o = line[i - 1];
        if (!o) return;
        const gap = Math.max(o.x - (r.x + r.w), r.x - (o.x + o.w), o.y - (r.y + r.h), r.y - (o.y + o.h));
        expect(gap).toBeLessThanOrEqual(0);
      });
      expect(seen.size).toBe(length);
      expect(length).toBeGreaterThan(rail.len * 0.6);
    }
  });
});

describe('words in the ride', () => {
  it('stay inside the picture and never sit on top of each other', () => {
    const g = startRun({ seed: 1 }), v = look(230, 260), { p, letters } = recorder();
    v.aim(g.rider.wx, g.rider.wy, 0);
    for (const word of ['ABSOLUTELY', 'FILTHY!', 'YAHOO!']) pop(g, word, g.rider.wx + 108, g.rider.wy, '#fff', 2);
    overFx(p, v, g);
    expect(letters.length).toBeGreaterThan(20);
    for (const l of letters) expect(l.x >= 0 && l.x + l.w <= v.w && l.y >= v.hor && l.y + l.h <= v.h).toBe(true);
    expect(new Set(letters.map((l) => l.y)).size).toBe(3);
  });
});

describe('weather', () => {
  it('is as thick on an open Duo as on a phone', () => {
    const per = (weather: 'rain' | 'fog' | 'ember' | 'glow', w: number, h: number): number => {
      const g = startRun({ seed: 1 }), v = look(w, h), { p, rects } = recorder();
      g.fx.weather = weather;
      overWeather(p, v, g, {} as Pal, false);
      return rects.length / (w * h);
    };
    for (const weather of ['rain', 'fog', 'ember', 'glow'] as const) {
      const ratio = per(weather, 634, 446) / per(weather, 262, 568);
      expect(ratio).toBeGreaterThan(0.75);
      expect(ratio).toBeLessThan(1.3);
    }
  });
});

describe('the moon', () => {
  /** Rows from the top of the moon to the bottom, on a night when the bow points straight at it. */
  const moon = (hor: number, h: number): [number, number] => {
    const g = startRun({ seed: 1 }), v = look(295, h), { p, rects } = recorder(), none = { col: null, amt: 0 };
    v.hor = hor; v.aim(g.rider.wx, g.rider.wy, 3.9 - Math.PI);
    drawSky(p, v, g, buildPal(300, none, none, 1));
    const rows = rects.filter((r) => r.w === 1 + 2 * 15 || r.w === 2 * 15).map((r) => r.y);
    return [Math.min(...rows), Math.max(...rows)];
  };
  it('rides over the gauges of a phone with its camera at the top, and low over the water everywhere else', () => {
    expect(moon(114, 639)[1]).toBeLessThan(36);
    expect(moon(80, 500)[0]).toBeGreaterThan(36);
  });
});
