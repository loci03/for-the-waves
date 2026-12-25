import { AG, CY, FW } from '../../core/palette';
import { clamp, fmt } from '../../core/math';
import { buzz, noise, pop, sfx, shake, shockwave, splashCrown } from '../fx';
import { afloat, landAhead } from '../land';
import { loseRings } from '../rings';
import { wipeout } from '../rider';
import { cleared, fromRider, whereIn } from './common';
import type { Game, SharkProwl } from '../types';

/* It does not wait for feeding time. Something long and dark goes by under your ski, and now and then it comes back up. */

/** Seconds it takes to pass under you, from the ring on the water to the jaws, and that they are out of it. */
export const UNDER_TIME = 2.5, RISE_TIME = 1.05, JAWS_TIME = 0.55;
/** How far into that they are at their widest: they are aimed at where you will be then, not a moment before. */
const BITE_AT = 0.18;
/** What a bite costs, as much as that of anything else in the bay. It is feeding time that kills. */
const RINGS = 5, NEAR_MISS = 1000;

/** Anything else that wants your eyes on it comes first. */
const busy = (g: Game): boolean => g.feast !== null || g.sac !== null || g.rider.wipeT > 0 || g.run.cycleT < 12;

export function planProwl(g: Game, dt: number): void {
  const K = g.shark, r = g.rng;
  K.prowlCd -= dt;
  if (K.prowlCd > 0) return;
  if (busy(g) || ahead(g, 200)) { K.prowlCd = 1.5; return; }
  K.prowlCd = r.rnd(28, 46);
  // the first level only shows you what is down there
  K.prowl = { phase: 'under', t: 0, side: r.sign(), strikes: g.run.laps > 0 && r.chance(0.65), wx: 0, wy: 0, resolved: false };
  place(g, K.prowl);
  noise(g, 0.9, 0.16, 90, 50);
}
const ahead = (g: Game, far: number): boolean => !!landAhead(g, g.rider.wx + Math.sin(g.rider.h) * far, g.rider.wy - Math.cos(g.rider.h) * far, 30);

/** From behind one shoulder, right under the ski, and out ahead on the other side. */
function place(g: Game, P: SharkProwl): void {
  const r = g.rider, p = clamp(P.t / UNDER_TIME, 0, 1), q = p * p * (3 - 2 * p), along = -210 + q * 440, off = P.side * (1 - 2 * q) * 62;
  const sin = Math.sin(r.h), cos = Math.cos(r.h);
  P.wx = r.wx + sin * along + cos * off;
  P.wy = r.wy - cos * along + sin * off;
}

export function stepProwl(g: Game, P: SharkProwl, dt: number): void {
  const K = g.shark, r = g.rider, was = P.t, at = (s: number): boolean => was < s && P.t >= s;
  P.t += dt;
  switch (P.phase) {
    case 'under':
      place(g, P);
      if (!afloat(g, P.wx, P.wy, 30)) { K.prowl = null; return; }
      if (at(UNDER_TIME * 0.42)) { buzz(g, [20, 50, 20]); sfx(g, 'growl'); shake(g, 1.5); }
      if (P.t < UNDER_TIME) return;
      if (!P.strikes || busy(g) || !rise(g, P)) K.prowl = null;
      return;
    case 'rise':
      if (P.t < RISE_TIME) return;
      P.phase = 'jaws'; P.t = 0;
      splashCrown(g, P.wx, P.wy, 30, 130);
      shockwave(g, P.wx, P.wy, 8, 64, 0.5, CY);
      shake(g, 4);
      noise(g, 0.32, 0.24, 380, 2200);
      return;
    case 'jaws':
      if (at(0.4)) { sfx(g, 'chomp'); shockwave(g, P.wx, P.wy, 12, 74, 0.45, FW); }
      if (P.t > 0.06 && P.t < 0.4 && !P.resolved && fromRider(g, P.wx, P.wy) < 17) bitten(g, P);
      if (P.t < JAWS_TIME) return;
      if (!P.resolved && fromRider(g, P.wx, P.wy) < 150) { g.run.score += NEAR_MISS; pop(g, 'DODGED IT! +' + fmt(NEAR_MISS), r.wx, r.wy, AG, 1); }
      K.prowl = null;
  }
}
/** It picks its spot at once, where the line or the lazy curve you are on would take you: all of the warning is time to cut away. */
function rise(g: Game, P: SharkProwl): boolean {
  const r = g.rider, { wx, wy } = whereIn(g, RISE_TIME + BITE_AT);
  if (r.air || !afloat(g, wx, wy, 45)) return false;
  P.phase = 'rise'; P.t = 0; P.wx = wx; P.wy = wy;
  sfx(g, 'lunge');
  buzz(g, 18);
  return true;
}
function bitten(g: Game, P: SharkProwl): void {
  const r = g.rider;
  if (r.hgt >= 15) { P.resolved = true; cleared(g, 'OVER THE JAWS!', 5000, 1.6, 0.35, 0.2); return; }
  if (r.invT > 0 || r.wipeT > 0) return;
  P.resolved = true;
  wipeout(g, 'IT GOT YOUR SKI!');
  loseRings(g, RINGS, r.wx, r.wy);
  buzz(g, [60, 60, 120]);
}
