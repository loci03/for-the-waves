import { CY, FW, YL, type Pal } from '../core/palette';
import { bearingOf, clamp, wrapPi } from '../core/math';
import { sprIsle, sprLH } from '../art';
import type { Painter } from '../gfx/painter';
import type { Game } from '../sim/types';
import { GULLS } from './life/flocks';
import type { View } from './view';

/** Where the sun sets, and with it the moon opposite: compass bearings that never move. */
const SUN_AZ = 3.9;
/** Half the width of the sky, in radians, for the sun and for islands on the horizon. */
const SKY_HALF = 1.45, HORIZON_HALF = 1.3;

/** Column of the brighter of sun and moon, and how strongly it lights the water. */
export function orbs(v: View, pal: Pal): { x: number; glow: number } {
  const sun = wrapPi(SUN_AZ - v.head), moon = wrapPi(SUN_AZ + Math.PI - v.head);
  const sunGlow = Math.abs(sun) < SKY_HALF ? (1 - pal.night * 0.7) * (1 - Math.abs(sun) / SKY_HALF) : 0;
  const moonGlow = pal.night > 0.25 && Math.abs(moon) < SKY_HALF ? pal.night * (1 - Math.abs(moon) / SKY_HALF) : 0;
  return moonGlow > sunGlow ? { x: orbX(v, moon), glow: moonGlow } : { x: orbX(v, sun), glow: sunGlow };
}
const orbX = (v: View, off: number): number => Math.round(v.w / 2 + (off / SKY_HALF) * (v.w / 2 + 50));

/** `own` paints the title's sky, which has clouds and gulls in common with this one. */
export function drawSky(p: Painter, v: View, g: Game, pal: Pal, own?: () => void): void {
  if (own) { p.clip(0, 0, v.w, v.hor - 2); own(); clouds(p, v, g, pal); p.unclip(); gulls(p, v, g); return; }
  p.clip(0, 0, v.w, v.hor - 6);
  stars(p, v, g, pal);
  const sun = wrapPi(SUN_AZ - v.head), moon = wrapPi(SUN_AZ + Math.PI - v.head);
  if (pal.night < 0.95 && Math.abs(sun) <= SKY_HALF) drawSun(p, orbX(v, sun), v.hor - 26, pal.sun);
  if (pal.night > 0.25 && Math.abs(moon) <= SKY_HALF) drawMoon(p, orbX(v, moon), moonRow(v));
  clouds(p, v, g, pal);
  p.unclip();
  farIslands(p, v, g, pal);
  gulls(p, v, g);
}
function gulls(p: Painter, v: View, g: Game): void {
  for (const gull of g.gulls) {
    const x = v.sx(gull.wx, gull.wy);
    if (x < -8 || x > v.w + 8) continue;
    const f = GULLS.page(gull.t * (gull.spook > 0 ? 3.4 : 1.2), gull.dir - v.head);
    p.img(f, Math.round(x - f.w / 2), Math.round(v.hor * 0.3 + ((gull.t * 7) % (v.hor * 0.43))) - (f.h >> 1));
  }
}

function stars(p: Painter, v: View, g: Game, pal: Pal): void {
  if (pal.night <= 0.15) return;
  const n = Math.round((v.w * v.hor) / 950);
  for (let i = 0; i < n; i++) {
    if ((i + Math.floor(g.t * 2)) % 7 === 0) continue;
    p.rect((i * 47 + 13 + (i * i * 7) % 31) % v.w, (i * 29 + 7) % (v.hor - 30), 1, 1, i % 4 === 0 ? CY : FW, pal.night);
  }
}

/** A half disc on the horizon, sliced by the classic's stripes. */
function drawSun(p: Painter, x: number, y: number, col: string): void {
  const r = 22;
  for (let dy = -r; dy <= 0; dy++) {
    if (dy > -r * 0.55 && (dy + 100) % 5 < 2) continue;
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
    p.rect(x - half, y + dy, half * 2, 1, col);
  }
}
/**
 * Under the camera of a phone held upright the gauges start lower, and with them the horizon. The moon rides above
 * them there: pale words cannot be read in front of it.
 */
const moonRow = (v: View): number =>
  (v.hor > 90 && v.hor > v.h * 0.161 ? 21 : v.hor - 26 - Math.round(v.hor * 0.12));

function drawMoon(p: Painter, x: number, y: number): void {
  const r = 15;
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
    p.rect(x - half, y + dy, half * 2, 1, '#e8e2ff');
  }
  for (const [cx, cy, s] of [[-4, -5, 3], [3, 2, 2], [-1, 6, 2]] as const) p.rect(x + cx, y + cy, s, s, '#c2bce0');
}

const CLOUDS = [
  { speed: 2.2, from: 0, y: 0.28, bars: [[0, 0, 34, 3], [6, -3, 20, 3], [-6, 3, 22, 2]] },
  { speed: 1.3, from: 130, y: 0.48, bars: [[0, 0, 42, 3], [8, -3, 24, 3]] },
  { speed: 1.7, from: 330, y: 0.36, bars: [[0, 0, 28, 3], [5, -3, 14, 3], [-8, 3, 20, 2]] },
] as const;
function clouds(p: Painter, v: View, g: Game, pal: Pal): void {
  for (const c of v.w > 340 ? CLOUDS : CLOUDS.slice(0, 2)) {
    const x = Math.round(((g.t * c.speed + c.from) % (v.w + 110)) - 60), y = Math.round(v.hor * c.y);
    for (const [bx, by, w, h] of c.bars) p.rect(x + bx, y + by, w, h, pal.cloud, 0.7);
  }
}

/** The real islands, seen from afar in their true direction. */
function farIslands(p: Painter, v: View, g: Game, pal: Pal): void {
  for (const isle of g.bay.isles) {
    const dx = isle.wx - v.wx, dy = isle.wy - v.wy, d = Math.hypot(dx, dy);
    if (d < 450 || d > 3200) continue;
    const off = wrapPi(bearingOf(dx, dy) - v.head);
    if (Math.abs(off) > HORIZON_HALF) continue;
    const x = Math.round(v.w / 2 + (off / HORIZON_HALF) * (v.w / 2 + 34));
    const s = clamp(560 / d, 0.2, 0.95) * (isle.r / 70);
    p.alpha = clamp(1.35 - d / 2400, 0.25, 0.85);
    p.lit(sprIsle, Math.round(x - 23 * s), Math.round(v.hor - 16 * s - 2), Math.round(46 * s), Math.round(18 * s));
    if (isle.lighthouse) {
      p.img(sprLH, Math.round(x - 4 * s), Math.round(v.hor - 34 * s - 2), Math.round(9 * s), Math.round(20 * s));
      if (pal.night > 0.3 && Math.floor(g.t * 1.5 + 0.5) % 2 === 0) p.rect(x, Math.round(v.hor - 34 * s), 2, 2, YL);
    }
    p.alpha = 1;
  }
}
