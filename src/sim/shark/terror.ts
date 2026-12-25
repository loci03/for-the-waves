import { bearingOf } from '../../core/math';
import { OR } from '../../core/palette';
import { pop, sfx } from '../fx';
import { scareBeach } from '../wild';
import { fromRider, turnAway } from './common';
import type { Game, Pt } from '../types';

/** How far a voice carries. */
const EARSHOT = 520;

/** Wherever a fin shows, everyone near it who can move does. */
export function spreadTerror(g: Game, dt: number): void {
  const K = g.shark;
  if (K.st === 'deep' && !K.rampage && !K.cameo && !K.amb && !K.prowl) return;
  const { wx, wy }: Pt = K.rampage ?? K.prowl ?? (K.cameo ? { wx: K.cwx, wy: K.cwy } : K.amb ?? K);
  const near = (o: Pt, d: number): boolean => Math.hypot(o.wx - wx, o.wy - wy) < d;
  const yell = (words: readonly string[], x: number, y: number, rate: number): void => {
    if (!g.crng.chance(dt * rate) || fromRider(g, x, y) >= EARSHOT) return;
    pop(g, g.crng.pick(words), x, y, OR);
    sfx(g, 'shout', 0.1, undefined, undefined, true);
  };

  scareBeach(g, wx, wy, 210, true);
  for (const n of g.npcs) {
    // the one in its mouth has other lines
    if (!near(n, 240) || (K.rampage?.tgt === n && K.rampage.phase === 'breach')) continue;
    n.fleeT = 0.7; n.fleeX = wx; n.fleeY = wy;
    yell(['SHARK!', 'GO GO GO!', 'GET OUT!'], n.wx, n.wy, 1.2);
  }
  for (const a of g.gators) if (a.st !== 'bask' && near(a, 170)) { a.st = 'return'; a.cd = 6; }
  // a tow boat runs for it, to get its skier out of the water
  for (const b of g.bay.skiboats) {
    if (b.down > 0 || !near(b, 250)) continue;
    turnAway(g, b, wx, wy, 2.2, 110, dt);
    yell(['SHARK!', 'GET HIM IN!', 'GO GO GO!'], b.skx, b.sky, 0.9);
  }
  for (const u of g.gulls) {
    if (u.spook > 0 || !near(u, 210)) continue;
    u.spook = 1.8;
    u.dir = bearingOf(u.wx - wx, u.wy - wy);
    if (g.crng.chance(0.5)) sfx(g, 'gull');
  }
}
