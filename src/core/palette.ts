import { clamp, lerp } from './math';
import { hexLerp } from './color';

/** The game's named colours. */
export const CY = '#00F5FF', MG = '#FF0080', YL = '#FFE600', OR = '#FF6B00',
  FW = '#E8F4FF', AB = '#040B1A', OD = '#0A2040', GM = '#1A1D25', AG = '#00FF85',
  /** Baby blue: only ever used for guidance (the flag arrow). */
  BB = '#89CFF0',
  INK = '#05070c';

interface Phase { skyT: string; skyM: string; hor: string; wF: string; wN: string; gl: string; sun: string; t: number }
export const PHASES: readonly Phase[] = [
  { skyT: '#2b1a5e', skyM: '#c33764', hor: '#ff9a3d', wF: '#0d3a5c', wN: '#0A2040', gl: '#ffd9a0', sun: '#ffcf5a', t: 0 },
  { skyT: '#1d1145', skyM: '#a1265c', hor: '#ff6b3d', wF: '#0b2f52', wN: '#081a36', gl: '#ff9a6b', sun: '#ff9a3d', t: 75 },
  { skyT: '#120a33', skyM: '#5c1b5e', hor: '#e0347a', wF: '#082343', wN: '#06152b', gl: '#ff5fa0', sun: '#ff5f7a', t: 150 },
  { skyT: '#070520', skyM: '#231150', hor: '#7a2a9c', wF: '#061a33', wN: '#040B1A', gl: '#5adfff', sun: '#e8e2ff', t: 225 },
  { skyT: '#03030f', skyM: '#0d0a2e', hor: '#2a1a6e', wF: '#04122a', wN: '#02060f', gl: '#00F5FF', sun: '#e8f4ff', t: 300 },
];
export const SKY_BANDS = 7, WATER_BANDS = 8;

/** Sunlight through the top of a wave. */
const SURF = '#1f9fd0';

export interface Tint { col: string | null; amt: number }
/** Everything the sky and water need for one moment of the day in one zone. */
export interface Pal {
  skyT: string; skyM: string; hor: string; wF: string; wN: string; gl: string; sun: string;
  night: number;
  sky: string[]; water: string[];
  horHi: string; seam1: string; seam2: string; cloud: string;
  /** The lit side of a wave, the dark under it, and the sky lying on the water far out. */
  lit: string; trough: string; sheen: string;
}

/** Full day cycle: sunset to night and slowly back over ten minutes, washed with the zone's tint. */
export function buildPal(rt: number, from: Tint, to: Tint, tp: number): Pal {
  const cyc = rt % 600;
  const p = cyc <= 300 ? cyc : 600 - cyc;
  let i = 0;
  while (i < PHASES.length - 2 && p > PHASES[i + 1]!.t) i++;
  const a = PHASES[i]!, b = PHASES[Math.min(i + 1, PHASES.length - 1)]!;
  const t = clamp((p - a.t) / Math.max(1, b.t - a.t), 0, 1);
  const mix = (k: 'skyT' | 'skyM' | 'hor' | 'wF' | 'wN' | 'gl' | 'sun'): string => hexLerp(a[k], b[k], t);
  const o = {
    skyT: mix('skyT'), skyM: mix('skyM'), hor: mix('hor'), wF: mix('wF'), wN: mix('wN'), gl: mix('gl'), sun: mix('sun'),
    night: clamp((p - 200) / 100, 0, 1),
  } as Pal;
  const tCol = from.col && to.col ? hexLerp(from.col, to.col, tp) : to.col || from.col;
  const tAmt = lerp(from.amt, to.amt, tp);
  if (tCol && tAmt > 0) {
    for (const k of ['skyT', 'skyM', 'hor', 'wF', 'wN', 'gl'] as const) o[k] = hexLerp(o[k], tCol, tAmt);
  }
  o.sky = []; o.water = [];
  for (let n = 0; n < SKY_BANDS; n++) { const q = n / (SKY_BANDS - 1); o.sky.push(hexLerp(o.skyT, o.skyM, q * q)); }
  for (let n = 0; n < WATER_BANDS; n++) o.water.push(hexLerp(o.wF, o.wN, n / (WATER_BANDS - 1)));
  o.horHi = hexLerp(o.hor, o.skyM, 0.45);
  o.seam1 = hexLerp(o.hor, o.wF, 0.5);
  o.seam2 = hexLerp(o.gl, o.wF, 0.3);
  o.cloud = hexLerp(o.hor, FW, 0.25);
  o.lit = hexLerp(o.wF, tCol && tAmt > 0 ? hexLerp(SURF, tCol, tAmt) : SURF, lerp(0.62, 0.4, o.night));
  o.trough = hexLerp(o.wN, INK, 0.55);
  o.sheen = hexLerp(o.hor, o.skyM, 0.75);
  return o;
}
