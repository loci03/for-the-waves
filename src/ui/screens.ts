import { AG, CY, FW, INK, MG, OR, YL } from '../core/palette';
import { clamp, easeOutBack, fmt, mmss } from '../core/math';
import { MAX_LEVEL } from '../core/levels';
import { sprFin, sprJaw, sprRaider } from '../art';
import { RESUME_BEAT } from '../sim/game';
import { ROWS_AT, ROW_STEP, curLevel } from '../sim/progress';
import type { Game } from '../sim/types';
import { drawMenuDeck } from './deck';
import { HOW_TO, page, pips } from './hints';
import type { Rect } from './layout';
import {
  CALM, GO, blink, bottom, choice, choiceRow, choiceW, dim, finger, guideChoice, right, soundChoice, tableChoice,
  type Choice, type Kit,
} from './kit';
import { text } from './text';

/* Title, pause and results. Each fills a whole screen, or keeps to its halves when the screen is folded. */

const middle = (r: Rect): number => Math.round(r.x + r.w / 2);
const whole = (k: Kit): Rect => ({ x: 0, y: 0, w: k.L.w, h: k.L.h });
/** How far something has come in, starting at `at` and overshooting a little. */
const eased = (t: number, at: number, dur: number): number => easeOutBack(clamp((t - at) / dur, 0, 1));

/* ---------- title ---------- */

export function drawTitle(k: Kit): void {
  const { L, g, t } = k, { ride } = L;
  passingFin(k);
  if (L.deck) {
    const sub = g.run.hi > 0 ? 'BEST ' + fmt(g.run.hi) : '';
    logo(k);
    drawMenuDeck(k, {
      info: (a) => howTo(k, a), infoH: 110, choices: [guideChoice(k), soundChoice(k), ...tableChoice(k)],
      main: { act: 'start', label: 'TAP TO RIDE', look: GO, col: YL, blinks: true, sub }, ready: true,
    });
    return;
  }
  logo(k);
  // the foot of a tall screen is the better one, wherever it leaves the ski and the call to ride in the open
  const roomy = bottom(L.clear) - tallFootH(k) - 24 * k.u > ride.y + ride.h * 0.56 + 26;
  const top = L.shape !== 'wide' || roomy ? tallFoot(k) : wideFoot(k);
  if (t < 0.8 || (t > 1.5 && !blink(t, 1.6))) return;
  text(k.p, 'TAP TO RIDE', middle(L.clear), top - 20 * k.u, { sc: 2 * k.u, col: YL, align: 'c', out: INK });
}

/** Drops in one line at a time: FOR THE stands on the horizon, WAVES floats on the water. Bigger on bigger screens. */
function logo(k: Kit): void {
  const { p, t, L } = k, s = clamp(Math.floor(Math.min(L.ride.w, L.ride.h) / 130), 2, 5), cx = middle(L.clear);
  const rim = s > 2 ? 2 : 1, y = Math.max(L.clear.y + 6, L.ride.y + L.ride.hor - 8 * s);
  text(p, 'FOR THE', cx, y - (1 - eased(t, 0.1, 0.45)) * 70, { sc: s, align: 'c', out: INK, wave: 1, t });
  const low = y + 10 * s - (1 - eased(t, 0.22, 0.55)) * 100;
  text(p, 'WAVES', cx, low, { sc: 2 * s, col: CY, align: 'c', out: MG, rim, wave: 2, t });
  if (t > 0.6) text(p, 'OPEN WATER', cx, y + 27 * s + 4, { sc: Math.max(k.u, s >> 1), col: MG, align: 'c', out: INK });
}
/** The shark is out there. */
function passingFin(k: Kit): void {
  const { p, t, L: { ride } } = k, x = ride.x + Math.round((t * 14) % (ride.w + 60)) - 30, y = ride.y + Math.round(ride.h * 0.68);
  p.clip(ride.x, ride.y, ride.w, ride.h);
  p.lit(sprFin, x, y - 14, sprFin.w * 2, sprFin.h * 2, 0.85);
  for (let i = 1; i < 8; i++) p.rect(x + 13 - i * 2, y + 14 + i, i * 3, 1, FW, 0.4);
  p.unclip();
}
/** A dark strip along the bottom to read on. Returns its top. */
function strip(k: Kit, top: number): number {
  const { p, L } = k;
  dim(p, { x: 0, y: top, w: L.w, h: L.h - top }, 0.72);
  p.rect(0, top, L.w, 1, CY, 0.35);
  return top;
}
const ROWS = 4;
const tallFootH = (k: Kit): number => finger(k.L) + (ROWS * 11 + 22 + (k.g.run.hi > 0 ? 12 : 0)) * k.u;
/** Instructions, best score and options, one under the other. */
function tallFoot(k: Kit): number {
  const { L, g, u } = k, c = L.clear, cx = middle(c), btn = finger(L), top = strip(k, bottom(c) - tallFootH(k));
  instructions(k, cx, top + 7 * u, ROWS);
  if (g.run.hi > 0) text(k.p, 'BEST ' + fmt(g.run.hi), cx, top + (ROWS * 11 + 14) * u, { sc: u, col: YL, align: 'c' });
  const list = [guideChoice(k), soundChoice(k), ...tableChoice(k)];
  choiceRow(k, list, cx, bottom(c) - 4 * u - btn / 2, choiceW(u, 9), c);
  return top;
}
/** Sideways there is little height: the options go to either side of the instructions. */
function wideFoot(k: Kit): number {
  const { L, g, u } = k, c = L.clear, cx = middle(c), w = choiceW(u, 9), gap = 6 * u;
  const options = [guideChoice(k), soundChoice(k), ...tableChoice(k)];
  if (c.w < 264 * u + 2 * (w + 2 * gap)) {
    // no room beside them either: the options go up to the corners
    const top = strip(k, bottom(c) - 45 * u);
    instructions(k, cx, top + 5 * u, 2);
    if (g.run.hi > 0) text(k.p, 'BEST ' + fmt(g.run.hi), cx, top + 33 * u, { sc: u, col: YL, align: 'c' });
    choice(k, options[0]!, { x: c.x + gap, y: c.y + gap, w, h: 20 * u }, c);
    choice(k, options[1]!, { x: right(c) - gap - w, y: c.y + gap, w, h: 20 * u }, c);
    return top;
  }
  const best = g.run.hi > 0 ? 11 * u : 0, top = strip(k, bottom(c) - (52 + best) * u);
  const cy = Math.round((top + bottom(c)) / 2), h = 20 * u;
  instructions(k, cx, top + 5 * u, 4);
  if (best) text(k.p, 'BEST ' + fmt(g.run.hi), cx, bottom(c) - 9 * u, { sc: u, col: YL, align: 'c' });
  const inner = 140 * u + gap, slot = (x: number): Rect => ({ x: Math.round(x), y: cy - h / 2, w, h });
  choice(k, options[0]!, slot(Math.max(c.x + gap, cx - inner - w)), c);
  choice(k, options[1]!, slot(Math.min(right(c) - gap - w, cx + inner)), c);
  if (options[2]) choice(k, options[2], slot(Math.min(right(c) - gap - w, cx + inner + w + gap)), c);
  return top;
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
  const list = [soundChoice(k), QUIT, ...tableChoice(k)];
  choiceRow(k, list, mid, Math.round(L.h * 0.4 + 70 * u), choiceW(u, L.canTable ? 9 : 11), L.clear);
}
const QUIT: Choice = { act: 'quit', label: 'QUIT RUN', on: false };
export function drawPauseDeck(k: Kit): void {
  drawMenuDeck(k, {
    info: (a) => howTo(k, a), infoH: 110, choices: [soundChoice(k), QUIT, ...tableChoice(k)],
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
  const block = (58 + sprJaw.h * 2 + RESULTS_H) * u;
  const foot = Math.min(Math.max(c.y + block + 14 * u, ride.y + ride.py + 30), bottom(c) - 18 * u);
  const w = Math.min(c.w - 32, 290 * u), y = Math.round(c.y + Math.max(6, (foot - c.y - block) * 0.4));
  results(k, { x: Math.round(mid - w / 2), y: y + epitaph(k, mid, y) + 12 * u, w, h: RESULTS_H * u });
  if (again) text(p, 'TAP TO RIDE AGAIN', mid, foot, { sc: 2 * u, col: CY, align: 'c', out: INK });
}
export function drawOverDeck(k: Kit): void {
  drawMenuDeck(k, {
    info: (a) => results(k, { x: a.x + 6, y: a.y + 5, w: a.w - 12, h: RESULTS_H }), infoH: RESULTS_H + 12,
    choices: [guideChoice(k), soundChoice(k), ...tableChoice(k)],
    main: { act: 'start', label: 'TAP TO RIDE AGAIN', look: GO, col: CY, blinks: true }, ready: k.g.over.t > AGAIN_AT,
  });
}

/** What got you, with its portrait. Returns how tall that is. */
function epitaph(k: Kit, cx: number, y: number): number {
  const { p, g, u } = k, s = 2 * u, t = g.over.t, eaten = g.over.why === 'EATEN';
  const drop = (1 - eased(t, 0.15, 0.4)) * 80, show = clamp((t - 0.3) / 0.25, 0, 1);
  text(p, eaten ? 'EATEN' : 'BOOM', cx, y - drop, { sc: 4 * u, col: eaten ? MG : OR, align: 'c', out: INK });
  // the big word swings a little too low before it settles
  const why = eaten ? 'THE OCEAN ALWAYS WINS' : 'THE RAIDER GOT YOU';
  if (t > 0.5) text(p, why, cx, y + 34 * u, { sc: u, col: '#7ab8d8', align: 'c' });
  const spr = eaten ? sprJaw : sprRaider, w = spr.w * s, h = spr.h * s, room = sprJaw.h * s;
  p.lit(spr, Math.round(cx - w / 2), Math.round(y + 46 * u + (room - h) / 2 + (1 - show) * 12), w, h, show);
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
