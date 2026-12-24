import { SEAM } from '../../art/carve';
import { flail } from '../../art/poses';
import { BITE_Y, BITE_Z, DEEP_BOX, SCARRED_BOX, SHARK_BOX, shark } from '../../art/shark3d';
import { PAINT_BOX, SKI, SKI_BOX, gearCubes, riderCubes } from '../../art/ski3d';
import { CY, FW } from '../../core/palette';
import { TAU, clamp, lerp } from '../../core/math';
import type { Painter } from '../../gfx/painter';
import { Cubes, Kiln, TILT } from '../../gfx/voxel';
import type { Game } from '../../sim/types';
import { Album, beat, shoot } from '../album';
import type { View } from '../view';
import { flicker, menace, rear, settle, shadow, sinkBelow } from './common';

/* The shark as a solid: the whole of it gliding under the surface, and the head that comes up through it. */

/** Pictures a second, and strokes of the tail in radians a second. */
const BEATS = 12, STROKE = 9.4;
const stroke = (g: Game): number => (Math.floor(g.t * BEATS) / BEATS) * STROKE;

/** Its middle is this far behind its shoulder. Pictures are taken round the middle, but it is placed by the shoulder. */
const MID = 20, FLAT = Math.cos(TILT);
const below = new Album(176);
/** The dark of it under the water, `turn` from straight up the screen. It is `who`'s only one: they share a picture book. */
export function swimmer(p: Painter, g: Game, who: object, x: number, y: number, turn: number, size: number, alpha: number): void {
  const big = Math.round(size * (1 + menace(g) * 0.15) * 12) / 12, spin = (Math.round((turn / TAU) * 48) / 48) * TAU;
  const pic = shoot(below, who, `${beat(g.t, turn, 48)},${big}`, { turn: { spin, pitch: 0, roll: 0 }, size: big }, (k) => {
    k.add(shark({ sway: stroke(g), gape: 0 }), DEEP_BOX, 0, -MID, 0);
  });
  p.live(pic, Math.round(x - Math.sin(spin) * MID * big), Math.round(y + Math.cos(spin) * MID * big * FLAT), 1, 1, alpha);
}

/* ---------- through the surface ---------- */

/** How much bigger the head is than that of the swimmer, how much of the body comes up with it, and the camera's angle. */
const HEAD = 2.5, SHOWS = 50, LOW = 1.1;
const kiln = new Kiln(), heads = new Album(232), across = new Cubes();
/** The same thing lying from side to side. */
function sideways(c: Cubes): Cubes {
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
  return { up: (1 - 0.4 * (1 - clamp(t / 0.1, 0, 1)) ** 2) * (1 - sink * sink), open: (1 - 0.52 * grip + 0.08 * wrench) * (1 - gulp), gulp, wrench };
}

/** Up through the surface at (x, y), mouth first, and down again. With `caught` your ski is in it, and you are on that. */
export function breaching(p: Painter, v: View, g: Game, x: number, y: number, t: number, caught: boolean): void {
  const b = biting(t, caught), side = g.shark.read.side, line = Math.round(y + 14), frame = Math.floor(t * 24);
  // the sea is still closing over it once it has gone
  if (b.up <= 0.01) { collar(p, v, g, x, line, 0.12, 0); return; }
  const turn = { spin: side * 2.4 + b.wrench * 0.3, pitch: -1.12 + (1 - b.open) * 0.18 + (caught ? b.gulp * 0.35 : 0), roll: b.wrench * 0.22 };
  const pic = heads.get(g.shark, `${frame},${caught},${side},${g.rider.paint}`, (out) => {
    kiln.begin(out, turn, 1, 1, 1, LOW);
    kiln.add(shark({ sway: 1 + t * 6, gape: b.open, k: HEAD, upTo: SHOWS }), menace(g) > 0.18 ? SCARRED_BOX : SHARK_BOX);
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
/** The sea thrown up round its neck, and drops coming off it. `hit` is the moment the jaws shut on you. */
function collar(p: Painter, v: View, g: Game, x: number, y: number, up: number, hit: number): void {
  const span = Math.round((40 + hit * 8) * Math.sqrt(up)), { lit } = v.water;
  for (let i = -span; i <= span; i++) {
    const out = Math.abs(i) / Math.max(1, span), wave = Math.sin(i * 0.39 + g.t * 22) + Math.cos(i * 0.95 - g.t * 14);
    const high = Math.max(1, Math.round((2 + wave * 1.6 + (up * 5 + hit * 8) * out * out) * (1 - out ** 8)));
    p.rect(x + i, y - 1, 1, high + 1, lit);
    p.rect(x + i, y - high, 1, high + 1, CY);
    p.rect(x + i, y - high, 1, Math.min(high, 3), FW);
  }
  for (let i = 0; i < 22; i++) {
    const age = (i * 0.618 + g.t * 2.8) % 1, far = span * (0.7 + age * 0.9) * (i % 2 ? -1 : 1);
    const z = 4 * age * (1 - age) * (14 + (i % 6) * 5 + hit * 26) * up;
    p.rect(Math.round(x + far), Math.round(y - z), flicker(g, i) > 0.5 ? 2 : 1, 2, i % 3 ? FW : CY);
  }
}
