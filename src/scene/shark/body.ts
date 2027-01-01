import { SEAM } from '../../art/carve';
import { flail } from '../../art/poses';
import { BITE_Y, BITE_Z, DEEP_BOX, SCARRED_BOX, SHARK_BOX, shark, type SharkShape } from '../../art/shark3d';
import { PAINT_BOX, SKI, SKI_BOX, gearCubes, riderCubes, type V3 } from '../../art/ski3d';
import { CY, FW } from '../../core/palette';
import { TAU, clamp, lerp } from '../../core/math';
import type { Painter } from '../../gfx/painter';
import { Cubes, Kiln, TILT, type Turn } from '../../gfx/voxel';
import type { Game } from '../../sim/types';
import { Album, beat, shoot } from '../album';
import type { View } from '../view';
import { flicker, gaping, grown, menace, rear, settle, shadow, sinkBelow, stroke } from './common';

/* The shark as a solid: the whole of it gliding under the surface, and the head that comes up through it. */

/** Its middle is this far behind its shoulder. Pictures are taken round the middle, but it is placed by the shoulder. */
const MID = 18, FLAT = Math.cos(TILT);
/**
 * One shark, one size. Under water it is always as big as this; what comes out of the water whole is `WHOLE`, a head and
 * shoulders close by `HEADS`. Only the jaws right in front of the camera are bigger, and they grow into it.
 */
export const DEEP = 1.15, DIM = 0.62, WHOLE = 1.35, HEADS = 1.65;
const below = new Album(240);
/** How far over it lies in its sharpest turn. */
const LIST = 0.42;
/**
 * The dark of it under the water, `turn` from straight up the screen. It is `who`'s only one: they share a picture book.
 * `bent` is how hard it is turning, and `haste` how fast it is going: then its tail goes faster, and its side fins lie back.
 */
export function swimmer(p: Painter, g: Game, who: object, x: number, y: number, turn: number, size: number, alpha: number, bent = 0, haste = 0): void {
  const sway = stroke(g, who, haste);
  if (alpha <= 0.02) return;
  const big = Math.round(grown(g, size) * 12) / 12, lies = Math.round(bent * 6) / 6, spin = (Math.round((turn / TAU) * 48) / 48) * TAU;
  const pic = shoot(below, who, `${beat(g.t, turn, 48)},${big},${lies}`, { turn: { spin, pitch: 0, roll: lies * LIST }, size: big }, (k) => {
    k.add(shark({ sway, gape: 0, bent: lies, spread: 0.25 - haste * 1.1 }), DEEP_BOX, 0, -MID, 0);
  });
  p.live(pic, Math.round(x - Math.sin(spin) * MID * big), Math.round(y + Math.cos(spin) * MID * big * FLAT), 1, 1, alpha);
}

/* ---------- out of the water ---------- */

/** The camera for what stands up out of the sea: lower than that of the game, or you would only see the top of its head. */
export const LOW = 1.1;
/** How it holds itself. `k` makes it bigger without making its pixels bigger. */
export interface Pose extends SharkShape {
  turn: Turn;
  /** The camera's, as in `Kiln.begin`. */
  tilt?: number;
  /** Which spot of it goes to (x, y), in cubes of a shark of its own size: across, along (0 is the shoulder), up. */
  about?: V3;
  /** What of it is awash: nothing of its body below this height shows, in cubes from its spine. */
  floor?: number;
  /** What it has in its mouth: `to` moves something from its own middle to the middle of the bite. */
  holds?: (k: Kiln, to: V3) => void;
}
const kiln = new Kiln(), solids = new Album(330);
export const skin = (g: Game): Uint32Array => (menace(g) > 0.18 ? SCARRED_BOX : SHARK_BOX);
/** The bearing on screen of something that goes along `line` there. */
export const bow = (line: number): number => line + Math.PI / 2;
/** The animal itself, for as long as it holds still: `t` seconds into what it is doing, in 24 pictures a second. */
export function animal(p: Painter, g: Game, who: object, t: number, x: number, y: number, s: Pose, alpha = 1): void {
  const k = s.k ?? 1, [ax, ay, az] = s.about ?? [0, MID, 0], gape = gaping(g, who, s.gape);
  const pic = solids.get(who, `${Math.floor(t * 24)},${gape > 0.5}`, (out) => {
    kiln.begin(out, s.turn, 1, 1, 1, s.tilt);
    kiln.add(shark({ ...s, gape, fed: s.fed ?? g.shark.kills > 0 }), skin(g), -ax * k, -ay * k, -az * k, s.floor === undefined ? undefined : (s.floor - az) * k);
    s.holds?.(kiln, [-ax * k, (BITE_Y - ay) * k, (BITE_Z - az) * k]);
    kiln.finish(SEAM);
  });
  p.live(pic, Math.round(x), Math.round(y), 1, 1, alpha);
}

/* ---------- through the surface ---------- */

/** How much bigger the head is than that of the swimmer, and how much of the body comes up with it. */
const HEAD = 2.5, SHOWS = 50;
const heads = new Album(232), across = new Cubes();
/** The same thing lying from side to side. */
export function sideways(c: Cubes): Cubes {
  across.clear();
  for (let i = 0; i < c.n; i++) across.add(c.at[i * 3 + 1]!, -c.at[i * 3]!, c.at[i * 3 + 2]!, c.ink[i]!);
  return across;
}

/** Where a bite is at `t` seconds: how far out of the water, jaws open, and ski swallowed (each 0 to 1), and how it shakes you. */
interface Bite { up: number; open: number; gulp: number; wrench: number }
function biting(t: number, caught: boolean): Bite {
  if (!caught) {
    const sink = clamp((t - 0.4) / 0.15, 0, 1);
    return {
      up: (1 - (1 - clamp(t / 0.2, 0, 1)) ** 3) * (1 - sink * sink), gulp: 0, wrench: 0,
      open: clamp(t / 0.18, 0, 1) * (1 - clamp((t - 0.355) / 0.065, 0, 1)),
    };
  }
  // one clamp, a short wrench, then a second bite as it goes under with you
  const sink = clamp((t - 0.44) / 0.76, 0, 1), gulp = clamp((t - 0.5) / 0.27, 0, 1), grip = clamp((t - 0.115) / 0.075, 0, 1);
  const wrench = Math.sin(clamp((t - 0.2) / 0.25, 0, 1) * TAU);
  return { up: (1 - 0.1 * (1 - clamp(t / 0.1, 0, 1)) ** 2) * (1 - sink * sink), open: (1 - 0.52 * grip + 0.08 * wrench) * (1 - gulp), gulp, wrench };
}

/** Up through the surface at (x, y), mouth first, and down again. With `caught` your ski is in it, and you are on that. */
export function breaching(p: Painter, v: View, g: Game, x: number, y: number, t: number, caught: boolean): void {
  const b = biting(t, caught), side = g.shark.read.side, line = Math.round(y + 14), frame = Math.floor(t * 24);
  // the sea is still closing over it once it has gone
  if (b.up <= 0.01) { collar(p, v, g, x, line, 0.12, 0); return; }
  const turn = { spin: side * 2.4 + b.wrench * 0.3, pitch: -1.12 + (1 - b.open) * 0.18 + (caught ? b.gulp * 0.35 : 0), roll: b.wrench * 0.22 };
  const pic = heads.get(g.shark, `${frame},${caught},${side},${g.rider.paint}`, (out) => {
    kiln.begin(out, turn, 1, 1, 1, LOW);
    kiln.add(shark({ sway: 1 + t * 6, gape: b.open, k: HEAD, upTo: SHOWS, fed: g.shark.kills > 0 || (caught && t > 0.5) }), skin(g));
    if (caught && b.gulp < 1) {
      const hull = PAINT_BOX[g.rider.paint] ?? SKI_BOX, by = BITE_Y * HEAD + b.gulp * 52, bz = BITE_Z * HEAD - 9 - (1 - clamp(t / 0.1, 0, 1)) * 16;
      kiln.add(sideways(SKI), hull, 0, by, bz);
      kiln.add(sideways(gearCubes(0)), hull, 0, by, bz);
      if (b.gulp < 0.6) kiln.add(sideways(riderCubes(flail(t))), SKI_BOX, 0, by - 1, bz + 1);
    }
    kiln.finish(SEAM);
  });
  // it comes up so that you are looking into its mouth
  const mx = Math.round(-side * Math.sin(2.4) * BITE_Y * HEAD * 0.45);
  shadow(p, x, line, 44 * b.up, 7, 0.5);
  rear(p, v, line);
  sinkBelow(p, v, line, 0);
  p.live(pic, x - mx, Math.round(line + lerp(78, -10, b.up)));
  settle(p, v);
  collar(p, v, g, x, line, b.up, caught ? clamp(1 - Math.abs(t - 0.22) / 0.13, 0, 1) : 0);
}
/** The same without anybody in it: `up` out of the water and `open`, each 0 to 1. */
export function breach(p: Painter, v: View, g: Game, who: object, x: number, y: number, t: number, side: number, up: number, open: number): void {
  const line = Math.round(y + 14);
  if (up <= 0.01) { collar(p, v, g, x, line, 0.12, 0); return; }
  const mx = Math.round(-side * Math.sin(2.4) * BITE_Y * HEAD * 0.45);
  shadow(p, x, line, 44 * up, 7, 0.5);
  sinkBelow(p, v, line, 0);
  animal(p, g, who, t, x - mx, line + lerp(78, -10, up), {
    k: HEAD, upTo: SHOWS, sway: 1 + t * 6, gape: open, about: [0, 0, 0], tilt: LOW, turn: { spin: side * 2.4, pitch: -1.12 + (1 - open) * 0.18, roll: 0 },
  });
  settle(p, v);
  collar(p, v, g, x, line, up, 0);
}
/** The sea thrown up round its neck, and drops coming off it. `hit` is the moment the jaws shut on you. */
export function collar(p: Painter, v: View, g: Game, x: number, y: number, up: number, hit: number, wide = 40): void {
  const span = Math.round((wide + hit * 8) * Math.sqrt(up)), { lit } = v.water;
  for (let i = -span; i <= span; i++) {
    const out = Math.abs(i) / Math.max(1, span), wave = Math.sin(i * 0.39 + g.t * 22) + Math.cos(i * 0.95 - g.t * 14);
    const high = Math.max(1, Math.round((2 + wave * 1.6 + (up * 5 + hit * 8) * out * out) * (1 - out ** 8)));
    p.rect(x + i, y - 1, 1, high + 1, lit);
    p.rect(x + i, y - high, 1, high + 1, CY);
    p.rect(x + i, y - high, 1, Math.min(high, 3), FW);
  }
  for (let i = 0; i < wide * 0.55; i++) {
    const age = (i * 0.618 + g.t * 2.8) % 1, far = span * (0.7 + age * 0.9) * (i % 2 ? -1 : 1);
    const z = 4 * age * (1 - age) * (14 + (i % 6) * 5 + hit * 26) * up;
    p.rect(Math.round(x + far), Math.round(y - z), flicker(g, i) > 0.5 ? 2 : 1, 2, i % 3 ? FW : CY);
  }
}
