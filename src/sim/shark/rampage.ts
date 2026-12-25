import { FW, MG, OR } from '../../core/palette';
import { clamp, follow } from '../../core/math';
import { banner, noise, plume, pop, sfx, shake, sharkSplash, splashCrown, spray } from '../fx';
import { endPursuit } from '../law';
import { curLevel } from '../progress';
import { scareBeach } from '../wild';
import { fleck, turnAway } from './common';
import { landAhead } from '../land';
import type { Game, MealStyle, Npc, Prey, Pt, Rampage } from '../types';

/* When it is not after you it is after somebody else. */

const CHASE_TIME = 2.2, MEAL_TIME = 1.55;
/** A kill further off than this is heard at most. */
const SIGHT = 620;

type Kind = Prey['type'];
interface Meal { style: MealStyle; /** Wreckage and scraps. */ bits: string; shout?: string }
const MEALS: Record<Kind, Meal> = {
  npc: { style: 'crosswise', bits: '#b48ae8', shout: 'RIDER DOWN!' },
  boat: { style: 'capsize', bits: '#e6edf4', shout: 'HULL CRUSHED!' },
  skier: { style: 'drag', bits: '#ff5a1f', shout: 'SNATCHED!' },
  fish: { style: 'gulp', bits: '#7fd4e8', shout: 'GULP!' },
  gator: { style: 'deathroll', bits: '#2f6b3a', shout: 'DEATH ROLL!' },
  wader: { style: 'drag', bits: '#e8a878', shout: 'SWIMMER GONE!' },
  pod: { style: 'deathroll', bits: '#a8c4d8', shout: 'IT TOOK A DOLPHIN!' },
  swim: { style: 'drag', bits: '#e8a878', shout: 'SWIMMER GONE!' },
  police: { style: 'crosswise', bits: '#39b6ff' },
  raider: { style: 'crosswise', bits: '#1f8a42' },
};
/** How high each kind of kill comes out of the water. */
const RISE: Record<MealStyle, number> = { gulp: 22, crosswise: 38, capsize: 30, drag: 18, deathroll: 38 };

/** Everything in the water that it could go for, riders and dolphins alike. */
function menu(g: Game): Prey[] {
  const { bay } = g;
  return [
    ...g.npcs.filter((n) => !n.td).map((tgt): Prey => ({ type: 'npc', tgt })),
    ...bay.boats.filter((e) => e.gone <= 0).map((tgt): Prey => ({ type: 'boat', tgt })),
    ...bay.skiboats.filter((e) => e.down <= 0).map((tgt): Prey => ({ type: 'skier', tgt })),
    ...bay.fish.filter((e) => e.gone <= 0).map((tgt): Prey => ({ type: 'fish', tgt })),
    ...g.gators.filter((e) => e.st !== 'bask').map((tgt): Prey => ({ type: 'gator', tgt })),
    ...g.beach.filter((e) => e.kind === 'wade' && e.hide <= 0).map((tgt): Prey => ({ type: 'wader', tgt })),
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
    case 'wader': return g.beach.includes(R.tgt);
    case 'fish': return R.tgt.gone <= 0;
    case 'police': return g.cops.includes(R.tgt);
    case 'raider': return g.raider === R.tgt;
    default: return true;
  }
}

/** Will you see it taken? Where it is by then, as seen from where you are by then. */
function onStage(g: Game, P: Prey): boolean {
  const r = g.rider, at = mouthful(P), o = P.tgt, h = 'h' in o ? o.h : 0, spd = 'spd' in o ? o.spd : P.type === 'boat' || P.type === 'skier' ? 92 : 0;
  const dx = at.wx + Math.sin(h) * spd * CHASE_TIME - r.wx - r.velx * CHASE_TIME, dy = at.wy - Math.cos(h) * spd * CHASE_TIME - r.wy - r.vely * CHASE_TIME;
  const sin = Math.sin(r.h), cos = Math.cos(r.h), ahead = dx * sin - dy * cos;
  return ahead > -20 && ahead < 400 && Math.abs(dx * cos + dy * sin) < 100 + ahead * 0.35;
}
/** False if there is nobody to eat in front of you. */
export function startRampage(g: Game): boolean {
  const choices = menu(g).filter((P) => onStage(g, P)), r = g.rng;
  if (!choices.length) return false;
  const prey = r.pick(choices), { wx, wy } = prey.tgt;
  g.shark.rampage = {
    ...prey, wx: wx + r.rnd(-60, 60), wy: wy + 120, phase: 'chase', t: 0, dur: CHASE_TIME, bx: wx, by: wy,
    style: MEALS[prey.type].style, rise: 0, chomp: false,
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
  switch (R.type) {
    case 'npc': R.tgt.fleeT = 0.6; R.tgt.fleeX = R.wx; R.tgt.fleeY = R.wy; break;
    case 'boat': turnAway(g, R.tgt, R.wx, R.wy, 1.4, 120, dt); break;
    case 'skier': turnAway(g, R.tgt, R.wx, R.wy, 1.8, 120, dt); break;
    case 'gator': if (R.tgt.st !== 'return') { R.tgt.st = 'return'; R.tgt.cd = 3; } break;
    case 'wader': R.tgt.scare = Math.max(R.tgt.scare, 1.2); break;
    case 'fish': R.tgt.scatter = Math.max(R.tgt.scatter, 0.9); break;
  }
  if (g.crng.chance(dt * 2.5)) spray(g, R.wx, R.wy, 5, FW, 60, true);
  if (R.t > CHASE_TIME) take(g, R);
}

function take(g: Game, R: Rampage): void {
  const K = g.shark, at = mouthful(R), c = g.crng;
  R.phase = 'breach'; R.t = 0; R.dur = MEAL_TIME;
  R.bx = at.wx + c.rnd(-8, 8); R.by = at.wy + c.rnd(-4, 12);
  const seen = Math.hypot(R.tgt.wx - g.rider.wx, R.tgt.wy - g.rider.wy) < SIGHT;
  splashCrown(g, R.bx, R.by, 30, 130);
  plume(g, R.bx, R.by, 22);
  if (seen) sharkSplash(g, R.bx, R.by, 1.5);
  noise(g, 0.5, 0.3, 900, 100);
  sfx(g, 'snap');
  consume(g, R, seen);
  const shout = MEALS[R.type].shout;
  K.kills++; K.spree++;
  if (seen && shout) banner(g, shout, MG, 1.4, K.spree > 1 ? K.spree + ' IN A ROW' : '');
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
    case 'wader':
      R.tgt.hide = 7;
      scareBeach(g, R.tgt.wx, R.tgt.wy, 130, true);
      say('SWIMMER DOWN!', R.bx, R.by, MG, 1, 0.12);
      break;
    case 'swim': R.tgt.hide = 7; break;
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

/** He is not coming back up here. The next one like him comes from well behind you. */
function sendHome(g: Game, n: Npc): void {
  const r = g.rider, wx = r.wx - Math.sin(r.h) * 620, wy = r.wy + Math.cos(r.h) * 620;
  if (landAhead(g, wx, wy, 60)) return;
  Object.assign(n, { wx, wy, h: r.h, air: false, hgt: 0, vh: 0, spin: 0, spinV: 0, ramp: null, ret: 0 });
}
function eatIt(g: Game, R: Rampage, dt: number): void {
  const p = clamp(R.t / MEAL_TIME, 0, 1), c = g.crng;
  const seen = Math.hypot(R.bx - g.rider.wx, R.by - g.rider.wy) < SIGHT;
  R.rise = Math.sin(clamp(p * 1.35, 0, 1) * Math.PI) * RISE[R.style];
  R.chomp = Math.floor(R.t * 11) % 2 === 0;
  if (seen && p > 0.25 && p < 0.85 && c.chance(dt * 36)) {
    fleck(g, R.bx, R.by, 12, 50, R.rise * 0.5, -10, 40, 150, 0.45, c.chance(0.3) ? MEALS[R.type].bits : FW, 0.4);
  }
  if (seen && p > 0.82 && c.chance(dt * 24)) fleck(g, R.bx, R.by, 6, 8, 0, 10, 10, 40, 0.6, '#9fd8f0');
  if (R.t <= MEAL_TIME) return;
  if (seen) sharkSplash(g, R.bx, R.by, 1.3);
  if (R.type === 'npc') sendHome(g, R.tgt);
  // one is seldom enough
  const K = g.shark, more = K.spree < 3 && g.rng.chance(0.6);
  K.rampage = null;
  if (!more) K.spree = 0;
  K.cameoCd = more ? g.rng.rnd(0.3, 0.8) : g.rng.rnd(14, 26);
}
