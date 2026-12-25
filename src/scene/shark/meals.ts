import { DOLPHIN_BOX, FISH_BOX, GATOR_BOX, baitfish, dolphin, gator } from '../../art/beasts3d';
import { NPC_BOX, RAIDER_BOX } from '../../art';
import { PATROL, SPEEDBOAT } from '../../art/fleet3d';
import { BATHERS, SKIER, calling, figure } from '../../art/folk3d';
import { flail } from '../../art/poses';
import { SKI_BOX, riderCubes, type V3 } from '../../art/ski3d';
import { TAU, clamp, lerp } from '../../core/math';
import type { Painter } from '../../gfx/painter';
import { Cubes, type Kiln } from '../../gfx/voxel';
import type { Game, MealStyle, Rampage } from '../../sim/types';
import { shootOther } from '../ski';
import type { View } from '../view';
import { LOW, animal, collar, grown, sideways, swimmer, type Pose } from './body';
import { front, settle, shadow, sinkBelow } from './common';

/* It takes somebody else, and each kind of prey goes its own way. What it has hold of is in its mouth, tooth by tooth. */

export function queueMeal(v: View, g: Game): void {
  const R = g.shark.rampage;
  if (R?.phase === 'breach' && v.sees(R.bx, R.by, 150)) front(v, eat, R);
}
function eat(p: Painter, v: View, g: Game, R: Rampage): void {
  STYLES[R.style](p, v, g, R, clamp(R.t / R.dur, 0, 1), Math.round(v.sx(R.bx, R.by)), Math.round(v.sy(R.bx, R.by)));
  settle(p, v);
}

/** Where it is on screen, and `q`, 0 to 1 through the meal. */
type Meal = (p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number) => void;
const STYLES: Record<MealStyle, Meal> = { crosswise, capsize, drag, deathroll, gulp };

/** How far out of the water it is: up like a shot, a while in the air with it, and down with it. */
const height = (q: number): number => (1 - (1 - clamp(q / 0.16, 0, 1)) ** 3) * (1 - clamp((q - 0.7) / 0.28, 0, 1) ** 2);
/** It throws its head from side to side with what it has caught, less and less. */
const thrash = (q: number): number => (q > 0.2 && q < 0.8 ? Math.sin((q - 0.2) * Math.PI * 10) * (1.1 - q) : 0);
/** Which side of it you see: always the same for the same kill. */
const sideOf = (R: Rampage): number => (Math.sin(R.bx * 0.37 + R.by) > 0 ? 1 : -1);

/** Its head and shoulders standing out of the sea at (x, y), `up` of the way. */
export function rearing(p: Painter, v: View, g: Game, who: object, t: number, x: number, y: number, up: number, s: Pose, wide = 34): void {
  if (up <= 0.02) return;
  const k = s.k ?? 1;
  shadow(p, x, y, Math.round(wide * 0.8 * up), 7, 0.5);
  sinkBelow(p, v, y, 0);
  animal(p, g, who, t, x, y + lerp(34 * k, -2 * k, up), { upTo: 54, tilt: LOW, about: [0, -8, 0], ...s });
  settle(p, v);
  collar(p, v, g, x, y, up, 0, wide);
}

/** Clamped across the mouth and shaken, while the empty ski cartwheels off on its own. */
function crosswise(p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number): void {
  const side = sideOf(R), w = thrash(q), patrol = R.type === 'police';
  const box = R.type === 'npc' ? NPC_BOX[R.tgt.skin]! : R.type === 'raider' ? RAIDER_BOX : SKI_BOX;
  rearing(p, v, g, R, R.t, x, y, height(q), {
    k: grown(g, patrol ? 2.1 : 1.6), sway: R.t * 8, gape: q < 0.12 ? 1 : 0.5 + (R.chomp ? 0 : 0.14), fed: q > 0.15,
    turn: { spin: side * 2.3 + w * 0.5, pitch: -0.95, roll: w * 0.55 },
    holds: q > 0.86 ? undefined : (k, to) => {
      if (patrol) k.add(sideways(PATROL.cubes), PATROL.box, to[0], to[1], to[2] - 6);
      else k.add(sideways(riderCubes(flail(R.t))), box, to[0], to[1], to[2] - 8);
    },
  });
  if (q <= 0.1 || patrol) return;
  const fly = (q - 0.1) / 0.9;
  const turn = { spin: fly * 4, pitch: 0, roll: fly * 7.5 };
  p.live(shootOther(R, box, 0.9, g.t, { body: null, turn, yaw: 0 }), Math.round(x - side * (24 + fly * 50)), Math.round(y - 20 - Math.sin(fly * Math.PI) * 46 + fly * 22), 1, 1, 1 - fly ** 3);
}

const half = new Cubes();
/** What is left of a hull on one side of the bite, which is not a clean one. */
function halved(c: Cubes, side: number): Cubes {
  half.clear();
  for (let i = 0; i < c.n; i++) {
    const y = c.at[i * 3 + 1]!, tear = 2 + Math.sin(c.at[i * 3]! * 1.7) * 2.2 + Math.sin(c.at[i * 3 + 2]! * 2.3) * 1.5;
    if (y * side > tear) half.add(c.at[i * 3]!, y, c.at[i * 3 + 2]!, c.ink[i]!);
  }
  return half;
}
/** Too big to swallow: struck from below, and bitten in two. */
function capsize(p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number): void {
  const side = sideOf(R), snap = clamp((q - 0.3) / 0.7, 0, 1), up = height(q), w = q < 0.3 ? thrash(q) * 0.6 : 0;
  rearing(p, v, g, R, R.t, x, y, up, {
    k: grown(g, 2.2), sway: R.t * 7, gape: q < 0.1 ? 1 : snap > 0 ? Math.max(0, 0.45 - snap * 2) : 0.62, fed: snap > 0,
    turn: { spin: side * 2.4 + w * 0.3, pitch: -1, roll: w },
    holds: (k, to) => {
      for (const s of [-1, 1]) {
        // both ends fall away from the jaws, and go down on their own
        const off = snap * 40 * s, down = -5 - snap * snap * 70;
        k.add(sideways(halved(SPEEDBOAT.cubes, s)), SPEEDBOAT.box, to[0] - off * 0.4 + (snap > 0 ? off : 0), to[1] - down * 0.2, to[2] + down);
      }
    },
  }, 44);
}

/** Straight down, arms up. First the dark of it comes up underneath, then the sea shuts over them both. */
function drag(p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number): void {
  const look = R.type === 'skier' ? SKIER : BATHERS[R.type === 'swim' || R.type === 'wader' ? R.tgt.look : 0]!, side = sideOf(R);
  const under = clamp(q / 0.2, 0, 1) * clamp((1 - q) / 0.2, 0, 1);
  swimmer(p, g, R, x - side * lerp(20, -30, q), y + 10 - q * 16, side * 1.3, 1.1, 0.75 * under);
  const up = Math.sin(clamp((q - 0.06) / 0.74, 0, 1) * Math.PI) ** 0.7;
  rearing(p, v, g, R, R.t, x, y + 4, up * 0.72, {
    k: grown(g, 1.45), sway: R.t * 7, gape: q < 0.3 ? 1 : 0.35, fed: q > 0.3, upTo: 44,
    turn: { spin: side * 2.5 + thrash(q) * 0.5, pitch: -1.2, roll: thrash(q) * 0.3 },
    holds: q > 0.8 ? undefined : (k, to) => k.add(standing(figure(calling(R.t), look)), look.box, to[0], to[1] + 10, to[2]),
  }, 26);
}
const lying = new Cubes();
/** Head first out of its mouth, with the feet down its throat. */
function standing(c: Cubes): Cubes {
  lying.clear();
  for (let i = 0; i < c.n; i++) lying.add(c.at[i * 3]!, -c.at[i * 3 + 2]!, c.at[i * 3 + 1]!, c.ink[i]!);
  return lying;
}

/** Something that bites back: they lock and roll. */
function deathroll(p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number): void {
  const side = sideOf(R), up = height(q), roll = q * TAU * 1.6 * side;
  shadow(p, x, y + 6, 40, 8, 0.45 * up);
  sinkBelow(p, v, y + 14, 0);
  animal(p, g, R, R.t, x, y + 44 - up * 52, {
    k: grown(g, 1.25), sway: R.t * 11, gape: 0.5 + 0.2 * Math.sin(R.t * 30), fed: true, tilt: 0.95,
    turn: { spin: side * 1.75, pitch: -0.42 + q * 0.5, roll },
    holds: q > 0.85 ? undefined : (k, to) => k.add(sideways(R.type === 'pod' ? dolphin(Math.sin(R.t * 20), 0) : gator(R.t * 20, 0.6, 1)), R.type === 'pod' ? DOLPHIN_BOX : GATOR_BOX, to[0], to[1] - 3, to[2] - 7),
  });
  settle(p, v);
  collar(p, v, g, x, y + 14, up, 0, 52);
}

/** One snap, and they are gone before the splash lands. */
function gulp(p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number): void {
  const side = sideOf(R);
  rearing(p, v, g, R, R.t, x, y, height(q), {
    k: grown(g, 1.3), sway: R.t * 8, gape: q < 0.34 ? 1 : 0, turn: { spin: side * 2.3, pitch: -1.05 + q * 0.3, roll: 0 },
    holds: q > 0.34 ? undefined : (k, to) => shoal(k, to, q),
  }, 28);
}
function shoal(k: Kiln, to: V3, q: number): void {
  for (let i = 0; i < 7; i++) k.add(baitfish(i + q * 30), FISH_BOX, to[0] + Math.sin(i * 2.4) * 9, to[1] - 16 + i * 3 + q * 40, to[2] + Math.cos(i * 1.9) * 8);
}
