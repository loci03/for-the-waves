import { AG, CY, FW, INK, MG, OR, YL } from '../core/palette';
import { hexLerp } from '../core/color';
import { clamp, mmss } from '../core/math';
import { MAX_LEVEL } from '../core/levels';
import { GFIRE_F, RING_F } from '../art';
import { lootIcon } from '../scene/loot';
import { HEAT_LIMIT } from '../sim/law';
import { curLevel } from '../sim/progress';
import { CRUISE } from '../sim/rider';
import type { Painter } from '../gfx/painter';
import type { Game, LootKind } from '../sim/types';
import type { Rect } from './layout';
import { COLD, FIRING, LIT, blink, bottom, fin, outline, plate, right, star, strike, type Kit } from './kit';
import { text, textW } from './text';

/* The instruments, one function each. The ride and the deck arrange them differently. */

/** How the meter stands against the feeding clock. */
export interface Meter { fill: number; gone: number; left: string; count: string; bar: string; col: string; clock: string }
export function meter(g: Game): Meter {
  const { run } = g, t = g.t;
  const gone = 1 - clamp(run.cycleT / curLevel(g).cycle, 0, 1), fill = clamp(run.rings / run.quota, 0, 1);
  const done = run.rings >= run.quota;
  // rings you would have by now on a steady pace
  const short = run.quota * gone - run.rings;
  const behind = !done && short > run.quota * 0.12, dire = !done && (short > run.quota * 0.3 || run.cycleT < 40);
  return {
    fill, gone, left: mmss(run.cycleT),
    count: run.rings + '/' + run.quota + (behind && blink(t, 2) ? ' -' + Math.ceil(short) : ''),
    bar: done ? AG : dire && blink(t, 4) ? MG : hexLerp(YL, AG, fill),
    col: done ? AG : dire ? MG : behind ? OR : YL,
    clock: dire ? MG : behind ? OR : '#9fd0e8',
  };
}
/** The bar fills with rings, while a fin creeps along it with the time that is gone. */
export function ringBar(k: Kit, m: Meter, r: Rect): void {
  const { p, g, u } = k, full = Math.round(r.w * m.fill), at = r.x + Math.round(r.w * m.gone);
  p.rect(r.x - 1, r.y - 1, r.w + 2, r.h + 2, INK);
  p.rect(r.x, r.y, r.w, r.h, '#0e2438');
  p.rect(r.x, r.y, full, r.h, m.bar);
  const pulse = g.run.ringPulse;
  if (pulse > 0) p.rect(Math.max(r.x, r.x + full - 5 * u), r.y - 1, 5 * u, r.h + 2, FW, pulse);
  p.rect(at, r.y, u, r.h, 'rgba(255,0,128,0.5)');
  fin(p, clamp(at, r.x + 3 * u, right(r) - 3 * u), r.y, u);
}
export function ringIcon(k: Kit, x: number, y: number, s: number): void {
  const f = RING_F[Math.floor(k.t * 7) % 4]!;
  k.p.img(f, x, y, f.w * s, f.h * s);
}
/** While it hunts you, what it wants. Empty once it has you. */
export function demand(g: Game): string {
  const K = g.shark;
  return K.st === 'deep' || K.st === 'eat' ? '' : 'FEED IT ' + Math.max(0, K.need) + ' RINGS!';
}

export const alarmW = (ask: string, u: number): number => textW(ask, u) + 12 * u;
/** The alarm that takes the place of the ring bar while it hunts you: a plate that blinks, to be read against any sky. */
export function alarm(k: Kit, ask: string, x: number, y: number): void {
  const { p, u } = k, w = alarmW(ask, u), col = blink(k.t, 4) ? MG : YL;
  p.rect(x, y, w, 15 * u, INK, 0.85);
  outline(p, { x, y, w, h: 15 * u }, u, col);
  text(p, ask, x + w / 2, y + 4 * u, { sc: u, col, align: 'c' });
}

export function levelLine(g: Game): { s: string; col: string } {
  const lv = curLevel(g);
  return { s: `${lv.name} ${lv.actName}  ${lv.idx + 1}/${MAX_LEVEL}`, col: lv.act === 2 ? '#d9a0c0' : '#8ab0cc' };
}

/* ---------- trouble with the law ---------- */

export const STRIKES = HEAT_LIMIT / 2;
/** Two people upset make one X, five X's bring the patrol. `slots` also shows the ones still to come. */
export function strikes(k: Kit, x: number, y: number, s: number, slots: boolean): number {
  const { p, g, t } = k, n = Math.min(STRIKES, Math.floor(g.run.heat / 2));
  for (let i = 0; i < (slots ? STRIKES : n); i++) {
    const hot = (n >= 4 || g.cops.length > 0) && blink(t, 5);
    strike(p, x + i * 9 * s, y, s, i >= n ? '#2a1722' : hot ? '#ff6a6a' : '#e02030');
  }
  return n;
}
/** Each clean getaway is a star; from the fourth on they are red. `slots` are places for the first few. */
export function stars(k: Kit, x: number, y: number, s: number, slots = 0): void {
  const n = k.g.run.stars;
  for (let i = 0; i < Math.max(n, slots); i++) star(k.p, x + i * 8 * s, y, s, i >= n ? '#1c2430' : i >= 3 ? '#ff2436' : YL);
}
/** Who is after you, and whether they can see you. */
export function wanted(k: Kit): { s: string; col: string }[] {
  const { cops } = k.g;
  if (!cops.length) return [];
  const who = cops.some((c) => c.kind !== 'police') ? 'MILITARY' : 'WANTED', PALE = '#fff6c0';
  if (cops.some((c) => c.st === 'chase')) return [{ s: who, col: blink(k.t, 7) ? '#39b6ff' : '#ff2436' }];
  return [{ s: who, col: PALE }, { s: 'STAY HIDDEN', col: PALE }];
}

/* ---------- what you are carrying ---------- */

const secs = (n: number): string => Math.ceil(n) + 'S';
export interface Perk {
  icon: LootKind | 'tricky'; s: string; col: string;
  /** What it is, if the icon alone does not say. */
  tag?: string;
}
export function perks(k: Kit): Perk[] {
  const { rider: r, comp } = k.g, list: Perk[] = [];
  if (r.turbo > 0) list.push({ icon: 'turbo', s: secs(r.turbo), col: blink(k.t, 6) ? OR : YL });
  if (comp && comp.dead <= 0) list.push({ icon: 'comp', s: secs(comp.t), col: AG });
  if (r.mk3 > 0) list.push({ icon: 'engine', tag: 'MK3', s: secs(r.mk3), col: OR });
  else if (r.engine > 0) list.push({ icon: 'engine', s: 'MK' + (r.engine + 1), col: CY });
  return list;
}
/** Everything there is to carry, always in the same place, so that a dashboard can show what is missing too. */
export function perkSlots(k: Kit): { name: string; icon: Perk['icon']; it: Perk | undefined }[] {
  const { trickyT } = k.g.run, have = perks(k);
  if (trickyT > 0) have.push({ icon: 'tricky', tag: 'X3', s: secs(trickyT), col: AG });
  return SLOTS.map(([icon, name]) => ({ name, icon, it: have.find((p) => p.icon === icon) }));
}
const SLOTS = [['tricky', 'TRICKY'], ['turbo', 'TURBO'], ['engine', 'ENGINE'], ['comp', 'FRIEND']] as const;
/** Middle of the icon at (x, y); the words follow it. */
/** Its picture at (x, y) with the words after it, or before it when it stands against the right edge. */
export function perk({ p }: Kit, { icon, tag, s: left, col }: Perk, x: number, y: number, s: number, before = false): void {
  perkIcon(p, icon, x, y, s, col);
  const at = before ? x - 9 * s : x + 11 * s;
  text(p, tag ? `${tag} ${left}` : left, at, y - Math.round(3.5 * s), { sc: s, col, align: before ? 'r' : 'l', out: INK });
}

export function perkIcon(p: Painter, icon: Perk['icon'], x: number, y: number, s: number, col: string): void {
  if (icon === 'tricky') star(p, x - 3 * s, y - 3 * s, s, col); else lootIcon(p, icon, x, y, s, col);
}

/* ---------- speed ---------- */

export const knots = (g: Game): number => Math.round(g.rider.spd * 0.3);
/** 0 at a cruise, 1 flat out. */
const warmth = (spd: number): number => clamp((spd - CRUISE + 10) / 200, 0, 1);
/** Gold at a cruise, hot pink flat out. */
export function heatOfSpeed(g: Game): { frac: number; col: string } {
  const frac = warmth(g.rider.spd);
  return { frac, col: hexLerp(YL, MG, Math.round(frac * 12) / 12) };
}
const TOP = 440, TICKS = 26;
/** A half-round dial standing on (cx, cy). */
export function speedDial(k: Kit, cx: number, cy: number, R: number): void {
  const { p, g } = k, now = clamp(g.rider.spd / TOP, 0, 1), { col } = heatOfSpeed(g);
  const spoke = (f: number, r0: number, r1: number, c: string, th: number): void => {
    const a = Math.PI * (1 + f), x = Math.cos(a), y = Math.sin(a), o = th >> 1;
    for (let r = r0; r <= r1; r++) p.rect(Math.round(cx + x * r) - o, Math.round(cy + y * r) - o, th, th, c);
  };
  for (let i = 0; i <= TICKS; i++) {
    const f = i / TICKS, lit = f <= now, hue = hexLerp(YL, MG, warmth(f * TOP));
    spoke(f, R - 6, R, lit ? hue : '#1b2f42', 2);
    if (i % 5 === 0) spoke(f, R - 10, R - 8, '#8fa8bd', 1);
  }
  spoke(now, 6, R - 11, INK, 4);
  spoke(now, 6, R - 11, col, 2);
  p.rect(cx - 4, cy - 4, 9, 5, '#39414d'); p.rect(cx - 3, cy - 5, 7, 5, '#c3ccd8'); p.rect(cx - 2, cy - 4, 5, 3, '#7b8695');
}

/* ---------- the turbo button ---------- */

/** Nothing moves while it is idle: a flicker in the corner of the eye is a distraction. */
export function boostButton(k: Kit, r: Rect, s: number): void {
  const { p, g, t } = k, { boostCd: cd, boostT } = g.rider;
  const ready = cd <= 0, firing = boostT > 0, haze = firing && ready;
  plate(p, r, s, !ready ? COLD : firing ? FIRING : LIT);
  const f = GFIRE_F[firing ? 1 : 0]!, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  p.img(f, Math.round(cx - (f.w * s) / 2), Math.round(cy - (f.h * s) / 2) + (firing ? 0 : s), f.w * s, f.h * s, ready ? 1 : 0.28);
  for (let i = 0; haze && i < 3; i++) {
    const x = cx + Math.sin(t * 31 + i * 2.1) * 7 * s, y = cy - (14 + ((t * 19 + i * 1.7) % 5)) * s;
    p.rect(Math.round(x), Math.round(y), 2 * s, s, YL);
  }
  if (firing) outline(p, r, 2 * s, YL);
  if (ready) return;
  // the refill line sweeps up as it cools
  const m = 4 * s, h = r.h - 2 * m, left = Math.round(h * clamp(cd / 5.5, 0, 1));
  p.rect(r.x + m, r.y + m, r.w - 2 * m, left, 'rgba(4,7,12,0.72)');
  p.rect(r.x + m, r.y + m + left, r.w - 2 * m, s, OR);
  text(p, Math.ceil(cd), cx, Math.min(cy + 4 * s, bottom(r) - 13 * s), { sc: s, col: '#8fa2b4', align: 'c' });
}
