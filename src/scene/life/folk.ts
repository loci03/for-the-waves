import {
  BATHERS, CHAIR, CHAIRS, CRAWLING, PARASOL, SUNNY, TOWEL, TOWELS, UPRIGHT, WADING, basking, cheering, crawling, figure, glassIn,
  greeting, lounging, splashing, walking,
} from '../../art/folk3d';
import { ease } from '../../art/poses';
import { clamp, wrapPi } from '../../core/math';
import type { Live } from '../../gfx/px';
import type { BeachPerson, Game, Swimmer } from '../../sim/types';
import { Album, beat, facing, shoot } from '../album';

/* The pictures of everybody on the sand and in the shallows. The sea and the sand start at their feet, in the middle of the picture. */

/** Smaller than somebody on a ski, and seen more from the front than from above. */
const SIZE = 0.72, TILT = 0.95;
const people = new Album(56), chairs = new Album(72);

/** What you do that is worth looking up for. */
interface Mood { near: number; wow: boolean }
const REACH = 210;
function mood(g: Game, wx: number, wy: number): Mood {
  const r = g.rider, d = Math.hypot(r.wx - wx, r.wy - wy);
  return { near: ease(REACH - d, 0, 60), wow: d < REACH && r.air && r.hgt > 12 };
}
/** Not all of them at once. */
const phase = (who: { look: number }): number => who.look * 1.73;

/** On his feet, and going the way of `spin`; `hurry` 1 is for his life. */
export function shootWalker(g: Game, who: object, look: number, spin: number, pace: number, hurry: number, at: Mood = { near: 0, wow: false }): Live {
  const d = BATHERS[look]!, t = g.t + look * 1.73, turn = { spin: facing(spin), pitch: 0, roll: 0 };
  return shoot(people, who, `${beat(t, turn.spin)},${hurry}`, { turn, size: SIZE, tilt: TILT }, (k) => {
    const b = hurry ? walking(t * 17, 1) : at.wow ? cheering(t) : greeting(pace ? walking(t * pace, 0) : UPRIGHT, t, at.near);
    k.add(figure(b, d), d.box);
  });
}
/** Out for a stroll along the water, or running up the sand. */
export function shootStroller(g: Game, who: BeachPerson, view: number): Live {
  const scared = who.scare > 0, away = who.a + Math.PI, along = who.a + (who.dir * Math.PI) / 2;
  const still = who.rad < 0.5 && scared;   // as far as he goes: jumping up and down, looking back at you
  return shootWalker(g, who, who.look, (still ? who.a : scared ? away : along) - view, 7, scared ? 1 : 0, mood(g, who.wx, who.wy));
}

/** Which way a towel lies on the screen: along the beach. */
export const towelSpin = (who: BeachPerson, view: number): number => facing(who.a + Math.PI / 2 + (who.look % 3) * 0.35 - view);
export function shootSunbather(g: Game, who: BeachPerson, view: number): Live {
  const d = BATHERS[who.look]!, t = g.t + phase(who), turn = { spin: towelSpin(who, view), pitch: 0, roll: 0 };
  return shoot(people, who, beat(t * 0.5, turn.spin), { turn, size: SIZE * 0.86, tilt: 0.42 }, (k) => {
    k.add(TOWEL, TOWELS[who.look]!);
    k.add(figure(basking(t), d, SUNNY), d.box);
  });
}
/** In a deck chair by a parasol, with something cold. Everybody faces the sea, more or less. */
export function shootLounger(g: Game, who: BeachPerson, view: number): Live {
  const d = BATHERS[who.look]!, t = g.t + phase(who), turn = { spin: facing(who.a + (who.look % 2 ? 0.5 : -0.5) - view), pitch: 0, roll: 0 };
  return shoot(chairs, who, beat(t * 0.7, turn.spin), { turn, size: SIZE, tilt: TILT }, (k) => {
    const at = mood(g, who.wx, who.wy), sip = at.near ? 0 : ease(Math.sin(t * 0.7), 0.6, 0.9);
    const b = lounging(t, sip), toast = at.near ? { ...b, hands: [b.hands[0], [7, 0, 9 + at.near * 12 + Math.sin(t * 9)]] as const } : b;
    k.add(CHAIR, CHAIRS[who.look]!);
    k.add(PARASOL, CHAIRS[who.look]!, who.look % 2 ? -11 : 11, 9);
    k.add(figure(toast, d), d.box);
    k.add(glassIn(toast), d.box);
  });
}
/** Waist deep. */
export function shootWader(g: Game, who: BeachPerson, view: number): Live {
  const scared = who.scare > 0, d = BATHERS[who.look]!, t = g.t + phase(who);
  const turn = { spin: facing(who.a + (scared ? Math.PI : Math.sin(t * 0.23) * 1.6) - view), pitch: 0, roll: 0 };
  return shoot(people, who, `${beat(t, turn.spin)},${scared}`, { turn, size: SIZE, tilt: TILT }, (k) => {
    const at = mood(g, who.wx, who.wy), b = scared ? walking(t * 15, 1) : at.wow ? cheering(t) : greeting(splashing(t), t, at.near);
    k.add(figure(b, d), d.box, 0, 0, -WADING, 0);
  });
}
const sunk = new Album(56);
/** Doing lengths, or getting out of your way: what is above the water, and all of him, to be seen through it. */
export function shootSwimmer(g: Game, s: Swimmer, view: number, under: boolean): Live {
  const t = g.t + s.ph, d = BATHERS[s.look]!, turn = { spin: facing(swimSpin(g, s) - view), pitch: 0, roll: 0 }, hurry = s.panic > 0.3 ? 1 : 0;
  return shoot(under ? sunk : people, s, `${beat(t, turn.spin)},${hurry}`, { turn, size: SIZE, tilt: 0.7 }, (k) =>
    k.add(figure(crawling(t, hurry), d), d.box, 0, 0, -CRAWLING, under ? undefined : 0));
}
export function swimSpin(g: Game, s: Swimmer): number {
  const calm = s.ph + g.t * 0.12, r = g.rider;
  if (s.panic <= 0.05) return calm;
  const away = Math.atan2(s.wx - (r.wx + r.velx * 0.4), -(s.wy - (r.wy + r.vely * 0.4)));
  return calm + wrapPi(away - calm) * clamp(s.panic * 3, 0, 1);
}
