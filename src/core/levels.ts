import { clamp } from './math';

export type Weather = null | 'fog' | 'rain' | 'glow' | 'ember';
export interface Zone { name: string; tint: string | null; amt: number; fx: Weather }

/** Seven zones of three acts. The zone sets the look and weather, the act turns the screws. */
export const ZONES: readonly Zone[] = [
  { name: 'SUNSET BAY', tint: null, amt: 0, fx: null },
  { name: 'CORAL SHALLOWS', tint: '#0e6a7a', amt: 0.3, fx: null },
  { name: 'MANGROVE DELTA', tint: '#0e5a46', amt: 0.36, fx: 'fog' },
  { name: 'STORM FRONT', tint: '#2a3550', amt: 0.46, fx: 'rain' },
  { name: 'NEON NIGHT', tint: '#1a0a3a', amt: 0.44, fx: 'glow' },
  { name: 'ASH HARBOR', tint: '#3a1408', amt: 0.48, fx: 'ember' },
  { name: 'THE ABYSS', tint: '#05060f', amt: 0.64, fx: 'fog' },
];
export const ACT_NAMES = ['I', 'II', 'III'] as const;
export const MAX_LEVEL = 21;

export interface Level {
  idx: number; zone: number; act: number; name: string; actName: string;
  tint: string | null; amt: number; fx: Weather;
  /** One track per level. */
  music: number;
  /** Rings to feed the meter in one cycle: 50 at the start, 170 at the end. */
  quota: number;
  /** Seconds on the feeding clock. */
  cycle: number;
  /** Extra rings strewn around the bay as the quota climbs. */
  bloom: number;
  gators: number; barras: number; raiderGap: number;
  sharkClose: number; sharkCharge: number; pounce: number;
  tempo: number;
}

const cache: Level[] = [];
export function level(idx: number): Level {
  idx = clamp(Math.floor(idx || 0), 0, MAX_LEVEL - 1);
  return (cache[idx] ??= build(idx));
}

function build(idx: number): Level {
  const zone = Math.min(ZONES.length - 1, Math.floor(idx / 3));
  const act = idx % 3;
  const t = idx / (MAX_LEVEL - 1);
  const Z = ZONES[zone]!;
  return {
    idx, zone, act, name: Z.name, actName: ACT_NAMES[act]!,
    tint: Z.tint, amt: Z.amt + act * 0.03, fx: Z.fx, music: idx,
    quota: Math.round(50 + idx * 6),
    cycle: 120,
    bloom: 60 + Math.round(idx * 29),
    gators: 3 + Math.round(t * 14),
    barras: 4 + Math.round(t * 10),
    raiderGap: 40 - t * 22,
    sharkClose: 30 + t * 26,
    // 3.2 -> 2.0: the shark stalks between strikes instead of charging almost nonstop
    sharkCharge: 3.2 - t * 1.2,
    pounce: 0.65 + t * 0.3,
    tempo: 1 + act * 0.045 + t * 0.05,
  };
}
