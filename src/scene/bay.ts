import { FW, INK, OR, YL } from '../core/palette';
import { TAU, clamp, hypot2, lerp } from '../core/math';
import {
  FLAG_F, KLP_F, sprBuoy, sprCP, sprKicker, sprLH, sprLog, sprMega, sprPalm, sprPlaneA, sprPlaneB, sprWreck,
} from '../art';
import type { Painter } from '../gfx/painter';
import { coastR } from '../sim/land';
import type { Boat, Buoy, Checkpoint, Game, Heading, Isle, Log, Palm, Plane, Ramp, Sail, SkiBoat, Wreck } from '../sim/types';
import { text } from '../ui/text';
import { TREES, TREE_TALL } from './life/shore';
import { GULLS } from './life/flocks';
import { handle, shootSail, shootSkier, shootSpeedboat, shootTowboat, towPoint } from './fleet';
import { grain, lap, rung, wakeBehind } from './foam';
import { drawRail, drawRailShadow, railReach } from './rails';
import type { View } from './view';

/* Everything in the bay that was there before you came: palms, flags, ramps, floats, wrecks, boats and rails. */

/** 0 by day, 1 in the dead of night: the clock the sky is painted by. */
function nightOf(g: Game): number {
  // the title's day stops at dusk
  const t = g.mode === 'title' ? 0 : g.run.t % 600;
  return clamp(((t <= 300 ? t : 600 - t) - 200) / 100, 0, 1);
}

/* ---------- flat on the water ---------- */

export function underBay(p: Painter, v: View, g: Game): void {
  const bay = g.bay;
  for (const e of bay.kelp) {
    if (v.sees(e.wx, e.wy, 12)) p.img(KLP_F[e.v]!, at(v.sx(e.wx, e.wy)) - 9, at(v.sy(e.wx, e.wy)) - 5 + bob(g.t * 1.5 + e.wy, 1));
  }
  for (const e of bay.planes) if (v.sees(e.wx, e.wy, 60)) slick(p, v, g, e);
  for (const e of bay.boats) wake(p, v, e, 2.6);
  for (const e of bay.skiboats) {
    wake(p, v, e, 2.4);
    if (v.sees(e.skx, e.sky)) wakeBehind(p, v, g, skierOf(e), 3, 1.5, 9, e.down <= 0 && e.air < 1);
  }
  for (const e of bay.sails) if (v.sees(e.wx, e.wy, 70)) wakeBehind(p, v, g, e, 34, 4, 5);
  for (const rail of bay.rails) if (v.sees(rail.wx, rail.wy, railReach(rail))) drawRailShadow(p, v, g, rail);
}
const at = Math.round;
const bob = (phase: number, high: number): number => Math.round(Math.sin(phase) * high);

/** It spreads and fades behind a hull; `life` is how many seconds the game remembers it. */
function wake(p: Painter, v: View, e: Boat | SkiBoat, life: number): void {
  const segs = e.segs;
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i]!, next = segs[i + 1], n = next ? Math.max(1, Math.min(6, Math.round(Math.hypot(next.wx - s.wx, next.wy - s.wy) / 5))) : 1;
    for (let j = 0; j < n; j++) {
      const q = next ? j / n : 0, t = next ? lerp(s.t, next.t, q) : s.t;
      rung(p, v, next ? lerp(s.wx, next.wx, q) : s.wx, next ? lerp(s.wy, next.wy, q) : s.wy, s.rx, s.ry, 9 + t * 9, clamp(1 - t / life, 0, 1));
    }
  }
}
/** Dark, disturbed water around a half-sunk airliner. */
function slick(p: Painter, v: View, g: Game, e: Plane): void {
  const x = v.sx(e.wx, e.wy), y = v.sy(e.wx, e.wy);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU, r = 46 + Math.sin(g.t * 0.7 + i) * 4;
    p.rect(at(x + Math.cos(a) * r), at(y + Math.sin(a) * r * 0.55), 3, 2, '#0b2033', 0.22);
  }
}

/* ---------- standing on it ---------- */

export function queueBay(v: View, g: Game): void {
  const bay = g.bay;
  for (const isle of bay.isles) if (v.sees(isle.wx, isle.wy, isle.r + 40)) queueIsle(v, g, isle);
  // an airliner's wings are ramps too, but they look like wings
  for (const e of bay.ramps) if (!e.onWing) v.queue(e.wx, e.wy, 24, drawRamp, e);
  for (const e of bay.rails) v.queue(e.wx, e.wy, railReach(e), drawRail, e);
  for (const e of bay.buoys) v.queue(e.wx, e.wy, 14, drawBuoy, e);
  for (const e of bay.logs) v.queue(e.wx, e.wy, 16, drawLog, e);
  for (const e of bay.wrecks) v.queue(e.wx, e.wy, 60, drawWreck, e);
  for (const e of bay.planes) v.queue(e.wx, e.wy, 60, drawPlane, e);
  for (const e of bay.sails) v.queue(e.wx, e.wy, 54, drawSail, e);
  for (const e of bay.boats) v.queue(e.wx, e.wy, 48, drawBoat, e);
  for (const e of bay.skiboats) {
    v.queue(e.wx, e.wy, 120, drawTowBoat, e);
    v.queue(e.skx, e.sky, 24, drawSkier, e);
  }
  if (g.mode === 'title') return;
  for (const e of bay.cps) v.queue(e.wx, e.wy, 78, drawFlag, e);
  const next = bay.cps[g.run.cpIdx];
  if (next) v.light(next.wx, next.wy, 46, YL, 0.1 + nightOf(g) * 0.2);
}
/** Nothing that stands in the bay is ever drawn above the ski. */
export function overBay(_p: Painter, _v: View, _g: Game): void {}

/* ---------- islands ---------- */

function queueIsle(v: View, g: Game, isle: Isle): void {
  for (const palm of isle.palms) {
    v.queue(isle.wx + palm.x, isle.wy + palm.y, 30, inJungle(isle, palm) ? drawJunglePalm : drawPalm, palm);
  }
  if (!isle.lighthouse) return;
  v.queue(isle.wx, isle.wy, 80, drawLighthouse, isle);
  const night = nightOf(g);
  if (night <= 0.3) return;
  // where the two ends of the beam sweep over the sea
  const a = g.t * BEAM_TURN, bx = Math.cos(a) * 80, by = Math.sin(a) * 66;
  for (const way of [-1, 1]) {
    v.light(isle.wx + (bx * v.cos - by * v.sin) * way, isle.wy + (bx * v.sin + by * v.cos) * way, 36, YL, night * 0.4);
  }
}
const inJungle = (isle: Isle, o: Palm): boolean => hypot2(o.x, o.y) < (coastR(isle, o.x, o.y) * TREES) ** 2;
const drawJunglePalm = (p: Painter, _v: View, g: Game, palm: Palm, x: number, y: number): void =>
  drawPalmAt(p, g, palm, x, y - TREE_TALL);
const drawPalm = (p: Painter, _v: View, g: Game, palm: Palm, x: number, y: number): void => drawPalmAt(p, g, palm, x, y);

/** Rows of the palm sprite: the crown swings, the top of the trunk follows, the foot stays put. */
const CROWN = 5, BEND = 8;
function drawPalmAt(p: Painter, g: Game, palm: Palm, x: number, y: number): void {
  const s = palm.s, windy = g.fx.weather === 'rain' ? 2 : 1;
  const breeze = Math.sin(g.t * 0.9 * windy + palm.x) * 0.7 + Math.sin(g.t * 2.1 * windy + palm.y) * 0.45;
  const crown = at(breeze * s * windy), trunk = at(crown / 2);
  const left = x - at((sprPalm.w * s) / 2), top = y - sprPalm.h * s + 1;
  shade(p, x + 2 * s, y, s);
  palmRows(p, palm, BEND, sprPalm.h, left, top);
  palmRows(p, palm, CROWN, BEND, left + trunk, top);
  palmRows(p, palm, 0, CROWN, left + crown, top);
}
function palmRows(p: Painter, { s, lean }: Palm, from: number, to: number, x: number, top: number): void {
  const w = sprPalm.w * s, h = to - from;
  if (lean > 0) p.part(sprPalm, 0, from, sprPalm.w, h, x, top + from * s, w, h * s);
  else p.part(sprPalm, 0, from, sprPalm.w, h, x + w, top + from * s, -w, h * s);
}
/** A palm's shadow falls to the lower right, away from the light. */
function shade(p: Painter, x: number, y: number, s: number): void {
  p.rect(x - s, y - 1, 4 * s, s, '#000', 0.24);
  p.rect(x + 3 * s, y, 5 * s, s, '#000', 0.24);
  p.rect(x + 2 * s, y + s, 7 * s, s, '#000', 0.24);
  p.rect(x + 3 * s, y + 2 * s, 5 * s, s, '#000', 0.24);
}

const BEAM_TURN = 0.9, BEAM_FLAT = 0.4;
function drawLighthouse(p: Painter, _v: View, g: Game, _e: Isle, x: number, y: number): void {
  y -= TREE_TALL;
  p.rect(x + 1, y - 1, 9, 2, '#000', 0.24);
  p.rect(x + 4, y + 1, 9, 2, '#000', 0.24);
  p.img(sprLH, x - 4, y - sprLH.h + 1);
  const night = nightOf(g);
  if (night <= 0.3) return;
  const a = g.t * BEAM_TURN, cos = Math.cos(a), sin = Math.sin(a) * BEAM_FLAT, lamp = y - sprLH.h + 2;
  for (let i = 6; i < 62; i += 3) {
    const alpha = (0.55 - i / 140) * Math.min(1, night * 1.5), wide = 1 + (i >> 4);
    p.rect(at(x + cos * i), at(lamp + sin * i - wide / 2), 2, wide, YL, alpha);
    p.rect(at(x - cos * i), at(lamp - sin * i - wide / 2), 2, wide, YL, alpha);
  }
}

/* ---------- things to ride at ---------- */

function drawRamp(p: Painter, v: View, _g: Game, e: Ramp, x: number, y: number): void {
  const s = e.mega ? sprMega : sprKicker;
  p.push();
  p.translate(x, y);
  p.rotate(e.face - v.head);
  p.img(s, -(s.w >> 1), -(s.h >> 1) - 2);
  p.pop();
}

function drawFlag(p: Painter, v: View, g: Game, e: Checkpoint, x: number, y: number): void {
  const next = e.idx === g.run.cpIdx, t = g.t;
  y += bob(t * 2 + e.idx, 1.5);
  if (next) {
    // a gate you can spot from a distance: a ring that breathes, and a column of light
    const r = 22 + Math.sin(t * 4) * 4;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      p.rect(at(x + Math.cos(a) * r), at(y + Math.sin(a) * r * 0.6), 2, 1, YL, 0.55 + Math.sin(t * 4) * 0.25);
    }
    for (let up = 26; up < 74; up += 4) {
      p.rect(x - 1, y - up, 3, 2, (Math.floor(t * 6) + up) % 8 < 4 ? YL : FW, (1 - (up - 26) / 48) * 0.5);
    }
  }
  p.lit(sprCP, x - 5, y - 10);
  p.img(FLAG_F[Math.floor(t * 6 + e.idx) % 2]!, x - 1, y - 19, undefined, undefined, next ? 1 : 0.62);
  text(p, e.idx + 1, x - 8, y - 14, { col: next ? YL : '#9a8a40', out: INK });
  // the edge of the screen never cuts the word in half
  if (next && x > 0 && x < v.w && y < v.h - 20) {
    text(p, 'CHECKPOINT', clamp(x, 34, v.w - 34), y + 14, { col: YL, align: 'c', out: INK });
  }
}

/* ---------- things that float ---------- */

function drawBuoy(p: Painter, v: View, g: Game, _e: Buoy, x: number, y: number): void {
  lap(p, v, g, x, y, 5);
  p.lit(sprBuoy, x - 5, y - 10);
  if (Math.floor(g.t * 2) % 2 === 0) p.rect(x - 1, y - 11, 2, 2, YL);
}
function drawLog(p: Painter, v: View, g: Game, e: Log, x: number, y: number): void {
  lap(p, v, g, x, y + 4, 13);
  p.lit(sprLog, x - 13, y - 4 + bob(g.t * 2 + e.wx, 1));
}

/* ---------- wrecks ---------- */

function drawWreck(p: Painter, v: View, g: Game, e: Wreck, x: number, y: number): void {
  // she lies with her bow towards you, so that the deck is a way up
  p.push();
  p.translate(x, y);
  p.rotate(e.ang - v.head + Math.PI);
  p.lit(sprWreck, -22, -46);
  p.pop();
  for (let i = 0; i < 3; i++) {
    const a = g.t * 0.5 + i * 2.1;
    // round and round, always nose first
    const gull = GULLS.page(g.t * 1.1 + i * 0.37, a + Math.PI);
    p.img(gull, at(x + Math.cos(a) * 30) - (gull.w >> 1), at(y + Math.sin(a) * 18 - 26) - (gull.h >> 1));
  }
}
function drawPlane(p: Painter, v: View, g: Game, e: Plane, x: number, y: number): void {
  const s = e.variant ? sprPlaneB : sprPlaneA;
  p.push();
  p.translate(x, y + bob(g.t * 1.3 + e.wx, 1));
  p.rotate(e.ang - v.head);
  p.lit(s, -s.w / 2, -s.h / 2);
  wingArrows(p, g, -1);
  if (!e.variant) wingArrows(p, g, 1);
  p.pop();
}
/** Along the middle of the wing, how far from the fuselage and how far back, and how big an arrow fits there. */
const ARROWS = [[15, -3, 5], [24, 1, 4], [33, 5, 3]] as const;
/** Each wing is a ramp: arrows run out along it to show the way up. */
function wingArrows(p: Painter, g: Game, side: 1 | -1): void {
  const lit = Math.floor(g.t * 6) % 4;
  for (let i = 0; i < ARROWS.length; i++) {
    const [ox, oy, half] = ARROWS[i]!, col = i === lit ? OR : '#f2b41d';
    for (let k = -half; k < half; k++) {
      const back = k < 0 ? -k - 1 : k, x = side > 0 ? ox - back : -ox + back - 2;
      p.rect(x, oy + k, 2, 1, col);
      p.rect(side > 0 ? x - 1 : x + 2, oy + k, 1, 1, '#5b6672');
    }
  }
}

/* ---------- boats ---------- */

function drawSail(p: Painter, v: View, g: Game, e: Sail, x: number, y: number): void {
  p.live(shootSail(g, e, v.head), x, y + bob(g.t * 1.6 + e.wx, 1.5));
}
function drawBoat(p: Painter, v: View, g: Game, e: Boat, x: number, y: number): void {
  p.live(shootSpeedboat(g, e, v.head), x, y + bob(g.t * 2 + e.wx, 1));
}
function drawTowBoat(p: Painter, v: View, g: Game, e: SkiBoat, x: number, y: number): void {
  y += bob(g.t * 2 + e.wx, 1);
  p.live(shootTowboat(g, e, v.head), x, y);
  if (e.down > 0) return;
  const [px, py] = towPoint(g, e, v.head), [hx, hy] = handle(e, v.head);
  towRope(p, x + px, y + py, v.sx(e.skx, e.sky) + hx, v.sy(e.skx, e.sky) - e.air + hy);
}
/** Taut while he pulls to one side, with drops falling off it. */
function towRope(p: Painter, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.5);
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    p.rect(at(lerp(x0, x1, k)), at(lerp(y0, y1, k) + Math.sin(k * Math.PI) * 3), 1, 1, i % 5 ? '#ffe9a8' : '#b98a2c');
  }
}

/** Where he is and which way he is going, for the wake he leaves. */
const skiers = new WeakMap<SkiBoat, Heading>();
function skierOf(e: SkiBoat): Heading {
  let s = skiers.get(e);
  if (!s) skiers.set(e, (s = { wx: 0, wy: 0, h: 0 }));
  s.wx = e.skx; s.wy = e.sky; s.h = e.h;
  return s;
}
function drawSkier(p: Painter, v: View, g: Game, e: SkiBoat, x: number, y: number): void {
  if (e.down > 0) {
    // dumped: head and shoulders in the water until the boat comes back
    p.live(shootSkier(g, e, v.head), x, y + bob(g.t * 4, 1));
    lap(p, v, g, x, y, 7);
    return;
  }
  if (e.air > 1) p.rect(x - 4, y + 2, 9, 2, '#03101e', 0.35);
  else {
    // the wall of spray he throws up on the side he leans to
    const side = e.lean > 0 ? -1 : 1, high = Math.abs(e.lean) * 9;
    for (let i = 0; i < 9; i++) {
      const r = grain(Math.floor(g.t * 14) + i, e.rope), up = r * high * (1 - i / 11);
      p.rect(at(x + side * (3 + i * 1.3)), at(y + i * 0.7 - up), r > 0.6 ? 2 : 1, 1, v.water.foam, 0.9 - i * 0.07);
    }
  }
  p.live(shootSkier(g, e, v.head), x, y - at(e.air));
}
