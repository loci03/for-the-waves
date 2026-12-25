import { AG, FW, INK, OR, YL } from '../core/palette';
import { TAU, clamp, hypot2 } from '../core/math';
import { HEART_F, LIDS, NPC_BARE, NPC_BOX, PINK_BOX, RAIDER_BOX, sprWire } from '../art';
import type { Painter } from '../gfx/painter';
import { BLAST_R } from '../sim/raider';
import type { Bomb, Cop, Game, Heart, Npc, Pink, Raider, Takedown, Wire } from '../sim/types';
import { text, textW } from '../ui/text';
import { WATERLINE, flail, swim } from '../art/poses';
import type { Kit } from '../art/kit3d';
import { chopperTurn, rotorAt, shootChopper, shootGunboat, shootPatrol, tailAt } from './fleet';
import { wakeBehind } from './foam';
import { inJaws } from './shark/common';
import { climbing, pinkAct, raiderAct, rivalAct } from './moves/crew';
import { shootOther, shootOverboard } from './ski';
import type { View } from './view';

const FOAM = 'rgba(232,244,255,0.7)', BEAM = '#fff6c0', RED = '#ff2436', BLUE = '#39b6ff', ARMY = '#8aff5a';

/** Flat on the water: razor wire, shadows, wakes, searchlights and the circles round live bombs. */
export function underRivals(p: Painter, v: View, g: Game): void {
  for (const n of g.npcs) if (!n.td && v.sees(n.wx, n.wy, 60)) wakeBehind(p, v, g, n, 6, 4, 14, !n.air && !n.ramp);
  if (g.pink) wakeBehind(p, v, g, g.pink, 6, 4, 14);
  if (g.raider) wakeBehind(p, v, g, g.raider, 6, 4.5, 16);
  for (const w of g.wires) if (v.sees(w.wx, w.wy, 60)) drawWire(p, v, g, w);
  for (const c of g.cops) if (inRange(v, c)) underCop(p, v, g, c);
  for (const b of g.bombs) {
    if (!v.sees(b.wx, b.wy)) continue;
    if (b.st === 'fly') shadow(p, v, b.wx, b.wy, 0, 5, 2, 0.3); else blastRing(p, v, g, b);
  }
  for (const n of g.npcs) {
    if (n.td) {
      shadow(p, v, n.wx, n.wy, 5, 12, 3, 0.3);
      if (n.td.lid) shadow(p, v, n.td.lid.x, n.td.lid.y, 2, 6, 2, 0.25);
    } else if (n.air) shadow(p, v, n.wx, n.wy, 5, 10, 3, 0.25);
  }
}

/** Everyone on the sea, and the light they throw on it. */
export function queueRivals(v: View, g: Game): void {
  for (const c of g.cops) {
    if (!inRange(v, c)) continue;
    const x = pinX(v, c), y = pinY(v, c);
    if (c.kind !== 'heli') v.queue(worldX(v, x, y), worldY(v, x, y), 40, drawBoat, c);
    lightCop(v, g, c, x, y);
  }
  const { raider, pink } = g;
  if (raider) v.queue(raider.wx, raider.wy, 30, drawRaider, raider);
  for (const b of g.bombs) if (b.st === 'fuse') v.queue(b.wx, b.wy, 40, drawBomb, b);
  for (const n of g.npcs) {
    if (inJaws(g, n)) continue;
    v.queue(n.wx, n.wy, 40, drawNpc, n);
    const lid = n.td?.lid;
    if (lid) v.queue(lid.x, lid.y, 40, drawHelmet, n);
  }
  if (pink) v.queue(pink.wx, pink.wy, 30, drawPink, pink);
  for (const h of g.hearts) v.queue(h.wx, h.wy, 12, drawHeart, h);
  // only something blowing up leaves an orange ring
  for (const s of g.fx.shocks) if (s.col === OR) v.light(s.wx, s.wy, 110, OR, 0.6 * clamp(1 - s.t / s.life, 0, 1));
}

/** The helicopter, bombs on their way, and every warning. */
export function overRivals(p: Painter, v: View, g: Game): void {
  for (const c of g.cops) if (c.kind === 'heli' && inRange(v, c)) drawHeli(p, v, g, c);
  for (const b of g.bombs) if (b.st === 'fly' && v.sees(b.wx, b.wy, 3)) drawFlyingBomb(p, v, g, b);
  for (const w of g.wires) if (w.warn > 0 && beat(g, 12) && v.sees(w.wx, w.wy, 34)) warn(p, v, '!', w.wx, w.wy, 20, OR, 2);
  for (const c of g.cops) if (inRange(v, c)) labelCop(p, v, g, c);
  const R = g.raider;
  if (!R || !v.sees(R.wx, R.wy, 30)) return;
  if (R.st === 'aim' && beat(g, 10)) warn(p, v, '!', R.wx, R.wy, 37, AG, 2);
  if (R.st === 'ram' && beat(g, 8)) warn(p, v, '>>>', R.wx, R.wy, 30, OR);
}

/* ---------- what they have in common ---------- */

/** On for every other beat, `hz` beats a second. */
const beat = (g: Game, hz: number): boolean => Math.floor(g.t * hz) % 2 === 0;

/** The world point under a pixel of the view. */
const worldX = (v: View, x: number, y: number): number => v.wx + (x - v.px) * v.cos - (y - v.py) * v.sin;
const worldY = (v: View, x: number, y: number): number => v.wy + (x - v.px) * v.sin + (y - v.py) * v.cos;

function shadow(p: Painter, v: View, wx: number, wy: number, drop: number, w: number, h: number, alpha: number): void {
  if (v.sees(wx, wy)) p.rect(Math.round(v.sx(wx, wy)) - (w >> 1), Math.round(v.sy(wx, wy)) + drop, w, h, '#000', alpha);
}

/** A word over a pixel of the view, moved in from the edges if it would be cut off. */
function label(p: Painter, v: View, s: string, x: number, y: number, col: string, sc = 1): void {
  const half = Math.ceil(textW(s, sc) / 2) + 2;
  text(p, s, clamp(x, half, v.w - half), clamp(y, 2, v.h - 7 * sc - 2), { sc, col, align: 'c', out: INK });
}
function warn(p: Painter, v: View, s: string, wx: number, wy: number, up: number, col: string, sc = 1): void {
  label(p, v, s, v.sx(wx, wy), v.sy(wx, wy) - up, col, sc);
}

/** Starts `r0` out and `w0` wide, ends at `r1`, and opens by `open` for every pixel. Of every `step` rows, `rows` are filled. */
interface Fan { r0: number; r1: number; w0: number; open: number; step: number; rows: number }
let left = 0, right = 0;
/** Shortens the row being filled to where c + d * x is not below zero. */
function trim(c: number, d: number): void {
  if (Math.abs(d) < 1e-6) { if (c < 0) right = -Infinity; }
  else if (d > 0) left = Math.max(left, -c / d);
  else right = Math.min(right, -c / d);
}
/** A wedge of light or foam opening towards `ang`, built from level rows so that it keeps whole pixels however it is turned. */
function fan(p: Painter, x: number, y: number, ang: number, f: Fan, col: string, alpha: number): void {
  const ax = Math.sin(ang), ay = -Math.cos(ang), near = f.w0 / 2, k = f.open / 2, far = near + k * (f.r1 - f.r0);
  const up = Math.min(f.r0 * ay - Math.abs(near * ax), f.r1 * ay - Math.abs(far * ax));
  const down = Math.max(f.r0 * ay + Math.abs(near * ax), f.r1 * ay + Math.abs(far * ax));
  for (let row = Math.ceil(up); row <= down; row++) {
    if (((row % f.step) + f.step) % f.step >= f.rows) continue;
    left = -Infinity; right = Infinity;
    const out = row * ay, half = near + k * (out - f.r0);
    trim(out - f.r0, ax);
    trim(f.r1 - out, -ax);
    trim(half - row * ax, k * ax + ay);
    trim(half + row * ax, k * ax - ay);
    const from = Math.round(left), w = Math.round(right) - from;
    if (w > 0) p.rect(x + from, y + row, w, 1, col, alpha);
  }
}

/* ---------- rivals ---------- */

const RIVAL = 0.9;
/** What each of them wears: VIPER, ACID, SOL and GHOST. */
const KITS: readonly Kit[] = ['mohawk', 'spikes', 'scarf', 'cape'];
function drawNpc(p: Painter, v: View, g: Game, n: Npc, x: number, y: number): void {
  const box = NPC_BOX[n.skin]!;
  if (n.td) { drawWrecked(p, v, g, n, n.td, box, x, y); return; }
  const act = rivalAct(g, n, v.head);
  if (n.air) {
    p.live(shootOther(n, box, RIVAL * (1 + Math.min(0.4, n.hgt / 220)), g.t, act, KITS[n.skin]), x, Math.round(y - n.hgt));
    return;
  }
  if (!n.ramp) p.rect(x - 3, y + 11, 7, 1, FOAM);
  p.live(shootOther(n, box, RIVAL, g.t, act, KITS[n.skin]), x, y + (n.ramp ? -Math.round(n.hgt) : bob(g, n.skin * 1.7)));
}
const bob = (g: Game, phase: number): number => Math.round(Math.sin(g.t * 6 + phase) * 1.2);

/** Seconds he spends in the air, and climbing back on at the end. */
const TOSSED = 1, CLIMB = 0.4;
/** The ski cartwheels off and comes to rest upright. Its rider flies his own way without his helmet, shouts, and climbs back on. */
function drawWrecked(p: Painter, v: View, g: Game, n: Npc, td: Takedown, box: Uint32Array, x: number, y: number): void {
  const roll = TAU * 2 * (1 - Math.exp(-3 * td.t)), side = td.spin < 0 ? -1 : 1, left = td.dur - td.t;
  const body = left < CLIMB ? climbing(side, 1 - left / CLIMB) : null;
  const act = { body, turn: { spin: n.h - v.head, pitch: 0, roll }, yaw: 0 };
  p.live(shootOther(n, box, RIVAL * (1 + Math.min(0.45, td.hgt / 200)), g.t, act), x, Math.round(y - td.hgt));
  if (body) return;
  const fly = clamp(td.t / TOSSED, 0, 1), rx = x + Math.round(side * 24 * Math.min(1, fly * 1.4)), ry = y + Math.round(8 * fly);
  const bare = NPC_BARE[n.skin]!;
  if (fly < 1) {
    const turn = { spin: side * td.t * 5, pitch: td.t * 8, roll: 0 };
    p.live(shootOverboard(td, bare, g.t, turn, flail(g.t)), rx, ry - Math.round(Math.sin(fly * Math.PI) * 34));
    return;
  }
  p.live(shootOverboard(td, bare, g.t, { spin: 0, pitch: 0, roll: 0 }, swim(g.t, td.surfaced), WATERLINE), rx, ry + bob(g, n.skin));
  p.rect(rx - 8, ry + 3, 17, 1, FW, 0.8);
}
function drawHelmet(p: Painter, _v: View, _g: Game, n: Npc, x: number, y: number): void {
  const lid = n.td!.lid!;
  p.push();
  p.translate(x, Math.round(y - lid.z));
  p.rotate(lid.t * lid.spin);
  p.rect(-3, -3, 6, 5, LIDS[n.skin]!);
  p.rect(-3, 0, 6, 2, INK);
  p.pop();
}

function drawPink(p: Painter, v: View, g: Game, k: Pink, x: number, y: number): void {
  p.rect(x - 3, y + 11, 7, 1, FOAM);
  p.live(shootOther(k, PINK_BOX, RIVAL, g.t, pinkAct(g, k, v.head), 'ponytail'), x, y + bob(g, k.bob));
  if (k.st === 'admire' && beat(g, 2)) p.img(HEART_F[0]!, x - 3, y - 26);
}
function drawHeart(p: Painter, _v: View, g: Game, h: Heart, x: number, y: number): void {
  const q = clamp(h.t / h.dur, 0, 1), size = h.big ? 1.6 : 1;
  p.push();
  p.translate(x, Math.round(y - q * 18 + Math.sin(g.t * 4 + h.ph) * 2));
  p.scale(size, size);
  p.img(HEART_F[Math.floor(g.t * 6 + h.ph) % 2]!, -3, -3, undefined, undefined, (1 - q) * 0.95);
  p.pop();
}

/* ---------- the raider and the bombs ---------- */

function drawRaider(p: Painter, v: View, g: Game, R: Raider, x: number, y: number): void {
  p.rect(x - 4, y + 12, 9, 1, FOAM);
  p.live(shootOther(R, RAIDER_BOX, 1, g.t, raiderAct(g, R, v.head), 'raider'), x, y + bob(g, R.bob));
}

function drawFlyingBomb(p: Painter, v: View, g: Game, b: Bomb): void {
  const x = Math.round(v.sx(b.wx, b.wy)), y = Math.round(v.sy(b.wx, b.wy)) - Math.round(b.z);
  p.rect(x - 2, y - 2, 5, 5, '#12171c');
  p.rect(x - 1, y - 2, 2, 1, '#39404a');
  p.rect(x + 1, y - 4, 1, 2, beat(g, 20) ? OR : YL);
}
/** A lit bomb flashes faster and faster. */
const hot = (g: Game, b: Bomb): boolean => beat(g, 8 + clamp(b.t / b.fuse, 0, 1) * 16);
/** The circle you have to be out of when it goes off. */
function blastRing(p: Painter, v: View, g: Game, b: Bomb): void {
  const x = Math.round(v.sx(b.wx, b.wy)), y = Math.round(v.sy(b.wx, b.wy));
  const col = hot(g, b) ? OR : b.t / b.fuse > 0.6 ? '#ff2030' : YL;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    p.rect(Math.round(x + Math.cos(a) * BLAST_R), Math.round(y + Math.sin(a) * BLAST_R), 2, 1, col);
  }
}
function drawBomb(p: Painter, _v: View, g: Game, b: Bomb, x: number, y: number): void {
  p.rect(x - 3, y - 3, 6, 6, '#12171c');
  p.rect(x - 2, y - 3, 2, 1, '#2a323c');
  if (!hot(g, b)) return;
  p.rect(x + 2, y - 5, 1, 2, YL);
  p.rect(x + 2, y - 6, 1, 1, FW);
}

/* ---------- the law ---------- */

/** Chasers beyond this are not shown at all; nearer ones that are off screen wait at its edge. */
const RANGE = 1007, EDGE = 10;
const inRange = (v: View, c: Cop): boolean => hypot2(c.wx - v.wx, c.wy - v.wy) < RANGE * RANGE;
const offScreen = (v: View, c: Cop): boolean => !v.sees(c.wx, c.wy, -EDGE);
const pinX = (v: View, c: Cop): number => Math.round(clamp(v.sx(c.wx, c.wy), v.padL + EDGE, v.w - v.padR - EDGE));
const pinY = (v: View, c: Cop): number => Math.round(clamp(v.sy(c.wx, c.wy), v.hor + 6, v.h - v.padB - EDGE));
const DIM = 0.75;

const SWEEP: Fan = { r0: 10, r1: 90, w0: 9.5, open: 0.55, step: 4, rows: 3 };
function underCop(p: Painter, v: View, g: Game, c: Cop): void {
  const x = pinX(v, c), y = pinY(v, c), turn = c.h - v.head;
  p.alpha = offScreen(v, c) ? DIM : 1;
  if (c.kind === 'heli') downwash(p, v, g, x, y);
  else if (!offScreen(v, c)) wakeBehind(p, v, g, c, 15, 6, 16, c.spd > 20);
  if (c.st === 'search') fan(p, x, y, turn, SWEEP, BEAM, 0.12);
  p.alpha = 1;
}

/** The colour that a siren throws on the water. */
const portLamp = (g: Game, c: Cop): string => (c.kind === 'military' || !beat(g, 7) ? RED : BLUE);
function drawBoat(p: Painter, v: View, g: Game, c: Cop, x: number, y: number): void {
  const away = offScreen(v, c);
  p.live((c.kind === 'military' ? shootGunboat : shootPatrol)(g, c, v.head), x, y + Math.round(Math.sin(g.t * 3)), 1, 1, away ? DIM : 1);
}

/** How high the helicopter flies, and where its belly lamp is. */
const LIFT = 34, LAMP = LIFT - 12;
const SPOT: Fan = { r0: 6, r1: 48, w0: 5.5, open: 0.42, step: 1, rows: 1 };
const sway = (g: Game): number => Math.sin(g.t * 1.6) * 0.5;
function drawHeli(p: Painter, v: View, g: Game, c: Cop): void {
  const x = pinX(v, c), y = pinY(v, c), high = y - LIFT + Math.round(Math.sin(g.t * 2.3) * 2), turn = chopperTurn(g, c, v.head);
  p.alpha = offScreen(v, c) ? DIM : 1;
  fan(p, x, y - LAMP, Math.PI - sway(g), SPOT, BEAM, 0.13);
  p.live(shootChopper(g, c, v.head), x, high);
  const [tx, ty] = tailAt(turn), [hx, hy] = rotorAt(turn);
  for (let i = 0; i < 2; i++) blade(p, x + tx, high + ty, c.rotor * 1.7 + (i * Math.PI) / 2, 5, 0.8);
  disc(p, x + hx, high + hy);
  for (let i = 0; i < 4; i++) blade(p, x + hx, high + hy, c.rotor + (i * Math.PI) / 2, ROTOR, 0.95);
  p.rect(x + hx - 1, high + hy - 1, 3, 2, INK);
  if (beat(g, 4)) p.rect(x + tx - 1, high + ty - 1, 2, 2, RED);
  p.alpha = 1;
}
const ROTOR = 23, FLAT = 0.86;
/** What the eye makes of the blades going round: a pale haze with a brighter rim. */
function disc(p: Painter, x: number, y: number): void {
  const tall = Math.round(ROTOR * FLAT);
  for (let r = -tall; r <= tall; r++) {
    const half = Math.round(Math.sqrt(Math.max(0, 1 - (r / tall) ** 2)) * ROTOR);
    p.rect(x - half, y + r, half * 2 + 1, 1, '#dfe6cf', 0.13);
    p.rect(x - half, y + r, 2, 1, '#dfe6cf', 0.3); p.rect(x + half - 1, y + r, 2, 1, '#dfe6cf', 0.3);
  }
}
/** A rotor blade, one pixel wide, seen from the game's camera. */
function blade(p: Painter, x: number, y: number, a: number, long: number, alpha: number): void {
  const c = Math.cos(a), s = Math.sin(a) * FLAT;
  for (let i = 2; i <= long; i++) p.rect(Math.round(x + c * i), Math.round(y + s * i), 1, 1, i > long - 3 ? YL : '#aab596', alpha);
}
/** Its shadow, and the ring it blows into the sea. */
function downwash(p: Painter, v: View, g: Game, x: number, y: number): void {
  p.rect(x - 9, y + 1, 19, 3, '#000', 0.26); p.rect(x - 6, y - 1, 13, 7, '#000', 0.2);
  for (let k = 0; k < 2; k++) {
    const q = (g.t * 1.4 + k * 0.5) % 1, r = 12 + q * 20;
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU + k * 0.3;
      if ((i * 7 + k * 3) % 5 < 2) continue;
      p.rect(Math.round(x + Math.cos(a) * r), Math.round(y + 2 + Math.sin(a) * r * 0.62), i % 3 ? 2 : 3, 1, v.water.foam, 0.6 * (1 - q));
    }
  }
}

/** (x, y) is where the unit is drawn: a siren out of sight still colours the edge of the screen. */
function lightCop(v: View, g: Game, c: Cop, x: number, y: number): void {
  if (c.kind === 'heli') shine(v, x + Math.sin(sway(g)) * 38, y - LAMP + 38, 30, BEAM, 0.4);
  else {
    const lamp = portLamp(g, c);
    // red needs more to show on blue water, but it turns army green to mud
    shine(v, x, y, 48, lamp, c.kind === 'military' ? 0.22 : lamp === RED ? 0.6 : 0.45);
  }
  if (c.st === 'search') shine(v, x + Math.sin(c.h - v.head) * 62, y - Math.cos(c.h - v.head) * 62, 44, BEAM, 0.3);
}
const shine = (v: View, x: number, y: number, r: number, col: string, k: number): void =>
  v.light(worldX(v, x, y), worldY(v, x, y), r, col, k);

function labelCop(p: Painter, v: View, g: Game, c: Cop): void {
  // clear of a boat's bow, or in the gap between a helicopter and its shadow
  const x = pinX(v, c), y = pinY(v, c), heli = c.kind === 'heli';
  const searching = c.st === 'search';
  if (searching && beat(g, 3)) label(p, v, 'SEARCHING', x, y - (heli ? 16 : 40), BEAM);
  else if (offScreen(v, c) && (searching || beat(g, 4))) {
    label(p, v, '!', x, y - (heli ? 18 : 44), c.kind === 'military' ? ARMY : BLUE, 2);
  }
}

/* ---------- razor wire ---------- */

function drawWire(p: Painter, v: View, g: Game, w: Wire): void {
  p.alpha = clamp((w.life - w.t) / 2, 0, 1);
  p.push();
  p.translate(Math.round(v.sx(w.wx, w.wy)), Math.round(v.sy(w.wx, w.wy)));
  p.rotate(w.ang - v.head);
  for (let i = -1; i <= 1; i++) p.img(sprWire, i * 24 - 12, -3);
  // still settling
  if (w.warn > 0 && beat(g, 12)) {
    p.rect(-34, -5, 68, 1, OR, clamp(w.warn / 0.75, 0, 1));
    p.rect(-34, 4, 68, 1, OR, clamp(w.warn / 0.75, 0, 1));
  }
  p.pop();
  p.alpha = 1;
}
