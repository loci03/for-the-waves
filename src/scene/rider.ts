import { CY, FW, MG, OR, YL } from '../core/palette';
import { TAU, clamp } from '../core/math';
import type { Painter } from '../gfx/painter';
import type { Live } from '../gfx/px';
import type { Game, Rider } from '../sim/types';
import { WATERLINE, ease, flail, haul, seated, strike, swim } from '../art/poses';
import { isOffSki, near, onSki, poseOf, shootGhost, shootLoose, shootRider, shootSki } from './ski';
import type { View } from './view';

const WIPE = 1.15;
const SPRAY = 'rgba(232,244,255,0.5)';

/* ---------- on the water ---------- */

const hidden = (g: Game): boolean => g.shark.st === 'eat';
/** This frame's picture. It is taken here, before anything of the rider is drawn. */
let pic: Live;

export function underRider(p: Painter, v: View, g: Game): void {
  const r = g.rider, x = v.px, y = v.py;
  if (hidden(g)) return;
  if (r.wipeT > 0) {
    if (thrownUp(r) > 1) p.rect(x - 7, y + 8, 15, 3, '#000', 0.28);
    return;
  }
  // the camera is close on the title and as a run starts, and pulls back
  pic = shootSki(g, 1 + Math.max(0, 1 - g.run.t * 2.6) / 3);
  if (r.air) shadow(p, r, x, y);
  else if (r.ramp) shadow(p, r, x, y - Math.round(r.hgt));
  else { sheet(p, v, g, x, y); wash(p, g, x + onSki(0, 18, 0)[0], y); }
}
/** The shape of what is up there, flat on the water. It slides off to the lower right and shrinks as the ski climbs. */
function shadow(p: Painter, r: Rider, x: number, y: number): void {
  const k = clamp(1 - r.hgt / 220, 0.35, 1), size = k / near(r.hgt);
  const sx = Math.round(x + r.hgt * 0.11), sy = Math.round(y + 6 + r.hgt * 0.045);
  p.live(pic, sx, sy, size, size * 0.42, clamp(0.34 * k, 0.06, 0.34), '#000');
}
/** Dug in, the hull lifts a sheet of water that clings to the outside of the turn before it breaks into drops. */
function sheet(p: Painter, v: View, g: Game, x: number, y: number): void {
  const r = g.rider, press = Math.abs(r.hang) * Math.min(1, r.spd / 160);
  if (press < 0.1 || r.grind) return;
  const side = -Math.sign(r.hang), wide = Math.round(20 * press), beat = Math.floor(g.t * 22), { foam, lit, trough } = v.water;
  for (let i = 0; i < wide; i++) {
    const q = i / wide, px = x + side * (8 + i), py = y + 9 + Math.round(i * (0.25 + q * 0.65));
    const high = Math.round(press * (3 + 16 * q * (1 - q))) + ((beat + i * 7) % 3);
    p.rect(px, py, 1, Math.ceil(high * 0.7), trough, 0.7);
    p.rect(px, py - high, 1, high, lit);
    if ((beat + i * 3) % 5) p.rect(px, py - high, 1, 2, foam);
  }
}
/** Foam at the waterline and churned water straight off the nozzle. */
function wash(p: Painter, g: Game, x: number, y: number): void {
  const wide = 8 + Math.min(5, Math.floor(g.rider.spd / 60)), left = x - (wide >> 1), beat = Math.floor(g.t * 18);
  for (let i = 0; i < wide; i++) p.rect(left + i, y + 12 + ((i + beat) % 2), 1, 1, FW, 0.85);
  p.rect(x - 11, y + 14, 4, 1, SPRAY);
  p.rect(x + 8, y + 14, 4, 1, SPRAY);
  for (let i = 1; i <= 6; i++) p.rect(x - 1 + Math.round(Math.sin(g.t * 14 + i * 1.7)), y + 13 + i * 4, 2, 2, FW, 0.4);
}

/* ---------- above it ---------- */

export function drawRider(p: Painter, v: View, g: Game): void {
  const r = g.rider;
  drawGhosts(p, v, g);
  if (hidden(g)) return;
  const bob = r.air || r.ramp ? 0 : Math.sin(g.t * 7 + r.dist * 0.02) * 1.4 + Math.sin(g.t * 11.3) * 0.6;
  // a hard landing bounces
  const bounce = r.air || r.squash > 0 ? 0 : r.stretch * 12;
  const x = v.px, y = Math.round(v.py - r.hgt + bob - r.chop - bounce);
  if (r.wipeT > 0) { drawWipeout(p, g, x, y); return; }
  // just back from a crash, nothing can touch you
  if (r.invT <= 0 || g.mode !== 'play' || Math.floor(g.t * 12) % 2) {
    if (r.air && r.hgt > 26) drawHeight(p, g, x, v.py, y);
    if (r.air && !isOffSki(poseOf(r))) spinArcs(p, g, x, Math.round(v.py - r.hgt));
    drawSki(p, g, x, y);
    if (r.boostT > 0 && !r.air) flame(p, g, x + onSki(0, 20, 1)[0], y + onSki(0, 20, 1)[1]);
    if (r.grind) star(p, g, x, y);
  }
}

/** Copies of the trick, strung out behind the flight and shrinking. */
function drawGhosts(p: Painter, v: View, g: Game): void {
  const ghosts = g.fx.ghosts;
  for (let i = 0; i < ghosts.length; i++) {
    const o = ghosts[i]!, size = near(o.hgt) * (0.7 + (0.3 * i) / ghosts.length);
    const x = Math.round(v.sx(o.wx, o.wy)), y = Math.round(v.sy(o.wx, o.wy) - o.hgt);
    p.live(shootGhost(o, g.rider.paint), x, y, size, size, clamp(o.life * 0.75, 0, 0.24));
  }
}

function drawSki(p: Painter, g: Game, x: number, y: number): void {
  const r = g.rider;
  p.live(pic, x, y);
  if (poseOf(r) === 'skydive' && r.throwOut > 0.9) slipstream(p, g, x, y);
}
/** Two strokes of wind off his heels. */
function slipstream(p: Painter, g: Game, x: number, y: number): void {
  const beat = Math.floor(g.t * 14) % 3, [fx, fy] = onSki(0, 31, 21);
  p.rect(x + fx - 4, y + fy + beat, 1, 5, FW, 0.8);
  p.rect(x + fx + 3, y + fy + 1 + ((beat + 1) % 3), 1, 5, FW, 0.8);
}

/** A line down to the water and wind rushing past: that is how high you are. */
function drawHeight(p: Painter, g: Game, x: number, base: number, y: number): void {
  const r = g.rider;
  for (let yy = base + 4; yy > y + 14; yy -= 6) p.rect(x, yy, 1, 2, CY, 0.35);
  const n = Math.min(9, Math.round(r.hgt / 22));
  for (let i = 0; i < n; i++) {
    p.rect(x + (i % 2 ? 1 : -1) * (11 + ((i * 5) % 22)), Math.round(y - 18 + ((g.t * 190 + i * 37) % 70)), 1, 5, SPRAY);
  }
  if (r.trickFlash <= 0) return;
  const rad = 20 + (0.22 - r.trickFlash) * 150;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + g.t;
    p.rect(Math.round(x + Math.cos(a) * rad), Math.round(y + Math.sin(a) * rad), 2, 2, FW, clamp(r.trickFlash * 3, 0, 0.8));
  }
}
function flame(p: Painter, g: Game, x: number, y: number): void {
  const col = Math.floor(g.t * 20) % 2 ? MG : OR, tongue = Math.floor(g.t * 26) % 3;
  p.rect(x - 3, y, 6, 4, col);
  p.rect(x - 2, y + 4, 4, 1 + tongue, col);
  p.rect(x - 1, y, 3, 3 + (tongue >> 1), YL);
}
/** Where hull and steel meet, under the tail, a star flashes on and off. */
function star(p: Painter, g: Game, x: number, y: number): void {
  const beat = Math.floor(g.t * 16) % 4, long = beat === 1 ? 3 : beat === 2 ? 2 : beat === 3 ? 1 : 0;
  if (!long) return;
  y += 15;
  p.rect(x - long, y, long * 2 + 1, 1, YL);
  p.rect(x, y - long, 1, long * 2 + 1, YL);
  p.rect(x - 1, y - 1, 3, 3, long > 1 ? '#ffd84a' : YL);
  p.rect(x, y, 1, 1, '#ffffff');
}

/** Three arcs whip round the ski while it turns. TRICKY MODE gives each its own colour. */
function spinArcs(p: Painter, g: Game, x: number, y: number): void {
  const r = g.rider, spinning = Math.abs(r.spin) > 0.15;
  if (!spinning && Math.abs(r.pitch) <= 0.15) return;
  for (let k = 0; k < 3; k++) {
    const from = (spinning ? r.spin : r.pitch) * 1.25 + (k * TAU) / 3, rad = 21 * near(r.hgt) + Math.sin(g.t * 12 + k) * 2;
    const col = g.run.trickyT > 0 ? TRICKY[k]! : k ? CY : FW;
    for (let i = 0; i < 5; i++) {
      const a = from - i * 0.17;
      const down = Math.sin(a) * rad * (spinning ? 0.62 : 1);
      p.rect(x + Math.round(Math.cos(a) * rad), y + Math.round(down), 2, i > 2 ? 1 : 2, col, 0.85);
    }
  }
}
const TRICKY = [CY, MG, YL];

/* ---------- wiping out ---------- */

const wipeDone = (r: Rider): number => 1 - r.wipeT / WIPE;
const thrownUp = (r: Rider): number => Math.sin(clamp(wipeDone(r) / 0.5, 0, 1) * Math.PI) * 24;

/**
 * Both are thrown clear. The ski turns over twice and comes to rest; the rider comes down beside it with arms and legs going,
 * swims back, hauls himself over the side and sits up.
 */
function drawWipeout(p: Painter, g: Game, x: number, y: number): void {
  const r = g.rider, t = g.t, q = wipeDone(r), fly = clamp(q / 0.5, 0, 1), side = r.wipeDir;
  const turn = side * (1 - (1 - clamp(q / 0.62, 0, 1)) ** 3) * TAU * 2;
  const climb = ease(q, 0.8, 1), aboard = q > 0.8, up = y - Math.round(thrownUp(r));
  const size = 1 + Math.sin(fly * Math.PI) * 0.16 * (q < 0.5 ? 1 : 0);
  // it tips towards him while he climbs
  const dip = aboard ? side * Math.sin(climb * Math.PI) * 0.4 : 0;
  const body = aboard ? strike(strike(seated(0), haul(side), 1), seated(0), ease(q, 0.86, 1)) : null;
  p.live(shootLoose({ spin: turn / 2, pitch: 0, roll: turn + dip }, size, r.paint, body), x, up);
  if (aboard) return;
  // out to the side on his own arc, and back to the ski
  const out = clamp((q - 0.04) / 0.4, 0, 1) * (1 - 0.55 * ease(q, 0.58, 0.8));
  const rx = x + Math.round(side * 25 * out), ry = y + Math.round(6 * out);
  if (q < 0.5) {
    const high = Math.round(Math.sin(fly * Math.PI) * 38);
    p.live(shootRider(flail(t), { spin: -turn * 0.5, pitch: turn * 0.75, roll: 0 }), rx, ry - high);
    return;
  }
  const back = ease(q, 0.56, 0.64);
  const swimmer = shootRider(swim(t * 1.6), { spin: -side * 1.2 * back, pitch: 0, roll: 0 }, WATERLINE);
  p.live(swimmer, rx, ry + Math.round(Math.sin(t * 6)));
  p.rect(rx - 9, ry + 2, 19, 1, FW, 0.85);
  p.rect(rx - 6, ry + 4, 13, 1, CY, 0.5);
}
