import { AG, FW, OR, YL } from '../core/palette';
import { bearingOf, clamp, follow, wrapPi } from '../core/math';
import { banner, flash, later, part, pop, sfx, shake, splashCrown } from './fx';
import { avoidLand, runAground } from './land';
import { rideOn, turnTo } from './npc';
import { throwBomb } from './raider';
import { wipeout } from './rider';
import { loseRings } from './rings';
import { catchable } from './takedown';
import type { Cop, CopKind, Game, Pt, Wire } from './types';

export const HEAT_LIMIT = 10;
const BLUE = '#39b6ff', RED = '#ff2436';

/* ---------- complaints ---------- */

/** Somebody saw that. Ten of these and the harbour patrol comes out. */
export function addHeat(g: Game, _wx: number, _wy: number): void {
  if (g.cops.length || g.mode !== 'play') return;
  g.run.heat++;
  if (g.run.heat === HEAT_LIMIT - 3) banner(g, 'PEOPLE ARE COMPLAINING', OR, 1.6, 'EASE OFF OR THEY COME');
  if (g.run.heat >= HEAT_LIMIT) startPursuit(g);
}

/** Who turns up depends on how often you have already got away. */
export function startPursuit(g: Game): void {
  const stars = g.run.stars;
  if (stars >= 4) {
    g.cops = [newCop(g, 'military'), newCop(g, 'heli')];
    banner(g, 'MILITARY RESPONSE', RED, 2.8, 'BOMBS WILL KILL YOU - RUN');
  } else if (stars === 3) {
    g.cops = [newCop(g, 'police'), newCop(g, 'police')];
    banner(g, 'TWO PATROL BOATS', BLUE, 2.6, 'THEY WANT YOU BADLY NOW');
  } else {
    g.cops = [newCop(g, 'police')];
    banner(g, 'HARBOUR PATROL', BLUE, 2.4, 'LOSE THEM AND EARN A STAR');
  }
  g.run.heat = 0;
  g.pursuitT = 0;
  sfx(g, 'siren');
  sfx(g, 'hail');
}

/** Just under your own cruising speed: coasting loses ground slowly and a turbo clearly opens the gap. */
const topSpeed = (kind: CopKind, stars: number): number =>
  kind === 'heli' ? 212 : kind === 'military' ? 202 : stars >= 3 ? 198 : 190;

function newCop(g: Game, kind: CopKind): Cop {
  const r = g.rng, a = r.angle(), d = kind === 'heli' ? 620 : 520;
  return {
    kind, wx: g.rider.wx + Math.sin(a) * d, wy: g.rider.wy - Math.cos(a) * d, h: a + Math.PI,
    spd: 150, top: topSpeed(kind, g.run.stars), st: 'chase', t: 0,
    wireCd: 4.5, bombCd: r.rnd(3.5, 6), hailT: 0, wires: 0, giveUp: 0,
    leaveT: 0, searchT: 0, scanA: 0, rotor: 0, snarl: 0, snarlDir: 1,
  };
}

/** Calls everyone off. A clean getaway earns a star, and stars bring worse company next time. */
export function endPursuit(g: Game, msg: string, sub: string, earnStar: boolean): void {
  g.cops = [];
  g.run.heat = 0;
  if (earnStar && g.run.stars < 9) {
    g.run.stars++;
    g.run.score += 5000;
    later(g, 0.7, announceStar);
  }
  if (msg) banner(g, msg, AG, 2, sub);
}
function announceStar(g: Game): void {
  const n = g.run.stars;
  const next = n >= 4 ? ' - THE MILITARY IS COMING' : n === 3 ? ' - THEY BRING TWO BOATS NOW' : n > 1 ? ' STARS' : ' STAR';
  banner(g, 'STAR EARNED', YL, 2.6, n + next);
  sfx(g, 'levelUp');
}

/* ---------- the chase ---------- */

/** What became of a unit this step: still about, out of it for good, or it has got you. */
type Fate = 'on' | 'out' | 'caught';

export function stepCops(g: Game, dt: number): void {
  if (!g.cops.length) return;
  g.pursuitT += dt;
  g.sirenT -= dt;
  if (g.sirenT <= 0) { g.sirenT = 0.9; sfx(g, 'siren'); }
  for (let i = g.cops.length - 1; i >= 0; i--) {
    const c = g.cops[i]!, fate = stepCop(g, c, dt);
    if (fate === 'caught') { writeTicket(g, c.kind); return; }
    if (fate === 'out') g.cops.splice(i, 1);
  }
  if (!g.cops.length) endPursuit(g, 'YOU LOST THEM', 'NOBODY LEFT TO CHASE YOU', true);
  else if (g.cops.every((c) => c.st === 'search' && c.searchT <= 0)) endPursuit(g, 'YOU LOST THEM', 'CLEAN GETAWAY', true);
}

function stepCop(g: Game, c: Cop, dt: number): Fate {
  c.t += dt; c.wireCd -= dt; c.bombCd -= dt; c.hailT -= dt;
  c.rotor += dt * 22;
  const dx = g.rider.wx - c.wx, dy = g.rider.wy - c.wy, d = Math.hypot(dx, dy), toYou = bearingOf(dx, dy);
  switch (c.st) {
    case 'leave': return goHome(c, toYou, d, dt);
    case 'search': return search(g, c, toYou, d, dt);
    case 'chase': return c.snarl > 0 ? slew(g, c, dt) : chase(g, c, toYou, d, dt);
  }
}

function goHome(c: Cop, toYou: number, d: number, dt: number): Fate {
  c.leaveT -= dt;
  turnTo(c, toYou + Math.PI, 1.6, dt);
  c.spd = follow(c.spd, c.top + 40, 1.5, dt);
  rideOn(c, c.spd, dt);
  return c.leaveT > 0 && d < 900 ? 'on' : 'out';
}

/** Nobody looks for you longer than this, even if they find you. */
const PATIENCE = 95;
function lookAround(c: Cop, secs: number): void {
  c.st = 'search';
  c.searchT = secs;
  c.scanA = c.h;
  c.giveUp = 0;
}
/** They have lost you and sweep a cone of light. Stay out of it until every unit gives up. */
function search(g: Game, c: Cop, toYou: number, d: number, dt: number): Fate {
  c.searchT -= dt;
  c.scanA += dt * 1.5;
  turnTo(c, c.scanA, 1.4, dt);
  c.spd = follow(c.spd, 90, 1, dt);
  if (c.kind !== 'heli' && avoidLand(g, c, dt, 2.6, 46)) { runAground(g, c, 'AGROUND!'); return 'out'; }
  rideOn(c, c.spd, dt);
  if (d < 260 && c.t <= PATIENCE && Math.abs(wrapPi(toYou - c.h)) < 0.55) {
    c.st = 'chase'; c.giveUp = 0; c.searchT = 0;
    banner(g, 'SPOTTED!', RED, 1.4, 'THE PURSUIT IS BACK ON');
    sfx(g, 'hail');
    sfx(g, 'siren');
  }
  return 'on';
}

/** Tangled in wire: engine bogged, sliding round sideways. */
function slew(g: Game, c: Cop, dt: number): Fate {
  const r = g.crng;
  c.snarl -= dt;
  c.h += dt * 3.4 * c.snarlDir;
  c.spd = follow(c.spd, 26, 3, dt);
  rideOn(c, c.spd, dt);
  if (r.chance(dt * 30)) part(g, c.wx + r.rnd(-8, 8), c.wy + r.rnd(-8, 8), r.rnd(-30, 30), r.rnd(-30, 30), 0, 24, 90, 0.4, FW, 1);
  return 'on';
}

function chase(g: Game, c: Cop, toYou: number, d: number, dt: number): Fate {
  const r = g.crng, air = c.kind === 'heli', gunboat = c.kind === 'military';
  turnTo(c, toYou + (air ? 0 : wireBias(g, c)), air ? 2.4 : 2.1, dt);
  c.spd = follow(c.spd, c.top + Math.min(12, g.run.laps), 1.3, dt);
  // boats respect the shoreline, and can be led onto it
  if (!air && avoidLand(g, c, dt, 2.9, 52)) {
    runAground(g, c, gunboat ? 'BEACHED!' : 'AGROUND!');
    pop(g, gunboat ? 'GUNBOAT DOWN' : 'PATROL DOWN', c.wx, c.wy, AG);
    return 'out';
  }
  rideOn(c, c.spd, dt);
  if (!air && r.chance(dt * 26)) {
    part(g, c.wx - Math.sin(c.h) * 12, c.wy + Math.cos(c.h) * 12, r.rnd(-16, 16), r.rnd(-16, 16), 0, 18, 80, 0.4, FW, 1);
  }
  if (!air && c.wireCd <= 0 && d < 420) layWire(g, c);
  if ((air || gunboat) && c.bombCd <= 0 && d < 460) lobBomb(g, c);
  if (d < (air ? 14 : 17) && catchable(g.rider)) return 'caught';
  // outrun them and they drop to searching rather than vanish
  if (c.st === 'chase') {
    c.giveUp = d > 540 ? c.giveUp + dt : 0;
    if (c.giveUp > 2.8) lookAround(c, 6);
    if (c.t > PATIENCE) lookAround(c, 5);
  }
  return 'on';
}

function lobBomb(g: Game, c: Cop): void {
  const r = g.rider;
  c.bombCd = g.rng.rnd(3.2, 5.4);
  throwBomb(g, c.wx, c.wy, r.wx + r.velx * 1.05, r.wy + r.vely * 1.05);
  if (c.hailT <= 0) { c.hailT = 4; pop(g, 'INCOMING!', c.wx, c.wy, OR); }
}

/** Caught: the first ticket stings, every one after is worse, and the military fines more. */
function writeTicket(g: Game, kind: CopKind): void {
  const r = g.rider, police = kind === 'police';
  g.run.tickets++;
  const repeat = g.run.tickets > 1;
  const fine = (police ? 50 : 100) + (repeat ? 50 : 0);
  sfx(g, 'ticket');
  loseRings(g, fine, r.wx, r.wy);
  // after loseRings, whose own banner would otherwise hide what the fine was
  banner(g, police ? (repeat ? 'REPEAT OFFENDER!' : 'TICKET!') : 'DETAINED!', BLUE, 2.4,
    '-' + fine + ' RINGS' + (repeat ? '  (CAUGHT AGAIN)' : ''));
  r.spd *= 0.5;
  shake(g, 4);
  flash(g, 0.22, BLUE);
  endPursuit(g, '', '', false);
}

/* ---------- razor wire ---------- */

/** Half the length of a coil. */
const WIRE_REACH = 34;

function layWire(g: Game, c: Cop): void {
  const r = g.rider, lead = 0.95;
  c.wireCd = g.rng.rnd(4.5, 7.5);
  const wx = r.wx + r.velx * lead, wy = r.wy + r.vely * lead;
  g.wires.push({ wx, wy, ang: bearingOf(r.velx, r.vely), t: 0, life: 11, warn: 0.75 });
  sfx(g, 'wireDrop');
  c.wires++;
  if (c.hailT <= 0) { c.hailT = 5; pop(g, 'PULL OVER!', c.wx, c.wy, BLUE); sfx(g, 'hail'); }
  if (c.wires >= 5) {
    lookAround(c, 9);
    banner(g, 'THEY LOSE YOUR TRAIL', AG, 1.8, 'STAY OUT OF THE LIGHT');
  }
}

/** How far a boat leans off its line to swing wide of the wire ahead of it. */
function wireBias(g: Game, c: Cop): number {
  const fx = Math.sin(c.h), fy = -Math.cos(c.h);
  let bias = 0;
  for (const w of g.wires) {
    const dx = w.wx - c.wx, dy = w.wy - c.wy, d = Math.hypot(dx, dy);
    if (d > 170 || d < 2 || (dx * fx + dy * fy) / d < 0.3) continue;
    const across = dy * fx - dx * fy;
    // round whichever side it is already on; dead centre, any side as long as it sticks to it
    const side = Math.abs(across) < 6 ? (w.wx + w.wy > 0 ? 1 : -1) : across > 0 ? -1 : 1;
    bias += side * (1 - d / 170) * 2.6;
  }
  return clamp(bias, -2.2, 2.2);
}

function wireGap(w: Wire, o: Pt): number {
  const rx = Math.cos(w.ang), ry = Math.sin(w.ang), dx = o.wx - w.wx, dy = o.wy - w.wy;
  const along = clamp(dx * rx + dy * ry, -WIRE_REACH, WIRE_REACH);
  return Math.hypot(dx - rx * along, dy - ry * along);
}

export function stepWires(g: Game, dt: number): void {
  for (let i = g.wires.length - 1; i >= 0; i--) {
    const w = g.wires[i]!;
    w.t += dt;
    if (w.warn > 0) w.warn -= dt;
    if (w.t >= w.life || foulBoats(g, w) || foulRider(g, w)) g.wires.splice(i, 1);
  }
}
/** Their own wire bites them too, so leading a boat across one is a real play. */
function foulBoats(g: Game, w: Wire): boolean {
  if (w.warn > 0) return false;
  let fouled = false;
  for (const c of g.cops) {
    if (c.kind === 'heli' || c.snarl > 0 || wireGap(w, c) >= 11) continue;
    fouled = true;
    c.snarl = 1.9; c.snarlDir = g.rng.sign();
    c.spd *= 0.3;
    g.run.score += 750;
    pop(g, 'FOULED! +750', c.wx, c.wy, AG, 2);
    banner(g, 'THEIR OWN WIRE', AG, 1.4, 'HE IS SNARLED');
    splashCrown(g, c.wx, c.wy, 12, 90);
    sfx(g, 'bump');
  }
  return fouled;
}
function foulRider(g: Game, w: Wire): boolean {
  const r = g.rider, c = g.crng;
  if (!catchable(r) || wireGap(w, r) >= 7) return false;
  wipeout(g, 'BARBED WIRE!');
  r.spd *= 0.35; // it really bogs you down
  for (let k = 0; k < 14; k++) {
    part(g, r.wx, r.wy, c.rnd(-70, 70), c.rnd(-70, 70), 0, c.rnd(20, 60), 200, c.rnd(0.3, 0.6),
      c.chance(0.5) ? '#c8d4e0' : OR, 1);
  }
  return true;
}
