import { CY, FW, INK } from '../core/palette';
import { TAU, clamp } from '../core/math';
import type { Painter } from '../gfx/painter';
import type { Game, Plume, Pop, Shockwave } from '../sim/types';
import { text, textW } from '../ui/text';
import { rung } from './foam';
import type { View } from './view';

/* ---------- flat on the water ---------- */

export function underFx(p: Painter, v: View, g: Game): void {
  drawWake(p, v, g);
  for (const s of g.fx.shocks) drawShock(p, v, s);
}

/** It curves with your own line and opens as it fades: the faster you go, the wider. */
function drawWake(p: Painter, v: View, g: Game): void {
  const wake = g.fx.wake, splay = 0.75 + Math.min(0.5, g.rider.spd / 500), n = wake.length;
  for (let i = 0; i < n; i++) {
    const w = wake[i]!, age = 1 - w.a;
    // the game forgets the far end of it all at once
    if (w.a > 0) rung(p, v, w.wx, w.wy, w.rx, w.ry, (4 + age * 26) * splay, Math.min(1.12 - age * 1.7, (i + 1) / 14, 1), w.turn);
  }
}

/** A broken ring running out over the water. */
function drawShock(p: Painter, v: View, s: Shockwave): void {
  if (!v.sees(s.wx, s.wy, s.r + 4)) return;
  const x = v.sx(s.wx, s.wy), y = v.sy(s.wx, s.wy);
  const alpha = clamp(1 - s.t / s.life, 0, 1) * 0.75, n = Math.max(12, Math.round(s.r * 0.9)), beat = Math.floor(s.t * 30);
  for (let i = 0; i < n; i++) {
    if ((i + beat) % 3 === 0) continue;
    const a = (i / n) * TAU;
    p.rect(Math.round(x + Math.cos(a) * s.r), Math.round(y + Math.sin(a) * s.r * 0.6), 2, 1, s.col, alpha);
  }
}

/* ---------- in the air ---------- */

export function overFx(p: Painter, v: View, g: Game): void {
  for (const pl of g.fx.plumes) if (v.sees(pl.wx, pl.wy, 60)) drawPlume(p, v, pl);
  drawParts(p, v, g);
  if (g.mode !== 'title') drawPops(p, v, g.fx.pops);
}

function drawParts(p: Painter, v: View, g: Game): void {
  const parts = g.fx.parts, { w, h, hor } = v;
  for (let i = 0; i < parts.length; i++) {
    const o = parts[i]!, y = v.sy(o.wx, o.wy);
    if (y < hor || y - o.z > h) continue;
    const x = v.sx(o.wx, o.wy);
    if (x < -2 || x > w) continue;
    p.rect(Math.round(x), Math.round(y - o.z), o.sz, o.sz, o.col, o.life * 2.5);
  }
}

/** A column of water with a jagged crest, and two jets fanning out from its foot. */
function drawPlume(p: Painter, v: View, pl: Plume): void {
  const q = pl.t / pl.life, x = v.sx(pl.wx, pl.wy), y = v.sy(pl.wx, pl.wy);
  const high = pl.size * 1.6 * Math.sin(Math.min(1, q * 1.35) * Math.PI * 0.72), alpha = clamp(1 - q * 1.05, 0, 1);
  const foot = Math.max(2, Math.round(pl.size * 0.3 * (1 - q * 0.5)));
  for (let up = 0; up < high; up++) {
    const k = up / Math.max(1, high), wide = Math.max(1, Math.round(foot * (1 - k * 0.7)));
    const jag = Math.round(Math.sin(up * 0.9 + pl.wx) * 1.3);
    p.rect(Math.round(x - wide / 2 + jag), Math.round(y - up), wide, 1, k > 0.7 ? CY : FW, alpha);
  }
  const n = Math.round(pl.size * 0.55);
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < n; i++) {
    const k = i / n, rise = Math.sin(k * Math.PI) * high * 0.55;
    p.rect(Math.round(x + side * k * pl.size * 1.2), Math.round(y - rise), 2, 1, i % 3 ? FW : CY, alpha);
  }
}

/* ---------- words ---------- */

/** Clear of the frame, and of the gauges in the sky. */
const MARGIN = 4;
/** Where the words drawn so far went: x, y, width and height of each. */
const placed = new Float32Array(4 * 16);

/**
 * Words rise from where they were earned. Newer ones keep their place and older ones make room above,
 * so that three at once can all be read; the frame never cuts one in half.
 */
function drawPops(p: Painter, v: View, pops: readonly Pop[]): void {
  let n = 0;
  for (let i = pops.length - 1; i >= 0; i--) {
    const o = pops[i]!;
    if (!v.sees(o.wx, o.wy, 14)) continue;
    const w = textW(o.t, o.sc), h = 8 * o.sc;
    const x = clamp(v.sx(o.wx, o.wy) - w / 2, MARGIN, Math.max(MARGIN, v.w - w - MARGIN));
    let y = clamp(v.sy(o.wx, o.wy) - 22 - h - o.rise, v.hor + MARGIN, v.h - h - MARGIN);
    for (let k = 0; k < n; k++) {
      const px = placed[k * 4]!, py = placed[k * 4 + 1]!;
      if (x < px + placed[k * 4 + 2]! && x + w > px && y < py + placed[k * 4 + 3]! && y + h > py) y = py - h;
    }
    if (n < 16) placed.set([x, y, w, h], n++ * 4);
    text(p, o.t, x, y, { sc: o.sc, col: o.col, out: INK, alpha: clamp(o.life * 2, 0, 1) });
  }
}
