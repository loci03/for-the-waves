import { describe, expect, it } from 'vitest';
import { BATHERS } from '../src/art/folk3d';
import { STILLS } from '../src/art/stills';
import { TAU } from '../src/core/math';
import { Px, type Live } from '../src/gfx/px';
import { FISH, GULLS } from '../src/scene/life/flocks';
import { nextFrame } from '../src/scene/album';
import { shootChopper, shootGunboat, shootPatrol, shootSail, shootSkier, shootSpeedboat, shootTowboat } from '../src/scene/fleet';
import { shootBarra, shootDolphin, shootGator, shootSunken } from '../src/scene/life/beasts';
import { shootLounger, shootStroller, shootSunbather, shootSwimmer, shootWader } from '../src/scene/life/folk';
import { startRun } from '../src/sim/game';
import type { Barra, BeachPerson, Cop, Gator, Swimmer } from '../src/sim/types';

const g = startRun({ seed: 11 }), bay = g.bay, r = g.rider, isl = bay.isles[0]!;
/** Is the whole picture inside its frame, with nothing cut off at an edge? */
const whole = ({ box: b, w, h }: Live): boolean => b.w > 5 && b.h > 5 && b.x > 1 && b.y > 1 && b.x + b.w < w - 1 && b.y + b.h < h - 1;
/** Takes a picture from every side, a little later each time, with you far away, close by and up in the air. */
function everySide(who: { wx: number; wy: number }, take: (view: number) => Live, name: string): void {
  for (const away of [600, 60, 20]) for (let i = 0; i < 24; i++) {
    nextFrame();
    g.t += 0.21;
    r.wx = who.wx + away; r.wy = who.wy + away / 2; r.air = away === 20; r.hgt = r.air ? 40 : 0;
    expect(whole(take((i / 24) * TAU)), `${name} from side ${i}, ${away} away`).toBe(true);
  }
}
const cop = (kind: Cop['kind'], more: Partial<Cop> = {}): Cop => ({
  wx: 0, wy: 0, h: 0, kind, spd: 150, top: 200, st: 'chase', t: 0, wireCd: 9, bombCd: 9, hailT: 0, wires: 0, giveUp: 0, leaveT: 0, searchT: 0,
  scanA: 0, rotor: 0, snarl: 0, snarlDir: 1, ...more,
});
const person = (kind: BeachPerson['kind'], look: number, scare = 0): BeachPerson =>
  ({ isl, kind, a: 1, rad: 0.8, wx: isl.wx, wy: isl.wy, t: 0, scare, hide: 0, look, dir: 1 });

describe('the cast made of cubes fits its pictures', () => {
  it('boats, and everybody aboard', () => {
    const boat = bay.boats[0]!, tow = bay.skiboats[0]!, sail = bay.sails[0]!;
    everySide(boat, (v) => shootSpeedboat(g, boat, v), 'speedboat');
    everySide(tow, (v) => shootTowboat(g, tow, v), 'tow boat');
    everySide(sail, (v) => shootSail(g, sail, v), 'sailboat');
    for (const state of [{ lean: 1, air: 0 }, { lean: -1, air: 13 }, { down: 3 }]) {
      const e = { ...tow, ...state };
      everySide(e, (v) => shootSkier(g, e, v), `skier ${JSON.stringify(state)}`);
    }
  });
  it('the law, whatever it is up to', () => {
    for (const more of [{}, { hailT: 5 }, { st: 'search' }, { st: 'leave' }, { snarl: 1 }] as Partial<Cop>[]) {
      const p = cop('police', more), m = cop('military', more), h = cop('heli', more), name = JSON.stringify(more);
      everySide(p, (v) => shootPatrol(g, p, v), `patrol ${name}`);
      everySide(m, (v) => shootGunboat(g, m, v), `gunboat ${name}`);
      everySide(h, (v) => shootChopper(g, h, v), `helicopter ${name}`);
    }
  });
  it('everybody on the beach and in the sea', () => {
    for (let look = 0; look < BATHERS.length; look += 3) for (const scare of [0, 2]) {
      const all = { walk: shootStroller, sun: scare ? shootStroller : shootSunbather, drink: scare ? shootStroller : shootLounger, wade: shootWader };
      for (const kind of ['walk', 'sun', 'drink', 'wade'] as const) {
        const who = person(kind, look, scare);
        everySide(who, (v) => all[kind](g, who, v), `${kind} ${look} ${scare}`);
      }
      const s: Swimmer = { ...bay.swimmers[0]!, look, panic: scare / 2 };
      for (const under of [false, true]) everySide(s, (v) => shootSwimmer(g, s, v, under), `swimmer ${look}`);
    }
  });
  it('the animals', () => {
    const at = { wx: 0, wy: 0, h: 0, hx: 0, hy: 0, t: 0, cd: 0 };
    for (const st of ['bask', 'stalk', 'chase'] as const) {
      const a: Gator = { ...at, isl, st, leash: 9, lunge: 0, burst: 0, prey: null };
      everySide(a, (v) => shootGator(g, a, v, st === 'bask'), `gator ${st}`);
      everySide(a, (v) => shootSunken(g, a, v), `gator ${st} below`);
    }
    for (const st of ['patrol', 'wind', 'leap'] as const) {
      const b: Barra = { ...at, st, ph: 1, wind: 0, lx: -30, ly: 0, tx: 30, ty: 10, arc: 10, hit: false };
      everySide(b, (v) => shootBarra(g, b, v), `barracuda ${st}`);
    }
    for (const q of [0.05, 0.5, 0.95]) for (const size of [0.95, 1.2, 1.35]) {
      const who = { wx: 0, wy: 0 };
      everySide(who, (v) => shootDolphin(who, g.t, q, v, size, 0.95), `dolphin ${q} ${size}`);
    }
  });
});

describe('small things and stills', () => {
  it('takes each picture once, and gulls really flap', () => {
    expect(GULLS.page(0.03, 0)).toBe(GULLS.page(5.03, TAU));
    const wings = [0, 0.2, 0.5].map((at) => GULLS.page(at, 0));
    expect(new Set(wings.map((px) => px.d.join())).size).toBe(3);
    expect(FISH.page(0, 0).w).toBeLessThan(12);
  });
  it('has one of everything that ends up in the jaws of something', () => {
    const { rivals, swimmers, ...one } = STILLS;
    for (const take of [...Object.values(one), ...rivals, ...swimmers]) {
      const px = take();
      expect(px).toBeInstanceOf(Px);
      expect(Math.min(px.w, px.h)).toBeGreaterThan(5);
      expect(take()).toBe(px);
    }
  });
});
