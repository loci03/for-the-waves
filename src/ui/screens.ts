import { AG, CY, FW, INK, MG, OR, YL } from '../core/palette';
import { clamp, easeOutBack, fmt, mmss } from '../core/math';
import { MAX_LEVEL } from '../core/levels';
import { STILLS } from '../art/stills';
import type { Painter } from '../gfx/painter';
import { RESUME_BEAT } from '../sim/game';
import { ROWS_AT, ROW_STEP, curLevel } from '../sim/progress';
import type { Game } from '../sim/types';
import { drawMenuDeck } from './deck';
import { HOW_TO, page, pips } from './hints';
import type { Rect } from './layout';
import {
  CALM, GO, PRIVACY, RADIO, blink, bottom, choice, choiceRow, choiceW, dim, finger, guideChoice, handChoice, hapticsChoice, right, soundChoice, tableChoice,
  type Choice, type Kit,
} from './kit';
import { CALL_UP, ROWS, stage } from './stage';
import { text, textW } from './text';

/* Title, pause and results. Each fills a whole screen, or keeps to its halves when the screen is folded. */

const middle = (r: Rect): number => Math.round(r.x + r.w / 2);
const whole = (k: Kit): Rect => ({ x: 0, y: 0, w: k.L.w, h: k.L.h });
/** How far something has come in, starting at `at` and overshooting a little. */
const eased = (t: number, at: number, dur: number): number => easeOutBack(clamp((t - at) / dur, 0, 1));

/* ---------- title ---------- */

/** The name itself, and all that goes on around it, is part of the picture: scene/title.ts. */
export function drawTitle(k: Kit): void {
  const { L, g, t, u } = k, c = L.clear, best = g.run.hi > 0 ? 'BEST ' + fmt(g.run.hi) : '';
  if (L.deck) {
    drawMenuDeck(k, {
      info: (a) => howTo(k, a), infoH: 110, choices: [guideChoice(k), soundChoice(k), RADIO, ...tableChoice(k)],
      main: { act: 'start', label: k.opts.asleep ? 'TAP TO PLAY' : 'TAP TO RIDE', look: GO, col: YL, blinks: true, sub: best }, ready: true,
    });
    return;
  }
  const st = stage(L, u), top = L.ride.y + st.foot, cx = L.ride.x + st.cx;
  water(k, top);
  if (st.low) wideFoot(k, top); else tallFoot(k, top);
  if (best && t > 0.9) text(k.p, best, cx, c.y + 5 * u, { sc: u, col: YL, align: 'c', out: INK });
  if (t > 0.9) call(k, cx, top, st.call);
}
/** TAP TO RIDE, as big as it fits, on a beat, with arrows running in at both ends. */
const PULSE = [YL, YL, YL, YL, FW, YL, YL, YL, YL, OR, MG, OR] as const;
function call(k: Kit, cx: number, top: number, most: number): void {
  const { p, t, u } = k, said = k.opts.asleep ? 'TAP TO PLAY' : 'TAP TO RIDE', sc = [most, 2 * u].find((n) => textW(said, n) + 28 * n <= k.L.clear.w) ?? u;
  const w = textW(said, sc), beat = (t * 1.9) % 1, y = Math.round(top - CALL_UP * sc + (beat < 0.14 ? -sc : 0));
  text(p, said, cx, y, { sc, col: PULSE[Math.floor(t * 11) % PULSE.length], align: 'c', out: INK, rim: sc > 2 ? 2 : 1 });
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 2; i++) {
    const near = 5 * sc + i * 4 * sc + Math.round((1 - beat) * 2) * sc;
    chevron(p, Math.round(cx + side * (w / 2 + near)), y, sc, -side, i ? OR : YL);
  }
}
/** Seven rows high and three wide, pointing to `dir`. */
function chevron(p: Painter, x: number, y: number, s: number, dir: number, col: string): void {
  for (let pass = 0; pass < 2; pass++) for (let r = 0; r < 7; r++) {
    const at = x + dir * (3 - Math.abs(r - 3)) * s - s, o = pass ? 0 : 1;
    p.rect(at - o, y + r * s - o, 2 * s + 2 * o, s + 2 * o, pass ? col : INK);
  }
}
/** The foot of the screen is under water: dark enough to read on, with a line of foam on top. */
function water(k: Kit, top: number): void {
  const { p, L, t } = k, step = 3 * k.u;
  dim(p, { x: 0, y: top + 4, w: L.w, h: L.h - top - 4 }, 0.8);
  for (let x = 0; x < L.w; x += step) {
    const y = top + Math.round(Math.sin(x * 0.05 + t * 2.4) * 1.8 + Math.sin(x * 0.13 - t * 1.7) * 1.2);
    p.rect(x, y, step, top + 4 - y, '#04101f', 0.8);
    p.rect(x, y - 1, step, 1, CY, 0.75);
    if ((x / step + Math.floor(t * 5)) % 7 < 2) p.rect(x, y - 2, step, 1, FW, 0.8);
  }
}
/** Instructions and options, one under the other. */
function tallFoot(k: Kit, top: number): void {
  const { L, u } = k, c = L.clear, cx = middle(c);
  instructions(k, cx, top + 9 * u, ROWS);
  choiceRow(k, [guideChoice(k), soundChoice(k), RADIO, ...tableChoice(k)], cx, bottom(c) - 4 * u - finger(L) / 2, choiceW(u, 9), c);
}
/** Sideways there is little height: the options go to either side of the instructions. */
function wideFoot(k: Kit, top: number): void {
  const { L, u } = k, c = L.clear, cx = middle(c), w = choiceW(u, 9), gap = 6 * u, h = 20 * u;
  const options = [guideChoice(k), soundChoice(k), RADIO, ...tableChoice(k)];
  instructions(k, cx, top + 7 * u, ROWS);
  const inner = 134 * u + gap, most = Math.ceil(options.length / 2), lefts = options.length - most;
  if (c.w / 2 < inner + most * (w + gap)) {
    // no room beside them either: the options go up to the corners, either side of the name, one under the other
    const row = (i: number): Rect => ({ x: i ? right(c) - gap - w : c.x + gap, y: c.y + gap + Math.max(0, i - 1) * (Math.max(h, finger(L)) + u), w, h });
    options.forEach((o, i) => choice(k, o, row(i), c));
    return;
  }
  const y = Math.round((top + bottom(c)) / 2) + u - h / 2;
  options.forEach((o, i) => choice(k, o, { x: Math.round(i < lefts ? cx - inner + gap - (lefts - i) * (w + gap) : cx + inner + (i - lefts) * (w + gap)), y, w, h }, c));
}
function instructions(k: Kit, cx: number, y: number, rows: number): void {
  const { u } = k, pg = page(k, rows);
  pg.lines.forEach((ln, i) => text(k.p, ln.s, cx, y + i * 11 * u, { sc: u, col: ln.col, align: 'c' }));
  pips(k, cx, y + rows * 11 * u, pg.at, pg.of);
}
/** All of them at once, where there is a page to put them on. */
function howTo(k: Kit, a: Rect): void {
  HOW_TO.forEach((ln, i) => text(k.p, ln.s, a.x + a.w / 2, a.y + 6 + i * 12, { col: ln.col, align: 'c' }));
}

/* ---------- pause ---------- */

export function drawPause(k: Kit): void {
  const { p, g, L, u } = k, { ride } = L, mid = middle(L.clear), in_ = clamp(g.pause.t / 0.18, 0, 1);
  // the light comes back as it counts down
  const left = g.pause.resume / RESUME_BEAT, dark = left > 0 ? 0.3 + 0.14 * left : 0.72;
  dim(p, L.deck ? ride : whole(k), dark * in_);
  if (left > 0) {
    const n = Math.ceil(left), fresh = left - (n - 1) > 0.6;
    text(p, n, mid, ride.y + ride.h * 0.4 - (fresh ? 4 : 0), { sc: (fresh ? 5 : 4) * u, col: YL, align: 'c', out: INK });
    return;
  }
  text(p, 'PAUSED', mid, ride.y + ride.h * 0.4 - (1 - in_) * 12, { sc: 3 * u, col: CY, align: 'c', out: INK });
  if (L.deck) return;
  text(p, 'TAP TO RESUME', mid, L.h * 0.4 + 34 * u, { sc: u, align: 'c' });
  const table = tableChoice(k), feel = [handChoice(k), hapticsChoice(k)];
  // as many beside each other as fit
  const fit = (n: number, chars: number): boolean => n * (choiceW(u, chars) + 6 * u) < L.clear.w, first = [soundChoice(k), RADIO, QUIT];
  const rows = fit(4, 9) && !table.length ? [[...first, PRIVACY], feel] : fit(3, 13) ? [[...first, ...table], [...feel, PRIVACY]] : fit(3, 9) ? [first, feel, [...table, PRIVACY]]
    : [first.slice(0, 2), feel, [QUIT, PRIVACY], table].filter((list) => list.length);
  const row = Math.max(20 * u, finger(L)) + 4 * u, y = Math.min(Math.round(L.h * 0.4 + 70 * u), bottom(L.clear) - Math.ceil((rows.length - 0.5) * row));
  rows.forEach((list, i) => choiceRow(k, list, mid, y + i * row, choiceW(u, i ? 13 : list.length > 2 ? 9 : 11), L.clear));
}
const QUIT: Choice = { act: 'quit', label: 'QUIT RUN', on: false };
export function drawPauseDeck(k: Kit): void {
  drawMenuDeck(k, {
    info: (a) => howTo(k, a), infoH: 110, choices: [soundChoice(k), RADIO, QUIT, ...tableChoice(k), handChoice(k), hapticsChoice(k), PRIVACY],
    main: { act: 'resume', label: 'RESUME', look: CALM, col: CY, blinks: false }, ready: true,
  });
}

/* ---------- the end ---------- */

interface Row { name: string; val: string; col: string }
export function resultRows(g: Game): Row[] {
  const { run } = g, lv = curLevel(g), counted = 1 - Math.pow(1 - clamp((g.over.t - ROWS_AT) / 0.8, 0, 1), 3);
  const rows: Row[] = [
    { name: 'SCORE', val: fmt(Math.round(run.score * counted)), col: FW },
    { name: 'TIME', val: mmss(run.t), col: FW },
    { name: 'DISTANCE', val: fmt(Math.round(g.rider.dist / 10)) + 'M', col: FW },
    { name: 'RINGS', val: String(run.ringsTotal), col: YL },
    { name: 'FEEDINGS', val: String(run.fedBanks), col: CY },
    { name: 'REACHED', val: `LV ${lv.idx + 1}/${MAX_LEVEL}`, col: YL },
    { name: 'ZONE', val: lv.name + ' ' + lv.actName, col: AG },
  ];
  if (run.bestTrickName) rows.push({ name: 'BEST TRICK', val: run.bestTrickName, col: MG });
  if (run.stars) rows.push({ name: 'STARS', val: String(run.stars), col: YL });
  return rows;
}
const LINE = 13, BEST_H = 26, RESULTS_H = 9 * LINE + BEST_H, EPITAPH_W = 126;

/** Before this a tap could still be meant for the ride. */
const AGAIN_AT = 0.8;
export function drawOver(k: Kit): void {
  const { p, g, L, u } = k, { ride } = L, c = L.clear, mid = middle(c), t = g.over.t;
  dim(p, L.deck ? ride : whole(k), clamp(t / 0.5, 0, 0.8));
  if (t < 0.15) return;
  if (L.deck) { epitaph(k, mid, L.clear.y + Math.max(8, Math.round((c.h - 150) / 2))); return; }
  const again = t > AGAIN_AT && blink(k.t, 1.8);
  if (L.shape === 'wide') {
    // what happened on the left, how you did on the right (wide enough for the longest trick), the pair in the middle
    const w = clamp(c.w - EPITAPH_W * u - 40 * u, 156 * u, 200 * u), gap = clamp(c.w - EPITAPH_W * u - w - 16 * u, 8 * u, 48 * u);
    const from = Math.round(mid - (EPITAPH_W * u + gap + w) / 2), x = from + EPITAPH_W * u + gap;
    const cy = Math.round(c.y + (c.h - 34 * u) / 2), h = Math.min(RESULTS_H * u, c.h - 40 * u);
    epitaph(k, Math.round(from + (EPITAPH_W * u) / 2), Math.max(c.y + 8, cy - 70 * u));
    results(k, { x, y: Math.round(cy - h / 2), w, h });
    if (again) text(p, 'TAP TO RIDE AGAIN', mid, bottom(c) - 26 * u, { sc: 2 * u, col: CY, align: 'c', out: INK });
    return;
  }
  // the block floats a little above the middle of the room over the last line
  const block = (58 + PORTRAIT + RESULTS_H) * u;
  const foot = Math.min(Math.max(c.y + block + 14 * u, ride.y + ride.py + 30), bottom(c) - 18 * u);
  const w = Math.min(c.w - 32, 290 * u), y = Math.round(c.y + Math.max(6, (foot - c.y - block) * 0.4));
  results(k, { x: Math.round(mid - w / 2), y: y + epitaph(k, mid, y) + 12 * u, w, h: RESULTS_H * u });
  if (again) text(p, 'TAP TO RIDE AGAIN', mid, foot, { sc: 2 * u, col: CY, align: 'c', out: INK });
}
export function drawOverDeck(k: Kit): void {
  drawMenuDeck(k, {
    info: (a) => results(k, { x: a.x + 6, y: a.y + 5, w: a.w - 12, h: RESULTS_H }), infoH: RESULTS_H + 12,
    choices: [guideChoice(k), soundChoice(k), RADIO, ...tableChoice(k)],
    main: { act: 'start', label: 'TAP TO RIDE AGAIN', look: GO, col: CY, blinks: true }, ready: k.g.over.t > AGAIN_AT,
  });
}

/** The first time it is always the first. None may be longer than that one: the smallest screens have no room for it. */
export const EPITAPHS = ['THE OCEAN ALWAYS WINS', 'NEEDED MORE SALT', 'WOULD EAT AGAIN', 'YOU WERE THE SPECIAL', 'BEST SERVED WET', 'TELL MY SKI GOODBYE', 'A BALANCED BREAKFAST', 'TASTES LIKE SUNSCREEN'];
const epitaphOf = (g: Game): string => (g.run.hi <= 0 ? EPITAPHS[0]! : EPITAPHS[Math.floor(g.run.t * 7 + g.run.score) % EPITAPHS.length]!);
/** Room for the portrait, in pixels of the smallest text. */
const PORTRAIT = 88;
/** What got you, with its portrait. Returns how tall that is. */
function epitaph(k: Kit, cx: number, y: number): number {
  const { p, g, u } = k, s = 2 * u, t = g.over.t, eaten = g.over.why === 'EATEN';
  const drop = (1 - eased(t, 0.15, 0.4)) * 80, show = clamp((t - 0.3) / 0.25, 0, 1);
  text(p, eaten ? 'EATEN' : 'BOOM', cx, y - drop, { sc: 4 * u, col: eaten ? MG : OR, align: 'c', out: INK });
  // the big word swings a little too low before it settles
  const why = eaten ? epitaphOf(g) : 'THE RAIDER GOT YOU';
  if (t > 0.5) text(p, why, cx, y + 34 * u, { sc: u, col: '#7ab8d8', align: 'c' });
  const spr = eaten ? STILLS.shark() : STILLS.raider(), by = eaten ? u : s, w = spr.w * by, h = spr.h * by, room = PORTRAIT * u;
  p[eaten ? 'lit' : 'img'](spr, Math.round(cx - w / 2), Math.round(y + 46 * u + (room - h) / 2 + (1 - show) * 12), w, h, show);
  return 46 * u + room;
}
/** The rows run from edge to edge of `a`, closer together if it is low, then the best score. */
function results(k: Kit, a: Rect): void {
  const { p, g, u } = k, rows = resultRows(g), t = g.over.t, line = Math.floor((a.h - BEST_H * u) / 9);
  rows.forEach((r, i) => {
    const age = t - (ROWS_AT + i * ROW_STEP);
    if (age < 0) return;
    const off = Math.round((1 - clamp(age / 0.12, 0, 1)) * 14), y = a.y + i * line;
    text(p, r.name, a.x - off, y, { sc: u, col: '#7ab8d8' });
    text(p, r.val, right(a) + off, y, { sc: u, col: r.col, align: 'r' });
  });
  const end = a.y + rows.length * line + 6 * u, allIn = t - (ROWS_AT + rows.length * ROW_STEP), cx = a.x + a.w / 2;
  const sc = (allIn < 0.1 ? 3 : 2) * u;
  if (allIn > 0 && g.run.newHi) text(p, 'NEW BEST!', cx, end, { sc, col: YL, align: 'c', out: INK, wave: 1, t: k.t });
  else if (allIn > 0) text(p, 'BEST ' + fmt(g.run.hi), cx, end + 4 * u, { sc: u, col: YL, align: 'c' });
}
