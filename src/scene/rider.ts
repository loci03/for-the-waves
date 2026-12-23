import { CY, FW, MG, OR, YL } from '../core/palette';
import { parseColor } from '../core/color';
import { TAU, clamp, lerp } from '../core/math';
import {
  PAINTS, RIDER_OUT, RIDER_SEAT, sprRiderNothing, sprSki, sprSkiBelly, sprSkiCancan, sprSkiCele, sprSkiEmpty, sprSkiHeel,
  sprSkiNac,
  sprSkiNothing, sprSkiOneHand, sprSkiSkydive, sprSkiSuper, sprSkiTuck,
} from '../art';
import { P_SKI } from '../art/ski';
import type { Painter } from '../gfx/painter';
import { Px } from '../gfx/px';
import { TRICKS } from '../sim/tricks';
import type { Game, Ghost, Pose, Rider } from '../sim/types';
import type { View } from './view';

/** The ski is drawn one and a half size, and every picture of it hangs from the same corner. */
const SIZE = 1.5, LEFT = -7, TOP = -13;
const WIPE = 1.15;
const SPRAY = 'rgba(232,244,255,0.5)';

/* ---------- which picture ---------- */

/** What a trick looks like once it is under way, and on the way out of the seat and back. */
const POSES: Record<Pose, { full: Px; part: Px }> = {
  tuck: { full: sprSkiTuck, part: sprSkiTuck }, super: { full: sprSkiSuper, part: sprSkiSuper },
  oneh: { full: sprSkiOneHand, part: sprSkiOneHand }, nac: { full: sprSkiNac, part: sprSkiNac },
  skydive: { full: sprSkiSkydive, part: sprSkiSuper }, cancan: { full: sprSkiCancan, part: sprSkiNac },
  heel: { full: sprSkiHeel, part: sprSkiTuck }, nothing: { full: sprSkiEmpty, part: sprSkiEmpty },
};
/** Off the ski, the rider reaches the full pose from this far out. */
const HALF_OUT = 0.35;
const poseOf = (r: Rider): Pose | null => (r.trick ? TRICKS[r.trick.type].pose : null);
const isOffSki = (pose: Pose | null): boolean => pose === 'skydive' || pose === 'cancan' || pose === 'heel' || pose === 'nothing';

function skiFor(r: Rider, pose: Pose | null): Px {
  if (!pose) return r.celebT > 0 && !r.air ? sprSkiCele : sprSki;
  const s = POSES[pose];
  return isOffSki(pose) && r.throwOut < HALF_OUT ? s.part : s.full;
}

/** A crate's paint job covers the hull and trim in every pose. Each picture is painted once, when it is first needed. */
const painted = PAINTS.map(() => new Map<Px, Px>());
function paint(s: Px, job: number): Px {
  const done = painted[job];
  if (!done) return s;
  let px = done.get(s);
  if (!px) {
    const swap = new Map(Object.entries(PAINTS[job]!.ov)
      .map(([k, col]) => [parseColor(P_SKI[k as keyof typeof P_SKI]), parseColor(col)]));
    px = new Px(s.w, s.h, s.d.map((c) => swap.get(c) ?? c));
    done.set(s, px);
  }
  return px;
}

/** Leaning into a turn, nose in and tail out: whole rows slide across by up to this many pixels. */
const LEAN = 3;
const leaning = new Map<Px, Px[]>();
function leaned(s: Px, lean: number): Px {
  let set = leaning.get(s);
  if (!set) leaning.set(s, (set = []));
  return (set[lean + LEAN] ??= slant(s, lean));
}
function slant(s: Px, lean: number): Px {
  const px = new Px(s.w + LEAN * 2, s.h);
  for (let y = 0; y < s.h; y++) {
    const off = LEAN - Math.round((lean * (y + TOP)) / 13);
    for (let x = 0; x < s.w; x++) px.set(x + off, y, s.get(x, y));
  }
  return px;
}

/* ---------- on the water ---------- */

const hidden = (g: Game): boolean => g.shark.st === 'eat';
/** How far the tail has swung out from under the middle of a leaning ski. */
const tailOut = (r: Rider): number => Math.round(Math.sin(r.bank * 0.26) * 14 + Math.round(r.bank * LEAN) * 1.2);

export function underRider(p: Painter, v: View, g: Game): void {
  const r = g.rider, x = v.px, y = v.py;
  if (hidden(g)) return;
  if (r.wipeT > 0) {
    if (thrownUp(r) > 1) p.rect(x - 7, y + 8, 15, 3, '#000', 0.28);
  } else if (r.air) shadow(p, r, x, y);
  else wash(p, g, x - tailOut(r), y);
}
/** The shape of what is up there, flat on the water. It slides off to the lower right and shrinks as the ski climbs. */
function shadow(p: Painter, r: Rider, x: number, y: number): void {
  const k = clamp(1 - r.hgt / 220, 0.35, 1), pose = poseOf(r);
  p.push();
  p.translate(x + r.hgt * 0.11, y + 6 + r.hgt * 0.045);
  if (r.spin) p.rotate(r.spin);
  p.scale(SIZE * k, SIZE * k * 0.42);
  if (r.pitch) p.scale(1, Math.max(0.18, Math.abs(Math.cos(r.pitch))));
  if (r.roll) p.scale(Math.max(0.16, Math.abs(Math.cos(r.roll))), 1);
  const gone = pose === 'nothing' && r.throwOut > HALF_OUT;
  const s = gone ? sprSkiNothing : pose === 'nothing' ? sprSki : skiFor(r, pose);
  p.sil(s, gone ? RIDER_OUT.x : LEFT, gone ? RIDER_OUT.y : TOP, undefined, undefined, '#000', clamp(0.34 * k, 0.06, 0.34));
  p.pop();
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
  const bob = r.air ? 0 : Math.sin(g.t * 7 + r.dist * 0.02) * 1.4 + Math.sin(g.t * 11.3) * 0.6;
  const x = v.px, y = Math.round(v.py - r.hgt + bob - r.chop);
  if (r.wipeT > 0) { drawWipeout(p, g, x, y); return; }
  // just back from a crash, nothing can touch you
  if (r.invT <= 0 || g.mode !== 'play' || Math.floor(g.t * 12) % 2) {
    if (r.air && r.hgt > 26) drawHeight(p, g, x, v.py, y);
    drawSki(p, g, x, y);
    if (r.boostT > 0 && !r.air) flame(p, g, x - tailOut(r), y);
    if (r.grind) star(p, g, x, y);
  }
  if (r.air && !isOffSki(poseOf(r))) spinArcs(p, g, x, Math.round(v.py - r.hgt));
}

/** Copies of the trick, strung out behind the flight and shrinking. */
function drawGhosts(p: Painter, v: View, g: Game): void {
  const ghosts = g.fx.ghosts;
  for (let i = 0; i < ghosts.length; i++) {
    const o = ghosts[i]!, size = (1 + Math.min(0.5, o.hgt / 190)) * SIZE * (0.7 + (0.3 * i) / ghosts.length);
    p.push();
    p.translate(Math.round(v.sx(o.wx, o.wy)), Math.round(v.sy(o.wx, o.wy) - o.hgt));
    p.scale(size, size);
    if (o.spin) p.rotate(o.spin);
    drawTurned(p, ghostSki(o), o, g.rider.paint, clamp(o.life * 0.75, 0, 0.24));
    p.pop();
  }
}
const ghostSki = (o: Ghost): Px => (o.pose === 'nothing' ? sprSkiNothing : o.pose ? POSES[o.pose].full : sprSki);

/** Draws a ski squashed the way it is flipping and rolling, belly up when that side faces you. */
function drawTurned(p: Painter, s: Px, o: { pitch: number; roll: number }, job: number, alpha: number): void {
  const flip = Math.cos(o.pitch), roll = Math.cos(o.roll);
  p.scale(o.roll ? Math.max(0.16, Math.abs(roll)) : 1, o.pitch ? Math.max(0.18, Math.abs(flip)) : 1);
  const belly = (o.roll ? roll : flip) < 0, out = s === sprSkiNothing && !belly;
  p.lit(paint(belly ? sprSkiBelly : s, job), out ? RIDER_OUT.x : LEFT, out ? RIDER_OUT.y : TOP, undefined, undefined, alpha);
}

function drawSki(p: Painter, g: Game, x: number, y: number): void {
  const r = g.rider, pose = poseOf(r), s = skiFor(r, pose);
  // the camera is close as a run starts, and pulls back
  const intro = g.mode === 'title' ? 0 : Math.max(0, 1 - g.run.t * 2.6);
  const size = SIZE * (r.air ? 1 + Math.min(0.5, r.hgt / 190) : 1) * (1 + 0.33 * intro);
  p.push();
  p.translate(x, y);
  p.scale(size, size);
  // it stretches off a ramp, slams flat on the way back down, and crouches under the turbo
  p.scale(1 - 0.14 * r.stretch, 1 + 0.22 * r.stretch);
  p.scale(1 + 0.3 * r.squash, 1 - 0.28 * r.squash);
  if (r.boostT > 0 && !r.air) p.scale(1, 0.94);
  if (r.spin) p.rotate(r.spin);
  if (r.air || r.pitch || r.spin) {
    if (r.throwOut > 0.02 && pose === 'super') p.translate(0, r.throwOut * 3);
    drawTurned(p, s, r, r.paint, 1);
    if (pose === 'nothing') looseRider(p, r.throwOut);
    if (pose === 'skydive' && r.throwOut > 0.9) slipstream(p, g);
  } else {
    p.rotate(r.bank * 0.26);
    p.lit(leaned(paint(s, r.paint), Math.round(r.bank * LEAN)), LEFT - LEAN, TOP);
  }
  p.pop();
}
function looseRider(p: Painter, out: number): void {
  p.lit(sprRiderNothing, lerp(RIDER_SEAT.x, RIDER_OUT.x, out), lerp(RIDER_SEAT.y, RIDER_OUT.y, out));
}
/** Two strokes of wind off his heels. */
function slipstream(p: Painter, g: Game): void {
  const beat = Math.floor(g.t * 14) % 3;
  p.rect(-3, 18 + beat, 1, 3, FW, 0.8);
  p.rect(2, 19 + ((beat + 1) % 3), 1, 3, FW, 0.8);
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
  p.rect(x - 3, y + 19, 6, 4, col);
  p.rect(x - 2, y + 23, 4, 1 + tongue, col);
  p.rect(x - 1, y + 19, 3, 3 + (tongue >> 1), YL);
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
    const from = (spinning ? r.spin : r.pitch) * 1.25 + (k * TAU) / 3, rad = 17 + Math.sin(g.t * 12 + k) * 2;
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

/** Both are thrown clear, turning over twice. The rider comes down beside the ski, bobs there, and climbs back on. */
function drawWipeout(p: Painter, g: Game, x: number, y: number): void {
  const r = g.rider, q = wipeDone(r), fly = clamp(q / 0.5, 0, 1), side = r.wipeDir;
  const turn = side * (1 - (1 - clamp(q / 0.62, 0, 1)) ** 3) * TAU * 2;
  const size = SIZE * (q > 0.5 ? 1 - Math.sin(((q - 0.5) / 0.5) * Math.PI) * 0.14 : 1 + Math.sin(fly * Math.PI) * 0.2);
  const seated = q < 0.08 || q > 0.95;
  p.push();
  p.translate(x, y - Math.round(thrownUp(r)));
  p.rotate(turn);
  p.scale(size, size);
  p.lit(paint(seated ? sprSki : sprSkiEmpty, r.paint), LEFT, TOP, undefined, undefined, 0.95);
  p.pop();
  if (seated) return;
  // out to the side and up on his own arc, and back to the seat at the end
  const out = clamp((q - 0.05) / 0.4, 0, 1) * clamp((0.95 - q) / 0.2, 0, 1);
  const rx = x + Math.round(side * 24 * out), ry = y + Math.round(5 + 5 * out);
  if (q < 0.5) {
    p.push();
    p.translate(rx, ry - Math.round(Math.sin(fly * Math.PI) * 38));
    p.rotate(-turn * 0.75);
    p.scale(SIZE, SIZE);
    p.lit(sprRiderNothing, -5.5, -6);
    p.pop();
    return;
  }
  // only helmet, arms and shoulders are above the water
  const bob = Math.round(Math.sin(g.t * 6));
  p.part(sprRiderNothing, 0, 0, sprRiderNothing.w, 7, rx - 8, ry - 8 + bob, sprRiderNothing.w * SIZE, 7 * SIZE);
  p.rect(rx - 9, ry + 2, 19, 1, FW, 0.85);
  p.rect(rx - 6, ry + 4, 13, 1, CY, 0.5);
}
