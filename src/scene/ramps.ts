import { FLAG_BOX, KICKER_3D, MEGA_3D, RAMP_SEAM, SHOWS, lamps, pennants, slopeGlow } from '../art/ramps3d';
import { MG, YL } from '../core/palette';
import { deckAt, rampShape } from '../core/ramp';
import { wrapPi } from '../core/math';
import type { Painter } from '../gfx/painter';
import type { Live } from '../gfx/px';
import { Kiln } from '../gfx/voxel';
import { ahead } from '../sim/hull';
import type { Game, Heading, Ramp } from '../sim/types';
import { Album, beat } from './album';
import { grain } from './foam';
import type { View } from './view';

/* The floating ramps: they lie on the swell, rock when somebody has flown off them, and run lights up both slopes. */

const book = new Album(136), kiln = new Kiln();
/** Arrows a second. The row of them ends in a beat of darkness. */
const RUN = 7;
/** The camera leans back, so what lies flat looks shorter than it is long. */
const FLAT = 0.857;

/** How far it still rocks, from 1 when it has just been ridden down to 0. */
const rocking = (g: Game, e: Ramp): number => Math.exp(-3.2 * Math.max(0, g.t - e.hitT));

export function shootRamp(g: Game, e: Ramp, view: number): Live {
  const r = e.mega ? MEGA_3D : KICKER_3D, t = g.t, ph = (e.wx + e.wy) * 0.01, since = t - e.hitT, swing = rocking(g, e);
  const spin = e.face - view, lit = Math.floor(t * RUN + ph) % (r.arrows[0].length + 1), busy = swing > 0.03;
  return book.get(e, `${beat(t, spin)},${lit},${busy ? Math.floor(t * 30) : 0}`, (pic) => {
    // one end dips under him, and comes up again
    const kick = busy ? Math.cos(since * 13) * swing * 0.13 : 0;
    kiln.begin(pic, { spin, pitch: kick + Math.sin(t * 1.7 + ph) * 0.022, roll: Math.sin(t * 1.3 + ph * 2) * 0.028 }, 1);
    r.slopes.forEach((deck, side) => {
      const glow = slopeGlow(side ? -Math.cos(spin) : Math.cos(spin));
      r.arrows[side]!.forEach((a, i) => kiln.add(a, i === lit ? r.on : r.off, 0, 0, 0, -Infinity, glow));
      kiln.add(deck.cubes, deck.box, 0, 0, 0, -Infinity, glow);
    });
    kiln.add(r.under.cubes, r.under.box);
    kiln.add(e.mega ? pennants(t + ph) : lamps(), FLAG_BOX);
    kiln.finish(RAMP_SEAM);
  });
}

/** Half the ramp with its floats, across and along. */
const beamOf = (e: Ramp): number => rampShape(e.mega).half + (e.mega ? 5 : 4);

export function queueRamp(v: View, e: Ramp, night: number): void {
  const s = rampShape(e.mega), a = e.face - v.head;
  // whoever is on the deck stands in front of all of it, so it counts from its far edge
  const back = (Math.abs(Math.cos(a)) * s.len + Math.abs(Math.sin(a)) * beamOf(e)) * FLAT;
  v.queue(e.wx, e.wy, 66, drawRamp, e, back);
  if (night > 0.2) v.light(e.wx, e.wy, e.mega ? 44 : 28, e.mega ? MG : YL, night * 0.28);
}
function drawRamp(p: Painter, v: View, g: Game, e: Ramp, x: number, y: number): void {
  const pic = shootRamp(g, e, v.head), low = g.rider.ramp === e ? 2 : Math.round(rocking(g, e) * 2);
  p.live(pic, x + 5, y + 4 + low, 1, 0.94, 0.26, '#000');
  moat(p, v, g, e, x, y + low);
  p.live(pic, x, y + low + Math.round(Math.sin(g.t * 1.9 + e.wx) * 0.8));
}
/** The sea washing round its foot: broken foam along every edge, with the dark of the hollow outside it. */
function moat(p: Painter, v: View, g: Game, e: Ramp, x: number, y: number): void {
  const a = e.face - v.head, cos = Math.cos(a), sin = Math.sin(a), len = rampShape(e.mega).len + 1, half = beamOf(e) + 1;
  const { foam, trough } = v.water, tick = Math.floor(g.t * 5 + e.wx * 0.07), wild = rocking(g, e);
  const round = 2 * (2 * len + 2 * half), n = Math.round(round / 2.4);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
    const at = (i / n) * round, r = grain(i + tick, pass * 7 + half), out = pass ? 0.4 + r * (0.8 + wild * 5) : 2;
    // once round the rectangle: across one foot, along one side, across the other foot and back
    const w = 2 * half, l = 2 * len;
    const lx = at < w ? at - half : at < w + l ? half + out : at < 2 * w + l ? half - (at - w - l) : -half - out;
    const ly = at < w ? len + out : at < w + l ? len - (at - w) : at < 2 * w + l ? -len - out : at - 2 * w - l - len;
    const X = Math.round(x + lx * cos - ly * sin), Y = Math.round(y + (lx * sin + ly * cos) * FLAT);
    if (!pass) p.rect(X - 1, Y, 3, 2, trough, 0.42);
    else if (r < 0.62) p.rect(X - (r < 0.3 ? 1 : 0), Y, r < 0.3 ? 3 : 2, 1, foam, 0.55 + r * 0.6);
  }
}

/** How somebody on the deck lies: nose up the slope, and over to one side if he is not riding straight up it. */
export function onDeck(e: Ramp, o: Heading): { pitch: number; roll: number } {
  const s = rampShape(e.mega), at = ahead(e.face, o.wx - e.wx, o.wy - e.wy), off = wrapPi(o.h - e.face);
  const slope = Math.atan((deckAt(s, at + 1) - deckAt(s, at - 1)) / 2 / SHOWS);
  return { pitch: -slope * Math.cos(off), roll: slope * Math.sin(off) };
}
