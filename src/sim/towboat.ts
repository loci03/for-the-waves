import { CY, FW, MG, OR } from '../core/palette';
import { bearingOf, clamp, follow, hypot2, wrapPi } from '../core/math';
import { banner, part, pop, sfx } from './fx';
import { boardOrSmash, keepInBay, keepOffLand, sail, trailWake, type HullShape } from './hull';
import { landAhead } from './land';
import { addHeat } from './law';
import { wipeout } from './rider';
import type { Game, SkiBoat } from './types';

/* A speedboat towing a man who is having a better day than you are. */

const TOW_BOAT: HullShape = { stern: 44, rampHalf: 16, bow: 40, label: 'TOW BOAT LAUNCH!', bonus: 300 };
export const TOW_WAKE_LIFE = 2.4;
const EARSHOT = 620;

const riderWithin = (g: Game, wx: number, wy: number, dist: number): boolean =>
  hypot2(wx - g.rider.wx, wy - g.rider.wy) < dist * dist;

export function stepTowBoat(g: Game, e: SkiBoat, dt: number): void {
  if (e.cd > 0) e.cd -= dt;
  if (e.rampCd > 0) e.rampCd -= dt;
  if (e.hop > 0) e.hop -= dt;
  if (e.down <= 0) {
    keepOffLand(g, e, dt, 1.9, 90);
    sail(e, 108, dt);
    keepInBay(g, e, 2250, 0.3);
  } else pickUp(g, e, dt);
  // cut loose, he stays where he fell until the boat has come back for him
  if (e.down <= 0 || !e.cut) towSkier(g, e, dt);
  if (e.down <= 0) showOff(g, e, dt);
  trailWake(e, dt, 42, TOW_WAKE_LIFE, riderWithin(g, e.wx, e.wy, 800));
  boardOrSmash(g, e, TOW_BOAT);
  meetRope(g, e);
}

function pickUp(g: Game, e: SkiBoat, dt: number): void {
  const c = g.crng;
  e.down -= dt;
  if (e.cut) {
    e.helpT -= dt;
    if (e.helpT <= 0) {
      e.helpT = c.rnd(1.4, 2.6);
      if (riderWithin(g, e.skx, e.sky, EARSHOT)) {
        pop(g, c.pick(['HELP!', 'HEY!', 'COME BACK!']), e.skx, e.sky, OR, 1);
        sfx(g, 'shout', 0.12, undefined, undefined, true);
      }
    }
    const back = bearingOf(e.skx - e.wx, e.sky - e.wy);
    if (!landAhead(g, e.wx + Math.sin(back) * 90, e.wy - Math.cos(back) * 90, 40)) {
      e.h += clamp(wrapPi(back - e.h), -1.5 * dt, 1.5 * dt);
    }
    sail(e, 70, dt);
    if (c.chance(dt * 3)) {
      part(g, e.skx + c.rnd(-5, 5), e.sky + c.rnd(-5, 5), c.rnd(-14, 14), c.rnd(-14, 14), 0, 12, 90, 0.4, FW, 1);
    }
  }
  if (e.down > 0) return;
  e.down = 0; e.air = 0; e.cut = false;
  e.swing = g.rng.angle();
  if (riderWithin(g, e.wx, e.wy, 560)) pop(g, 'BACK UP!', e.skx, e.sky, CY, 1);
}

const SWING = 40, HOP_TIME = 0.72;
/** He rides an arc across the wake, out to one side and then the other. */
function towSkier(g: Game, e: SkiBoat, dt: number): void {
  const rx = Math.cos(e.h), ry = Math.sin(e.h);
  const endX = e.wx - ry * e.rope, endY = e.wy + rx * e.rope;
  e.swing += dt * 1.35;
  let across = Math.sin(e.swing) * SWING;
  let tx = endX + rx * across, ty = endY + ry * across;
  // the boat clears a headland by more than he does, so pull him in line before he skis up the beach
  for (let i = 0; i < 3 && landAhead(g, tx, ty, 14); i++) {
    across *= 0.45;
    tx = endX + rx * across; ty = endY + ry * across;
  }
  if (landAhead(g, tx, ty, 14)) { tx = e.wx - ry * 46; ty = e.wy + rx * 46; }
  e.skx = follow(e.skx, tx, 7, dt);
  e.sky = follow(e.sky, ty, 7, dt);
  e.lean = clamp(Math.sin(e.swing) * 1.25, -1, 1);
  // crossing the boat's own wake pops him into the air
  if (e.down <= 0 && e.hop <= 0 && Math.abs(across) < 6 && Math.abs(Math.cos(e.swing)) > 0.7) {
    e.hop = HOP_TIME;
    if (riderWithin(g, e.wx, e.wy, EARSHOT)) sfx(g, 'hop');
  }
  e.air = e.hop > 0 ? Math.sin((1 - e.hop / HOP_TIME) * Math.PI) * 13 : 0;
}
function showOff(g: Game, e: SkiBoat, dt: number): void {
  const c = g.crng;
  if (c.chance(dt * 24)) {
    part(g, e.skx + c.rnd(-4, 4), e.sky + c.rnd(-4, 4), c.rnd(-26, 26), c.rnd(-26, 26), e.air, 22, 110, 0.32, FW, 1);
  }
  e.whoop -= dt;
  if (e.whoop > 0) return;
  e.whoop = c.rnd(5, 11);
  if (!riderWithin(g, e.skx, e.sky, 460)) return;
  pop(g, c.pick(['WOOO!', 'YEAH!', 'HAHA!']), e.skx, e.sky, CY, 1);
  sfx(g, 'shout', 0.1, undefined, undefined, false);
}

const ROPE_HEIGHT = 11;
/** Over the rope pays. Through it, he is left behind. Into the man himself, and you both go down. */
function meetRope(g: Game, e: SkiBoat): void {
  const r = g.rider;
  if (e.down > 0 || r.wipeT > 0 || r.invT > 0 || !riderWithin(g, e.wx, e.wy, 220)) return;
  if (riderWithin(g, e.skx, e.sky, 15) && r.hgt < ROPE_HEIGHT) {
    wipeout(g, 'YOU HIT THE SKIER!');
    dump(g, e, 5.5);
    pop(g, 'OW!', e.skx, e.sky, MG, 1);
    sfx(g, 'shout', 0.13, undefined, undefined, true);
    return;
  }
  const lx = e.skx - e.wx, ly = e.sky - e.wy;
  const t = clamp(((r.wx - e.wx) * lx + (r.wy - e.wy) * ly) / (hypot2(lx, ly) || 1), 0, 1);
  const off2 = hypot2(r.wx - e.wx - lx * t, r.wy - e.wy - ly * t);
  if (off2 > 26 * 26) e.jumped = false;
  if (off2 >= 11 * 11) return;
  if (r.hgt < ROPE_HEIGHT) { cutLine(g, e); return; }
  if (e.jumped) return;
  e.jumped = true;
  g.run.score += 300;
  pop(g, 'ROPE JUMP +300', r.wx, r.wy, CY, 1);
  sfx(g, 'hurdle');
}
function cutLine(g: Game, e: SkiBoat): void {
  const c = g.crng;
  dump(g, e, 9);
  e.helpT = 0;
  g.run.score += 150;
  banner(g, 'LINE CUT!', OR, 1.6, 'HE IS IN THE WATER');
  pop(g, 'HELP!', e.skx, e.sky, OR, 2);
  sfx(g, 'shout', 0.14, undefined, undefined, true);
  for (let i = 0; i < 10; i++) {
    part(g, e.skx + c.rnd(-6, 6), e.sky + c.rnd(-6, 6), c.rnd(-40, 40), c.rnd(-40, 40), 0, 30, 130, 0.5, FW, 1);
  }
}
function dump(g: Game, e: SkiBoat, secs: number): void {
  e.down = secs; e.cut = true; e.hop = 0; e.air = 0;
  addHeat(g, e.skx, e.sky);
}
