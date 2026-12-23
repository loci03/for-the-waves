import { CY, FW, INK, MG, YL } from '../core/palette';
import { plotter } from './chart';
import {
  boostButton, demand, heatOfSpeed, knots, levelLine, meter, perk, perks, ringBar, ringIcon, speedDial, stars, strikes,
  trickyPerk, wanted,
} from './gauges';
import {
  CALM, blink, bottom, choice, pauseIcon, plate, right, speaker, tap, type Action, type Choice, type Kit, type Plate,
} from './kit';
import type { Rect } from './layout';
import { text, textW } from './text';

/* The other half of a half-folded screen: a dashboard under your thumbs while you ride, the menu when you do not. */

const GAP = 6;
const HULL = '#0b1322', WEAVE = '#0e1829', PANEL = '#06101c', FRAME = '#1c3a52', LABEL = '#5f86a6';

/** The dashboard itself, out to the edges of the screen. The crease shows as a shadow. */
function hull(k: Kit): Rect {
  const { p, L } = k, below = L.deckSide === 'below', edge = below ? bottom(L.ride) : right(L.ride);
  const r = below ? { x: 0, y: edge, w: L.w, h: L.h - edge } : { x: edge, y: 0, w: L.w - edge, h: L.h };
  p.rect(r.x, r.y, r.w, r.h, HULL);
  for (let y = r.y + 1; y < bottom(r); y += 3) p.rect(r.x, y, r.w, 1, WEAVE);
  if (below) { p.rect(r.x, r.y, r.w, 3, INK); p.rect(r.x, r.y + 3, r.w, 1, CY, 0.35); }
  else { p.rect(r.x, r.y, 3, r.h, INK); p.rect(r.x + 3, r.y, 1, r.h, CY, 0.35); }
  const d = L.deck ?? r;
  const dx = below ? 0 : 3, dy = below ? 2 : 0;
  return { x: d.x + GAP + dx, y: d.y + GAP + dy, w: d.w - 2 * GAP - dx, h: d.h - 2 * GAP - dy };
}
/** A sunken instrument with a screw in each corner. Returns the room inside. */
function panel(k: Kit, r: Rect): Rect {
  const { p } = k;
  p.rect(r.x, r.y, r.w, r.h, INK);
  p.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, FRAME);
  p.rect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, PANEL);
  for (const x of [r.x + 1, right(r) - 4]) for (const y of [r.y + 1, bottom(r) - 4]) {
    p.rect(x, y, 3, 3, INK); p.rect(x, y, 2, 2, '#5d7488');
  }
  return { x: r.x + 4, y: r.y + 4, w: r.w - 8, h: r.h - 8 };
}

/* ---------- riding ---------- */

export function drawDeck(k: Kit): void {
  const area = hull(k);
  if (k.L.deckSide === 'below') laptop(k, area); else book(k, area);
}
/** Flat under both thumbs: the chart in the middle, buttons in the two near corners. */
function laptop(k: Kit, a: Rect): void {
  const col = 122, foot = 92, x1 = right(a) - col, half = (col - GAP) / 2;
  meterPanel(k, { x: a.x, y: a.y, w: col, h: 98 });
  heatPanel(k, { x: a.x, y: a.y + 98 + GAP, w: col, h: a.h - foot - 98 - 2 * GAP });
  pauseButton(k, { x: a.x, y: bottom(a) - foot, w: half, h: foot });
  soundButton(k, { x: a.x + half + GAP, y: bottom(a) - foot, w: half, h: foot });
  chartPanel(k, { x: a.x + col + GAP, y: a.y, w: a.w - 2 * (col + GAP), h: a.h });
  speedPanel(k, { x: x1, y: a.y, w: col, h: 98 });
  perkPanel(k, { x: x1, y: a.y + 98 + GAP, w: col, h: a.h - foot - 98 - 2 * GAP });
  turbo(k, { x: x1, y: bottom(a) - foot, w: col, h: foot });
}
/** The right-hand page: meter on top, chart in the middle, turbo under the right thumb. */
function book(k: Kit, a: Rect): void {
  const foot = 74, dials = 78, half = Math.floor((a.w - GAP) / 2), top = 62, y1 = bottom(a) - foot, y0 = y1 - GAP - dials;
  meterPanel(k, { x: a.x, y: a.y, w: a.w, h: top });
  chartPanel(k, { x: a.x, y: a.y + top + GAP, w: a.w, h: y0 - GAP - a.y - top - GAP });
  speedPanel(k, { x: a.x, y: y0, w: half, h: dials });
  const x1 = a.x + half + GAP, w1 = right(a) - x1, heat = 34;
  heatPanel(k, { x: x1, y: y0, w: w1, h: heat });
  perkPanel(k, { x: x1, y: y0 + heat + GAP, w: w1, h: dials - heat - GAP });
  const b = (half - GAP) / 2;
  pauseButton(k, { x: a.x, y: y1, w: b, h: foot });
  soundButton(k, { x: a.x + b + GAP, y: y1, w: b, h: foot });
  turbo(k, { x: x1, y: y1, w: w1, h: foot });
}

function meterPanel(k: Kit, r: Rect): void {
  const { p, g, t } = k, a = panel(k, r), m = meter(g), ask = demand(g), cx = a.x + a.w / 2, wide = a.w > 200;
  const bar = { x: a.x + 5, y: wide ? a.y + 30 : a.y + 34, w: a.w - 10, h: wide ? 8 : 10 };
  if (ask) {
    // nothing else matters now
    const [feed, n, rings] = ['FEED IT', String(Math.max(0, g.shark.need)), 'RINGS!'], col = blink(t, 4) ? MG : YL;
    if (wide) { text(p, `${feed} ${n} ${rings}`, cx, a.y + 20, { sc: 2, col, align: 'c' }); return; }
    text(p, feed, cx, a.y + 8, { sc: 2, col, align: 'c' });
    text(p, n, cx, a.y + 28, { sc: 5, col, align: 'c' });
    text(p, rings, cx, a.y + 70, { sc: 2, col, align: 'c' });
    return;
  }
  ringIcon(k, a.x + 6, a.y + 6, 1);
  text(p, `${g.run.rings}/${g.run.quota}`, a.x + 24, a.y + 5, { sc: 2, col: m.col });
  ringBar(k, m, bar);
  if (wide) {
    text(p, m.left, right(a) - 5, a.y + 5, { sc: 2, col: m.clock, align: 'r' });
    text(p, 'FEEDING TIME', a.x + 5, bar.y + 13, { col: LABEL });
    const short = m.count.split(' ')[1];
    if (short) text(p, short, right(a) - 5, bar.y + 13, { col: m.col, align: 'r' });
    return;
  }
  text(p, 'FEEDING TIME', cx, bar.y + 16, { col: LABEL, align: 'c' });
  text(p, m.left, cx, bar.y + 28, { sc: 3, col: m.clock, align: 'c' });
}
function chartPanel(k: Kit, r: Rect): void {
  const a = panel(k, r), line = levelLine(k.g), head = 13;
  text(k.p, line.s, a.x + a.w / 2, a.y + 2, { col: line.col, align: 'c' });
  text(k.p, 'N', a.x + 5, a.y + 2, { col: LABEL });
  plotter(k, { x: a.x, y: a.y + head, w: a.w, h: a.h - head });
}
function speedPanel(k: Kit, r: Rect): void {
  const { p, g } = k, a = panel(k, r), cx = Math.round(a.x + a.w / 2), { col } = heatOfSpeed(g);
  const R = Math.min(Math.round(a.w / 2) - 6, a.h - 26), cy = a.y + R + 4;
  speedDial(k, cx, cy, R);
  text(p, knots(g) + ' KN', cx, bottom(a) - 16, { sc: 2, col, align: 'c' });
}
/** Strikes, stars, and who they have brought. */
function heatPanel(k: Kit, r: Rect): void {
  const { p, g } = k, a = panel(k, r), cx = Math.round(a.x + a.w / 2), n = Math.max(5, g.run.stars);
  const who = wanted(k), say = who.length ? who : [{ s: g.run.heat > 0 ? 'COMPLAINTS' : 'NO COMPLAINTS', col: LABEL }];
  if (a.h < 60) {
    const x = Math.round(cx - (47 + n * 8) / 2);
    strikes(k, x, a.y + 4, 1, true);
    stars(k, x + 49, a.y + 5, 1, 5);
    // both lines do not fit: they take turns
    const it = say[Math.floor(k.t) % say.length]!;
    text(p, it.s, cx, bottom(a) - 10, { col: it.col, align: 'c' });
    return;
  }
  strikes(k, cx - 43, a.y + 12, 2, true);
  say.forEach((it, i) => text(p, it.s, cx, a.y + 34 + i * 10, { col: it.col, align: 'c' }));
  const s = n > 7 ? 1 : 2, y = bottom(a) - 36;
  p.rect(a.x + 6, y - 10, a.w - 12, 1, FRAME);
  stars(k, cx - Math.round((n * 8 - 1) * s / 2), y, s, 5);
  text(p, 'STARS', cx, y + 18, { col: LABEL, align: 'c' });
}
function perkPanel(k: Kit, r: Rect): void {
  const { p, g } = k, a = panel(k, r), list = perks(k), cx = a.x + a.w / 2, mid = Math.round(a.y + a.h / 2), combo = g.run.combo;
  if (g.run.trickyT > 0) list.unshift(trickyPerk(g));
  if (!list.length) {
    text(p, combo > 1 ? 'COMBO X' + combo : 'NO EXTRAS', cx, mid - 3, { col: combo > 1 ? MG : LABEL, align: 'c' });
    return;
  }
  if (a.h < 60) { list.forEach((it, i) => perk(k, it, a.x + 9 + (i % 2) * 60, a.y + 9 + (i >> 1) * 16, 1)); return; }
  const step = 28, y = mid - ((list.length - 1) * step) / 2;
  list.forEach((it, i) => perk(k, it, a.x + 16, Math.round(y + i * step), 2, true));
}

function turbo(k: Kit, r: Rect): void {
  boostButton(k, r, 2);
  if (k.g.mode === 'play') tap(k, 'boost', r, r);
}
function pauseButton(k: Kit, r: Rect): void {
  plate(k.p, r, 1, CALM);
  pauseIcon(k.p, r.x + r.w / 2, r.y + r.h / 2, 3);
  if (k.g.mode === 'play') tap(k, 'pause', r, r);
}
function soundButton(k: Kit, r: Rect): void {
  plate(k.p, r, 1, CALM);
  speaker(k.p, r.x + r.w / 2, r.y + r.h / 2, 3, k.opts.sound);
  if (k.g.mode === 'play') tap(k, 'sound', r, r);
}

/* ---------- menus ---------- */

export interface Main {
  act: Action; label: string; look: Plate; col: string; blinks: boolean;
  /** A quieter line under the label. */
  sub?: string;
}
export interface MenuDeck {
  /** What the information panel shows, and how tall it has to be. */
  info: (a: Rect) => void; infoH: number;
  choices: readonly Choice[];
  /** The one big button. Without an action it is only a promise. */
  main: Main; ready: boolean;
}
/** The deck while nobody is riding: the chart, something to read, the options and one big button. */
export function drawMenuDeck(k: Kit, menu: MenuDeck): void {
  const area = hull(k), row = 38;
  let a = area;
  if (k.L.deckSide === 'below') {
    const w = 190;
    chartPanel(k, { x: area.x, y: area.y, w, h: area.h });
    a = { x: area.x + w + GAP, y: area.y, w: area.w - w - GAP, h: area.h };
    menu.info(panel(k, { ...a, h: menu.infoH }));
  } else {
    menu.info(panel(k, { ...a, h: menu.infoH }));
    const y = a.y + menu.infoH + GAP, h = area.h - menu.infoH - row - 62 - 3 * GAP;
    chartPanel(k, { x: a.x, y, w: a.w, h });
    a = { ...a, y: y + h + GAP - menu.infoH - GAP, h: menu.infoH + row + 62 + 2 * GAP };
  }
  const y = a.y + menu.infoH + GAP, n = menu.choices.length, w = (a.w - GAP * (n - 1)) / n;
  menu.choices.forEach((c, i) => {
    const x = Math.round(a.x + i * (w + GAP)), r = { x, y, w: Math.floor(w), h: row };
    choice(k, c, r, r);
  });
  bigButton(k, { x: a.x, y: y + row + GAP, w: a.w, h: bottom(a) - y - row - GAP }, menu.main, menu.ready);
}
function bigButton(k: Kit, r: Rect, m: Main, ready: boolean): void {
  const { p } = k, cx = r.x + r.w / 2, sc = [4, 3, 2].find((n) => textW(m.label, n) <= r.w - 36 && n * 22 < r.h) ?? 1;
  plate(p, r, 2, m.look);
  if (!ready) return;
  const y = Math.round(r.y + (r.h - 7 * sc) / 2) - (m.sub ? 7 : 0);
  text(p, m.label, cx, y, { sc, col: m.blinks && !blink(k.t, 1.6) ? FW : m.col, align: 'c', out: INK });
  if (m.sub) text(p, m.sub, cx, y + 7 * sc + 8, { col: YL, align: 'c' });
  tap(k, m.act, r, r);
}
