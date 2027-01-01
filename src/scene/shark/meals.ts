import { DOLPHIN_BOX, FISH_BOX, GATOR_BOX, baitfish, dolphin, gator } from '../../art/beasts3d';
import { NPC_BOX, RAIDER_BOX } from '../../art';
import { PATROL, SPEEDBOAT } from '../../art/fleet3d';
import { BATHERS, SKIER, calling, figure, walking, type Dress } from '../../art/folk3d';
import { flail } from '../../art/poses';
import { SKI, SKI_BOX, riderCubes, type Body, type V3 } from '../../art/ski3d';
import { TAU, clamp, lerp } from '../../core/math';
import { CY, FW, YL } from '../../core/palette';
import type { Painter } from '../../gfx/painter';
import type { Live } from '../../gfx/px';
import { Cubes, type Kiln } from '../../gfx/voxel';
import { mealSide, runner } from '../../sim/shark/rampage';
import type { Game, MealStyle, Rampage } from '../../sim/types';
import { shootOther, shootOverboard } from '../ski';
import { Album, beat, shoot } from '../album';
import type { View } from '../view';
import { DEEP, HEADS, LOW, WHOLE, animal, collar, sideways, swimmer, type Pose } from './body';
import { front, grown, rear, settle, shadow, sinkBelow, trail } from './common';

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
const STYLES: Record<MealStyle, Meal> = { crosswise, capsize, drag, deathroll, gulp, toss, leap, swat, sprint, tow };

/** How far out of the water it is: up like a shot, a while in the air with it, and down with it. */
const height = (q: number): number => (1 - (1 - clamp(q / 0.16, 0, 1)) ** 3) * (1 - clamp((q - 0.7) / 0.28, 0, 1) ** 2);
/** Is there blood on it: from this meal, or from the one before? */
const ate = (g: Game, now: boolean): boolean => now || g.shark.kills > 1;
/** It throws its head from side to side with what it has caught, less and less. */
const thrash = (q: number): number => (q > 0.2 && q < 0.8 ? Math.sin((q - 0.2) * Math.PI * 10) * (1.1 - q) : 0);

/** Its head and shoulders standing out of the sea at (x, y), `up` of the way. */
export function rearing(p: Painter, v: View, g: Game, who: object, t: number, x: number, y: number, up: number, s: Pose, wide = 34): void {
  if (up <= 0.02) return;
  const k = s.k ?? 1;
  shadow(p, x, y, Math.round(wide * 0.8 * up), 7, 0.5);
  sinkBelow(p, v, y, 0);
  animal(p, g, who, t, x, y + lerp(34 * k, -7 * k, up), { upTo: 54, tilt: LOW, about: [0, -8, 0], ...s });
  settle(p, v);
  collar(p, v, g, x, y, up, 0, wide);
}

/** Clamped across the mouth and shaken, while the empty ski cartwheels off on its own. */
function crosswise(p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number): void {
  const side = mealSide(R), w = thrash(q), patrol = R.type === 'police';
  const box = R.type === 'npc' ? NPC_BOX[R.tgt.skin]! : R.type === 'raider' ? RAIDER_BOX : SKI_BOX;
  rearing(p, v, g, R, R.t, x, y, height(q), {
    k: grown(g, patrol ? 2.1 : HEADS), sway: R.t * 8, gape: q < 0.12 ? 1 : 0.5 + (R.chomp ? 0 : 0.14), fed: ate(g, q > 0.15),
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
  const side = mealSide(R), snap = clamp((q - 0.3) / 0.7, 0, 1), up = height(q), w = q < 0.3 ? thrash(q) * 0.6 : 0;
  rearing(p, v, g, R, R.t, x, y, up, {
    k: grown(g, 2.1), sway: R.t * 7, gape: q < 0.1 ? 1 : snap > 0 ? Math.max(0, 0.45 - snap * 2) : 0.62, fed: ate(g, snap > 0),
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
  const look = R.type === 'skier' ? SKIER : BATHERS[R.type === 'swim' ? R.tgt.look : 0]!, side = mealSide(R);
  const up = Math.sin(clamp((q - 0.1) / 0.7, 0, 1) * Math.PI) ** 0.7;
  // there is one of it: the shape below is gone while its head is out
  swimmer(p, g, R, x - side * lerp(26, -30, q), y + 10 - q * 16, side * 1.3, DEEP, 0.75 * clamp(q / 0.06, 0, 1) * clamp((1 - q) / 0.12, 0, 1) * clamp(1 - up * 2.2, 0, 1), 0, 0.5);
  rearing(p, v, g, R, R.t, x, y + 4, up * 0.95, {
    k: grown(g, HEADS), sway: R.t * 7, gape: q < 0.3 ? 1 : 0.35, fed: ate(g, q > 0.3), upTo: 44,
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
  const side = mealSide(R), up = height(q), roll = q * TAU * 1.6 * side;
  shadow(p, x, y + 6, 40, 8, 0.45 * up);
  sinkBelow(p, v, y + 14, 0);
  animal(p, g, R, R.t, x, y + 44 - up * 52, {
    k: grown(g, WHOLE), sway: R.t * 11, gape: 0.5 + 0.2 * Math.sin(R.t * 30), fed: true, tilt: 0.95,
    turn: { spin: side * 1.75, pitch: -0.42 + q * 0.5, roll },
    holds: q > 0.85 ? undefined : (k, to) => k.add(sideways(R.type === 'pod' ? dolphin(Math.sin(R.t * 20), 0) : gator(R.t * 20, 0.6, 1)), R.type === 'pod' ? DOLPHIN_BOX : GATOR_BOX, to[0], to[1] - 3, to[2] - 7),
  });
  settle(p, v);
  collar(p, v, g, x, y + 14, up, 0, 62);
}

/** One snap, and they are gone before the splash lands. */
function gulp(p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number): void {
  const side = mealSide(R);
  rearing(p, v, g, R, R.t, x, y, height(q), {
    k: grown(g, HEADS), sway: R.t * 8, gape: q < 0.34 ? 1 : 0, turn: { spin: side * 2.3, pitch: -1.05 + q * 0.3, roll: 0 },
    holds: q > 0.34 ? undefined : (k, to) => shoal(k, to, q),
  }, 28);
}
function shoal(k: Kiln, to: V3, q: number): void {
  for (let i = 0; i < 7; i++) k.add(baitfish(i + q * 30), FISH_BOX, to[0] + Math.sin(i * 2.4) * 9, to[1] - 16 + i * 3 + q * 40, to[2] + Math.cos(i * 1.9) * 8);
}

/* ---------- with a joke in it ---------- */

const LYING = { spin: 0, pitch: 0, roll: 0 };
const divers = new Album(80);
/** Somebody it has got hold of, or nearly, as he is without his ski or his towel. */
function victim(R: Rampage, t: number, turn: typeof LYING, body: Body): Live {
  const bather: Dress | null = R.type === 'swim' ? BATHERS[R.tgt.look]! : R.type === 'skier' ? SKIER : null;
  if (!bather) return shootOverboard(R, R.type === 'npc' ? NPC_BOX[R.tgt.skin]! : R.type === 'raider' ? RAIDER_BOX : SKI_BOX, t, turn, body);
  return shoot(divers, R, beat(t, turn.spin), { turn, size: 1 }, (k) => k.add(figure(body, bather), bather.box, 0, 0, -11));
}
/** Sticking out of the front of its mouth, for when you see it from the side. */
function headFirst(R: Rampage): (k: Kiln, to: V3) => void {
  return (k, to) => {
    const at = to[1] - 16, z = to[2] - 6;
    if (R.type === 'pod') k.add(dolphin(Math.sin(R.t * 20), 0), DOLPHIN_BOX, to[0], at, z);
    else if (R.type === 'npc' || R.type === 'raider') k.add(riderCubes(flail(R.t)), R.type === 'npc' ? NPC_BOX[R.tgt.skin]! : RAIDER_BOX, to[0], at, z);
    else k.add(standing(figure(calling(R.t), SKIER)), SKIER.box, to[0], at, z);
  };
}
/** In its mouth, whatever it is. */
function mouthful(R: Rampage): (k: Kiln, to: V3) => void {
  return (k, to) => {
    if (R.type === 'gator') k.add(sideways(gator(R.t * 20, 0.6, 1)), GATOR_BOX, to[0], to[1] - 3, to[2] - 7);
    else if (R.type === 'npc' || R.type === 'raider') k.add(sideways(riderCubes(flail(R.t))), R.type === 'npc' ? NPC_BOX[R.tgt.skin]! : RAIDER_BOX, to[0], to[1], to[2] - 8);
    else { const d = R.type === 'skier' ? SKIER : BATHERS[R.type === 'swim' ? R.tgt.look : 0]!; k.add(sideways(standing(figure(calling(R.t), d))), d.box, to[0] + 10, to[1], to[2]); }
  };
}

/** It throws him up, has a look at him, and catches him. */
const UP = 0.2, CATCH = 0.62;
function toss(p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number): void {
  const side = mealSide(R), fly = clamp((q - UP) / (CATCH - UP), 0, 1), air = q > UP && q < CATCH, up = height(q < 0.7 ? Math.min(q, 0.6) : q);
  // the flick of the head that does it, then following him with its mouth open
  const nod = q < UP ? Math.sin((q / UP) * Math.PI) * 0.35 : 0;
  rearing(p, v, g, R, R.t, x, y, up, {
    k: grown(g, HEADS), sway: R.t * 6, gape: q < UP ? 0.5 : air ? 0.55 + 0.45 * fly : 0, fed: ate(g, q > CATCH),
    turn: { spin: side * 2.35, pitch: -1.05 + nod - (air ? 0.15 : 0), roll: air ? side * Math.sin(fly * Math.PI * 2) * 0.12 : 0 },
    holds: q < UP ? mouthful(R) : undefined,
  });
  if (!air) return;
  const high = Math.sin(fly * Math.PI) * 88;
  rear(p, v, y);
  if (R.type === 'gator') p.live(shoot(divers, R, beat(R.t, 0), { turn: { spin: R.t * 9, pitch: R.t * 6, roll: 0 }, size: 1 }, (k) => k.add(gator(R.t * 30, 1, 1), GATOR_BOX)), x, Math.round(y - 52 - high));
  else p.live(victim(R, R.t, { spin: side * R.t * 7, pitch: R.t * 9, roll: 0 }, flail(R.t)), x, Math.round(y - 52 - high));
}

/** All of it out of the sea with him, over on its back, and down like a truck. */
function leap(p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number): void {
  const side = mealSide(R), fly = clamp(q / 0.8, 0, 1);
  if (q < 0.8) soaring(p, v, g, R, R.t, x + side * (fly * 104 - 44), y, side, fly, WHOLE, headFirst(R));
  else collar(p, v, g, x + side * 60, y + 6, 1 - (q - 0.8) / 0.2, 0, 58);
}
/** A leap clear of the water, `fly` of the way over, turning over as it goes. */
export function soaring(p: Painter, v: View, g: Game, who: object, t: number, x: number, y: number, side: number, fly: number, k: number, holds?: (k: Kiln, to: V3) => void): void {
  const high = Math.sin(fly * Math.PI) * 74;
  shadow(p, Math.round(x), y + 6, Math.round(34 - high * 0.2), 7, 0.45 - high * 0.003);
  rear(p, v, y);
  sinkBelow(p, v, y + 12, 0);
  animal(p, g, who, t, x, y - high + 22 * (1 - Math.sin(fly * Math.PI)), {
    k: grown(g, k), sway: t * 9, gape: holds ? 0.45 : 0.25 + 0.6 * Math.sin(fly * Math.PI), tilt: 0.95, holds,
    turn: { spin: side * (Math.PI / 2 + 0.15), pitch: lerp(-0.95, 1, fly), roll: -side * (0.6 + fly * 2.2) },
  });
  settle(p, v);
  // the sea stands up round it where it comes out, and again where it goes in
  const wet = clamp(1 - high / (fly < 0.5 ? 62 : 42), 0, 1);
  if (wet > 0) collar(p, v, g, Math.round(x + side * k * (fly < 0.5 ? -22 : 20)), y + 12, Math.sqrt(wet), 0, 30 * k);
  // it takes half the sea up with it
  for (let i = 0; i < 26; i++) {
    const h = high * ((i * 0.618) % 1), far = (i % 7) * 5 - 15;
    p.rect(Math.round(x - side * 26 + far), Math.round(y - h + fly * 18), 1 + (i % 2), 3, i % 3 ? FW : CY, 0.85 * (1 - fly));
  }
}

/** It turns its back on him, and there he goes. */
function swat(p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number): void {
  const side = mealSide(R), up = Math.sin(clamp(q / 0.75, 0, 1) * Math.PI) ** 0.6, swing = clamp((q - 0.2) / 0.16, 0, 1);
  shadow(p, x, y + 4, 26, 6, 0.4 * up);
  sinkBelow(p, v, y + 6, 0);
  animal(p, g, R, R.t, x - side * 18, y + 46 - up * 52, {
    k: grown(g, HEADS), sway: 1.2 + swing * 3, gape: 0, tilt: LOW, about: [0, 54, 0], curl: side * (swing * 2 - 1),
    // side on, so that you get the breadth of the tail as it comes over
    turn: { spin: side * 1.75, pitch: lerp(2.1, 1, swing * swing), roll: 0 },
  });
  settle(p, v);
  collar(p, v, g, x - side * 18, y + 6, up, 0, 26);
  const box = R.type === 'npc' ? NPC_BOX[R.tgt.skin]! : SKI_BOX, fly = clamp((q - 0.3) / 0.52, 0, 1);
  if (q < 0.3) { p.live(shootOther(R, box, 1, g.t, { body: flail(R.t), turn: { spin: side, pitch: 0, roll: 0 }, yaw: 0 }), x + side * 12, y - 4); return; }
  // off to the horizon, where all that is left of him is a twinkle
  const ex = clamp(x + side * 150, 24, v.w - 24), ey = v.hor - 26;
  p.unclip();
  if (fly < 1) {
    const s = 1 - fly * 0.86;
    p.live(victim(R, R.t, { spin: R.t * 9, pitch: R.t * 13, roll: 0 }, flail(R.t)), Math.round(lerp(x, ex, fly)), Math.round(lerp(y - 20, ey, fly) - Math.sin(fly * Math.PI) * 26), s, s);
  } else {
    const n = Math.round(Math.sin(clamp((q - 0.82) / 0.16, 0, 1) * Math.PI) * 7);
    for (let i = -n; i <= n; i++) { p.rect(ex + i, ey, 1, 1, Math.abs(i) < 3 ? FW : YL); p.rect(ex, ey + i, 1, 1, Math.abs(i) < 3 ? FW : YL); }
  }
  settle(p, v);
}

/** It takes the ski. He finds out that he can run on water, for as long as he does not look down. */
function sprint(p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number): void {
  const side = mealSide(R), box = R.type === 'npc' ? NPC_BOX[R.tgt.skin]! : SKI_BOX;
  rearing(p, v, g, R, R.t, x, y, height(clamp(q * 1.7, 0, 1)), {
    k: grown(g, HEADS), sway: R.t * 7, gape: q < 0.07 ? 1 : 0.35 + (R.chomp ? 0 : 0.2),
    turn: { spin: side * 2.3 + thrash(q * 1.7) * 0.4, pitch: -0.95, roll: thrash(q * 1.7) * 0.45 },
    holds: q > 0.45 ? undefined : (k, to) => k.add(sideways(SKI), box, to[0], to[1], to[2] - 5),
  });
  const look = q > 0.74, sink = clamp((q - 0.86) / 0.06, 0, 1);
  if (sink >= 1) return;
  const px = Math.round(x + side * runner(q)), py = y + 8, beats = R.t * 26;
  const body = look ? { ...walking(0, 0), look: 0 } : walking(beats, 1);
  // little splashes where his feet have been
  if (!look) for (let i = 1; i < 6; i++) p.rect(px - side * i * 9 - 2, py + 2 - (i % 2), 5 - (i >> 1), 1, FW, 0.9 - i * 0.14);
  p.rect(px - 5, py + 2, 11, 1, FW, 0.8);
  if (look) p.live(victim(R, R.t, { spin: Math.PI, pitch: 0, roll: 0 }, body), px, py - 9 + Math.round(sink * 26));
  else p.live(victim(R, R.t, { spin: side * 1.9, pitch: 0, roll: 0 }, body), px, py - 10);
}

/** It has the handle of the rope in its teeth, and is having the time of its life. */
function tow(p: Painter, v: View, g: Game, R: Rampage, q: number, x: number, y: number): void {
  const e = R.type === 'skier' ? R.tgt : null, h = (e?.h ?? 0) - v.head, side = mealSide(R), on = clamp(q / 0.1, 0, 1) * (1 - clamp((q - 0.9) / 0.1, 0, 1));
  const bx = -Math.sin(h), by = Math.cos(h);
  trail(p, x + Math.round(bx * 20), y + Math.round(by * 20), 9, 0.7 * on);
  animal(p, g, R, R.t, x, y + (1 - on) * 24, {
    k: grown(g, WHOLE), sway: R.t * 10, gape: 0.3, about: [0, -18, 0], floor: -5,
    turn: { spin: h + Math.sin(R.t * 3) * 0.3, pitch: -0.2, roll: Math.sin(R.t * 3) * 0.4 },
  }, on);
  for (let i = 0; i < 18; i++) {
    const s = i % 2 ? 1 : -1, far = 20 + ((i * 7 + Math.floor(R.t * 24) * 5) % 17);
    p.rect(Math.round(x + bx * i * 2 + by * s * far), Math.round(y + by * i * 2 - bx * s * far) - (i % 4), 2, 2, FW, 0.8 * on);
  }
  // and the man whose turn it was
  const away = clamp(q / 0.3, 0, 1), man = victim(R, R.t, { spin: Math.PI, pitch: 0, roll: 0 }, calling(R.t));
  if (q < 0.5) p.live(man, Math.round(x + side * (30 + away * 40)), Math.round(y + 14 + q * 130 - Math.sin(away * Math.PI) * 30), 1, 1, 1 - clamp((q - 0.38) / 0.12, 0, 1));
}
