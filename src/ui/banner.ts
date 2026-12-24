import { FW, INK, MG } from '../core/palette';
import { clamp, easeOutCubic } from '../core/math';
import { dim, lineH, right, type Kit } from './kit';
import { fit, text, textW, wrap } from './text';

/** Half the width of the water in front of the ski that has to stay in sight on a wide screen. */
const LANE = 44;

/**
 * Where the big words go. A tall screen shows them far ahead, just under the horizon. A wide one has
 * little water ahead of the ski and lots beside it, so they go to the roomier side.
 * `x0` and `x1` are the edges of the band behind a zone's name.
 */
export interface Stage { cx: number; y: number; w: number; side: -1 | 0 | 1; x0: number; x1: number }
export interface Under { left: number; mid: number; right: number }
export function stage(k: Kit, under: Under): Stage {
  const { L, u } = k, c = L.clear, ski = L.ride.x + L.ride.px, hor = L.ride.y + L.ride.hor;
  if (L.shape !== 'wide') {
    const y = Math.max(hor + 10 * u, under.right + 8 * u);
    return { cx: Math.round(c.x + c.w / 2), y, w: c.w - 10, side: 0, x0: L.ride.x, x1: right(L.ride) };
  }
  const left = ski - LANE - c.x, room = right(c) - ski - LANE;
  // on a low screen what you are carrying already fills one side: the left, unless you boost with that hand
  const low = !L.deck && c.h < 230 * u, side = low ? (k.opts.left ? -1 : 1) : room > left + 20 ? 1 : -1, span = side > 0 ? room : left;
  const w = Math.min(span - 12 * u, 270 * u);
  const y = Math.max(Math.round(hor + (L.ride.py - L.ride.hor) * 0.22), (side > 0 ? under.right : under.left) + 8 * u);
  const cx = side > 0 ? ski + LANE + span / 2 : ski - LANE - span / 2;
  return { cx: Math.round(cx), y, w, side, x0: side > 0 ? ski + LANE : L.ride.x, x1: side > 0 ? right(L.ride) : ski - LANE };
}

export function drawBanner(k: Kit, at: Stage): void {
  const b = k.g.fx.banner;
  if (!b) { drawZoneCard(k, at); return; }
  const { p, t, u } = k, age = b.max - b.life;
  // in fast from the side, one stamp, and then still, so that it can be read
  const inP = clamp(age / 0.16, 0, 1), slide = Math.round((1 - inP) * (1 - inP) * -46 * u);
  const { lines, sc: size } = fit(b.t, (b.t.length > 7 ? 2 : 3) * u, at.w);
  const stamp = age >= 0.16 && age < 0.24 && lines.every((ln) => textW(ln, size + 1) <= at.w), sc = stamp ? size + 1 : size;
  const col = b.t === '!!!' ? MG : age < 0.4 && Math.floor(t * 12) % 2 ? FW : b.col;
  p.alpha = clamp(b.life / 0.3, 0, 1);
  let y = at.y;
  for (const ln of lines) { text(p, ln, at.cx + slide, y, { sc, col, align: 'c', out: INK }); y += lineH(sc); }
  for (const ln of b.sub ? wrap(b.sub, u, at.w) : []) {
    text(p, ln, at.cx - slide, y + 2, { sc: u, align: 'c', out: INK });
    y += lineH(u) + 1;
  }
  p.alpha = 1;
}

/** A new zone gets its own moment: a band sweeps across with the name on it. */
function drawZoneCard(k: Kit, at: Stage): void {
  const z = k.g.fx.zoneCard;
  if (!z) return;
  const { p, u } = k, name = fit(z.name, 2 * u, at.w, 1), sub = wrap(z.sub, u, at.w);
  const y = at.y, under = 10 * u + 7 * name.sc, h = under + (2 + sub.length * 10) * u, full = at.x1 - at.x0;
  const w = Math.round(full * easeOutCubic(clamp(z.t / 0.3, 0, 1)));
  p.alpha = clamp((z.dur - z.t) / 0.3, 0, 1);
  // it comes in from the edge of the screen, never across the ski
  const x = at.side > 0 ? at.x1 - w : at.x0;
  dim(p, { x, y, w, h }, 0.82);
  p.rect(x, y, w, u, MG);
  p.rect(at.side > 0 ? at.x0 + full - w : at.x1 - w, y + h - u, w, u, MG);
  if (z.t > 0.18) {
    const off = Math.round((1 - clamp((z.t - 0.18) / 0.22, 0, 1)) * 24);
    text(p, z.name, at.cx + off, y + 5 * u, { sc: name.sc, align: 'c', out: INK });
    sub.forEach((ln, i) => text(p, ln, at.cx - off, y + under + i * 10 * u, { sc: u, col: MG, align: 'c', out: INK }));
  }
  p.alpha = 1;
}
