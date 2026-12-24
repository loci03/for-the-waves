import { FW } from '../../core/palette';
import { TAU, clamp } from '../../core/math';
import { NPC_BOX, RAIDER_BOX, sprJaw, sprJawShut } from '../../art';
import { STILLS } from '../../art/stills';
import type { Painter } from '../../gfx/painter';
import type { Px } from '../../gfx/px';
import type { Game, MealStyle, Prey, Rampage } from '../../sim/types';
import { FISH } from '../life/flocks';
import { shootOther } from '../ski';
import type { View } from '../view';
import { beast, circleOf, front, rear, rolling, settle } from './common';

/* It takes somebody else, and each kind of prey goes its own way. */

export function queueMeal(v: View, g: Game): void {
  const R = g.shark.rampage;
  if (R?.phase === 'breach' && v.sees(R.bx, R.by, 90)) front(v, eat, R);
}
function eat(p: Painter, v: View, g: Game, R: Rampage): void {
  const y = Math.round(v.sy(R.bx, R.by));
  rear(p, v, y);
  p.push();
  p.translate(Math.round(v.sx(R.bx, R.by)), y);
  STYLES[R.style](p, g, R, clamp(R.t / R.dur, 0, 1), Math.round(R.rise));
  p.pop();
  settle(p, v);
}

function picture(R: Prey): Px {
  switch (R.type) {
    case 'npc': return STILLS.rivals[R.tgt.skin]!();
    case 'raider': return STILLS.raider();
    case 'police': return STILLS.patrol();
    case 'boat': return STILLS.speedboat();
    case 'skier': return STILLS.skier();
    case 'fish': return FISH.page(0, 0);
    case 'gator': return STILLS.gator();
    case 'pod': return STILLS.dolphin();
    case 'wader': case 'swim': return STILLS.swimmers[R.tgt.look]!();
  }
}
/** The prey's size, before that of the scene it is in. */
const BULK: Record<Prey['type'], number> = {
  npc: 0.56, raider: 0.56, police: 0.46, boat: 0.34, skier: 0.72, wader: 0.72, swim: 0.72, gator: 0.6, fish: 1.1, pod: 0.7,
};
function prey(p: Painter, R: Prey, x: number, y: number, turn: number, s: number): void {
  const img = picture(R);
  p.push();
  p.translate(x, y);
  p.rotate(turn);
  p.scale(s, s);
  p.img(img, -img.w / 2, -img.h / 2);
  p.pop();
}

/** Drawn round the spot where it comes up: `q` is 0..1 through the meal, `rise` how far out of the water it is. */
type Meal = (p: Painter, g: Game, R: Rampage, q: number, rise: number) => void;
const STYLES: Record<MealStyle, Meal> = { crosswise, capsize, drag, deathroll, gulp };

/** Clamped across the mouth and shaken, while the empty ski cartwheels off on its own. */
function crosswise(p: Painter, g: Game, R: Rampage, q: number, rise: number): void {
  p.push();
  p.translate(0, -rise);
  p.rotate(q > 0.28 && q < 0.8 ? Math.sin((q - 0.28) * Math.PI * 9) * 0.42 : 0);
  p.scale(1.7, 1.7);
  prey(p, R, 2, -4, 1.25 + Math.sin(R.t * 14) * 0.12, BULK[R.type]);
  beast(p, R.chomp ? sprJawShut : sprJaw, -20, -18);
  if (R.chomp) for (let i = -6; i <= 6; i += 2) p.rect(i, -6, 1, 2, '#ffffff');
  p.pop();
  if (q <= 0.2) return;
  const fly = (q - 0.2) / 0.8;
  const x = Math.round(fly * 44), y = Math.round(-rise * 0.6 + fly * fly * 30 - 14);
  if (R.type === 'npc' || R.type === 'raider') {
    const box = R.type === 'npc' ? NPC_BOX[R.tgt.skin]! : RAIDER_BOX;
    const turn = { spin: fly * 4, pitch: 0, roll: fly * 7.5 };
    p.live(shootOther(R, box, 0.9, g.t, { body: null, turn, yaw: 0 }), x, y, 1, 1, 1 - fly);
    return;
  }
  p.push();
  p.translate(x, y);
  p.rotate(fly * 7.5);
  const img = picture(R);
  p.scale(0.85, 0.85);
  p.img(img, -img.w / 2, -img.h / 2, undefined, undefined, 1 - fly);
  p.pop();
}

/** Too big to swallow: struck from below, stood on its end and dragged down. */
function capsize(p: Painter, g: Game, R: Rampage, q: number, rise: number): void {
  const tip = Math.pow(clamp((q - 0.1) / 0.6, 0, 1), 0.8) * 1.5, sink = Math.pow(clamp((q - 0.55) / 0.45, 0, 1), 1.7) * 46;
  const shake = q > 0.28 && q < 0.8 ? Math.sin((q - 0.28) * Math.PI * 9) * 0.16 : 0;
  p.alpha = clamp((1 - q) / 0.18, 0, 1);
  prey(p, R, 12, sink - rise * 0.5 - 16, tip * 0.75 + shake, BULK.boat * 2.6);
  p.alpha = 1;
  p.translate(-14, 6 - rise * 0.3);
  p.rotate(-0.5 + q * 0.7);
  p.scale(1.5, 1.5);
  beast(p, rolling(g, 0), -40, -24);
}

/** Straight down, arms up, legs kicking. You hardly see what has him. */
function drag(p: Painter, _g: Game, R: Rampage, q: number): void {
  const down = Math.pow(clamp((q - 0.12) / 0.88, 0, 1), 1.6) * 30, img = picture(R), s = BULK[R.type] * 1.5;
  if (q < 0.94) {
    p.push();
    p.translate(0, down - 12);
    p.rotate(Math.sin(R.t * 22) * 0.16 * (1 - q));
    p.scale(s, s * (1 - q * 0.25));
    p.img(img, -img.w / 2, -img.h, undefined, undefined, clamp((1 - q) / 0.4, 0, 1));
    p.pop();
  }
  if (q > 0.3 && q < 0.75) {
    p.push();
    p.translate(0, 4 + down * 0.5);
    p.scale(1.35, 0.5);
    beast(p, R.chomp ? sprJawShut : sprJaw, -20, -18);
    p.pop();
  }
  circleOf(p, 0, 6, 6 + q * 26, 0.42, 14, 1, 1, FW, 0.5 - q * 0.4);
}

/** Something that bites back: they lock and roll. */
function deathroll(p: Painter, g: Game, R: Rampage, q: number, rise: number): void {
  p.translate(0, -rise);
  p.rotate(q * TAU * 1.6);
  p.scale(1.5, 1.5);
  beast(p, rolling(g, Math.floor(((q * 2.2) % 1) * 6)), -40, -24);
  if (q < 0.85) prey(p, R, 16, -2, 1.5, BULK[R.type]);
}

/** One snap, and it is gone before the splash lands. */
function gulp(p: Painter, _g: Game, R: Rampage, q: number, rise: number): void {
  p.translate(0, -rise);
  p.scale(1.25, 1.25);
  if (q < 0.42) prey(p, R, 0, q * 22 - 10, 0, BULK.fish * (1 - q));
  beast(p, q > 0.42 ? sprJawShut : sprJaw, -20, -18);
}
