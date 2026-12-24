import { CY, FW, INK, MG } from '../core/palette';
import { hexLerp } from '../core/color';
import { Px } from '../gfx/px';

/*
 * The name of the game, cut to measure for every screen so that its pixels are the game's own. WAVES leans into the wind
 * and is highest at its ends; FOR THE sits in the dip between them.
 */

type Spot = readonly [x: number, y: number];
interface Letter { wide: number; shape: readonly Spot[]; hole?: readonly Spot[] }
/** Letters in a box of 1 by 1, `wide` times as wide as WAVES' own A. */
const CUT: Readonly<Record<string, Letter>> = {
  W: { wide: 1.34, shape: [[0, 0], [0.235, 0], [0.325, 0.6], [0.415, 0.16], [0.585, 0.16], [0.675, 0.6], [0.765, 0], [1, 0], [0.83, 1], [0.59, 1], [0.5, 0.58], [0.41, 1], [0.17, 1]] },
  A: { wide: 1.06, shape: [[0.31, 0], [0.69, 0], [1, 1], [0.72, 1], [0.665, 0.81], [0.335, 0.81], [0.28, 1], [0, 1]], hole: [[0.5, 0.26], [0.395, 0.61], [0.605, 0.61]] },
  V: { wide: 1.06, shape: [[0, 0], [0.285, 0], [0.5, 0.67], [0.715, 0], [1, 0], [0.68, 1], [0.32, 1]] },
  E: { wide: 0.84, shape: [[0, 0], [1, 0], [1, 0.23], [0.34, 0.23], [0.34, 0.385], [0.9, 0.385], [0.9, 0.6], [0.34, 0.6], [0.34, 0.77], [1, 0.77], [1, 1], [0, 1]] },
  S: { wide: 0.9, shape: [[0.17, 0], [1, 0], [1, 0.235], [0.33, 0.235], [0.33, 0.38], [0.84, 0.38], [1, 0.5], [1, 0.85], [0.83, 1], [0, 1], [0, 0.765], [0.67, 0.765], [0.67, 0.61], [0.16, 0.61], [0, 0.49], [0, 0.15]] },
  F: { wide: 0.84, shape: [[0, 0], [1, 0], [1, 0.24], [0.35, 0.24], [0.35, 0.42], [0.9, 0.42], [0.9, 0.65], [0.35, 0.65], [0.35, 1], [0, 1]] },
  O: { wide: 1, shape: [[0.18, 0], [0.82, 0], [1, 0.16], [1, 0.84], [0.82, 1], [0.18, 1], [0, 0.84], [0, 0.16]], hole: [[0.32, 0.25], [0.68, 0.25], [0.68, 0.75], [0.32, 0.75]] },
  R: { wide: 1, shape: [[0, 0], [0.82, 0], [1, 0.16], [1, 0.5], [0.8, 0.64], [1, 1], [0.66, 1], [0.48, 0.68], [0.32, 0.68], [0.32, 1], [0, 1]], hole: [[0.32, 0.24], [0.68, 0.24], [0.68, 0.45], [0.32, 0.45]] },
  T: { wide: 0.92, shape: [[0, 0], [1, 0], [1, 0.25], [0.67, 0.25], [0.67, 1], [0.33, 1], [0.33, 0.25], [0, 0.25]] },
  H: { wide: 1, shape: [[0, 0], [0.33, 0], [0.33, 0.37], [0.67, 0.37], [0.67, 0], [1, 0], [1, 1], [0.67, 1], [0.67, 0.63], [0.33, 0.63], [0.33, 1], [0, 1]] },
};
const inside = (poly: readonly Spot[], x: number, y: number): boolean => {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
};

/** Where a word goes: its box, how far each letter leans, and how far the top edge sinks in the middle. */
interface Line { word: string; x: number; y: number; w: number; h: number; lean: number; dip: number; gap: number }
/** How far down its letter each pixel is, 0 to 1, or -1 where there is none. */
function write(out: Float32Array, W: number, H: number, ln: Line): void {
  const list = [...ln.word].map((c) => (c === ' ' ? null : CUT[c]!));
  const units = list.reduce((s, l) => s + (l ? l.wide : 0.45) + ln.gap, -ln.gap), slack = ln.lean * ln.h, unit = (ln.w - slack) / units;
  for (let py = Math.floor(ln.y); py < ln.y + ln.h; py++) for (let px = Math.floor(ln.x); px < ln.x + ln.w; px++) {
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    const up = 1 - (py + 0.5 - ln.y) / ln.h, u = (px + 0.5 - ln.x) / ln.w, top = ln.dip * Math.sin(Math.PI * u);
    const v = (1 - up - top) / (1 - top);
    if (v < 0 || v > 1) continue;
    let x = (px + 0.5 - ln.x - up * slack) / unit;
    for (const l of list) {
      const wide = l ? l.wide : 0.45;
      if (l && x >= 0 && x <= wide && inside(l.shape, x / wide, v) && !(l.hole && inside(l.hole, x / wide, v))) { out[py * W + px] = v; break; }
      x -= wide + ln.gap;
    }
  }
}

export interface Logo {
  w: number; h: number;
  /** Everything behind the faces: outline and the block they stand out from. */
  back: Px;
  /** The faces above the water in them, below it, and with a light on them. */
  dry: Px; wet: Px; lit: Px;
  /** Row of the calm waterline inside WAVES, and the row its letters stand on. */
  line: number; foot: number;
  /** The lowest row of its outline in every column of WAVES, or 0. */
  base: Int16Array;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
/** A colour from a ladder of them, checkered into the next. */
const rung = (steps: readonly string[], k: number, x: number, y: number): string => {
  const at = k * (steps.length - 1) + (BAYER[(y & 3) * 4 + (x & 3)]! / 16 - 0.47) * 0.8;
  return steps[Math.max(0, Math.min(steps.length - 1, Math.round(at)))]!;
};
const DRY = ['#ffffff', '#ffffff', '#d9fbff', '#8ff6ff', CY, '#00cdf0'], WET = ['#0fb6e6', '#0a8fd6', '#0b63bd', '#103f98', '#1a2676'];
const SMALL = ['#fffbd6', '#ffe600', '#ffc21a', '#ff9326'];

let last: Logo | null = null;
/** The logo `w` pixels wide. */
export function cutLogo(w: number): Logo {
  if (last?.w === w) return last;
  const thick = Math.max(4, Math.round(w * 0.032)), rim = w > 330 ? 3 : 2, side = rim + 1, big = Math.round(w * 0.285);
  const small = Math.round(w * 0.088), head = Math.round(small * 0.7) + rim, h = head + big + thick + rim * 2 + 1;
  const size = w * h, waves = new Float32Array(size).fill(-1), the = new Float32Array(size).fill(-1);
  const inner = w - side * 2 - Math.round(thick * 0.5);
  write(waves, w, h, { word: 'WAVES', x: side, y: head, w: inner, h: big, lean: 0.2, dip: 0.22, gap: 0.095 });
  const wide = Math.round(w * 0.43);
  write(the, w, h, { word: 'FOR THE', x: Math.round(side + inner / 2 - wide / 2 + w * 0.008), y: rim + 1, w: wide, h: small, lean: 0.2, dip: 0, gap: 0.17 });

  const has = (m: Float32Array, x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x]! >= 0;
  const back = new Px(w, h), dry = new Px(w, h), wet = new Px(w, h), lit = new Px(w, h);
  // the block runs down and a little to the right, darker as it goes
  const deep = (m: Float32Array, x: number, y: number, n: number): number => {
    for (let i = 1; i <= n; i++) if (has(m, x - (i >> 1), y - i)) return i;
    return 0;
  };
  const solid = new Uint8Array(size), short = Math.max(2, thick >> 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, a = deep(waves, x, y, thick), b = deep(the, x, y, short);
    if (has(the, x, y) || has(waves, x, y)) solid[i] = 1;
    if (a) { solid[i] = 1; back.fill(x, y, 1, 1, hexLerp(MG, '#4a0a55', Math.max(0, (a - 1) / (thick - 1)))); }
    if (b && !has(waves, x, y)) { solid[i] = 1; back.fill(x, y, 1, 1, b === 1 ? '#c2410c' : '#7a1f2b'); }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (solid[y * w + x]) continue;
    let near = false;
    for (let b = -rim; b <= rim && !near; b++) for (let a = -rim; a <= rim && !near; a++) {
      near = a * a + b * b <= rim * rim + 1 && x + a >= 0 && x + a < w && y + b >= 0 && y + b < h && solid[(y + b) * w + x + a] === 1;
    }
    if (near) back.fill(x, y, 1, 1, INK);
  }
  // a dark seam all round each face, so that it stands off its block
  const line = head + Math.round(big * 0.6);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = waves[y * w + x]!, q = the[y * w + x]!;
    if (v >= 0) {
      const top = !has(waves, x, y - 1) || !has(waves, x - 1, y), low = !has(waves, x, y + 1) || !has(waves, x + 1, y);
      dry.fill(x, y, 1, 1, top ? '#ffffff' : low ? '#0096c8' : rung(DRY, v / 0.75, x, y));
      wet.fill(x, y, 1, 1, top ? '#4fe3ff' : low ? '#0a1f5e' : rung(WET, (v - 0.4) / 0.6, x, y));
      lit.fill(x, y, 1, 1, '#ffffff');
    } else if (q >= 0) {
      const top = !has(the, x, y - 1), c = top ? '#ffffff' : rung(SMALL, q, x, y);
      dry.fill(x, y, 1, 1, c); wet.fill(x, y, 1, 1, c); lit.fill(x, y, 1, 1, FW);
    }
  }
  const base = new Int16Array(w);
  for (let x = 0; x < w; x++) for (let y = h - 1; y > head + big && !base[x]; y--) if (back.get(x, y)) base[x] = y;
  return (last = { w, h, back, dry, wet, lit, line, foot: head + big, base });
}
