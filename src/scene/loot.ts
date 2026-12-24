import { AG, CY, FW, INK, MG, OR, YL } from '../core/palette';
import { TAU, clamp, lerp } from '../core/math';
import { RING_F, sprCrate, sprCrateFake } from '../art';
import type { Painter } from '../gfx/painter';
import type { Companion, Crate, Game, LootKind, LootReveal, Mine, Ring } from '../sim/types';
import { text } from '../ui/text';
import { lap } from './foam';
import { shootDolphin } from './life/beasts';
import type { View } from './view';

/* Rings, crates, mines and the dolphin friend: everything worth having, and one thing that is not. */

const PINK = '#ff4fa3', RED = '#ff2436', FOAM = 'rgba(232,244,255,0.45)';

export function underLoot(p: Painter, v: View, g: Game): void {
  for (const ring of g.bay.rings) {
    if (ring.air && !ring.taken && v.sees(ring.wx, ring.wy, 40)) {
      p.rect(Math.round(v.sx(ring.wx, ring.wy)) - 4, Math.round(v.sy(ring.wx, ring.wy)), 8, 2, '#000', 0.25);
    }
  }
  for (const c of g.bay.crates) if (c.mine) blastRing(p, v, g, c, c.mine); else beaconRing(p, v, g, c);
  if (g.comp && g.comp.dead <= 0) underFriend(p, v, g.comp);
}
export function queueLoot(v: View, g: Game): void {
  for (const ring of g.bay.rings) if (!ring.taken) v.queue(ring.wx, ring.wy, 40, drawRing, ring);
  for (const c of g.bay.crates) {
    v.queue(c.wx, c.wy, 60, c.mine ? drawMine : drawCrate, c);
    if (c.mine) v.light(c.wx, c.wy, 90, blink(g, c.mine) ? RED : OR, 0.7);
    else v.light(c.wx, c.wy, 44, YL, 0.22 + Math.sin(g.t * 5) * 0.08);
  }
  if (g.comp && g.comp.dead <= 0) v.queue(g.comp.wx, g.comp.wy, 60, drawFriend, g.comp);
  const l = g.loot;
  if (l) v.light(l.wx, l.wy, 110, l.col, 0.8 * (1 - l.t / l.dur));
}
export function overLoot(p: Painter, v: View, g: Game): void {
  if (g.comp && g.comp.dead <= 0) farewell(p, v, g, g.comp);
  if (g.loot) reveal(p, v, g, g.loot);
}

/* ---------- rings ---------- */

function drawRing(p: Painter, _v: View, g: Game, ring: Ring, x: number, y: number): void {
  // each is a little further round than its neighbour, so a line of them ripples
  const f = RING_F[Math.floor(g.t * 7 + (ring.wx * 7 + ring.wy) * 0.01) & 3]!;
  if (!ring.air) { p.img(f, x - 6, y - 7); return; }
  p.img(f, x - 6, y - 31);
  p.rect(x, y - 2, 1, 1, CY);
}

/* ---------- crates ---------- */

const crateBob = (g: Game, c: Crate): number => Math.round(Math.sin(g.t * 2.2 + c.wx) * 1.6);

/** A pulsing ring on the water and a column of light, so a rare thing does not get missed. */
function beaconRing(p: Painter, v: View, g: Game, c: Crate): void {
  if (!v.sees(c.wx, c.wy, 40)) return;
  const x = v.sx(c.wx, c.wy), y = v.sy(c.wx, c.wy) + crateBob(g, c), r = 20 + Math.sin(g.t * 4) * 4;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    p.rect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.6), 2, 1, YL, 0.4 + Math.sin(g.t * 5) * 0.25);
  }
}
function drawCrate(p: Painter, _v: View, g: Game, c: Crate, x: number, y: number): void {
  y += crateBob(g, c);
  for (let i = 0; i < 10; i++) {
    p.rect(x - 1, y - 16 - i * 4, 3, 2, (Math.floor(g.t * 7) + i * 4) % 8 < 4 ? YL : FW, 0.45 * (1 - i / 10));
  }
  p.img(c.fake ? sprCrateFake : sprCrate, x - 6, y - 7);
  if (Math.floor(g.t * 3) % 2 === 0) text(p, '?', x, y - 20, { col: c.fake ? PINK : FW, align: 'c', out: INK });
}

/* ---------- mines ---------- */

const burnt = (m: Mine): number => clamp(m.t / m.fuse, 0, 1);
/** The lamp blinks faster and faster as the fuse burns down. */
const blink = (g: Game, m: Mine): boolean => Math.floor(g.t * (6 + burnt(m) * 22)) % 2 === 0;

/** Exactly the water the blast will cover. */
function blastRing(p: Painter, v: View, g: Game, c: Crate, m: Mine): void {
  const x = v.sx(c.wx, c.wy), y = v.sy(c.wx, c.wy), col = blink(g, m) ? RED : OR;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU - v.head;
    p.rect(Math.round(x + Math.cos(a) * m.r), Math.round(y + Math.sin(a) * m.r), 2, 2, col);
  }
}
function drawMine(p: Painter, _v: View, g: Game, c: Crate, x: number, y: number): void {
  const m = c.mine;
  if (!m) return;
  const on = blink(g, m), swell = burnt(m) < 0.4 ? 1 : 1.5;
  p.push();
  p.translate(x, y + Math.round(Math.sin(g.t * 3)));
  p.scale(swell, swell);
  p.lit(sprCrate, -6, -7);
  p.pop();
  p.rect(x - 2, y - 13, 4, 4, on ? FW : RED);
  if (on) text(p, '!', x, y - 26, { sc: 2, col: MG, align: 'c', out: INK });
}

/* ---------- the dolphin friend ---------- */

/** One porpoising cycle, and the share of it spent in the air (see sim/companion.ts). */
const CYCLE = 1.7, AIRBORNE = 0.55;

function underFriend(p: Painter, v: View, d: Companion): void {
  const x = Math.round(v.sx(d.wx, d.wy)), y = Math.round(v.sy(d.wx, d.wy)), up = d.arc > 1;
  p.rect(x - 7, y + 2, 15, 2, '#000', up ? 0.3 : 0.22);
  if (!up) for (let i = 1; i < 5; i++) p.rect(x - i, y + 5 + i * 2, i * 2, 1, FOAM);
}
function drawFriend(p: Painter, v: View, g: Game, d: Companion, x: number, y: number): void {
  if (d.arc <= 1) {
    // cruising just under: only the fin is out
    p.live(shootDolphin(d, g.t, 0.5, g.rider.h - v.head, 1.35, 0), x, y + 4, 1, 1, 0.4);
    lap(p, v, g, x, y + 1, 4);
    p.rect(x - 2, y - 1, 5, 3, '#2e4a66');
    p.rect(x - 1, y - 4, 3, 3, '#3f6a92');
    p.rect(x, y - 6, 2, 2, '#6f9cc4');
    return;
  }
  const q = clamp((d.ph % CYCLE) / CYCLE / AIRBORNE, 0, 1);
  p.live(shootDolphin(d, g.t, q, g.rider.h - v.head + d.side * 0.5, 1.35, 0.85), x, y - Math.round(d.arc));
}
function farewell(p: Painter, v: View, g: Game, d: Companion): void {
  if (d.t >= 12 || Math.floor(g.t * 4) % 2) return;
  text(p, Math.ceil(d.t) + 'S', v.sx(d.wx, d.wy), v.sy(d.wx, d.wy) - d.arc - 24, { col: AG, align: 'c', out: INK });
}

/* ---------- the prize ---------- */

/** Rises out of the open crate to the middle of the view, with rays of light turning behind it. */
function reveal(p: Painter, v: View, g: Game, l: LootReveal): void {
  const q = clamp(l.t / l.dur, 0, 1), rise = Math.min(1, q * 3.2);
  const x = Math.round(lerp(v.sx(l.wx, l.wy), v.px, rise)), y = Math.round(lerp(v.sy(l.wx, l.wy), v.h * 0.33, rise));
  p.alpha = q > 0.78 ? 1 - (q - 0.78) / 0.22 : 1;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + g.t * 1.4, far = 30 + Math.sin(g.t * 6) * 5;
    for (let r = 14; r < far; r += 3) p.rect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 2, 2, i % 2 ? l.col : FW);
  }
  lootIcon(p, l.kind, x, y, Math.sin(clamp(q * 4, 0, Math.PI)) > 0.6 ? 3 : 2, l.col);
  text(p, l.name, v.px, y + 26, { sc: 2, col: Math.floor(g.t * 8) % 2 ? l.col : FW, align: 'c', out: INK });
  if (l.sub) text(p, l.sub, v.px, y + 44, { col: FW, align: 'c', out: INK });
  p.alpha = 1;
}

type Block = readonly [x: number, y: number, w: number, h: number, col: string];
/** In 'PAINT' the prize's own colour goes in. */
const PAINT = 'paint';
const ICONS: Readonly<Record<LootKind, readonly Block[]>> = {
  // a lightning bolt over a flame
  turbo: [
    [-1, -5, 3, 2, YL], [-2, -3, 3, 2, YL], [-3, -1, 5, 2, OR], [-1, 1, 3, 2, YL], [0, 3, 3, 2, YL], [-1, 5, 2, 2, OR],
    [-5, 3, 1, 3, OR], [4, 3, 1, 3, OR],
  ],
  // a splashing paint can
  paint: [
    [-4, -4, 8, 2, FW], [-4, -2, 8, 7, PAINT], [-4, 5, 8, 1, INK], [-2, 0, 2, 2, FW], [1, 2, 2, 2, FW],
    [5, -5, 2, 2, MG], [-7, -3, 2, 2, CY],
  ],
  // a piston block with its exhaust
  engine: [
    [-4, -4, 8, 8, '#3c4b5c'], [-3, -3, 6, 2, CY], [-3, 0, 2, 3, '#8fa8bd'], [1, 0, 2, 3, '#8fa8bd'], [4, -2, 2, 2, OR], [6, -1, 2, 2, YL],
  ],
  // a dolphin
  comp: [
    [-5, -1, 9, 3, '#4a6a8a'], [-6, 0, 2, 2, '#2e4a66'], [3, -2, 3, 2, '#4a6a8a'], [5, -1, 2, 2, '#9fc8d8'], [-1, -3, 3, 2, '#2e4a66'],
    [-3, 2, 4, 1, '#9fc8d8'], [4, -1, 1, 1, '#0b0d12'],
  ],
};
/** The picture of a prize, `size` (a whole number) times its own size, centred on (x, y). The gauges use it too. */
export function lootIcon(p: Painter, kind: LootKind, x: number, y: number, size: number, col: string): void {
  for (const [bx, by, w, h, c] of ICONS[kind]) p.rect(x + bx * size, y + by * size, w * size, h * size, c === PAINT ? col : c);
}
