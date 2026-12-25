import { AG, BB, CY, FW, INK, MG, YL } from '../core/palette';
import type { Painter } from '../gfx/painter';
import { plotter } from './chart';
import {
  boostButton, demand, heatOfSpeed, knots, levelLine, meter, perk, perkIcon, perkSlots, ringBar, ringIcon, speedDial, stars,
  strikes, wanted,
} from './gauges';
import {
  CALM, COLD, GO, STOP, arrow, blink, bottom, handIcon, laptopIcon, pauseIcon, outline, plate, right, shakeIcon, speaker, strike, tap,
  type Action, type Choice, type Kit, type Plate,
} from './kit';
import type { Rect } from './layout';
import { setIcon } from './radio';
import { text, textW } from './text';

/* The other half of a half-folded screen: a dashboard under your thumbs while you ride, the menu when you do not. */

const GAP = 6;
const HULL = '#0b1322', WEAVE = '#0e1829', PANEL = '#06101c', FRAME = '#1c3a52', LABEL = '#5f86a6', UNLIT = '#30475c';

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
  const col = 110, dial = 92, foot = 78, half = (col - GAP) / 2;
  const x1 = right(a) - col, y1 = a.y + dial + GAP, y2 = bottom(a) - foot;
  meterPanel(k, { x: a.x, y: a.y, w: col, h: dial });
  heatPanel(k, { x: a.x, y: y1, w: col, h: y2 - GAP - y1 });
  // turbo under the thumb that steers least, the other two under the other
  const [rest, fire] = k.opts.left ? [x1, a.x] : [a.x, x1];
  pauseButton(k, { x: rest, y: y2, w: half, h: foot });
  soundButton(k, { x: rest + half + GAP, y: y2, w: half, h: foot });
  chartPanel(k, { x: a.x + col + GAP, y: a.y, w: a.w - 2 * (col + GAP), h: a.h });
  speedPanel(k, { x: x1, y: a.y, w: col, h: dial });
  perkPanel(k, { x: x1, y: y1, w: col, h: y2 - GAP - y1 });
  turbo(k, { x: fire, y: y2, w: col, h: foot });
}
/** The right-hand page: meter on top, chart in the middle, turbo and the other buttons side by side at the foot. */
function book(k: Kit, a: Rect): void {
  const foot = 74, dials = 78, half = Math.floor((a.w - GAP) / 2), top = 62, y1 = bottom(a) - foot, y0 = y1 - GAP - dials;
  meterPanel(k, { x: a.x, y: a.y, w: a.w, h: top });
  chartPanel(k, { x: a.x, y: a.y + top + GAP, w: a.w, h: y0 - GAP - a.y - top - GAP });
  speedPanel(k, { x: a.x, y: y0, w: half, h: dials });
  const x1 = a.x + half + GAP, w1 = right(a) - x1, heat = 34;
  heatPanel(k, { x: x1, y: y0, w: w1, h: heat });
  perkPanel(k, { x: x1, y: y0 + heat + GAP, w: w1, h: dials - heat - GAP });
  const b = Math.floor((half - GAP) / 2), [rest, fire] = k.opts.left ? [right(a) - half, a.x] : [a.x, x1];
  pauseButton(k, { x: rest, y: y1, w: b, h: foot });
  soundButton(k, { x: rest + b + GAP, y: y1, w: half - b - GAP, h: foot });
  turbo(k, { x: fire, y: y1, w: w1, h: foot });
}

function meterPanel(k: Kit, r: Rect): void {
  const { p, g, t } = k, a = panel(k, r), m = meter(g), ask = demand(g), cx = a.x + a.w / 2, wide = a.w > 200;
  const bar = { x: a.x + 5, y: wide ? a.y + 30 : a.y + 32, w: a.w - 10, h: wide ? 8 : 10 };
  if (ask) {
    // nothing else matters now
    const [feed, n, rings] = ['FEED IT', String(Math.max(0, g.shark.need)), 'RINGS!'], col = blink(t, 4) ? MG : YL;
    if (wide) { text(p, `${feed} ${n} ${rings}`, cx, a.y + 20, { sc: 2, col, align: 'c' }); return; }
    text(p, feed, cx, a.y + 4, { sc: 2, col, align: 'c' });
    text(p, n, cx, a.y + 24, { sc: 5, col, align: 'c' });
    text(p, rings, cx, a.y + 65, { sc: 2, col, align: 'c' });
    return;
  }
  const count = `${g.run.rings}/${g.run.quota}`, close = !wide && count.length > 6;
  ringIcon(k, a.x + (close ? 2 : 6), a.y + 6, 1);
  text(p, count, a.x + (close ? 18 : 24), a.y + 5, { sc: 2, col: m.col });
  ringBar(k, m, bar);
  if (wide) {
    text(p, m.left, right(a) - 5, a.y + 5, { sc: 2, col: m.clock, align: 'r' });
    text(p, 'FEEDING TIME', a.x + 5, bar.y + 13, { col: LABEL });
    const short = m.count.split(' ')[1];
    if (short) text(p, short, right(a) - 5, bar.y + 13, { col: m.col, align: 'r' });
    return;
  }
  text(p, 'FEEDING TIME', cx, bar.y + 15, { col: LABEL, align: 'c' });
  text(p, m.left, cx, bar.y + 27, { sc: 3, col: m.clock, align: 'c' });
}
function chartPanel(k: Kit, r: Rect): void {
  const a = panel(k, r), { s, col } = levelLine(k.g), rows = textW(s) > a.w ? s.split('  ') : [s], head = 3 + rows.length * 10;
  rows.forEach((row, i) => text(k.p, row, a.x + a.w / 2, a.y + 2 + i * 10, { col, align: 'c' }));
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
  // the complaints, who they have brought, and the stars you have earned by losing them
  const s = n > 6 ? 1 : 2, y = a.y + Math.round((a.h - 62) / 2);
  strikes(k, cx - 43, y, 2, true);
  say.forEach((it, i) => text(p, it.s, cx, y + (say.length > 1 ? 19 : 24) + i * 10, { col: it.col, align: 'c' }));
  stars(k, cx - Math.round((n * 8 - 1) * s / 2), y + 45 + (s === 1 ? 4 : 0), s, 5);
}
/** A lamp for each thing you can carry: dark until you have it, then lit and counting down. */
function perkPanel(k: Kit, r: Rect): void {
  const { p } = k, a = panel(k, r), cols = a.h < 60 ? 2 : 1, rows = 4 / cols, step = Math.floor((a.h - 4) / rows);
  const y0 = a.y + Math.round((a.h - step * (rows - 1)) / 2);
  perkSlots(k).forEach(({ name, icon, it }, i) => {
    const x = a.x + (cols > 1 ? 9 + (i % 2) * (Math.round(a.w / 2) + 4) : 16), y = y0 + Math.floor(i / cols) * step;
    if (it) { perk(k, it, x, y, 1); return; }
    p.alpha = 0.22;
    perkIcon(p, icon, x, y, 1, LABEL);
    p.alpha = 1;
    text(p, name, x + 11, y - 3, { col: UNLIT });
  });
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
/** Room for the longest line of the instructions. */
const WORDS = 265;
/** The deck while nobody is riding: the chart, something to read, the options and one big button. */
export function drawMenuDeck(k: Kit, menu: MenuDeck): void {
  const area = hull(k), n = menu.choices.length;
  // the narrowest an option can be and still say its longest name
  const name = 4 + 6 * Math.max(...menu.choices.map((c) => c.label.length));
  let a = area;
  // in two rows where one would squeeze their names
  const fits = (w: number): number => (n * (name + GAP) - GAP <= w || n < 4 ? n : Math.ceil(n / 2)), one = 38;
  let row = one;
  if (k.L.deckSide === 'below') {
    // whatever the words do not need is chart
    const w = Math.min(area.w - WORDS - GAP, 190);
    chartPanel(k, { x: area.x, y: area.y, w, h: area.h });
    a = { x: area.x + w + GAP, y: area.y, w: area.w - w - GAP, h: area.h };
    menu.info(panel(k, { ...a, h: menu.infoH }));
  } else {
    menu.info(panel(k, { ...a, h: menu.infoH }));
    if (fits(a.w) < n) row = 2 * one + GAP;
    const y = a.y + menu.infoH + GAP, h = area.h - menu.infoH - row - 62 - 3 * GAP;
    chartPanel(k, { x: a.x, y, w: a.w, h });
    a = { ...a, y: y + h + GAP - menu.infoH - GAP, h: menu.infoH + row + 62 + 2 * GAP };
  }
  const y = a.y + menu.infoH + GAP, each = fits(a.w);
  if (each < n) row = 2 * one + GAP;
  menu.choices.forEach((c, i) => {
    const at = i % each, across = i < each ? each : n - each, w = (a.w - GAP * (across - 1)) / across;
    choicePlate(k, c, { x: Math.round(a.x + at * (w + GAP)), y: y + Math.floor(i / each) * (one + GAP), w: Math.floor(w), h: one });
  });
  bigButton(k, { x: a.x, y: y + row + GAP, w: a.w, h: bottom(a) - y - row - GAP }, menu.main, menu.ready);
}
function padlock(p: Painter, x: number, y: number): void {
  outline(p, { x: x - 3, y: y - 6, w: 7, h: 7 }, 1, BB);
  p.rect(x - 5, y - 1, 11, 8, BB);
  p.rect(x, y + 1, 1, 3, INK);
}
/** An option as a button of the dashboard: its picture over its name, green while it is on. */
function choicePlate(k: Kit, c: Choice, r: Rect): void {
  const { p } = k, cx = Math.round(r.x + r.w / 2), cy = r.y + 14, col = c.on ? AG : '#7a8a9a';
  plate(p, r, 1, c.on ? GO : c.act === 'quit' ? STOP : COLD);
  if (c.act === 'sound') speaker(p, cx, cy, 1, c.on);
  else if (c.act === 'guide') arrow(p, cx, cy, 0, c.on ? BB : '#4a5568', 1);
  else if (c.act === 'table') laptopIcon(p, cx, cy, 1, c.on ? CY : '#4a5568');
  else if (c.act === 'hand') handIcon(p, cx, cy, 1, k.opts.left, CY);
  else if (c.act === 'haptics') shakeIcon(p, cx, cy, 1, k.opts.haptics ?? 0, c.on ? CY : '#4a5568');
  else if (c.act === 'privacy') padlock(p, cx, cy);
  else if (c.act === 'radio') setIcon(p, cx, cy, 1, true);
  else strike(p, cx - 3, cy - 3, 1, MG);
  text(p, c.label, cx, bottom(r) - 14, { col: c.act === 'quit' ? FW : col, align: 'c' });
  tap(k, c.act, r, r);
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
