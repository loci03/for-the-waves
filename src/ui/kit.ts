import { AG, CY, FW, INK, MG, OR } from '../core/palette';
import { TAU, clamp } from '../core/math';
import { Px } from '../gfx/px';
import type { Painter } from '../gfx/painter';
import type { View } from '../scene/view';
import type { Game } from '../sim/types';
import type { Layout, Rect } from './layout';
import type { Tuned } from './radio';
import { text } from './text';

/** Settings the screens show and change. */
export interface Options {
  sound: boolean; guide: boolean; table: boolean;
  /** The boost button is under the left thumb. */
  left: boolean;
  /** Off, light or full, or null where nothing can shake. */
  haptics: 0 | 1 | 2 | null;
  radio: Tuned;
  /** The first tap of a visit only wakes up the sound: a browser plays nothing before that. */
  asleep: boolean;
}
/** What a tap on something means. */
export type Action = 'start' | 'pause' | 'resume' | 'quit' | 'boost' | 'sound' | 'guide' | 'table' | 'hand' | 'haptics' | 'privacy'
  /** Puts up the dial or takes it away, goes to a station, goes to the next song. */
  | 'radio' | `tune ${number}` | 'skip';
export interface Button extends Rect { act: Action }

/** Everything a screen or gauge needs to draw itself this frame. */
export interface Kit {
  p: Painter; g: Game; L: Layout; opts: Options; buttons: Button[];
  /** The clock, for blinking and bobbing. */
  t: number;
  /** Size of the small print on this screen, and of every gauge around it. */
  u: number;
  /** Column the ride's own readouts are centred on: where the ski is. */
  mid: number;
  /** The camera, to put gauges next to things in the world. */
  eye: View;
}

/** Smallest thing a finger can be asked to hit, and the smallest letters it is fair to print, in points. */
const FINGER = 44, SMALL_PRINT = 8.5;
/** From this many game pixels across, everything is drawn double, as on a phone held closer. */
const BIG_FRAME = 600;

export function smallPrint(L: Layout): number {
  return 7 / L.perPt < SMALL_PRINT || Math.min(L.w, L.h) >= BIG_FRAME ? 2 : 1;
}
export const finger = (L: Layout): number => Math.ceil(FINGER * L.perPt - 1e-6);

/** `hz` flips a second. */
export const blink = (t: number, hz: number): boolean => Math.floor(t * hz) % 2 === 0;
export const right = (r: Rect): number => r.x + r.w;
export const bottom = (r: Rect): number => r.y + r.h;

/** Makes a drawing tappable: at least a fingertip big, and never outside `within`. */
export function tap(k: Kit, act: Action, r: Rect, within: Rect): void {
  const min = finger(k.L), w = Math.max(min, Math.round(r.w)), h = Math.max(min, Math.round(r.h));
  k.buttons.push({
    act, w, h,
    x: clamp(Math.round(r.x + (r.w - w) / 2), within.x, right(within) - w),
    y: clamp(Math.round(r.y + (r.h - h) / 2), within.y, bottom(within) - h),
  });
}

/* ---------- buttons and plates ---------- */

export function outline(p: Painter, r: Rect, th: number, col: string, alpha = 1): void {
  p.rect(r.x, r.y, r.w, th, col, alpha); p.rect(r.x, r.y + r.h - th, r.w, th, col, alpha);
  p.rect(r.x, r.y + th, th, r.h - th * 2, col, alpha); p.rect(r.x + r.w - th, r.y + th, th, r.h - th * 2, col, alpha);
}

export interface Plate { rim: string; face: string; notch: string }
export const LIT: Plate = { rim: '#241206', face: '#3a1c08', notch: OR };
export const FIRING: Plate = { rim: '#241206', face: '#ff8a1f', notch: OR };
export const COLD: Plate = { rim: '#14161d', face: '#1b1f28', notch: '#39404f' };
export const CALM: Plate = { rim: '#0c1a28', face: '#10283a', notch: '#2f8fa8' };
export const GO: Plate = { rim: '#062417', face: '#0a3a28', notch: AG };
export const STOP: Plate = { rim: '#240612', face: '#3a0a1c', notch: MG };
/** A physical button: dark bezel, lit face, a notch in each corner. */
export function plate(p: Painter, r: Rect, s: number, look: Plate): void {
  p.rect(r.x, r.y, r.w, r.h, INK);
  p.rect(r.x + 2 * s, r.y + 2 * s, r.w - 4 * s, r.h - 4 * s, look.rim);
  p.rect(r.x + 4 * s, r.y + 4 * s, r.w - 8 * s, r.h - 8 * s, look.face);
  for (const x of [r.x + 2 * s, right(r) - 5 * s]) {
    for (const y of [r.y + 2 * s, bottom(r) - 5 * s]) p.rect(x, y, 3 * s, 3 * s, look.notch);
  }
}

export interface Choice { act: Action; label: string; on: boolean }
export const choiceW = (u: number, chars: number): number => (chars * 6 + 8) * u;
/** One of the options: a thin frame around its name, green while it is on. Leaving is no option that is off: it is lit. */
export function choice(k: Kit, c: Choice, r: Rect, within: Rect): void {
  const { p, u } = k, quit = c.act === 'quit' || c.act === 'privacy' || c.act === 'radio', edge = quit ? '#7a8a9a' : '#4a5c6e', col = quit ? FW : '#8fa2b4';
  p.rect(r.x, r.y, r.w, r.h, INK);
  outline(p, r, u, c.on ? AG : edge);
  text(p, c.label, r.x + r.w / 2, r.y + Math.round((r.h - 7 * u) / 2), { sc: u, col: c.on ? AG : col, align: 'c' });
  tap(k, c.act, r, within);
}
/** Options side by side, centred on `cx`, with their middles at `cy`. The short word RADIO needs less room than the others. */
export function choiceRow(k: Kit, list: readonly Choice[], cx: number, cy: number, w: number, within: Rect): void {
  const h = 20 * k.u, gap = 6 * k.u, wide = (c: Choice): number => (c.act === 'radio' ? Math.min(w, choiceW(k.u, 7)) : w);
  let x = Math.round(cx - (list.reduce((all, c) => all + wide(c) + gap, 0) - gap) / 2);
  for (const c of list) { choice(k, c, { x, y: Math.round(cy - h / 2), w: wide(c), h }, within); x += wide(c) + gap; }
}
const onOff = (k: Kit, act: 'sound' | 'guide' | 'table'): Choice => (
  { act, label: `${act.toUpperCase()} ${k.opts[act] ? 'ON' : 'OFF'}`, on: k.opts[act] });
export const soundChoice = (k: Kit): Choice => onOff(k, 'sound');
export const guideChoice = (k: Kit): Choice => onOff(k, 'guide');
export const handChoice = (k: Kit): Choice => ({ act: 'hand', label: k.opts.left ? 'LEFT HAND' : 'RIGHT HAND', on: true });
export const hapticsChoice = ({ opts: { haptics: h } }: Kit): Choice => (
  { act: 'haptics', label: 'HAPTICS ' + (h === null ? 'N/A' : ['OFF', 'LIGHT', 'FULL'][h]!), on: !!h });
export const RADIO: Choice = { act: 'radio', label: 'RADIO', on: false };
/** The App Store wants it to be easy to find inside the app. */
export const PRIVACY: Choice = { act: 'privacy', label: 'PRIVACY', on: false };
/** Nothing to switch once the phone itself says that it is half folded. */
export const tableChoice = (k: Kit): Choice[] => (k.L.canTable && (k.opts.table || !k.L.deck) ? [onOff(k, 'table')] : []);

/* ---------- little pictures ---------- */

/** The tip of a fin, for the mark that creeps along the ring bar. */
const FIN = Px.rows([
  '....K..',
  '..KKSK.',
  '.KSSsK.',
  'KSSsKK.',
  'KSssssK',
], { K: INK, S: '#8fa8bd', s: '#5d7488' });

export function pauseIcon(p: Painter, cx: number, cy: number, s: number, col: string = FW): void {
  const x = Math.round(cx - 3 * s), y = Math.round(cy - 3.5 * s);
  p.rect(x - s, y - 1, 3 * s + 2, 7 * s + 2, INK, 0.6); p.rect(x + 3 * s, y - 1, 3 * s + 2, 7 * s + 2, INK, 0.6);
  p.rect(x, y, 2 * s, 7 * s, col); p.rect(x + 4 * s, y, 2 * s, 7 * s, col);
}
const HORN = [[0, 2, 2, 3], [2, 1, 1, 5], [3, 0, 2, 7]] as const;
const WAVES = [[6, 2, 1, 3], [7, 1, 1, 1], [8, 2, 1, 3], [7, 5, 1, 1]] as const;
const MUTED = [
  [6, 1, 1, 1], [7, 2, 1, 1], [8, 3, 1, 1], [7, 4, 1, 1], [6, 5, 1, 1], [8, 1, 1, 1], [6, 3, 1, 1], [8, 5, 1, 1],
] as const;
export function speaker(p: Painter, cx: number, cy: number, s: number, on: boolean): void {
  const x = Math.round(cx - 4.5 * s), y = Math.round(cy - 3.5 * s);
  for (const [bx, by, w, h] of HORN) p.rect(x + bx * s, y + by * s, w * s, h * s, on ? CY : '#4a5568');
  for (const [bx, by, w, h] of on ? WAVES : MUTED) p.rect(x + bx * s, y + by * s, w * s, h * s, on ? CY : MG);
}
/* Straight up, a sixteenth to the right and an eighth to the right: turned and mirrored they make sixteen. */
const ARROWS = [[
  '......#......', '.....###.....', '....#####....', '...#######...', '..#########..', '.###########.', '.....###.....',
  '.....###.....', '.....###.....', '.....###.....', '.....###.....', '.....###.....', '.............',
], [
  '.........#...', '........##...', '......####...', '....######...', '..#########..', '....#######..', '.....######..',
  '.....###.###.', '....###....#.', '....###......', '...###.......', '...###.......', '.............',
], [
  '.............', '...########..', '....#######..', '.....######..', '......#####..', '.....######..', '....###.###..',
  '...###...##..', '..###.....#..', '.###.........', '.##..........', '.............', '.............',
]].map((rows) => Px.rows(rows, { '#': '#ffffff' }));
/** A solid arrow centred on (x, y) along `ang` (0 = up), `s` times its size, with a dark rim so that it reads over any sky. */
export function arrow(p: Painter, x: number, y: number, ang: number, col: string, s: number): void {
  const step = ((Math.round(ang / (TAU / 16)) % 16) + 16) % 16, part = step % 4, back = part === 3;
  const spr = ARROWS[back ? 1 : part]!, n = spr.w * s, o = -n / 2;
  p.push();
  p.translate(Math.round(x) + 0.5 * (s % 2), Math.round(y) + 0.5 * (s % 2));
  p.rotate((Math.floor(step / 4) + (back ? 1 : 0)) * (TAU / 4));
  if (back) p.scale(-1, 1);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) p.sil(spr, o + dx, o + dy, n, n, INK);
  p.sil(spr, o, o, n, n, col);
  p.pop();
}
/** The arrowhead that marks you on the big chart. */
export function dart(p: Painter, x: number, y: number, ang: number, col: string): void {
  const sin = Math.sin(ang), cos = Math.cos(ang), n = 7;
  for (let pass = 0; pass < 2; pass++) for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) {
    const along = dx * sin - dy * cos, off = Math.abs(dx * cos + dy * sin);
    if (along > 6.5 || along < -3 - off * 0.6 || off > (6.5 - along) * 0.45) continue;
    if (pass) p.rect(x + dx, y + dy, 1, 1, col); else p.rect(x + dx - 1, y + dy - 1, 3, 3, INK);
  }
}
const X_ROWS = [[0, 2], [0, 3], [1, 5], [2, 3], [1, 5], [0, 3], [0, 2]] as const;
/** A chunky 7x7 X, one for every two people you have upset. */
export function strike(p: Painter, x: number, y: number, s: number, col: string): void {
  // each row is given as its left piece; the right one mirrors it
  for (let pass = 0; pass < 2; pass++) X_ROWS.forEach(([at, w], i) => {
    for (const px of [at, 7 - at - w]) {
      if (pass) p.rect(x + px * s, y + i * s, w * s, s, col); else p.rect(x + px * s - 1, y + i * s - 1, w * s + 2, s + 2, INK);
    }
  });
}
const STAR = [[3, 0, 1, 1], [2, 1, 3, 1], [0, 2, 7, 1], [1, 3, 5, 1], [1, 4, 5, 1], [1, 5, 2, 1], [4, 5, 2, 1]] as const;
export function star(p: Painter, x: number, y: number, s: number, col: string): void {
  p.rect(x + 2 * s, y - s, 3 * s, 8 * s, INK); p.rect(x - s, y + s, 9 * s, 4 * s, INK);
  for (const [bx, by, w, h] of STAR) p.rect(x + bx * s, y + by * s, w * s, h * s, col);
}
/** A phone standing half folded on a table. */
export function laptopIcon(p: Painter, cx: number, cy: number, s: number, col: string): void {
  p.rect(cx - 6 * s, cy - 6 * s, 13 * s, 7 * s, col); p.rect(cx - 5 * s, cy - 5 * s, 11 * s, 5 * s, INK);
  p.rect(cx - 7 * s, cy + 2 * s, 15 * s, 4 * s, col); p.rect(cx - 5 * s, cy + 3 * s, 7 * s, 2 * s, INK);
}
/** A phone with a thumb on it, low on the left or on the right. */
export function handIcon(p: Painter, cx: number, cy: number, s: number, left: boolean, col: string): void {
  p.rect(cx - 9 * s, cy - 5 * s, 19 * s, 10 * s, col); p.rect(cx - 8 * s, cy - 4 * s, 17 * s, 8 * s, INK);
  p.rect(left ? cx - 7 * s : cx + 4 * s, cy - s, 4 * s, 4 * s, OR);
}
/** A phone that shakes: `h` lines on either side of it. */
export function shakeIcon(p: Painter, cx: number, cy: number, s: number, h: number, col: string): void {
  p.rect(cx - 3 * s, cy - 6 * s, 7 * s, 12 * s, col); p.rect(cx - 2 * s, cy - 5 * s, 5 * s, 9 * s, INK);
  for (let i = 1; i <= h; i++) for (const side of [-1, 1]) {
    p.rect(cx + side * (2 + 3 * i) * s, cy - (5 - i) * s, s, (9 - 2 * i) * s, col);
  }
}
export function fin(p: Painter, x: number, y: number, s: number): void {
  p.img(FIN, x - 3 * s, y - 5 * s, FIN.w * s, FIN.h * s);
}
export const lineH = (sc: number): number => sc * 8 + 2;
/** A dark sheet over part of the frame, for menus to be read on. */
export const dim = (p: Painter, r: Rect, a: number): void => p.rect(r.x, r.y, r.w, r.h, '#04070c', a);
