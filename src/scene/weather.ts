import { CY, FW, MG, OR, YL, type Pal } from '../core/palette';
import { clamp, lerp } from '../core/math';
import type { Painter } from '../gfx/painter';
import type { Game } from '../sim/types';
import { text } from '../ui/text';
import type { View } from './view';

/* What lies between your eyes and the bay: the zone's weather, speed, flashes and a slimed head. */

/** The classic's counts were for a sea this size. Everything here is as dense on a bigger one. */
const SEA_AREA = 270 * 388, SKY_AND_SEA = 270 * 480;

export function overWeather(p: Painter, v: View, g: Game, _pal: Pal, calm: boolean): void {
  const mix = g.fx.weatherMix, t = calm ? 0 : g.t;
  switch (g.mode === 'title' ? null : g.fx.weather) {
    case 'fog': fog(p, v, t, mix); break;
    case 'ember': embers(p, v, t, mix); break;
    case 'glow': bloom(p, v, t, mix); break;
    case 'rain': rain(p, v, g.t, mix); if (!calm) bolt(p, v, g); break;
  }
  if (g.rider.boostT > 0 && g.rider.wipeT <= 0 && g.mode !== 'title') streaks(p, v, g, calm);
  flash(p, v, g, calm);
  if (g.rider.drowsy > 0) drowsy(p, v, g, calm);
  vignette(p, v);
}

/** A fixed scatter: the same number between 0 and 1 for the same `i`, every frame. */
function scatter(i: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
const wrap = (x: number, size: number): number => x - Math.floor(x / size) * size;

/* ---------- the zones ---------- */

/** Drifting banks that eat the horizon. */
function fog(p: Painter, v: View, t: number, mix: number): void {
  const sea = v.h - v.hor, n = Math.round((16 * v.w * sea) / SEA_AREA);
  for (let i = 0; i < n; i++) {
    const wide = 70 + scatter(i * 5) * 110, high = 3 + scatter(i * 5 + 1) * 5;
    const x = wrap(scatter(i * 5 + 2) * (v.w + 180) + t * (8 + (i % 16) * 3), v.w + 180) - 180;
    p.rect(Math.round(x), Math.round(v.hor + scatter(i * 5 + 3) * sea), Math.round(wide), Math.round(high),
      '#cfe0ea', (0.05 + scatter(i * 5 + 4) * 0.06) * mix);
  }
  p.rect(0, v.hor - 4, v.w, 26, '#8fa8bd', 0.16 * mix);
}

/** Sparks rising off the water of the volcanic harbour. */
function embers(p: Painter, v: View, t: number, mix: number): void {
  const sea = v.h - v.hor, n = Math.round((30 * v.w * sea) / SEA_AREA);
  p.rect(0, v.hor, v.w, sea, '#ff5a1e', 0.09 * mix);
  for (let i = 0; i < n; i++) {
    const x = scatter(i * 2) * v.w + Math.sin(t * 0.6 + i) * 14;
    const y = v.h - wrap(t * (16 + (i % 5) * 7) + scatter(i * 2 + 1) * sea, sea);
    p.rect(Math.round(x), Math.round(y), 1, 2, i % 3 ? OR : YL, (0.35 + Math.sin(t * 6 + i) * 0.3) * mix);
  }
}

/** Things that glow in the water of the neon night. */
function bloom(p: Painter, v: View, t: number, mix: number): void {
  const sea = v.h - v.hor, n = Math.round((26 * v.w * sea) / SEA_AREA);
  for (let i = 0; i < n; i++) {
    const x = scatter(i * 2) * v.w + Math.sin(t * 0.4 + i * 2) * 20;
    const y = v.hor + scatter(i * 2 + 1) * sea;
    p.rect(Math.round(x), Math.round(y), 2, 1, i % 4 ? CY : MG, (0.25 + Math.sin(t * 3 + i) * 0.25) * mix);
  }
}

function rain(p: Painter, v: View, t: number, mix: number): void {
  const n = Math.round((46 * v.w * v.h) / SKY_AND_SEA);
  for (let i = 0; i < n; i++) {
    const x = Math.round(wrap(scatter(i * 2) * v.w + t * 90, v.w)), y = Math.round(wrap(scatter(i * 2 + 1) * v.h + t * 620, v.h));
    p.rect(x, y, 1, 4, '#a8c4e0', 0.5 * mix);
    p.rect(x + 1, y + 2, 1, 3, '#a8c4e0', 0.5 * mix);
  }
}

const LIGHTNING = '#cfe4ff';
/** While the sky is lit up, a bolt stands on the horizon. Each strike has a place and a shape of its own. */
function bolt(p: Painter, v: View, g: Game): void {
  if (g.fx.flash < 0.1 || g.fx.flashCol !== LIGHTNING) return;
  const strike = Math.floor(g.boltT + g.t);
  let x = Math.round(lerp(0.12, 0.88, scatter(strike)) * v.w);
  const step = 5, foot = v.hor - 6;
  for (let y = 0, i = 0; y < foot; y += step, i++) {
    const to = x + Math.round((scatter(strike * 31 + i) - 0.5) * 13), high = Math.min(step, foot - y);
    p.line(x, y, to, y + high, FW);
    p.line(x + 1, y, to + 1, y + high, LIGHTNING);
    const fork = scatter(strike + i) < 0.5 ? -9 : 9;
    if (scatter(strike * 57 + i) < 0.25) p.line(to, y + high, to + fork, y + high + 11, LIGHTNING, 0.6);
    x = to;
  }
  for (let i = 0; i < 9; i++) {
    const wide = Math.round(3 + scatter(strike + i * 7) * 9);
    const jog = Math.round((scatter(strike + i * 3) - 0.5) * 8);
    p.rect(x - (wide >> 1) + jog, v.hor + 3 + i * i, wide, 1, LIGHTNING, 0.6 - i * 0.05);
  }
}

/* ---------- the ride ---------- */

/** On the turbo the water streaks past at the edges of the screen. */
function streaks(p: Painter, v: View, g: Game, calm: boolean): void {
  const sea = v.h - v.hor, band = Math.max(46, Math.round(v.w * 0.17)), n = Math.round((12 * sea * band) / (388 * 46));
  const alpha = 0.3 * clamp(g.rider.boostT / 0.3, 0, 1) * (calm ? 0.4 : 1);
  for (let i = 0; i < n; i++) {
    const inset = 6 + Math.floor(scatter(i) * band), x = i % 2 ? v.w - inset : inset;
    p.rect(x, Math.round(v.hor + wrap(g.t * (520 + (i % 12) * 31) + i * 91, sea)), 1, 6 + ((i * 5) % 10), FW, alpha);
  }
}

function flash(p: Painter, v: View, g: Game, calm: boolean): void {
  // the results come up over a settled sea
  if (g.fx.flash <= 0 || (g.mode === 'over' && g.over.t > 0.6)) return;
  p.rect(0, 0, v.w, v.h, g.fx.flashCol, Math.min(g.fx.flash, calm ? 0.12 : 0.5));
}

/** Pink slime: a green haze with slow bars swimming down through it, until your head clears. */
function drowsy(p: Painter, v: View, g: Game, calm: boolean): void {
  const q = clamp(g.rider.drowsy / 8, 0, 1), n = Math.max(3, Math.round((v.h + 60) / 108)), t = calm ? 0 : g.t;
  p.rect(0, 0, v.w, v.h, '#5ad17a', 0.16 * q);
  for (let i = 0; i < n; i++) {
    const y = wrap(t * 26 + (i * (v.h + 60)) / n, v.h + 60) - 30 + Math.sin(t * 1.4 + i) * 6;
    p.rect(0, Math.round(y), v.w, 2, '#9fe8b4', 0.22 * q);
  }
  if (calm || Math.floor(g.t * 2) % 2 === 0) {
    text(p, 'DROWSY  ' + Math.ceil(g.rider.drowsy) + 'S', v.px, v.hor + 26, { col: '#9fe8b4', align: 'c', out: '#05070c' });
  }
}

const EDGE = 'rgba(4,11,26,0.5)';
function vignette(p: Painter, v: View): void {
  p.rect(0, 0, v.w, 2, EDGE);
  p.rect(0, v.h - 2, v.w, 2, EDGE);
  p.rect(0, 2, 2, v.h - 4, EDGE);
  p.rect(v.w - 2, 2, 2, v.h - 4, EDGE);
}
