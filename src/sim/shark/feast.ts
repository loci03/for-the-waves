import { FW, MG } from '../../core/palette';
import { bearingOf, clamp } from '../../core/math';
import { banner, flash, plume, sfx, shake, slowmo, splashCrown } from '../fx';
import { offshore } from '../land';
import { endPursuit } from '../law';
import { curLevel } from '../progress';
import { fleck } from './common';
import { hunting } from './hunt';
import type { Feast, FeastKind, Game, Pt } from '../types';

/* Lead a chaser across the shark and it takes them instead of you. */

const REACH = 46, DRIFT_TIME = 22;
const LABEL: Record<FeastKind, string> = {
  police: 'PATROL EATEN', military: 'GUNBOAT EATEN', heli: 'CHOPPER DOWN', raider: 'RAIDER EATEN',
};

/** True on the step a meal starts. */
export function checkFeed(g: Game): boolean {
  const K = g.shark;
  if (g.feast || !hunting(K) || K.st === 'breach') return false;
  const inReach = (o: Pt): boolean => Math.hypot(o.wx - K.wx, o.wy - K.wy) <= REACH;
  const cop = g.cops.find(inReach);
  if (cop) {
    startFeast(g, cop, cop.kind);
    g.cops = g.cops.filter((c) => c !== cop);
    if (!g.cops.length) endPursuit(g, '', '', true);
    return true;
  }
  if (!g.raider || !inReach(g.raider)) return false;
  startFeast(g, g.raider, 'raider');
  g.raider = null;
  g.raiderCd = curLevel(g).raiderGap;
  return true;
}

function startFeast(g: Game, o: Pt, kind: FeastKind): void {
  const K = g.shark, { wx, wy } = offshore(g, o.wx, o.wy, 45), label = LABEL[kind];
  g.feast = {
    wx, wy, t: 0, dur: 2.6, kind, label, phase: 'rise', rise: 0, roll: -0.5, scale: 1.4, chomp: false,
    ang: bearingOf(wx - g.rider.wx, wy - g.rider.wy) + Math.PI, // it comes up facing you
  };
  // whatever it had planned for you is off
  K.st = 'attack'; K.kills++; K.lost = 0;
  K.charge = null;
  K.dist = Math.min(280, K.dist + 110);
  K.chargeCd = Math.max(K.chargeCd, 4);
  K.stun = 2.6;
  slowmo(g, 1.1);
  shake(g, 7);
  flash(g, 0.26, MG);
  splashCrown(g, wx, wy, 34, 150);
  plume(g, wx, wy, 26);
  sfx(g, 'roar'); sfx(g, 'chomp');
  banner(g, label, MG, 2.6, 'THE SHARK TOOK THEM');
  g.run.score += 3000;
}

const ROLL_AT = 0.22, SINK_AT = 0.66;
export function stepFeast(g: Game, dt: number): void {
  const F = g.feast;
  if (!F) return;
  const before = F.t / F.dur;
  F.t += dt;
  if (F.t >= F.dur) { g.feast = null; return; }
  const p = F.t / F.dur, c = g.crng;
  F.phase = p < ROLL_AT ? 'rise' : p < SINK_AT ? 'roll' : 'sink';
  F.chomp = F.phase === 'roll' && Math.floor(p * 34) % 2 === 0;
  if (F.phase === 'rise') {
    const q = p / ROLL_AT;
    F.rise = q * 52; F.roll = -0.5 + q * 0.35; F.scale = 1.4 + q * 0.5;
  } else if (F.phase === 'roll') {
    const at = (x: number): number => clamp((x - ROLL_AT) / (SINK_AT - ROLL_AT), 0, 1), q = at(p);
    F.rise = 52 - q * 8; F.roll = -0.15 + Math.sin(q * Math.PI * 7) * 0.5; F.scale = 1.9;
    if (Math.floor(q * 4) > Math.floor(at(before) * 4)) { sfx(g, 'snap'); shake(g, 4); }
    if (c.chance(dt * 33)) fleck(g, F.wx, F.wy, 16, 70, F.rise * 0.7, 20, 70, 210, 0.5, gout(g, F), 1);
    if (F.chomp && c.chance(dt * 36)) {
      for (let i = 0; i < 3; i++) fleck(g, F.wx, F.wy, 8, 60, F.rise * 0.8, 20, 60, 190, 0.4, gout(g, F), 1);
    }
  } else {
    const at = (x: number): number => (x - SINK_AT) / (1 - SINK_AT), q = at(p);
    F.rise = 44 * (1 - q * q); F.roll = -0.15 + q * 1.5; F.scale = 1.9 - q * 0.5;
    if (q > 0.55 && at(before) <= 0.55) wreckage(g, F);
    return;
  }
  if (c.chance(dt * 30)) fleck(g, F.wx, F.wy, 10, 20, F.rise * 0.8, -18, -18, 150, 0.4);
}
const gout = (g: Game, F: Feast): string => (g.crng.chance(0.5) ? FW : F.kind === 'military' ? '#8aff5a' : '#39b6ff');

function wreckage(g: Game, F: Feast): void {
  const c = g.crng, hull = F.kind === 'military' ? '#4a5638' : '#dfe8f0';
  splashCrown(g, F.wx, F.wy, 30, 140);
  plume(g, F.wx, F.wy, 20);
  sfx(g, 'barraSplash');
  for (let i = 0; i < 10; i++) {
    g.debris.push({ wx: F.wx + c.rnd(-14, 14), wy: F.wy + c.rnd(-14, 14), t: 0, col: c.chance(0.5) ? '#2a323c' : hull });
  }
}
export function stepDebris(g: Game, dt: number): void {
  for (let i = g.debris.length - 1; i >= 0; i--) {
    const d = g.debris[i]!;
    d.t += dt;
    d.wy += 3 * dt;
    if (d.t > DRIFT_TIME) g.debris.splice(i, 1);
  }
}
