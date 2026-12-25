import { FW, MG, OR, YL } from '../../core/palette';
import { clamp, follow } from '../../core/math';
import { banner, noise, plume, pop, sfx, shake, sharkSplash, splashCrown, spray } from '../fx';
import { endPursuit } from '../law';
import { curLevel } from '../progress';
import { scareBeach } from '../wild';
import { fleck, turnAway } from './common';
import { CRUISE } from '../rider';
import { afloat, landAhead, offshore } from '../land';
import type { Game, MealStyle, Npc, Prey, Pt, Rampage } from '../types';

/* When it is not after you it is after somebody else. */

/** Seconds it is on somebody's tail at least, and how long it waits at most for you to be looking. */
const CHASE_TIME = 1.2, WAITS = 5;
/** A kill further off than this is heard at most. */
const SIGHT = 620;
/** It ploughs on with what it has caught, at this much of your speed, so that you do not leave it behind at once. */
const SURGE = 0.6;

type Kind = Prey['type'];
interface Meal { styles: readonly MealStyle[]; /** Wreckage and scraps. */ bits: string; shout?: string; quips?: readonly string[] }
const TRUNKS = ['STAY ON YOUR TOWEL', 'THE WATER WAS LOVELY', 'NO REFUNDS'];
const MEALS: Record<Kind, Meal> = {
  npc: { styles: ['crosswise', 'toss', 'leap', 'swat', 'sprint'], bits: '#b48ae8', shout: 'RIDER DOWN!', quips: ['HE OWED ME MONEY', 'TIP NOT INCLUDED', 'THAT SKI WAS RENTED'] },
  boat: { styles: ['capsize'], bits: '#e6edf4', shout: 'HULL CRUSHED!', quips: ['TWO FOR THE PRICE OF ONE', 'NOW IN TWO SIZES', 'SO MUCH FOR THE DEPOSIT'] },
  skier: { styles: ['drag', 'tow', 'leap'], bits: '#ff5a1f', shout: 'SNATCHED!', quips: ['THE BOAT HAS NOT NOTICED', 'HE LET GO'] },
  fish: { styles: ['gulp'], bits: '#7fd4e8', shout: 'GULP!', quips: ['JUST A SNACK'] },
  gator: { styles: ['deathroll', 'toss'], bits: '#2f6b3a', shout: 'DEATH ROLL!', quips: ['WRONG NEIGHBORHOOD'] },
  pod: { styles: ['deathroll', 'leap'], bits: '#a8c4d8', shout: 'IT TOOK A DOLPHIN!' },
  swim: { styles: ['drag', 'toss'], bits: '#e8a878', shout: 'SWIMMER GONE!', quips: TRUNKS },
  police: { styles: ['crosswise'], bits: '#39b6ff' },
  raider: { styles: ['crosswise', 'toss', 'leap'], bits: '#1f8a42' },
};
/** How long each takes, how high it comes out of the water, and what is said about it when, as a share of it. */
interface Act { secs: number; rise: number; shout?: string; /** When the shout comes: the punchline goes last. */ when?: number; says?: readonly (readonly [number, string])[] }
const ACTS: Record<MealStyle, Act> = {
  gulp: { secs: 1.55, rise: 22 }, crosswise: { secs: 1.55, rise: 38 }, capsize: { secs: 1.55, rise: 30 }, drag: { secs: 1.55, rise: 18 },
  deathroll: { secs: 1.55, rise: 38 }, leap: { secs: 1.5, rise: 60, shout: 'SKY SNACK!', when: 0.4 },
  toss: { secs: 2.1, rise: 38, shout: 'CATCH OF THE DAY!', when: 0.64, says: [[0.24, 'WHOA-'], [0.44, 'NOT AGAIN!'], [0.64, 'GULP.']] },
  swat: { secs: 1.8, rise: 20, shout: 'HOME RUN!', when: 0.72, says: [[0.34, 'FOOOORE!']] },
  sprint: { secs: 2.3, rise: 34, shout: 'HE CAN WALK ON WATER!', when: 0.45, says: [[0.14, 'NOPE!'], [0.34, 'NOPE NOPE NOPE!'], [0.76, 'OH.']] },
  tow: { secs: 3, rise: 30, shout: 'NEW SKIER!', says: [[0.1, 'HEY! MY TURN!'], [0.5, 'IS HE HEAVIER?']] },
};

/** Water it needs all round for a scene like that. Whoever stays closer to the beach than this is safe, so those who only paddle always are. */
const ROOM = 60;
/** Everything in the water that it could go for, riders and dolphins alike. */
function menu(g: Game): Prey[] {
  const { bay } = g;
  return [
    ...g.npcs.filter((n) => !n.td).map((tgt): Prey => ({ type: 'npc', tgt })),
    ...bay.boats.filter((e) => e.gone <= 0).map((tgt): Prey => ({ type: 'boat', tgt })),
    ...bay.skiboats.filter((e) => e.down <= 0).map((tgt): Prey => ({ type: 'skier', tgt })),
    ...bay.fish.filter((e) => e.gone <= 0).map((tgt): Prey => ({ type: 'fish', tgt })),
    ...g.gators.filter((e) => e.st !== 'bask').map((tgt): Prey => ({ type: 'gator', tgt })),
    ...bay.pods.map((tgt): Prey => ({ type: 'pod', tgt })),
    ...bay.swimmers.filter((e) => e.hide <= 0).map((tgt): Prey => ({ type: 'swim', tgt })),
    ...g.cops.slice(0, 1).map((tgt): Prey => ({ type: 'police', tgt })),
    ...(g.raider ? [{ type: 'raider', tgt: g.raider } as const] : []),
  ];
}
function stillThere(g: Game, R: Prey): boolean {
  switch (R.type) {
    case 'npc': return g.npcs.includes(R.tgt) && !R.tgt.td;
    case 'gator': return g.gators.includes(R.tgt);
    case 'fish': return R.tgt.gone <= 0;
    case 'police': return g.cops.includes(R.tgt);
    case 'raider': return g.raider === R.tgt;
    default: return true;
  }
}

/** One of the rivals you have left behind turns up over the horizon in front of you, taking it easy. */
export function somebodyAhead(g: Game): void {
  const r = g.rider, n = g.npcs.find((q) => !q.td && !q.ramp && !q.air && Math.hypot(q.wx - r.wx, q.wy - r.wy) > 560);
  const sin = Math.sin(r.h), cos = Math.cos(r.h), side = g.rng.rnd(-70, 70), wx = r.wx + sin * 560 + cos * side, wy = r.wy - cos * 560 + sin * side;
  if (!n || landAhead(g, wx, wy, 60)) return;
  Object.assign(n, { wx, wy, h: r.h, spd: 120, ret: 2, tx: r.wx + sin * 1600, ty: r.wy - cos * 1600, after: null });
}
/** How far in front of you that is; -1 if it is nearer than `least`, or out of the picture. */
function inFront(g: Game, at: Pt, least: number): number {
  const r = g.rider, dx = at.wx - r.wx, dy = at.wy - r.wy, sin = Math.sin(r.h), cos = Math.cos(r.h), ahead = dx * sin - dy * cos;
  return ahead > least && ahead < 340 && Math.abs(dx * cos + dy * sin) < 90 + ahead * 0.3 ? ahead : -1;
}
/** Somewhere before you, so that you will have it in the picture before long. */
function comingUp(g: Game, P: Prey): boolean {
  const r = g.rider, at = mouthful(P), dx = at.wx - r.wx, dy = at.wy - r.wy, sin = Math.sin(r.h), cos = Math.cos(r.h), ahead = dx * sin - dy * cos;
  return ahead > 140 && ahead < 760 && Math.abs(dx * cos + dy * sin) < 110 + ahead * 0.55;
}
/** A long one needs room, or you are past it before the joke is over. */
const fits = (style: MealStyle, room: number): boolean => ACTS[style].secs * CRUISE * (1 - SURGE) < room + 60;
const inDeep = (g: Game, P: Prey): boolean => { const at = mouthful(P); return afloat(g, at.wx, at.wy, ROOM); };
const TASTE: Partial<Record<Kind, number>> = { npc: 4, skier: 3, boat: 2, raider: 2, swim: 2 };
/** False if there is nobody to eat in front of you. */
export function startRampage(g: Game): boolean {
  const choices = menu(g).filter((P) => comingUp(g, P) && inDeep(g, P)), r = g.rng;
  if (!choices.length) return false;
  // it has a taste for people, and a rival is the best of them
  const prey = r.pick(choices.flatMap((P) => Array.from({ length: TASTE[P.type] ?? 1 }, () => P))), { wx, wy } = prey.tgt, all = MEALS[prey.type].styles, fresh = all.filter((q) => q !== g.shark.lastMeal);
  const style = r.pick(fresh.length ? fresh : all);
  g.shark.lastMeal = style;
  g.shark.rampage = {
    ...prey, ...offshore(g, wx + r.rnd(-60, 60), wy + 120, 30), phase: 'chase', t: 0, dur: CHASE_TIME, bx: wx, by: wy,
    style, rise: 0, chomp: false, kill: 0, vx: 0, vy: 0,
  };
  noise(g, 0.4, 0.12, 250, 80);
  sfx(g, 'growl');
  return true;
}

export function stepRampage(g: Game, R: Rampage, dt: number): void {
  R.t += dt;
  if (R.phase === 'breach') eatIt(g, R, dt);
  else if (stillThere(g, R)) chase(g, R, dt);
  else g.shark.rampage = null;
}

/** Of a tow boat it wants the man on the rope, not the hull. */
const mouthful = (R: Prey): Pt => (R.type === 'skier' ? { wx: R.tgt.skx, wy: R.tgt.sky } : R.tgt);

function chase(g: Game, R: Rampage, dt: number): void {
  const at = mouthful(R), h = 'h' in R.tgt ? R.tgt.h : 0;
  R.wx = follow(R.wx, at.wx - Math.sin(h) * 30, 3.2, dt);
  R.wy = follow(R.wy, at.wy + Math.cos(h) * 30, 3.2, dt);
  Object.assign(R, offshore(g, R.wx, R.wy, 30));
  switch (R.type) {
    case 'npc': R.tgt.fleeT = 0.6; R.tgt.fleeX = R.wx; R.tgt.fleeY = R.wy; break;
    case 'boat': turnAway(g, R.tgt, R.wx, R.wy, 1.4, 120, dt); break;
    case 'skier': turnAway(g, R.tgt, R.wx, R.wy, 1.8, 120, dt); break;
    case 'gator': if (R.tgt.st !== 'return') { R.tgt.st = 'return'; R.tgt.cd = 3; } break;
    case 'fish': R.tgt.scatter = Math.max(R.tgt.scatter, 0.9); break;
  }
  if (g.crng.chance(dt * 2.5)) spray(g, R.wx, R.wy, 5, FW, 60, true);
  if (R.t <= CHASE_TIME) return;
  // made it to the shallows
  if (!inDeep(g, R)) { g.shark.rampage = null; g.shark.cameoCd = 2; return; }
  const room = inFront(g, at, 100);
  if (room < 0) {
    // not where you can see it yet. If you have gone another way it does not go to all this trouble for nobody
    if (R.t > WAITS || !comingUp(g, R)) { g.shark.rampage = null; g.shark.cameoCd = 0.4; }
    return;
  }
  if (!fits(R.style, room)) R.style = g.rng.pick(MEALS[R.type].styles.filter((q) => fits(q, room)).concat(MEALS[R.type].styles[0]!).slice(0, 3));
  g.shark.lastMeal = R.style;
  take(g, R);
}

function take(g: Game, R: Rampage): void {
  const K = g.shark, at = mouthful(R), c = g.crng;
  R.phase = 'breach'; R.t = 0; R.dur = ACTS[R.style].secs;
  R.bx = at.wx + c.rnd(-8, 8); R.by = at.wy + c.rnd(-4, 12);
  const seen = Math.hypot(R.tgt.wx - g.rider.wx, R.tgt.wy - g.rider.wy) < SIGHT;
  if (seen) { R.vx = g.rider.velx * SURGE; R.vy = g.rider.vely * SURGE; }
  splashCrown(g, R.bx, R.by, 30, 130);
  plume(g, R.bx, R.by, 22);
  if (seen) sharkSplash(g, R.bx, R.by, 1.5);
  noise(g, 0.5, 0.3, 900, 100);
  sfx(g, 'snap');
  consume(g, R, seen);
  K.kills++; K.spree++; R.kill = K.kills;
  if (seen) wreck(g, R);
  if (seen) shake(g, 3);
}

/** Bits of it drift about for a while: you can see where it has been. */
function wreck(g: Game, R: Rampage): void {
  const c = g.crng;
  if (g.debris.length > 36) return;
  for (let i = 0; i < 8; i++) g.debris.push({ wx: R.bx + c.rnd(-26, 26), wy: R.by + c.rnd(-20, 20), t: c.rnd(0, 6), col: c.chance(0.35) ? '#2a323c' : MEALS[R.type].bits });
}

/** What is left of the prey, and what the bay has to say about it. */
function consume(g: Game, R: Rampage, seen: boolean): void {
  const say = (t: string, wx: number, wy: number, col: string, sc: number, voice = 0): void => {
    if (!seen) return;
    pop(g, t, wx, wy, col, sc);
    if (voice > 0) sfx(g, 'shout', voice, undefined, undefined, true);
  };
  switch (R.type) {
    case 'npc': {
      const n = R.tgt;
      n.air = true; n.hgt = Math.max(n.hgt, 1); n.vh = 190; n.spinV = g.rng.rnd(6, 10);
      say('AAAH!', n.wx, n.wy, OR, 1, 0.1);
      break;
    }
    case 'boat':
      R.tgt.gone = g.rng.rnd(14, 24);
      sfx(g, 'horn');
      say('!!', R.tgt.wx, R.tgt.wy, OR, 1);
      break;
    case 'gator':
      // off the surface in one bite: it turns up at home and stays there a while
      R.tgt.st = 'return'; R.tgt.cd = 14;
      R.tgt.wx = R.tgt.hx; R.tgt.wy = R.tgt.hy;
      say('CHOMP!', R.bx, R.by, MG, 2);
      break;
    case 'swim':
      R.tgt.hide = 7;
      // the beach has seen it too
      scareBeach(g, R.tgt.wx, R.tgt.wy, 200, true);
      break;
    case 'fish':
      R.tgt.gone = 16; R.tgt.scatter = 0;
      say('CHOMP!', R.bx, R.by, MG, 1);
      break;
    case 'skier':
      R.tgt.down = 6; R.tgt.hop = 0;
      say('SKIER TAKEN!', R.bx, R.by, MG, 2, 0.12);
      break;
    case 'police':
      endPursuit(g, '', '', false);
      banner(g, 'PATROL EATEN', MG, 2.2, 'THE SHARK TOOK THEM');
      g.run.score += 3000;
      break;
    case 'raider':
      g.raider = null;
      // a favour, even if it did not mean it as one
      g.raiderCd = curLevel(g).raiderGap * 2;
      banner(g, 'RAIDER EATEN', MG, 2.2, 'THE SHARK TOOK HIM');
      g.run.score += 3000;
      break;
  }
}

/** What it says over the top of it, once you have seen for yourself. */
function caption(g: Game, R: Rampage): void {
  const { quips } = MEALS[R.type], shout = ACTS[R.style].shout ?? MEALS[R.type].shout;
  if (shout) banner(g, shout, MG, 1.4, g.shark.spree > 1 ? g.shark.spree + ' IN A ROW' : quips ? g.crng.pick(quips) : '');
}
/** The noises, and what is left floating at the end. */
function beats(g: Game, R: Rampage, before: number, p: number): void {
  const at = (when: number): boolean => before < when && p >= when, side = mealSide(R), c = g.crng;
  if (R.style === 'toss' && at(0.62)) { sfx(g, 'chomp'); shake(g, 3); }
  if (R.style === 'swat' && at(0.3)) { sfx(g, 'bump'); shake(g, 5); splashCrown(g, R.bx, R.by, 24, 140); }
  if (R.style === 'leap' && at(0.8)) { sharkSplash(g, R.bx + side * 60, R.by, 1.6); plume(g, R.bx + side * 60, R.by, 26); shake(g, 5); }
  if (R.style === 'sprint' && at(0.88)) { splashCrown(g, R.bx + side * runner(1), R.by, 10, 60); sfx(g, 'barraSplash'); }
  if (!at(0.9)) return;
  // it does not care for the packaging
  const what = R.type === 'npc' && (R.style === 'crosswise' || R.style === 'toss') ? 'lid' : R.type === 'swim' ? 'trunks' : null;
  if (!what || g.debris.length > 40) return;
  const wx = R.bx + c.rnd(-22, 22), wy = R.by + c.rnd(4, 18);
  pop(g, what === 'lid' ? 'PTOO!' : 'BURP.', R.bx, R.by - 14, YL, 1);
  splashCrown(g, wx, wy, 5, 40);
  g.debris.push({ wx, wy, t: 0, col: R.type === 'npc' ? HELMETS[R.tgt.skin % HELMETS.length]! : c.pick(['#ff4a7a', '#ffd23a', '#36d0a0']), what });
}
const HELMETS = ['#FF0080', '#00FF85', '#FFE600', '#E8F4FF'];
/** How far off the man without a ski has got, `q` of the way through. */
export const runner = (q: number): number => 30 + 88 * clamp((q - 0.06) / 0.68, 0, 1);
/** Which way the scene of a kill faces: always the same for the same one. */
export const mealSide = (R: Rampage): 1 | -1 => (Math.sin(R.kill * 2.1 + 0.6) > 0 ? 1 : -1);

/** He is not coming back up here. The next one like him comes from well behind you. */
function sendHome(g: Game, n: Npc): void {
  const r = g.rider;
  let wx = n.wx, wy = n.wy;
  for (const turn of [0, 0.7, -0.7, 1.3, -1.3]) {
    wx = r.wx - Math.sin(r.h + turn) * 620; wy = r.wy + Math.cos(r.h + turn) * 620;
    if (!landAhead(g, wx, wy, 60)) break;
  }
  Object.assign(n, { wx, wy, h: r.h, air: false, hgt: 0, vh: 0, spin: 0, spinV: 0, ramp: null, ret: 0 });
}
function eatIt(g: Game, R: Rampage, dt: number): void {
  const act = ACTS[R.style], p = clamp(R.t / R.dur, 0, 1), before = clamp((R.t - dt) / R.dur, 0, 1), c = g.crng;
  const seen = Math.hypot(R.bx - g.rider.wx, R.by - g.rider.wy) < SIGHT;
  R.rise = Math.sin(clamp(p * 1.35, 0, 1) * Math.PI) * act.rise;
  R.chomp = Math.floor(R.t * 11) % 2 === 0;
  if (!afloat(g, R.bx + R.vx * 0.5, R.by + R.vy * 0.5, ROOM)) R.vx = R.vy = 0;
  R.bx += R.vx * dt; R.by += R.vy * dt;
  if (R.vx || R.vy) { if (c.chance(dt * 20)) spray(g, R.bx, R.by, 3, FW, 50, true); }
  // on the end of a rope it goes where the boat goes
  if (R.type === 'skier' && R.style === 'tow') { R.bx = R.tgt.skx; R.by = R.tgt.sky; }
  if (R.type === 'npc') { R.tgt.wx = R.bx; R.tgt.wy = R.by; }
  const mouth = R.style === 'sprint' ? R.bx + mealSide(R) * runner(p) : R.bx;
  if (seen) for (const [when, words] of act.says ?? []) if (before < when && p >= when) pop(g, words, mouth, R.by - (R.style === 'toss' ? 70 : R.style === 'sprint' ? 34 : 24), FW, 1);
  if (seen && before < (act.when ?? 0.3) && p >= (act.when ?? 0.3)) caption(g, R);
  if (seen) beats(g, R, before, p);
  if (seen && p > 0.25 && p < 0.85 && c.chance(dt * 36)) {
    fleck(g, R.bx, R.by, 12, 50, R.rise * 0.5, -10, 40, 150, 0.45, c.chance(0.3) ? MEALS[R.type].bits : FW, 0.4);
  }
  if (seen && p > 0.82 && c.chance(dt * 24)) fleck(g, R.bx, R.by, 6, 8, 0, 10, 10, 40, 0.6, '#9fd8f0');
  if (R.t <= R.dur) return;
  if (seen && R.style !== 'leap' && R.style !== 'swat' && R.style !== 'sprint') sharkSplash(g, R.bx, R.by, 1.3);
  if (R.type === 'npc') sendHome(g, R.tgt);
  // one is seldom enough
  const K = g.shark, more = K.spree < 2 && g.rng.chance(0.4);
  K.rampage = null;
  if (!more) K.spree = 0;
  K.cameoCd = more ? g.rng.rnd(0.3, 0.8) : g.rng.rnd(20, 34);
}
