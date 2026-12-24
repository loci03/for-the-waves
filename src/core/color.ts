import { lerp } from './math';

export type RGB = readonly [number, number, number];

const cache = new Map<string, number>();

/** '#rrggbb', '#rgb', 'rgb()' or 'rgba()' to a packed 0xAABBGGRR number (little-endian RGBA bytes). */
export function parseColor(c: string): number {
  let v = cache.get(c);
  if (v !== undefined) return v;
  let r = 255, g = 0, b = 255, a = 1;
  if (c[0] === '#') {
    if (c.length === 4) {
      r = parseInt(c[1]! + c[1]!, 16); g = parseInt(c[2]! + c[2]!, 16); b = parseInt(c[3]! + c[3]!, 16);
    } else {
      const n = parseInt(c.slice(1, 7), 16);
      r = n >> 16; g = (n >> 8) & 255; b = n & 255;
      if (c.length === 9) a = parseInt(c.slice(7, 9), 16) / 255;
    }
  } else {
    const m = c.match(/[\d.]+/g);
    if (m) { r = +m[0]!; g = +m[1]!; b = +m[2]!; if (m[3] !== undefined) a = +m[3]; }
  }
  v = ((Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;
  if (cache.size > 4096) cache.clear();
  cache.set(c, v);
  return v;
}

export function rgb(c: string): RGB {
  const v = parseColor(c);
  return [v & 255, (v >> 8) & 255, (v >> 16) & 255];
}

export function hexLerp(h1: string, h2: string, t: number): string {
  const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16);
  const r = Math.round(lerp(a >> 16, b >> 16, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}
