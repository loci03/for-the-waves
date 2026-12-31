import { CY, FW, INK, MG, OR, YL, type Pal } from '../core/palette';
import { hexLerp } from '../core/color';
import { TAU, clamp, easeOutBack, wrapPi } from '../core/math';
import { cutLogo, sprIsle, sprLH, type Logo } from '../art';
import type { Painter } from '../gfx/painter';
import { FROM, TO } from '../sim/show';
import type { Game, Show } from '../sim/types';
import { SUN_UP, type Stage } from '../ui/stage';
import { text } from '../ui/text';
import { animal, bow } from './shark/body';
import { bigFin, churn, circleOf, front, rear, settle, shadow, trail } from './shark/common';
import type { View } from './view';

/* The title: a huge sun going down behind the name of the game, and the ride going on in front of it (sim/show.ts). */

/** What the name is doing: `calm` for people who asked for less movement, `leaving` runs from 0 to 1 once a run was asked for. */
export interface Mood { calm: boolean; leaving: number }

/** Behind the title the day goes back and forth between the sunset and the last of the light. */
export const titleHour = (t: number): number => 4 + 52 * (1 - Math.cos(t * 0.045));

/* ---------- the sky ---------- */

export function drawTitleSky(p: Painter, v: View, g: Game, pal: Pal, st: Stage, calm: boolean): void {
  stars(p, v, g.t, st);
  sun(p, v, calm ? 0 : g.t, pal, st);
  skyline(p, v, g, pal, st);
}
function stars(p: Painter, v: View, t: number, st: Stage): void {
  const deep = st.hor * 0.62, n = Math.round((v.w * deep) / 620);
  for (let i = 0; i < n; i++) {
    const x = (i * 83 + ((i * i * 7) % 61)) % v.w, y = (i * 37 + ((i * i * 3) % 23)) % deep, a = 0.95 * (1 - y / deep);
    const on = Math.sin(t * (1.4 + (i % 5) * 0.5) + i * 2.1);
    p.rect(x, Math.round(y), 1, 1, i % 4 ? FW : CY, a * (0.55 + 0.45 * on));
    if (i % 9 === 0 && on > 0.75) { p.rect(x - 1, Math.round(y), 3, 1, FW, a * 0.7); p.rect(x, Math.round(y) - 1, 1, 3, FW, a * 0.7); }
  }
}
const SUN = ['#fff7b0', '#ffe94d', '#ffd23a', '#ffb03a', '#ff8a3f', '#ff5f56', '#ff3a78', '#f0218a'];
/** Cut into slices that sink towards the sea and get thicker on the way. */
function sun(p: Painter, v: View, t: number, pal: Pal, st: Stage): void {
  const r = st.sunR, x = st.cx, foot = st.hor - 3, low = clamp((titleHour(t) - 40) / 90, 0, 1) * 0.35;
  const mid = foot - Math.round(r * (SUN_UP - 1));
  for (const [k, a] of [[1.34, 0.1], [1.16, 0.14]] as const) {
    const R = Math.round(r * k);
    for (let dy = -R; mid + dy < foot; dy++) {
      const half = Math.floor(Math.sqrt(R * R - dy * dy) || 0);
      if (mid + dy >= 0 && half) p.rect(x - half, mid + dy, half * 2, 1, OR, a);
    }
  }
  const step = Math.max(7, Math.round(r * 0.15)), slide = (t * 3) % step;
  for (let dy = -r; mid + dy < foot; dy++) {
    const y = mid + dy, half = Math.floor(Math.sqrt(r * r - dy * dy) || 0), k = (dy + r) / (r * SUN_UP);
    if (y < 0 || !half) continue;
    if (k > 0.42 && (((dy + r - slide) % step) + step) % step < step * 0.72 * ((k - 0.42) / 0.58)) continue;
    p.rect(x - half, y, half * 2, 1, hexLerp(SUN[Math.min(SUN.length - 1, Math.floor(k * SUN.length))]!, pal.skyM, low));
  }
}
/** Islands standing dark against the light. They turn past as he rides his bends. */
const ISLES = [[0.06, 1.5, false], [0.2, 0.8, false], [0.42, 1, true], [0.6, 0.7, false], [0.79, 1.25, false], [0.95, 0.9, false]] as const;
function skyline(p: Painter, v: View, g: Game, pal: Pal, st: Stage): void {
  const span = v.w * 1.5 + 200, far = hexLerp(pal.skyM, INK, 0.55);
  for (const [at, size, lamp] of ISLES) {
    const x = Math.round((((at * span - wrapPi(g.rider.h) * 90) % span) + span) % span) - 90, w = Math.round(46 * size * 1.4), h = Math.round(18 * size * 1.4);
    if (x > v.w) continue;
    p.sil(sprIsle, x, st.hor - h - 1, w, h, far);
    if (!lamp) continue;
    p.sil(sprLH, x + (w >> 1) - 5, st.hor - h - 22, 11, 26, far);
    if (Math.sin(g.t * 2.4) > 0.2) p.rect(x + (w >> 1) - 1, st.hor - h - 19, 3, 2, YL);
  }
}

/* ---------- the name ---------- */

const COL = 2;
/** How far each column of it has been carried up or down by the swell. It rolls in from the left like a wave, and out again. */
function ride(L: Logo, x: number, t: number, high: number, m: Mood): number {
  const k = x / L.w, still = m.calm ? 0.35 : 1;
  const q = clamp((t - 0.08 - k * 0.42) / 0.42, 0, 1), out = clamp(m.leaving * 2.6 - (1 - k) * 0.7, 0, 1);
  return Math.round(Math.sin(x * 0.034 - t * 2.3) * 2.4 * still + Math.sin(x * 0.013 + t * 1.2) * 1.4 * still)
    - Math.round((1 - easeOutBack(q)) * high) - Math.round(out * out * high * 1.2);
}
export function drawLogo(p: Painter, g: Game, st: Stage, m: Mood): void {
  const L = cutLogo(st.logoW), t = g.t, x0 = st.cx - (L.w >> 1), y0 = st.logoY, high = y0 + L.h + 12;
  for (let x = 0; x < L.w; x += COL) {
    const w = Math.min(COL, L.w - x), y = y0 + ride(L, x, t, high, m), slosh = m.calm ? 0.4 : 1;
    if (y + L.h < 0) continue;
    // the sea inside the letters
    const line = L.line + Math.round((Math.sin(x * 0.06 + t * 3.1) * 3 + Math.sin(x * 0.15 - t * 2.2) * 1.5) * slosh);
    p.part(L.back, x, 0, w, L.h, x0 + x, y);
    p.part(L.dry, x, 0, w, line, x0 + x, y);
    p.part(L.wet, x, line, w, L.h - line, x0 + x, y + line);
    p.part(L.lit, x, line, w, 1, x0 + x, y + line, w, 1, 0.9);
    // and foam where it stands in the real one
    const base = L.base[x]!;
    if (base > 0 && (x >> 1) % 3 !== Math.floor(t * 6) % 3) {
      p.rect(x0 + x, y + base + ((x >> 1) + Math.floor(t * 5)) % 2, w + 1, 1, FW, 0.85);
      if (x % 8 === 0) p.rect(x0 + x - 1, y + base + 2, 4, 1, CY, 0.5);
    }
  }
  glint(p, L, x0, y0, t, high, m);
  const up = clamp((t - 0.95) / 0.2, 0, 1) * (1 - clamp(m.leaving * 5, 0, 1));
  if (up) text(p, 'OPEN WATER', st.cx, y0 + L.h + 3, { sc: st.sub, align: 'c', out: MG, wave: m.calm ? 0 : 1, t: t * 0.6, alpha: up });
}
/** A light that runs over it now and then. */
function glint(p: Painter, L: Logo, x0: number, y0: number, t: number, high: number, m: Mood): void {
  const at = ((t - 1.1) % 4.4) / 0.75, ROW = 3;
  if (t < 1.1 || at > 1 || m.leaving) return;
  for (let y = 0; y < L.h; y += ROW) for (const [off, w, a] of [[0, 14, 0.75], [19, 4, 0.6]] as const) {
    const x = Math.round(at * (L.w + 110) - 60 - off + (L.h - y) * 0.45), from = Math.max(0, x), to = Math.min(L.w, x + w);
    if (to > from) p.part(L.lit, from, y, to - from, Math.min(ROW, L.h - y), x0 + from, y0 + y + ride(L, from, t, high, m), to - from, Math.min(ROW, L.h - y), a);
  }
}

/* ---------- on the water ---------- */

export function underTitle(p: Painter, v: View, g: Game, pal: Pal, st: Stage, m: Mood): void {
  sunRoad(p, v, g, pal, st);
  if (g.t > 0.7 && m.leaving < 0.2) mirror(p, g, st);
  if (g.show.swell) swell(p, v, g, g.show.swell);
  const H = g.show.hunter;
  if (!H) return;
  const x = Math.round(v.sx(H.wx, H.wy)), y = Math.round(v.sy(H.wx, H.wy));
  if (H.leap) shadow(p, x, y + 4, Math.round(12 + 8 * (1 - arc(H.leap))), 6, 0.42);
  else { shadow(p, x, y + 6, 16, 5, 0.35 * H.up); trail(p, x, y + 10, 8, 0.5 * H.up); churn(p, g, x, y + 12, 0, -6, 7, 0.4 * H.up); }
}
/** Bars of the sun lying on the sea. */
function sunRoad(p: Painter, v: View, g: Game, pal: Pal, st: Stage): void {
  const deep = Math.round((v.h - st.hor) * 0.62);
  for (let i = 2; i < deep; i += 3) {
    const k = i / deep, half = Math.round(st.sunR * (0.95 - k * 0.55) * (0.78 + 0.22 * Math.sin(i * 1.7 + g.t * 2.6)));
    const off = Math.round(Math.sin(i * 0.6 + g.t * 1.9) * (2 + k * 9));
    // broken in two places, never the same ones
    const cut = Math.round(Math.sin(i * 2.9 + g.t * 1.3) * half * 0.6), a = 0.62 * (1 - k) ** 1.3, col = k < 0.3 ? '#ff7a4a' : k < 0.65 ? '#ff5a78' : pal.gl;
    p.rect(st.cx - half + off, st.hor + i, Math.max(0, half + cut - 3), 1, col, a);
    p.rect(st.cx + cut + off + 4, st.hor + i, Math.max(0, half - cut - 4), 1, col, a);
  }
}
/** The name upside down in the water, broken up by it. */
function mirror(p: Painter, g: Game, st: Stage): void {
  const L = cutLogo(st.logoW), x0 = st.cx - (L.w >> 1), y0 = st.logoY + L.foot + 9, n = Math.round(L.h * 0.4);
  for (let i = 0; i < n; i++) {
    if (i % 4 === 3) continue;
    const row = Math.round(L.foot - i * 1.9), a = 0.5 * (1 - i / n);
    if (row < 0) break;
    const x = x0 + Math.round(Math.sin(i * 0.55 + g.t * 3.2) * (1 + i * 0.09));
    p.part(row < L.line ? L.dry : L.wet, 0, row, L.w, 1, x, y0 + i, L.w, 1, a);
  }
}
/** A wave rolling in, with foam along its crest. */
function swell(p: Painter, v: View, g: Game, S: NonNullable<Show['swell']>): void {
  const x = Math.round(v.sx(S.wx, S.wy)), y = v.sy(S.wx, S.wy), up = clamp(S.t / 0.5, 0, 1), HALF = 78;
  for (let dx = -HALF; dx < HALF; dx += 2) {
    const k = 1 - (dx / HALF) ** 2, h = Math.round(k * 15 * up), foot = Math.round(y + dx * dx * 0.0042 + Math.sin(dx * 0.09 + g.t * 3));
    if (h < 1 || foot - h < v.hor) continue;
    p.rect(x + dx, foot, 2, 3, '#04101f', 0.4);
    p.rect(x + dx, foot - h, 2, h, '#0d5fa6', 0.95);
    p.rect(x + dx, foot - h, 2, Math.ceil(h * 0.45), '#1fa3dc', 0.95);
    p.rect(x + dx, foot - h + Math.ceil(h * 0.2), 2, 1, '#8ff6ff', 0.8);
    p.rect(x + dx, foot - h - 1 - ((dx + Math.floor(g.t * 14) * 2) % 6 === 0 ? 2 : 0), 2, 3, FW);
    if (dx % 6 === 0) p.rect(x + dx, foot - Math.round(h * 0.4) + ((dx >> 1) % 3), 3, 1, FW, 0.5);
  }
}

/* ---------- the shark ---------- */

const arc = (p: number): number => Math.sin(Math.PI * p);
export function queueTitle(v: View, g: Game): void {
  if (g.show.hunter) front(v, hunter, g.show.hunter);
}
function hunter(p: Painter, v: View, g: Game, H: NonNullable<Show['hunter']>): void {
  const x = Math.round(v.sx(H.wx, H.wy)), y = Math.round(v.sy(H.wx, H.wy));
  if (!H.leap) {
    p.alpha = H.up;
    bigFin(p, g, g.show, x, y + Math.round(Math.sin(g.t * 6) * 1.5), bow(Math.atan2(TO.back - FROM.back, TO.right - FROM.right)));
    p.alpha = 1;
    return;
  }
  const lift = arc(H.leap) * 46, line = Math.atan2(TO.back - FROM.back, TO.right - FROM.right);
  rear(p, v, y);
  circleOf(p, x, y + 3, 16 + H.leap * 14, 0.5, 12, 2, 1, FW, 0.6 * (1 - H.leap));
  animal(p, g, g.show, g.t, x, y - lift, {
    k: 1.1, sway: g.t * 7, gape: clamp(arc(H.leap) * 1.5, 0.2, 1), tilt: 0.95,
    turn: { spin: bow(line), pitch: -0.55 + H.leap * 1.2, roll: (Math.cos(line) < 0 ? 1 : -1) * 0.95 },
  });
  // water still running off it
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, q = (g.t * 3 + i * 0.37) % 1;
    p.rect(Math.round(x + Math.cos(a) * 30), Math.round(y - lift + 8 + q * lift), 1, 3, i % 3 ? FW : CY, 0.7 * (1 - q));
  }
  settle(p, v);
}
