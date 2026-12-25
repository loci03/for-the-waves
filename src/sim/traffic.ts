import { CY } from '../core/palette';
import { bearingOf, clamp, hypot2 } from '../core/math';
import { pop, sfx } from './fx';
import { finishGrind, linedUp, rideGrind, seat, startGrind, type Track } from './grind';
import { ahead, aside, boardOrSmash, headHome, keepInBay, keepOffLand, trailWake, type HullShape } from './hull';
import { landAhead } from './land';
import { rideOn } from './npc';
import { stepRails } from './rails';
import { wipeout } from './rider';
import { TOW_WAKE_LIFE, stepTowBoat } from './towboat';
import type { Boat, Game, Grind, Plane, Sail } from './types';

/** Sailboats, airliner noses and rails to grind, speedboats and tow boats to launch off. */
export function stepTraffic(g: Game, dt: number): void {
  stepRails(g, dt);
  for (const e of g.bay.planes) stepPlane(g, e, dt);
  for (const e of g.bay.sails) stepSail(g, e, dt);
  for (const e of g.bay.boats) stepBoat(g, e, dt);
  for (const e of g.bay.skiboats) stepTowBoat(g, e, dt);
}

/** The straight part of a hull you can slide along, measured from its middle. */
interface Deck extends Track {
  half: number;
  /** How far off its line you may come in, in radians. */
  within: number;
  perSecond: number; sparks: number;
}
/** Seconds after which any deck has had enough of you. */
const LONGEST_RIDE = 3;
const GUNWALE: Deck = {
  from: -46, to: 46, half: 13, within: 1.05, base: 250, perSecond: 700, hgt: 13, sparks: 50, kick: 120,
  longest: LONGEST_RIDE, word: 'GRIND!',
};
// the nose is the rail and the tail is just wreckage; it is narrower than a gunwale, so it pays better
const NOSE: Deck = {
  from: 0, to: 52, half: 11, within: 1, base: 300, perSecond: 850, hgt: 15, sparks: 60, kick: 130,
  longest: LONGEST_RIDE, word: 'RAIL!',
};
/** Below this you are not on the deck, you are in the side of it. */
const DECK_HEIGHT = 9;

/**
 * Slides along the deck. The heading is never touched: the camera turns with the rider,
 * so easing him onto a straight deck would swing the whole world round for nothing.
 */
function rideDeck(g: Game, gr: Grind, deck: Deck, h: number, dt: number): void {
  rideGrind(g, gr, dt, deck.perSecond, deck.sparks);
  seat(g, gr, gr.on.wx + Math.sin(h) * gr.along, gr.on.wy - Math.cos(h) * gr.along);
  if (gr.along < deck.from || gr.along > deck.to || gr.t > gr.longest) finishGrind(g, gr);
}
/** Which way he goes comes from where he points: his velocity still lags behind at touch-down. */
function catchDeck(g: Game, on: Sail | Plane, deck: Deck, h: number, along: number): void {
  const r = g.rider, dir = linedUp(r.h, h, deck.within);
  if (!dir || r.spd <= 40) return;
  startGrind(g, on, along, dir, deck, on.wx + Math.sin(h) * along, on.wy - Math.cos(h) * along);
}

function stepSail(g: Game, e: Sail, dt: number): void {
  const r = g.rider;
  if (e.cd > 0) e.cd -= dt;
  keepOffLand(g, e, dt, 0.9, 70);
  rideOn(e, 9, dt);
  keepInBay(g, e, 2250, 0);
  if (r.grind) { if (r.grind.on === e) rideDeck(g, r.grind, GUNWALE, e.h, dt); return; }
  const dx = r.wx - e.wx, dy = r.wy - e.wy;
  if (hypot2(dx, dy) > 60 * 60 || r.wipeT > 0 || e.cd > 0 || Math.abs(aside(e.h, dx, dy)) >= GUNWALE.half) return;
  const along = ahead(e.h, dx, dy);
  if (r.hgt >= DECK_HEIGHT) { if (Math.abs(along) < GUNWALE.to) catchDeck(g, e, GUNWALE, e.h, along); }
  else if (hypot2(dx, dy) < 34 * 34 && r.invT <= 0) { e.cd = 3; wipeout(g, 'HULL SMASH!'); }
}

function stepPlane(g: Game, e: Plane, dt: number): void {
  const r = g.rider;
  if (e.cd > 0) e.cd -= dt;
  if (r.grind) { if (r.grind.on === e) rideDeck(g, r.grind, NOSE, e.ang, dt); return; }
  const dx = r.wx - e.wx, dy = r.wy - e.wy;
  if (hypot2(dx, dy) > 60 * 60 || r.wipeT > 0 || e.cd > 0 || Math.abs(aside(e.ang, dx, dy)) >= NOSE.half) return;
  const along = ahead(e.ang, dx, dy);
  if (r.hgt >= DECK_HEIGHT) { if (along > 2 && along < NOSE.to) catchDeck(g, e, NOSE, e.ang, along); }
  else if (hypot2(dx, dy) < 46 * 46 && r.invT <= 0) { e.cd = 3; wipeout(g, 'FUSELAGE!'); }
}

/* ---------- speedboats ---------- */

const SPEEDBOAT: HullShape = { stern: 46, rampHalf: 17, bow: 42, label: 'BOAT LAUNCH!', bonus: 250 };
const WAKE_LIFE = 2.6, WAKE_SEEN = 800;

/** The next one comes from beyond what you can see. */
function replace(g: Game, e: Boat): void {
  const r = g.rider, a = g.rng.angle(), d = g.rng.rnd(900, 1300), wx = r.wx + Math.sin(a) * d, wy = r.wy - Math.cos(a) * d;
  if (landAhead(g, wx, wy, 90) || Math.hypot(wx, wy) > 2200) { e.gone = 1; return; }
  Object.assign(e, { wx, wy, h: g.rng.angle(), gone: 0, passed: false });
}
function stepBoat(g: Game, e: Boat, dt: number): void {
  const r = g.rider;
  if (e.gone > 0) {
    e.gone -= dt; e.segs.length = 0;
    if (e.gone <= 0) replace(g, e);
    return;
  }
  if (e.cd > 0) e.cd -= dt;
  if (e.rampCd > 0) e.rampCd -= dt;
  rideOn(e, 95, dt);
  keepInBay(g, e, 2300, 0.4);
  for (const isle of g.bay.isles) {
    const dx = e.wx - isle.wx, dy = e.wy - isle.wy, r0 = isle.r + 90;
    if (hypot2(dx, dy) < r0 * r0) { e.h = bearingOf(dx, dy); break; }
  }
  const d2 = hypot2(e.wx - r.wx, e.wy - r.wy);
  // a deep diesel rumble as it crosses near you
  if (d2 < 230 * 230) {
    if (!e.passed) sfx(g, 'passBy', clamp(0.11 * (1 - Math.sqrt(d2) / 230) + 0.03, 0.02, 0.14), 70, 1.9, false);
    e.passed = true;
  } else if (d2 > 380 * 380) e.passed = false;
  trailWake(e, dt, 44, WAKE_LIFE, d2 < WAKE_SEEN * WAKE_SEEN);
  boardOrSmash(g, e, SPEEDBOAT);
  if (d2 < 300 * 300) hopWake(g, e);
}

/** The wake is only worth a hop well astern: any nearer it would trip riders lining up for the stern ramp. */
const HOP_FROM = 0.8, HOP_TO = 2.4;
function hopWake(g: Game, e: Boat): void {
  const r = g.rider;
  if (r.air || r.wipeT > 0 || r.hopCd > 0) return;
  for (const s of e.segs) {
    if (s.t < HOP_FROM || s.t > HOP_TO || hypot2(s.wx - r.wx, s.wy - r.wy) >= 100) continue;
    r.hopCd = 1.4;
    r.air = true; r.airT = 0; r.hgt = 0.01; r.vh = 92;
    g.run.score += 100;
    pop(g, 'WAKE HOP +100', r.wx, r.wy, CY, 1);
    sfx(g, 'hop');
    return;
  }
}

/* ---------- behind the title ---------- */

export function stepTitleTraffic(g: Game, dt: number): void {
  for (const e of g.bay.sails) cruise(g, e, 9, dt);
  for (const e of g.bay.boats) { cruise(g, e, 80, dt); trailWake(e, dt, 42, WAKE_LIFE, true); }
  for (const e of g.bay.skiboats) {
    cruise(g, e, 90, dt);
    e.skx = e.wx - Math.sin(e.h) * e.rope;
    e.sky = e.wy + Math.cos(e.h) * e.rope;
    trailWake(e, dt, 42, TOW_WAKE_LIFE, true);
  }
}
function cruise(g: Game, e: Sail | Boat | Game['bay']['skiboats'][number], spd: number, dt: number): void {
  keepOffLand(g, e, dt, 1.9, 90);
  headHome(e, 2250);
  rideOn(e, spd, dt);
}
