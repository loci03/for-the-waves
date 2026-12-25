import { AG, BB, CY, FW, INK, MG, OR, YL } from '../core/palette';
import { TAU } from '../core/math';
import { WORLD_R } from '../sim/bay';
import { coastR } from '../sim/land';
import type { Game, Isle, Pt } from '../sim/types';
import type { Rect } from './layout';
import { blink, dart, type Kit } from './kit';
import { text, textW } from './text';

/* The chart of the bay: north up, you in the middle. A small round one on the ride, a big plotter on the deck. */

/** How far the round chart sees, in world units, and how many units a pixel of the big one covers. */
const REACH = 1150, PLOTTER = 12;
const SEA = '#071a2c', GRID = '#0d2a42', EDGE = 'rgba(0,245,255,0.5)', SHALLOWS = '#0d3a50', SAND = '#d9c07a', JUNGLE = '#145238';
const COURSE = '#8a6a10';

/** Puts a dot of `sz` pixels at a world point. With `edge`, one that is too far away sticks to the rim. */
type Plot = (wx: number, wy: number, col: string, sz: number, edge?: boolean) => void;

/** The round chart, `R` pixels to its rim, with its middle at (cx, cy). */
export function roundChart(k: Kit, cx: number, cy: number, R: number): void {
  const { p, g, t, u } = k, r = g.rider, mk = R / REACH, big = Math.round(R / 25);
  for (let dy = -R - 2; dy <= R + 2; dy++) {
    const half = Math.round(Math.sqrt((R + 2) ** 2 - dy * dy));
    p.rect(cx - half, cy + dy, half * 2, 1, INK, 0.78);
  }
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU;
    p.rect(Math.round(cx + Math.cos(a) * (R + 2)), Math.round(cy + Math.sin(a) * (R + 2)), u, u, EDGE);
  }
  mark(g, t, false, (wx, wy, col, sz, edge) => {
    let dx = (wx - r.wx) * mk, dy = (wy - r.wy) * mk;
    const d = Math.hypot(dx, dy);
    if (d > R - 1) {
      if (!edge) return;
      dx *= (R - 1) / d; dy *= (R - 1) / d;
    }
    sz *= big;
    p.rect(Math.round(cx + dx - sz / 2), Math.round(cy + dy - sz / 2), sz, sz, col);
  }, (isle) => {
    const dx = (isle.wx - r.wx) * mk, dy = (isle.wy - r.wy) * mk, rad = isle.r * mk;
    if (Math.hypot(dx, dy) > R - 1 - rad) return;
    drawIsle(k, isle, Math.round(cx + dx), Math.round(cy + dy), mk);
  });
  const ax = Math.sin(r.h), ay = -Math.cos(r.h);
  p.rect(Math.round(cx + ax * 3 * big), Math.round(cy + ay * 3 * big), big, big, CY);
  p.rect(Math.round(cx + ax * 1.5 * big), Math.round(cy + ay * 1.5 * big), big, big, CY);
  p.rect(cx, cy, 2 * big, 2 * big, CY);
  text(p, 'N', cx, cy - R - 8 * u - 2, { sc: u, col: '#8ab0cc', align: 'c', out: INK });
}

/** The big one: islands with their real coasts, the course from flag to flag, and the edge of the bay. */
export function plotter(k: Kit, area: Rect): void {
  const { p, g, t } = k, r = g.rider, mk = 1 / PLOTTER;
  const cx = Math.round(area.x + area.w / 2), cy = Math.round(area.y + area.h / 2);
  p.rect(area.x, area.y, area.w, area.h, SEA);
  p.clip(area.x, area.y, area.w, area.h);
  const at = (wx: number, wy: number): [number, number] => [Math.round(cx + (wx - r.wx) * mk), Math.round(cy + (wy - r.wy) * mk)];
  const cell = 480 * mk, [ox, oy] = at(0, 0);
  for (let x = ox - Math.ceil((ox - area.x) / cell) * cell; x < area.x + area.w; x += cell) p.rect(x, area.y, 1, area.h, GRID);
  for (let y = oy - Math.ceil((oy - area.y) / cell) * cell; y < area.y + area.h; y += cell) p.rect(area.x, y, area.w, 1, GRID);
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU;
    p.rect(Math.round(ox + Math.cos(a) * WORLD_R * mk), Math.round(oy + Math.sin(a) * WORLD_R * mk), 2, 2, MG, 0.4);
  }
  const { cps, isles } = g.bay;
  const dots = (a: Pt, b: Pt, gap: number, sz: number, col: string): void => {
    const [x0, y0] = at(a.wx, a.wy), [x1, y1] = at(b.wx, b.wy), n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / gap);
    for (let j = 1; j < n; j++) p.rect(Math.round(x0 + ((x1 - x0) * j) / n), Math.round(y0 + ((y1 - y0) * j) / n), sz, sz, col);
  };
  for (const isle of isles) {
    const [x, y] = at(isle.wx, isle.wy);
    for (const [dy, x0, w] of shore(isle, mk, SHELF)) p.rect(x + x0, y + dy, w, 1, SHALLOWS);
  }
  cps.forEach((c, i) => dots(c, cps[(i + 1) % cps.length]!, 6, 1, COURSE));
  mark(g, t, true, (wx, wy, col, sz, edge) => {
    let [x, y] = at(wx, wy);
    const m = 5;
    if (edge) { x = pin(x, area.x + m, area.x + area.w - m); y = pin(y, area.y + m, area.y + area.h - m); }
    p.rect(x - (sz >> 1), y - (sz >> 1), sz, sz, col);
  }, (isle) => {
    const [x, y] = at(isle.wx, isle.wy);
    drawIsle(k, isle, x, y, mk);
    if (isle.lighthouse && blink(t, 1.5)) p.rect(x - 1, y - 1, 3, 3, YL);
  });
  for (const isle of isles) {
    const [x, y] = at(isle.wx, isle.wy), half = textW(isle.name) / 2 + 3, off = x < area.x - 6 || x > area.x + area.w + 6;
    if (!isle.name || off) continue;
    const under = { col: '#7fa6c4', align: 'c', out: SEA } as const;
    text(p, isle.name, pin(x, area.x + half, area.x + area.w - half), y + isle.r * mk + 5, under);
  }
  const next = cps[g.run.cpIdx];
  // the way to go, in the blue of the arrow over the ride
  if (next && g.mode !== 'title') dots(r, next, 5, 2, BB);
  for (const c of cps) {
    const [x, y] = at(c.wx, c.wy);
    pennant(k, x, y, c === next ? YL : COURSE);
    text(p, c.idx + 1, x + 8, y - 7, { col: c === next ? YL : COURSE, out: INK });
  }
  text(p, 'N', area.x + 4, area.y + 4, { col: '#8ab0cc', out: SEA });
  dart(p, cx, cy, r.h, CY);
  p.unclip();
}
/** Sand with jungle in the middle, on both charts. */
function drawIsle({ p }: Kit, isle: Isle, x: number, y: number, mk: number): void {
  const rows = shore(isle, mk), rim = mk > 0.05 ? 2 : 1;
  for (const [dy, x0, w] of rows) p.rect(x + x0, y + dy, w, 1, SAND);
  for (const [dy, x0, w] of rows) {
    if (w > rim * 2 && Math.abs(dy) < isle.r * mk * 0.72) p.rect(x + x0 + rim, y + dy, w - rim * 2, 1, JUNGLE);
  }
}
/** A flag on its pole, planted at (x, y). */
function pennant({ p }: Kit, x: number, y: number, col: string): void {
  p.rect(x - 1, y - 8, 8, 6, INK); p.rect(x - 1, y - 3, 3, 5, INK);
  p.rect(x, y - 7, 1, 8, FW); p.rect(x + 1, y - 7, 5, 4, col);
}
const pin = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/**
 * Everything worth knowing about, in the classic's colours. `all` is for the big chart: every ring and ramp, and marks
 * double in size; it draws the flags itself.
 */
function mark(g: Game, t: number, all: boolean, plot: Plot, land: (isle: Isle) => void): void {
  const { bay, run, shark: K } = g, two = all ? 2 : 1;
  for (const isle of bay.isles) land(isle);
  for (const e of bay.rings) {
    if (!e.taken && (all || Math.floor(e.wx + e.wy) % 3 === 0)) plot(e.wx, e.wy, 'rgba(255,230,0,0.45)', 1);
  }
  for (const e of bay.ramps) if (all || e.mega) plot(e.wx, e.wy, e.mega ? MG : 'rgba(0,245,255,0.6)', e.mega ? two : 1);
  for (const e of bay.rails) plot(e.wx, e.wy, '#51ece3', two);
  for (const e of bay.cps) {
    if (e.idx === run.cpIdx) { if (blink(t, 3)) plot(e.wx, e.wy, YL, 2 + two, true); } else if (!all) plot(e.wx, e.wy, COURSE, 2);
  }
  for (const e of bay.wrecks) plot(e.wx, e.wy, '#f2b41d', 3);
  for (const e of bay.planes) plot(e.wx, e.wy, '#e9eff4', 3);
  for (const e of bay.sails) plot(e.wx, e.wy, FW, two);
  for (const e of bay.boats) if (e.gone <= 0) plot(e.wx, e.wy, FW, 2);
  for (const e of bay.skiboats) plot(e.wx, e.wy, CY, 2);
  for (const e of g.npcs) plot(e.wx, e.wy, '#9fe8ff', two);
  for (const e of g.gators) if (e.st !== 'bask') plot(e.wx, e.wy, AG, 2);
  for (const e of g.barras) if (e.st !== 'patrol') plot(e.wx, e.wy, '#94c9ad', two);
  if (g.raider && blink(t, 4)) plot(g.raider.wx, g.raider.wy, '#39ff8a', 2 + two, true);
  for (const e of g.cops) {
    const col = e.kind === 'heli' ? '#c8d0b8' : e.kind === 'military' ? '#8aff5a' : blink(t, 7) ? '#ff2436' : '#39b6ff';
    plot(e.wx, e.wy, col, 2 + two, true);
  }
  for (const e of g.wires) plot(e.wx, e.wy, '#c8d4e0', 2);
  for (const e of g.bombs) plot(e.wx, e.wy, OR, 2);
  if (blink(t, 3)) for (const e of bay.crates) if (!e.taken) plot(e.wx, e.wy, YL, 2 + two, true);
  if (!blink(t, 4)) return;
  if (K.st === 'attack' || K.st === 'charge' || K.st === 'circle') plot(K.wx, K.wy, MG, all ? 7 : 3, true);
  if (K.rampage) plot(K.rampage.wx, K.rampage.wy, MG, all ? 5 : 2);
}

/** An island as rows of pixels: [row, first column, width], seen from its middle. */
type Rows = readonly (readonly [number, number, number])[];
const shores = new WeakMap<Isle, Map<number, Rows>>();
/** How far the shallows reach past the waterline, in world units. */
const SHELF = 42;
/** `more` widens it by that many world units. */
function shore(isle: Isle, mk: number, more = 0): Rows {
  let sizes = shores.get(isle);
  if (!sizes) shores.set(isle, (sizes = new Map()));
  const key = mk + more;
  let rows = sizes.get(key);
  if (!rows) sizes.set(key, (rows = survey(isle, mk, more)));
  return rows;
}
function survey(isle: Isle, mk: number, more: number): Rows {
  const n = Math.ceil((isle.r * 1.4 + more) * mk), rows: [number, number, number][] = [];
  for (let y = -n; y <= n; y++) {
    let x0 = 1, x1 = 0;
    for (let x = -n; x <= n; x++) {
      if (Math.hypot(x, y) > (coastR(isle, x || 1e-6, y) + more) * mk) continue;
      if (x1 < x0) x0 = x;
      x1 = x;
    }
    if (x1 >= x0) rows.push([y, x0, x1 - x0 + 1]);
  }
  return rows;
}
