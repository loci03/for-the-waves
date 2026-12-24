import {
  BARRA_BOX, DOLPHIN_BOX, GATOR_BOX, GATOR_FLOAT, GATOR_MAD, barracuda, dolphin, gator,
} from '../../art/beasts3d';
import { clamp } from '../../core/math';
import type { Live } from '../../gfx/px';
import type { Turn } from '../../gfx/voxel';
import type { Barra, Game, Gator } from '../../sim/types';
import { Album, beat, shoot } from '../album';

/* The pictures of the big animals. */

const leapers = new Album(64), gators = new Album(72), floating = new Album(72), fish = new Album(64);

/** Smooth skin takes the light softly. */
const SKIN = 0.67;
/** A dolphin somewhere in its leap: `q` runs from 0, out of the water, to 1, back in. `spin` is the way it goes on screen. */
export function shootDolphin(who: object, t: number, q: number, spin: number, size: number, steep = 0.8): Live {
  const turn = { spin, pitch: (q - 0.5) * 2 * steep, roll: Math.sin(q * 5) * 0.16 };
  return shoot(leapers, who, `${beat(t * 1.6, spin)},${size}`, { turn, size }, (k) =>
    k.add(dolphin(0.35 + Math.sin(q * Math.PI) * 0.75, Math.sin(t * 15)), DOLPHIN_BOX, 0, 0, 0, undefined, SKIN));
}

const GATOR = 0.9;
/** `dry` is on the sand; otherwise only what floats above the water shows. */
export function shootGator(g: Game, a: Gator, view: number, dry: boolean): Live {
  const angry = a.st === 'chase', turn: Turn = { spin: a.h - view, pitch: 0, roll: 0 }, rate = a.st === 'bask' ? 1.1 : angry ? 11 : 7;
  return shoot(dry ? gators : floating, a, `${dry},${angry},${beat(g.t, turn.spin)}`, { turn, size: GATOR }, (k) => {
    // it yawns in the sun, and snaps when it is close
    const yawn = Math.max(0, Math.sin(g.t * 0.6 + a.hx) - 0.7) / 0.3, snap = angry ? 0.35 + 0.65 * Math.abs(Math.sin(g.t * 6)) : 0;
    const gape = a.st === 'bask' ? yawn : a.burst > 0 ? 1 : angry && Math.hypot(a.wx - g.rider.wx, a.wy - g.rider.wy) < 120 ? snap : 0;
    k.add(gator(g.t * rate + a.hx, gape, a.st === 'bask' ? 0 : 1), angry ? GATOR_MAD : GATOR_BOX, 0, 0, dry ? 0 : -GATOR_FLOAT, dry ? undefined : 0);
  });
}
/** The rest of it, seen through the water. */
const below = new Album(72);
export function shootSunken(g: Game, a: Gator, view: number): Live {
  const turn = { spin: a.h - view, pitch: 0, roll: 0 };
  return shoot(below, a, beat(g.t, turn.spin), { turn, size: GATOR }, (k) =>
    k.add(gator(g.t * (a.st === 'chase' ? 11 : 7) + a.hx, 0, 1), GATOR_BOX, 0, 0, -GATOR_FLOAT));
}

export function shootBarra(g: Game, b: Barra, view: number): Live {
  const leap = b.st === 'leap', fast = b.st === 'patrol' ? 8 : 15;
  const spin = (leap ? Math.atan2(b.tx - b.lx, b.ly - b.ty) : b.h) - view;
  const way = Math.hypot(b.tx - b.lx, b.ty - b.ly) || 1, q = leap ? clamp(Math.hypot(b.wx - b.lx, b.wy - b.ly) / way, 0, 1) : 0.5;
  // it coils before it strikes
  const turn = { spin: spin + (b.st === 'wind' ? Math.sin(g.t * 26) * 0.16 : 0), pitch: (q - 0.5) * 1.5, roll: leap ? Math.sin(g.t * 14) * 0.3 : 0 };
  return shoot(fish, b, `${b.st},${beat(g.t * (leap ? 1.6 : 1), turn.spin)}`, { turn, size: leap ? 1.15 : 0.9 }, (k) =>
    k.add(barracuda(g.t * fast + b.ph, leap ? 1 : b.st === 'wind' ? 0.6 : 0), BARRA_BOX, 0, 0, 0, undefined, SKIN - 0.1));
}
