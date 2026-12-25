import { FW, OR } from '../core/palette';
import { bearingOf, clamp, hypot2, wrapPi } from '../core/math';
import { deckAt, rampShape } from '../core/ramp';
import { buzz, noise, pop, sfx, shake, spray } from './fx';
import { ahead, aside } from './hull';
import { launch, launchSpeed } from './rider';
import type { Game, Heading, Pt, Ramp, Rider } from './types';

/* The floating ramps: two slopes, back to back. You ride up either of them and leave from the ridge. */

/** Within this angle of the arrows you ride up, from either end. The rest is a bump. */
const UP = 1.25;
/** The hull counts a little way past the edge of the deck, over the floats. */
const EDGE = 4;
/** An airliner's wing has no deck to climb: this close to its middle and you are off. */
const WING = 11, BIG_WING = 17;
/** Nobody is near a ramp from further off than this. */
const NEAR = 42;
/** How fast the ski comes up when it meets the deck half way along, in pixels a second. */
const STEP_UP = 170;
/** How fast the side of a ramp turns the bow away, in radians a second. */
const SHOVE = 6;

/** Rideable straight on: this close to the arrows' direction and to the middle of the ridge. */
const TRUE_LINE = 0.28, MIDDLE = 0.5;

export function rideRamps(g: Game, dt: number): void {
  const r = g.rider;
  if (r.ramp) { climb(g, r.ramp, dt); return; }
  if (r.wipeT > 0) return;
  for (const e of g.bay.ramps) {
    if (hypot2(e.wx - r.wx, e.wy - r.wy) >= NEAR * NEAR || !touches(e, r)) continue;
    // coming down from a hop is as good as riding up; anything higher sails over it
    if (r.air && (e.onWing || r.vh > 0 || r.airTricks > 0 || r.trick || r.trickQ.length > 0 || r.hgt > heightAt(e, r) + 1)) continue;
    const off = offLine(e, bearingOf(r.velx, r.vely));
    if (e.onWing && off < UP) { fly(g, e); return; }
    const side = aside(e.face, r.wx - e.wx, r.wy - e.wy), past = rampShape(e.mega).half + EDGE - Math.abs(side);
    // still sliding along the float after a bump is no way up
    const sliding = r.bumpCd > 0 && past < 4;
    if (off < UP && !sliding) {
      r.ramp = e; r.slope = slopeOf(e, r); r.air = false; r.squash = Math.max(r.squash, 0.5);
      spray(g, r.wx, r.wy, 10, FW, 70, true);
      noise(g, 0.12, 0.12, 420, 900);
      buzz(g, 8);
      climb(g, e, dt);
      return;
    }
    if (r.air) continue;
    if (!e.onWing) glance(r, e, side < 0 ? -past : past, dt);
    if (r.bumpCd > 0) continue;
    r.bumpCd = 1;
    r.spd *= 0.7;
    e.hitT = g.t;
    shake(g, 2);
    sfx(g, 'bump');
    pop(g, 'BUMP!', e.wx, e.wy, OR, 1);
  }
}

/** The side of a ramp is solid: out you go, `out` pixels to its right, and along it instead of into it. */
function glance(r: Rider, e: Ramp, out: number, dt: number): void {
  const rx = Math.cos(e.face), ry = Math.sin(e.face), into = r.velx * rx + r.vely * ry, way = Math.sign(out);
  r.wx += rx * out; r.wy += ry * out;
  if (into * way < 0) { r.velx -= rx * into * 1.3; r.vely -= ry * into * 1.3; }
  // the bow comes round to whichever end is nearer, and a touch away from the float
  const up = wrapPi(r.h - e.face), along = Math.abs(up) < Math.PI / 2 ? way * 0.1 : Math.PI - way * 0.1;
  r.h += clamp(wrapPi(along - up), -SHOVE * dt, SHOVE * dt);
}

/** Is somebody at `o` on it? */
function touches(e: Ramp, o: Pt): boolean {
  const dx = o.wx - e.wx, dy = o.wy - e.wy;
  if (e.onWing) return hypot2(dx, dy) < (e.mega ? BIG_WING : WING) ** 2;
  const s = rampShape(e.mega);
  return Math.abs(ahead(e.face, dx, dy)) < s.len && Math.abs(aside(e.face, dx, dy)) < s.half + EDGE;
}
/** How far a course is from straight up one slope and down the other. */
function offLine(e: Ramp, way: number): number {
  const off = Math.abs(wrapPi(way - e.face));
  return Math.min(off, Math.PI - off);
}
/** Which slope somebody at `o` is on. */
const slopeOf = (e: Ramp, o: Pt): number => (ahead(e.face, o.wx - e.wx, o.wy - e.wy) > 0 ? -1 : 1);
const heightAt = (e: Ramp, o: Pt): number => deckAt(rampShape(e.mega), ahead(e.face, o.wx - e.wx, o.wy - e.wy));

/** Up the curve and off the ridge, or over the edge on the way there. Whoever came down on the far slope just rides down it. */
function climb(g: Game, e: Ramp, dt: number): void {
  const r = g.rider, way = bearingOf(r.velx, r.vely);
  if (touches(e, r) && slopeOf(e, r) === r.slope) {
    r.hgt = Math.min(heightAt(e, r), r.hgt + STEP_UP * dt);
    // what the ridge will give, so that a flick on the way up knows how long the jump is going to be
    r.vh = goesUp(r, way, e) ? launchSpeed(r, e.mega) : 0;
    return;
  }
  if (!goesUp(r, way, e)) { r.ramp = null; r.hgt = r.vh = 0; return; }
  const s = rampShape(e.mega);
  fly(g, e, offLine(e, way) < TRUE_LINE && Math.abs(aside(e.face, r.wx - e.wx, r.wy - e.wy)) < s.half * MIDDLE);
}
/** Is he on his way to the ridge? */
const goesUp = (o: { slope: number }, way: number, e: Ramp): boolean => Math.cos(way - e.face) * o.slope > 0;
function fly(g: Game, e: Ramp, clean = false): void {
  e.hitT = g.t;
  g.rider.ramp = null;
  launch(g, e.mega, undefined, clean);
}

/** The same for a rival, who takes whatever comes. `hgt` is how high he is on the deck; true once he has flown off it. */
export function rideRampAs(g: Game, o: Heading & { hgt: number; ramp: Ramp | null; slope: number }): boolean {
  const e = o.ramp ?? g.bay.ramps.find((q) => hypot2(q.wx - o.wx, q.wy - o.wy) < NEAR * NEAR && touches(q, o));
  if (!e) return false;
  if (!o.ramp && !e.onWing && offLine(e, o.h) < UP) { o.ramp = e; o.slope = slopeOf(e, o); }
  if (o.ramp && touches(e, o) && slopeOf(e, o) === o.slope) { o.hgt = heightAt(e, o); return false; }
  const down = o.ramp && !goesUp(o, o.h, e);
  o.ramp = null;
  if (down) { o.hgt = 0; return false; }
  e.hitT = g.t;
  return true;
}
