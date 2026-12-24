import type { Model } from '../art/carve';
import {
  CHOPPER, DISH_AT, GUNBOAT, GUNBOAT_LAMPS, GUNBOAT_POST, GUN_AT, GUN_BOX, HUB, LAMP_BOX, PATROL, PATROL_LAMPS, PATROL_POST, SAILBOAT,
  SAILBOAT_SEATS, SAILS, SPEEDBOAT, SPEEDBOAT_SEATS, TAIL_HUB, TOWBOAT, TOWBOAT_SEATS, TOW_POLE, beacon, dish, turret,
} from '../art/fleet3d';
import {
  AT_THE_WHEEL, GUNNER, HELMSMAN, OFFICER, PASSENGER, RIDING_ALONG, SKIER, SKIPPER, SPOTTER, TOWER, UPRIGHT, WADING, calling, cheering,
  figure, greeting, hailerIn, skisOf, towed, turned, type Dress,
} from '../art/folk3d';
import { ease, strike } from '../art/poses';
import type { Body } from '../art/ski3d';
import { bearingOf, clamp, wrapPi } from '../core/math';
import type { Live } from '../gfx/px';
import type { Kiln, Turn } from '../gfx/voxel';
import type { Boat, Cop, Game, Heading, Sail, SkiBoat } from '../sim/types';
import { Album, beat, shoot } from './album';
import { noteOf } from './moves/crew';

/* The pictures of everything with an engine or a sail, and of whoever is aboard. Only for show: nothing here changes the game. */

const boats = new Album(128), small = new Album(96), men = new Album(72);
const BRIGHT = 0.8, CLOTH = 0.68;
const put = (k: Kiln, m: Model): void => k.add(m.cubes, m.box);
const aboard = (k: Kiln, at: readonly [number, number, number], b: Body, d: Dress): void => k.add(figure(b, d), d.box, at[0], at[1], at[2]);

const spot = (g: Game, who: Heading): number => wrapPi(bearingOf(g.rider.wx - who.wx, g.rider.wy - who.wy) - who.h);
const reach = (g: Game, who: Heading): number => Math.hypot(g.rider.wx - who.wx, g.rider.wy - who.wy);
/** Which way somebody in a seat can turn his head to look at you. */
const eyes = (g: Game, who: Heading): number => clamp(spot(g, who), -1.9, 1.9);
/** Riding the swell with the bow up, and leaning into a bend. `quick` is how lively she is. */
function trim(g: Game, who: Heading, view: number, quick: number, bow: number): Turn {
  const s = noteOf(g, who, 0, () => false).lean, ph = (who.wx + who.wy) * 0.004;
  return {
    spin: who.h - view, pitch: -bow + Math.sin(g.t * 2.6 * quick + ph) * 0.035, roll: s * 0.22 + Math.sin(g.t * 1.9 * quick + ph) * 0.045,
  };
}

/* ---------- pleasure boats ---------- */

/** How close you have to be for them to take notice, and how long they go on about it. */
const NEAR = 230, CHEERS = 1.6;
/** 0 to 1: they wave when you come by, and get up when you fly past them. */
function thrill(g: Game, e: Heading): { wave: number; cheer: boolean } {
  const d = reach(g, e), up = g.rider.air && g.rider.hgt > 14 && d < NEAR ? 1 : 0;
  const note = noteOf(g, thrills(e), up, (was) => up > was), since = g.t - note.at;
  return { wave: ease(NEAR - d, 0, 40), cheer: up > 0 || since < CHEERS };
}
/** Notes are kept by owner, and the boat itself already has one. */
const seconds = new WeakMap<object, Heading>();
function thrills(e: Heading): Heading {
  let h = seconds.get(e);
  if (!h) seconds.set(e, (h = { wx: 0, wy: 0, h: 0 }));
  return h;
}

export function shootSpeedboat(g: Game, e: Boat, view: number): Live {
  const turn = trim(g, e, view, 1, 0.05), t = g.t;
  return shoot(boats, e, beat(t, turn.spin), { turn, size: 1 }, (k) => {
    const { wave, cheer } = thrill(g, e), look = wave > 0 ? eyes(g, e) : 0;
    put(k, SPEEDBOAT);
    aboard(k, SPEEDBOAT_SEATS[0], { ...AT_THE_WHEEL, look: look * 0.7 }, SKIPPER);
    const friend = cheer ? standing(t) : greeting({ ...RIDING_ALONG, look }, t, wave);
    aboard(k, SPEEDBOAT_SEATS[1], friend, PASSENGER);
  });
}
/** Up from the seat with both arms in the air. */
const standing = (t: number): Body => {
  const b = cheering(t);
  return strike(b, { hips: [b.hips[0], b.hips[1] - 4, b.hips[2] - 4], chest: [0, -4, b.chest[2] - 4], head: [0, -4.5, b.head[2] - 4], feet: [[-2, -5, -4], [2, -5, -4]] }, 1);
};

export function shootTowboat(g: Game, e: SkiBoat, view: number): Live {
  const turn = trim(g, e, view, 1.1, 0.06), t = g.t;
  return shoot(boats, e, beat(t, turn.spin), { turn, size: 1 }, (k) => {
    const lost = e.down > 0, { wave } = thrill(g, e);
    put(k, TOWBOAT);
    aboard(k, TOWBOAT_SEATS[0], { ...AT_THE_WHEEL, look: lost ? 2 : wave > 0 ? eyes(g, e) * 0.7 : 0 }, TOWER);
    // she keeps an eye on him, and cheers when he jumps
    const facing = turned({ ...RIDING_ALONG, look: lost ? Math.sin(t * 3) * 0.6 : clamp(-e.lean * 0.6, -0.6, 0.6) }, Math.PI);
    const up = { hands: [[-6, 2, 16 + Math.sin(t * 16)], [6, 2, 16 - Math.sin(t * 16)]] } as const;
    aboard(k, TOWBOAT_SEATS[1], strike(facing, up, lost || e.air > 2 ? 1 : 0), SPOTTER);
  });
}
/** Where the rope is tied, seen from her middle. The picture was only just taken. */
export function towPoint(g: Game, e: SkiBoat, view: number): [number, number] {
  return onScreen(TOW_POLE, trim(g, e, view, 1.1, 0.06));
}
/** The same sums as the camera's, for a boat that lies level. */
function onScreen([x, y, z]: readonly [number, number, number], { spin }: Turn, size = 1): [number, number] {
  const c = Math.cos(spin), s = Math.sin(spin), TILT = 0.54;
  return [Math.round((x * c - y * s) * size), Math.round(((x * s + y * c) * Math.cos(TILT) - z * Math.sin(TILT)) * size)];
}

export function shootSail(g: Game, e: Sail, view: number): Live {
  const turn = trim(g, e, view, 0.6, 0), t = g.t;
  turn.roll += 0.1;
  return shoot(boats, e, beat(t * 0.7, turn.spin), { turn, size: 1 }, (k) => {
    const { wave, cheer } = thrill(g, e), look = wave > 0 ? eyes(g, e) : 0;
    put(k, SAILBOAT);
    k.add(SAILS.cubes, SAILS.box, 0, 0, 0, undefined, CLOTH);
    const at: Body = { ...RIDING_ALONG, look, hands: [[-4, 6, 3], [4, -3.5, 3]] };
    aboard(k, SAILBOAT_SEATS[0], cheer ? standing(t) : greeting(at, t, wave), HELMSMAN);
  });
}

/* ---------- on the end of the rope ---------- */

export function shootSkier(g: Game, e: SkiBoat, view: number): Live {
  const t = g.t, down = e.down > 0;
  const turn = down ? { spin: 0, pitch: 0, roll: 0 } : { spin: e.h - view + e.lean * 0.45, pitch: -e.air * 0.012, roll: e.lean * 0.42 };
  return shoot(men, e, `${down},${beat(t, turn.spin)}`, { turn, size: 1 }, (k) => {
    if (down) { k.add(figure(calling(t), SKIER), SKIER.box, 0, 0, -WADING, 0); return; }
    const b = towed(e.lean, t, e.air);
    // one hand off the bar for the crowd
    const body = e.air > 4 || e.whoop > 4 ? strike(b, { hands: [null, [9, 0, 25 + Math.sin(t * 14)]] }, e.air > 4 ? 1 : 0) : b;
    k.add(skisOf(b), SKIER.box);
    k.add(figure(body, SKIER), SKIER.box);
  });
}
/** Where his hands are on the screen, from his feet. */
export const handle = (e: SkiBoat, view: number): [number, number] => onScreen([e.lean * 2, -4.5, 13], { spin: e.h - view, pitch: 0, roll: 0 });

/* ---------- the law ---------- */

const swing = (g: Game, hz: number): 0 | 1 => (Math.floor(g.t * hz) % 2) as 0 | 1;
/** Seconds since he last shouted through his loudhailer, and since the last bomb went over. */
const hailing = (c: Cop): boolean => c.hailT > 3.2;

export function shootPatrol(g: Game, c: Cop, view: number): Live {
  const turn = trim(g, c, view, 1.6, 0.07), t = g.t, on = swing(g, 7);
  return shoot(small, c, `${on},${beat(t, turn.spin)}`, { turn, size: 1 }, (k) => {
    put(k, PATROL);
    k.add(beacon(6, on ? 1 : 0, on ? 0 : 1, on), LAMP_BOX, ...PATROL_LAMPS, undefined, BRIGHT);
    aboard(k, PATROL_POST, officer(g, c), OFFICER);
    if (hailing(c)) k.add(hailerIn(officer(g, c)), OFFICER.box, ...PATROL_POST);
  });
}
/** Pointing at you, shouting at you, hunting for you, or hanging on while she spins round in her own wire. */
function officer(g: Game, c: Cop): Body {
  const t = g.t, at = spot(g, c), s = Math.sin(at), k = Math.cos(at);
  if (c.snarl > 0) return { ...cheering(t), look: Math.sin(t * 9) };
  if (c.st === 'search') return { ...turned(UPRIGHT, 0), look: Math.sin(t * 2.4) * 1.3, hands: [[-4.5, 0, 9.5], [2.5, -3, 23]] };
  if (c.st === 'leave') return UPRIGHT;
  const body = turned(UPRIGHT, clamp(at, -1.2, 1.2));
  const hand = hailing(c) ? [s * 4.5, -k * 4.5, 21] as const : [s * 9, -k * 9, 18 + Math.sin(t * 12) * 0.8] as const;
  return { ...body, look: at, hands: at < 0 ? [hand, body.hands[1]] : [body.hands[0], hand] };
}

/** How far the turret has come round to you, kept from picture to picture. */
const KICK = 0.35;
export function shootGunboat(g: Game, c: Cop, view: number): Live {
  const turn = trim(g, c, view, 1.3, 0.05), t = g.t, on = swing(g, 4);
  const fired = noteOf(g, thrills(c), c.bombCd, (was) => c.bombCd > was + 0.5), kick = clamp(1 - (t - fired.at) / KICK, 0, 1);
  return shoot(small, c, `${on},${beat(t, turn.spin)}`, { turn, size: 1 }, (k) => {
    put(k, GUNBOAT);
    const aim = c.st === 'chase' ? spot(g, c) : Math.sin(t * 0.8) * 0.9;
    k.add(turret(aim, kick), GUN_BOX, ...GUN_AT);
    k.add(dish(t * 3), GUN_BOX, ...DISH_AT);
    k.add(beacon(3, on ? 0 : 4, on ? 6 : 2, 2), LAMP_BOX, ...GUNBOAT_LAMPS, undefined, BRIGHT);
    const look = clamp(spot(g, c), -2.4, 2.4), hand = [2.5, -3, 23] as const;
    aboard(k, GUNBOAT_POST, { ...UPRIGHT, look, hands: [UPRIGHT.hands[0], c.st === 'chase' ? hand : UPRIGHT.hands[1]] }, GUNNER);
  });
}

export function shootChopper(g: Game, c: Cop, view: number): Live {
  const turn = chopperTurn(g, c, view);
  return shoot(small, c, beat(g.t, turn.spin), { turn, size: 1 }, (k) => put(k, CHOPPER));
}
/** Nose down when it is after you, and banked in the bends. */
export function chopperTurn(g: Game, c: Cop, view: number): Turn {
  const s = noteOf(g, c, 0, () => false).lean;
  return { spin: c.h - view, pitch: c.st === 'chase' ? 0.2 : 0.04, roll: s * 0.5 + Math.sin(g.t * 1.6) * 0.08 };
}
/** From the middle of the picture to the hub of the rotor, and to that of the tail rotor. */
export const rotorAt = (turn: Turn): [number, number] => onScreen(HUB, turn);
export const tailAt = (turn: Turn): [number, number] => onScreen(TAIL_HUB, turn);
