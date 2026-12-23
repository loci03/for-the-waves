import { AG, CY, FW, MG, OR, YL } from '../core/palette';
import { hypot2 } from '../core/math';
import { banner, buzz, flash, later, noise, part, plume, pop, sfx, shake, shockwave, slowmo, splashCrown } from './fx';
import { befriend } from './companion';
import { landAhead } from './land';
import { addHeat, startPursuit } from './law';
import { sendPinkToSlime } from './pink';
import { endRun } from './progress';
import { loseRings } from './rings';
import { shout } from './takedown';
import type { Crate, Game, LootReveal, Mine } from './types';

const PINK = '#ff4fa3', SLIME = '#5ad17a', BLUE = '#39b6ff', RED = '#ff2436';
/** From level 8 the pink rider's boxes are live mines. */
const MINE_LAPS = 7;
/** Sized so that cruising away just fails and the turbo clears it with room to spare. */
const MINE_FUSE = 1, MINE_R = 170;
const TURBO_TIME = 10, MK3_TIME = 22;
/** How many of the pink rider's boxes can be afloat. */
const MAX_FAKES = 16;
const SLY = ['TEEHEE', 'OOPS!', 'HAVE FUN!', 'XOXO'];

/** The ski's paint jobs, by `rider.paint`. */
export const PAINT_NAMES = ['INFERNO', 'VENOM', 'MIDNIGHT', 'SUNBURST'] as const;

type Prize = Pick<LootReveal, 'kind' | 'name' | 'sub' | 'col'>;
const PRIZES: readonly Prize[] = [
  { kind: 'turbo', name: 'TURBO OVERDRIVE', sub: 'UNLIMITED BOOST - 10S', col: OR },
  { kind: 'paint', name: 'CUSTOM PAINT', sub: '', col: MG },
  { kind: 'engine', name: 'RACE ENGINE', sub: 'MORE SPEED, MEANER NOTE', col: CY },
  { kind: 'comp', name: 'DOLPHIN FRIEND', sub: 'IT GUARDS YOU - 2 MIN', col: AG },
];

export function stepCrates(g: Game, dt: number): void {
  const r = g.rider, crates = g.bay.crates;
  for (let i = crates.length - 1; i >= 0; i--) {
    const c = crates[i]!;
    // the fuse burns wherever you are: running from it does not stop the clock
    if (c.mine) burn(g, c, c.mine, dt);
    else if (r.wipeT <= 0 && hypot2(c.wx - r.wx, c.wy - r.wy) < 18 * 18) { if (c.fake) openFake(g, c); else openCrate(g, c); }
    if (c.taken) crates.splice(i, 1);
  }
  // rare, and only one at a time. Her fakes do not count
  g.crateCd -= dt;
  if (g.crateCd <= 0 && crates.every((c) => c.fake)) { g.crateCd = g.rng.rnd(42, 74); spawnCrate(g); }
}

function spawnCrate(g: Game): void {
  const { wx, wy, h } = g.rider, fx = Math.sin(h), fy = -Math.cos(h);
  const along = g.rng.rnd(320, 520), across = g.rng.rnd(-160, 160);
  putCrate(g, wx + fx * along - fy * across, wy + fy * along + fx * across, false);
}
/** False if there is an island in the way. */
function putCrate(g: Game, wx: number, wy: number, fake: boolean): boolean {
  if (landAhead(g, wx, wy, 90)) return false;
  // her oldest traps sink, or a long run would fill the bay with them
  const traps = g.bay.crates.filter((c) => c.fake && !c.taken);
  if (fake && traps.length >= MAX_FAKES) traps[0]!.taken = true;
  g.bay.crates.push({ k: 'crate', wx, wy, taken: false, fake, mine: null });
  return true;
}
/** The pink rider leaves a booby-trapped crate at a spot. */
export function plantFake(g: Game, wx: number, wy: number): void {
  const p = g.pink, near = hypot2(wx - g.rider.wx, wy - g.rider.wy) < 460 * 460;
  if (putCrate(g, wx, wy, true) && p && near) pop(g, g.crng.pick(SLY), p.wx, p.wy, '#ff9ed2', 1);
}

/* ---------- the real ones ---------- */

function openCrate(g: Game, crate: Crate): void {
  const r = g.rider, c = g.crng, { wx, wy } = crate;
  crate.taken = true;
  const full = { turbo: r.turbo > 3, paint: r.paint >= PAINT_NAMES.length - 1, engine: false, comp: g.comp !== null };
  const prize = g.rng.pick(PRIZES.filter((p) => !full[p.kind]));
  g.run.score += 1000;
  g.loot = { t: 0, dur: 2.1, wx, wy, ...prize, ...award(g, prize) };
  slowmo(g, 0.5);
  flash(g, 0.25, prize.col);
  shake(g, 3);
  sfx(g, 'crate');
  later(g, 0.26, (gg) => sfx(gg, 'reward'));
  for (let i = 0; i < 40; i++) {
    const a = c.angle();
    part(g, wx, wy, Math.cos(a) * c.rnd(50, 170), Math.sin(a) * c.rnd(50, 170), c.rnd(0, 14), c.rnd(40, 130), 210,
      c.rnd(0.4, 0.9), c.chance(0.5) ? prize.col : FW, c.chance(0.5) ? 2 : 1);
  }
  shockwave(g, wx, wy, 6, 60, 0.7, prize.col);
  plume(g, wx, wy, 16);
}

/** Hands it over. Returns whatever the big reveal should say differently. */
function award(g: Game, prize: Prize): Partial<Prize> {
  const r = g.rider;
  switch (prize.kind) {
    case 'turbo':
      r.turbo = TURBO_TIME; r.boostCd = 0; r.boostT = Math.max(r.boostT, 1.5);
      return {};
    case 'paint':
      r.paint = Math.min(r.paint + g.rng.int(1, 2), PAINT_NAMES.length - 1);
      shakeOffCops(g);
      return { sub: PAINT_NAMES[r.paint]! };
    case 'engine':
      // MK2 is yours to keep. After that you can only borrow
      if (r.engine >= 1) { r.mk3 = MK3_TIME; return { name: 'MK3 TURBO', sub: 'BORROWED - 22 SECONDS', col: OR }; }
      r.engine = 1;
      return { sub: 'MK2 - 8% FASTER' };
    case 'comp':
      befriend(g);
      return {};
  }
}
/** Nobody can pick you out in fresh colours. */
function shakeOffCops(g: Game): void {
  g.run.heat = 0;
  if (!g.cops.length) return;
  for (const c of g.cops) { c.st = 'leave'; c.leaveT = 5; }
  later(g, 0.9, (gg) => banner(gg, 'THEY LOST YOU', AG, 1.8, 'NEW COLOURS'));
}

/* ---------- hers ---------- */

function openFake(g: Game, crate: Crate): void {
  const r = g.rider, c = g.crng, { wx, wy } = crate;
  if (g.run.laps >= MINE_LAPS) {
    crate.mine = { t: 0, fuse: MINE_FUSE, r: MINE_R };
    banner(g, 'MINE!', RED, 1.3, 'GET OUT - USE THE TURBO');
    pop(g, 'MINE!', wx, wy, MG, 2);
    sfx(g, 'warn');
    buzz(g, [60, 40, 60]);
    shake(g, 3);
    return;
  }
  crate.taken = true;
  loseRings(g, 14, r.wx, r.wy);
  g.rng.pick(NASTIES)(g, crate);
  pop(g, 'TEEHEE!', wx, wy, PINK, 2);
  flash(g, 0.22, PINK);
  shake(g, 3);
  slowmo(g, 0.25);
  for (let i = 0; i < 16; i++) {
    part(g, wx + c.rnd(-8, 8), wy + c.rnd(-8, 8), c.rnd(-60, 60), c.rnd(-60, 60), c.rnd(0, 10), c.rnd(20, 60), 150,
      c.rnd(0.4, 0.9), PINK, 2);
  }
  for (let i = 0; i < 5; i++) {
    g.hearts.push({ wx, wy, t: 0, dur: 1.6, vx: c.rnd(-50, 50), vy: c.rnd(-50, 50), big: false, ph: c.rnd(6) });
  }
  shout(g, 0.12, true);
  addHeat(g, wx, wy);
}
/** On top of the fourteen rings, every fake has one of these in it. */
const NASTIES: readonly ((g: Game, crate: Crate) => void)[] = [
  (g, { wx, wy }) => {
    g.rider.drowsy = 8;
    banner(g, 'SLIME BOX!', SLIME, 2.2, 'DIZZY - 8 SECONDS');
    pop(g, 'BLOOP!', wx, wy, SLIME, 2);
  },
  (g, { wx, wy }) => {
    loseRings(g, 100, g.rider.wx, g.rider.wy);
    banner(g, 'ULTIMATE BREAKUP', MG, 2.6, '-100 RINGS');
    pop(g, 'WE ARE DONE!', wx, wy, MG, 2);
    shake(g, 6);
  },
  (g, { wx, wy }) => {
    banner(g, 'SHE CALLED THE COPS', BLUE, 2.4, 'THAT IS JUST PETTY');
    pop(g, 'HELLO OFFICER?', wx, wy, BLUE, 2);
    if (!g.cops.length) startPursuit(g);
  },
  (g) => {
    banner(g, 'SHE IS COMING OVER', PINK, 2.2, 'DO NOT LET HER CATCH YOU');
    sendPinkToSlime(g);
  },
];

function burn(g: Game, crate: Crate, m: Mine, dt: number): void {
  const r = g.rider, c = g.crng, { wx, wy } = crate;
  m.t += dt;
  if (c.chance(dt * 30)) {
    part(g, wx + c.rnd(-6, 6), wy + c.rnd(-6, 6), c.rnd(-14, 14), c.rnd(-14, 14), 0, 24, 90, 0.4, c.chance(0.5) ? OR : YL, 1);
  }
  if (m.t < m.fuse) return;
  crate.taken = true;
  crate.mine = null;
  shockwave(g, wx, wy, 6, m.r, 0.6, OR);
  plume(g, wx, wy, 26);
  splashCrown(g, wx, wy, 30, 170);
  shake(g, 9);
  flash(g, 0.34, OR);
  for (let i = 0; i < 30; i++) {
    part(g, wx + c.rnd(-12, 12), wy + c.rnd(-12, 12), c.rnd(-140, 140), c.rnd(-140, 140), c.rnd(0, 20), c.rnd(20, 90), 170,
      c.rnd(0.4, 0.9), c.chance(0.5) ? OR : YL, 2);
  }
  sfx(g, 'snap');
  noise(g, 0.6, 0.35, 900, 90);
  buzz(g, [90, 60, 120]);
  const d = Math.hypot(r.wx - wx, r.wy - wy);
  if (d < m.r && r.wipeT <= 0 && r.invT <= 0) endRun(g, 'BLOWN UP');
  else if (d < m.r * 1.6) {
    pop(g, 'CLOSE ONE! +600', r.wx, r.wy, YL, 1);
    g.run.score += 600;
  }
}
