import { AG, CY, FW, INK, MG, OR, YL } from '../core/palette';
import { clamp } from '../core/math';
import type { Painter } from '../gfx/painter';
import { STATIONS } from '../audio/radio';
import type { HowTo } from './hints';
import { choiceW, dim, finger, outline, tap, type Kit } from './kit';
import type { Rect } from './layout';
import { text, textW } from './text';

/* The radio: a dial to pick a station on, over the title or the pause menu, and a line about each new song while you ride. */

/** What the radio is doing, for the screen. */
export interface Tuned {
  /** The dial is up. */
  open: boolean;
  /** Which of `STATIONS` it is on. */
  at: number;
  song: string; by: string;
  /** Seconds since this song came on. */
  since: number;
  /** There is a next one to go to. */
  more: boolean;
}

/** Every station has its color on the dial. */
const TINT = [CY, YL, OR, '#8f9bff', '#ff7ab4', '#ff5a4a', AG, '#e6c88a', '#8fa2b4'] as const;
const OFF = STATIONS.length - 1, ACROSS = 3, DOWN = Math.ceil(STATIONS.length / ACROSS);

export function note(p: Painter, x: number, y: number, s: number, col: string): void {
  p.rect(x + 2 * s, y, 4 * s, 2 * s, col); p.rect(x + 2 * s, y, s, 6 * s, col); p.rect(x + 5 * s, y, s, 5 * s, col);
  p.rect(x, y + 5 * s, 3 * s, 2 * s, col); p.rect(x + 3 * s, y + 4 * s, 3 * s, 2 * s, col);
}
/** Bars that dance while there is music. */
function bars(k: Kit, x: number, y: number, n: number, col: string, on: boolean): void {
  for (let i = 0; i < n; i++) {
    const h = on ? 1 + Math.round((Math.sin(k.t * (7 + (i % 3) * 2.3) + i * 1.9) * 0.5 + 0.5) * 7) : 1;
    k.p.rect(x + i * 3 * k.u, y + (8 - h) * k.u, 2 * k.u, h * k.u, col);
  }
}

/** The dial, over everything else: whatever was there cannot be tapped until it is put away. */
export function drawDial(k: Kit): void {
  const { p, L, u, opts: { radio } } = k;
  k.buttons.length = 0;
  dim(p, { x: 0, y: 0, w: L.w, h: L.h }, 0.86);
  // half folded it goes to the half that lies under your thumbs
  const a = L.deck ?? L.clear, gap = 4 * u, w = Math.min(choiceW(u, 9) + 20 * u, Math.floor((a.w - 2 * gap - 8 * u) / ACROSS));
  const room = a.h - 58 * u, h = Math.floor(clamp((room - DOWN * gap) / (DOWN + 1), Math.min(finger(L), 20 * u), Math.max(finger(L), 34 * u)));
  const wide = ACROSS * (w + gap) - gap, high = 46 * u + (DOWN + 1) * (h + gap), cx = Math.round(a.x + a.w / 2), x0 = Math.round(cx - wide / 2);
  let y = Math.round(a.y + Math.max(4 * u, (a.h - high) / 2));

  const col = TINT[radio.at]!, silent = radio.at === OFF;
  text(p, 'RADIO', cx, y, { sc: 2 * u, col: CY, align: 'c', out: INK });
  bars(k, x0, y + 4 * u, 9, col, !silent); bars(k, x0 + wide - 26 * u, y + 4 * u, 9, col, !silent);
  y += 21 * u;
  const now = silent ? 'JUST YOU AND THE SEA' : radio.song + (radio.by && textW(`${radio.song} - ${radio.by}`, u) < wide ? ' - ' + radio.by : '');
  text(p, now, cx, y, { sc: u, col, align: 'c' });
  y += 17 * u;

  STATIONS.forEach((s, i) => {
    const r = { x: x0 + (i % ACROSS) * (w + gap), y: y + Math.floor(i / ACROSS) * (h + gap), w, h };
    const on = i === radio.at, tint = TINT[i]!;
    p.rect(r.x, r.y, r.w, r.h, INK);
    if (on) p.rect(r.x + u, r.y + u, r.w - 2 * u, r.h - 2 * u, tint, 0.22);
    outline(p, r, on ? 2 * u : u, on ? tint : '#33475a');
    text(p, s.name, r.x + r.w / 2, r.y + Math.round((h - 7 * u) / 2), { sc: u, col: on ? FW : tint, align: 'c' });
    tap(k, `tune ${i}`, r, a);
  });
  y += DOWN * (h + gap);
  const half = Math.floor((wide - gap) / 2);
  foot(k, { x: x0, y, w: half, h }, 'NEXT SONG', radio.more ? YL : '#33475a');
  if (radio.more) tap(k, 'skip', { x: x0, y, w: half, h }, a);
  foot(k, { x: x0 + half + gap, y, w: wide - half - gap, h }, 'DONE', FW);
  tap(k, 'radio', { x: x0 + half + gap, y, w: wide - half - gap, h }, a);
}
function foot(k: Kit, r: Rect, label: string, col: string): void {
  k.p.rect(r.x, r.y, r.w, r.h, INK);
  outline(k.p, r, k.u, col);
  text(k.p, label, r.x + r.w / 2, r.y + Math.round((r.h - 7 * k.u) / 2), { sc: k.u, col, align: 'c' });
}

/** For how long a new song is announced. */
const NEWS = 3.6;
/** The name of a song that has just come on, to be said under the ski. */
export function news({ opts: { radio, sound } }: Kit): HowTo | null {
  return sound && radio.song && radio.at !== OFF && radio.since < NEWS ? { s: radio.song, col: TINT[radio.at]!, note: true } : null;
}
/** On the dashboard the button is a small set with an aerial. */
export function setIcon(p: Painter, cx: number, cy: number, s: number, on: boolean): void {
  const col = on ? CY : '#4a5568';
  p.rect(cx - 7 * s, cy - 2 * s, 15 * s, 8 * s, col); p.rect(cx - 6 * s, cy - s, 13 * s, 6 * s, INK);
  p.rect(cx - 5 * s, cy, 4 * s, 4 * s, col); p.rect(cx + s, cy, 5 * s, s, on ? MG : col); p.rect(cx + s, cy + 2 * s, 5 * s, s, col);
  for (let i = 0; i < 4; i++) p.rect(cx + (3 + i) * s, cy - (3 + i) * s, s, s, col);
}
