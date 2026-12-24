import { describe, expect, it } from 'vitest';
import { Painter } from '../src/gfx/painter';
import { Live, Px } from '../src/gfx/px';

/* The one thing about the painter that no picture shows: what it does once more has been drawn than fits in its textures. */

interface Tex { gone: boolean; parts: { x: number; y: number; w: number; h: number; data: Uint8Array }[] }
/** Enough of WebGL to know which texels a quad gets. Tells `seen` the place and the colour of every quad it draws. */
function fakeGL(seen: (x: number, col: string) => void): object {
  const bound: Tex[] = [];
  let unit = 0, quads = new Float32Array(0);
  const own: Record<string, unknown> = {
    TEXTURE0: 0, TEXTURE3: 3, getShaderParameter: () => true, getProgramParameter: () => true,
    createTexture: (): Tex => ({ gone: false, parts: [] }),
    deleteTexture: (t: Tex) => { t.gone = true; },
    activeTexture: (n: number) => { unit = n; },
    bindTexture: (_: number, t: Tex) => { bound[unit] = t; },
    texSubImage2D: (...[, , x, y, w, h, , , data]: [0, 0, number, number, number, number, 0, 0, Uint8Array]) => {
      bound[unit]!.parts.unshift({ x, y, w, h, data });
    },
    bufferSubData: (_: number, __: number, data: Float32Array, at: number, n: number) => { quads = data.slice(at, at + n); },
    drawElements: (_: number, n: number, __: number, from: number) => {
      const { gone, parts } = bound[0]!;
      for (let q = from / 12; q < (from / 2 + n) / 6; q++) {
        const [x, , u, v] = quads.subarray(q * 24) as unknown as [number, number, number, number];
        const on = parts.find((p) => u >= p.x && v >= p.y && u < p.x + p.w && v < p.y + p.h);
        seen(x, gone || !on ? 'nothing' : on.data.slice(0, 3).join());
      }
    },
  };
  return new Proxy(own, { get: (t, k: string) => t[k] ?? (/^[A-Z]/.test(k) ? 1 : () => ({})) });
}

describe('the painter', () => {
  it('never runs out of room for sprites, and never mixes them up', () => {
    const got: [number, string][] = [], gl = fakeGL((x, col) => got.push([x, col]));
    const canvas = { width: 0, height: 0, getContext: () => gl, addEventListener: () => {} };
    const p = new Painter(canvas as unknown as HTMLCanvasElement), many = 40;
    // each fills a sixteenth of the textures, so that they are full twice over
    const sprites = Array.from({ length: many }, (_, i) => new Px(250, 250).fill(0, 0, 250, 250, `rgb(${i + 1},0,0)`));
    p.resize(300, 300, 1, 1);
    for (let frame = 0; frame < 2; frame++) {
      got.length = 0;
      p.begin();
      sprites.forEach((s, i) => { p.img(s, i, 0); p.rect(i, 0, 1, 1, '#fff'); });
      p.end();
      expect(got).toEqual(sprites.flatMap((_, i) => [[i, `${i + 1},0,0`], [i, '255,255,255']]));
    }
  });
  it('always shows the newest version of a live picture, also after its textures were full', () => {
    const got: string[] = [], gl = fakeGL((_, col) => got.push(col));
    const p = new Painter({ width: 0, height: 0, getContext: () => gl, addEventListener: () => {} } as unknown as HTMLCanvasElement);
    p.resize(300, 300, 1, 1);
    const live = new Live(20, 20);
    Object.assign(live.box, { x: 0, y: 4, w: 20, h: 10 });
    for (let frame = 1; frame < 30; frame++) {
      if (frame % 3) { live.fill(0, 0, 20, 20, `rgb(${frame},0,0)`); live.rev++; }
      got.length = 0;
      p.begin();
      p.live(live, 50, 50);
      p.img(new Px(250, 250).fill(0, 0, 250, 250, '#00f'), 0, 0);
      p.live(live, 80, 80);
      p.end();
      const now = `${frame % 3 ? frame : frame - 1},0,0`;
      expect(got).toEqual([now, '0,0,255', now]);
    }
  });
});
