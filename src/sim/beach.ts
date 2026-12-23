import { AG, OR } from '../core/palette';
import { follow, hypot2 } from '../core/math';
import { pop } from './fx';
import { coastR } from './land';
import { addHeat } from './law';
import { BEACH_LOOKS } from './bay';
import { shout } from './takedown';
import type { BeachKind, BeachPerson, Game, Isle, Pt } from './types';

const KINDS: readonly BeachKind[] = ['sun', 'drink', 'walk', 'wade'];
/** Only people this close to you need thinking about; the title keeps a smaller circle. */
const AWAKE = 900, AWAKE_TITLE = 700;
/** How far inland a scare sends them, as a share of the way to the water. */
const REFUGE = 0.45;

/** The spot in compass direction `a`, at share `rad` of the way from the island's middle to its waterline. */
export function onCoast(isl: Isle, a: number, rad: number): Pt {
  const dx = Math.sin(a), dy = -Math.cos(a), d = coastR(isl, dx, dy) * rad;
  return { wx: isl.wx + dx * d, wy: isl.wy + dy * d };
}
const settle = (p: BeachPerson): void => { Object.assign(p, onCoast(p.isl, p.a, p.rad)); };

/** Sunbathers, drinkers, strollers and waders, on every island big enough for a beach. */
export function seedBeach(g: Game): void {
  const r = g.rng;
  g.beach = [];
  for (const isl of g.bay.isles) {
    if (isl.r < 45) continue;
    const n = isl.home ? 7 : isl.r > 70 ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const a = r.angle();
      const kind = isl.home ? KINDS[i % KINDS.length]! : r.pick(KINDS);
      const rad = kind === 'wade' ? 1.07 : r.rnd(0.72, 0.9);
      g.beach.push({
        isl, kind, a, rad, ...onCoast(isl, a, rad), dir: r.sign(),
        t: r.rnd(6), scare: 0, hide: 0, look: g.crng.int(0, BEACH_LOOKS - 1),
      });
    }
  }
}

export function stepBeach(g: Game, dt: number): void {
  const { wx, wy } = g.rider, awake = g.mode === 'title' ? AWAKE_TITLE : AWAKE;
  for (const p of g.beach) {
    if (p.hide > 0 || p.scare > 0 || hypot2(p.wx - wx, p.wy - wy) < awake * awake) stepPerson(g, p, dt);
  }
}
function stepPerson(g: Game, p: BeachPerson, dt: number): void {
  p.t += dt;
  if (p.hide > 0) {
    p.hide -= dt;
    if (p.hide <= 0) { p.rad = 0.55; settle(p); pop(g, 'PHEW!', p.wx, p.wy, AG, 1); }
  } else if (p.scare > 0) {
    p.scare -= dt;
    p.rad = follow(p.rad, REFUGE, 2.2, dt);
    settle(p);
  } else if (p.kind === 'walk') {
    p.a += p.dir * 0.12 * dt;
    settle(p);
  } else if (p.kind === 'wade') {
    p.rad = 1.07 + Math.sin(p.t * 0.7) * 0.05;
    settle(p);
  }
}

/** People near (wx, wy) bolt up the sand. `hard` scares last longer and are nobody's fault. */
export function scareBeach(g: Game, wx: number, wy: number, radius: number, hard: boolean): void {
  for (const p of g.beach) {
    if (p.hide > 0 || hypot2(p.wx - wx, p.wy - wy) >= radius * radius) continue;
    if (p.scare <= 0 && g.rng.chance(0.5)) {
      shout(g, 0.09, true);
      pop(g, 'AAH!', p.wx, p.wy, OR, 1);
      if (!hard) addHeat(g, p.wx, p.wy);
    }
    p.scare = Math.max(p.scare, hard ? 4 : 2.4);
  }
}
