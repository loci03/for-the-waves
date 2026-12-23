import { CY, FW, MG, YL } from '../core/palette';
import { bearingOf, decay60, fmt } from '../core/math';
import { banner, buzz, flash, part, plume, pop, sfx, shake, slowmo, splashCrown } from './fx';
import { addHeat } from './law';
import type { Game, Npc, Rider } from './types';

/* Wrecking someone is a reward, not a penalty: only on the turbo, in slow motion, and the victim is funny about it. */

const YELLS = ['MY RIDE!', 'NOT COOL!', 'HEY!!', 'AAARGH!', 'MY HAIR!', 'WHY!!', 'SEE YOU IN COURT!'];
const SPLUTTERS = ['...RUDE.', 'IM OK!', 'SO UNCOOL.', 'THAT WAS NEW!', 'IM TELLING!'];

/** Down on the water and in one piece: only then can anyone hit you, or you them. */
export const catchable = (r: Rider): boolean => r.wipeT <= 0 && r.invT <= 0 && r.hgt < 12;

export function shout(g: Game, vol: number, high: boolean): void {
  sfx(g, 'shout', vol, undefined, undefined, high);
}

/** Pays for a wreck. Each one within five seconds of the last is worth a step more, up to five times. */
export function payTakedown(g: Game, base: number): number {
  const run = g.run;
  run.tdChain++;
  run.tdChainT = 5;
  const pts = base * Math.min(5, run.tdChain);
  run.score += pts;
  return pts;
}
export const chainLabel = (g: Game, pts: number): string =>
  (g.run.tdChain > 1 ? 'X' + g.run.tdChain + '  ' : '') + '+' + fmt(pts);

/** How big a mess a wreck makes. `paint` is the share of the chips in the ski's own colour, `chunky` the share of big ones. */
export interface Wreckage {
  crown: number; pow: number; plume: number;
  chips: number; spread: number; push: number; z: number; rise: number; life: number;
  col: string; paint: number; chunky: number;
}
const SKI: Wreckage = {
  crown: 26, pow: 150, plume: 20, chips: 18, spread: 10, push: 90, z: 16, rise: 70, life: 0.8,
  col: '#b48ae8', paint: 0.35, chunky: 0.5,
};
export function wreckage(g: Game, wx: number, wy: number, w: Wreckage): void {
  const c = g.crng;
  splashCrown(g, wx, wy, w.crown, w.pow);
  plume(g, wx, wy, w.plume);
  for (let i = 0; i < w.chips; i++) {
    part(g, wx + c.rnd(-w.spread, w.spread), wy + c.rnd(-w.spread, w.spread), c.rnd(-w.push, w.push), c.rnd(-w.push, w.push),
      c.rnd(w.z), c.rnd(20, w.rise), 170, c.rnd(0.4, w.life), c.chance(w.paint) ? w.col : FW, c.chance(w.chunky) ? 2 : 1);
  }
}

/** You hit a rival on the turbo. */
export function takedown(g: Game, n: Npc): void {
  const r = g.rider, c = g.crng;
  const a = bearingOf(n.wx - r.wx, n.wy - r.wy), la = a + c.rnd(-0.7, 0.7);
  n.td = {
    t: 0, dur: 2.4, vx: Math.sin(a) * g.rng.rnd(150, 210), vy: -Math.cos(a) * g.rng.rnd(150, 210),
    spin: g.rng.rnd(9, 15) * g.rng.sign(), hgt: 0, vh: c.rnd(120, 165), surfaced: false,
    lid: {
      x: n.wx, y: n.wy, vx: Math.sin(la) * c.rnd(90, 150), vy: -Math.cos(la) * c.rnd(90, 150),
      z: 6, vz: 120, spin: c.rnd(-14, 14), t: 0,
    },
  };
  const pts = payTakedown(g, 1500);
  r.boostT = Math.max(r.boostT, 0.45); // you keep your momentum through it
  slowmo(g, 0.75);
  shake(g, 7);
  flash(g, 0.26);
  banner(g, 'TAKEDOWN!', YL, 1.5, chainLabel(g, pts));
  pop(g, c.pick(YELLS), n.wx, n.wy, MG, 2);
  wreckage(g, (n.wx + r.wx) / 2, (n.wy + r.wy) / 2, SKI);
  sfx(g, 'bump');
  shout(g, 0.14, true);
  buzz(g, [40, 50, 90]);
  addHeat(g, n.wx, n.wy);
  addHeat(g, n.wx, n.wy);
}

/** Cartwheels a wrecked rival across the water until he comes up and rides off. */
export function stepTakedown(g: Game, n: Npc, dt: number): void {
  const td = n.td!, c = g.crng;
  td.t += dt;
  n.wx += td.vx * dt; n.wy += td.vy * dt;
  const drag = decay60(0.965, dt);
  td.vx *= drag; td.vy *= drag;
  td.hgt += td.vh * dt;
  td.vh -= 260 * dt;
  if (td.hgt < 0) { td.hgt = 0; td.vh *= -0.34; }
  n.h += td.spin * dt;
  td.spin *= decay60(0.985, dt);
  stepHelmet(n, dt);
  if (c.chance(dt * 40)) {
    part(g, n.wx + c.rnd(-6, 6), n.wy + c.rnd(-6, 6), c.rnd(-30, 30), c.rnd(-30, 30), td.hgt, c.rnd(10, 40), 150, 0.4, FW, 1);
  }
  if (!td.surfaced && td.t > td.dur * 0.72) {
    td.surfaced = true;
    if (Math.hypot(n.wx - g.rider.wx, n.wy - g.rider.wy) < 620) {
      pop(g, c.pick(SPLUTTERS), n.wx, n.wy, CY);
      shout(g, 0.09, false);
    }
  }
  if (td.t >= td.dur) { n.td = null; n.ret = 0; n.spd = g.rng.rnd(90, 130); }
}
function stepHelmet(n: Npc, dt: number): void {
  const lid = n.td!.lid;
  if (!lid) return;
  lid.t += dt;
  lid.x += lid.vx * dt; lid.y += lid.vy * dt;
  const drag = decay60(0.97, dt);
  lid.vx *= drag; lid.vy *= drag;
  lid.z = Math.max(0, lid.z + lid.vz * dt);
  lid.vz -= 300 * dt;
  if (lid.z <= 0 && lid.t > 1.6) n.td!.lid = null;
}
