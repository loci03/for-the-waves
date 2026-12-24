import { Cubes } from '../gfx/voxel';
import { Carver, type Model } from './carve';

/* Everything with an engine or a sail, as solids. One cube is one game pixel, bow to -y, and the sea is at z = 0. */

/** A deck level and how far it reaches to either side, bow to stern. */
interface Lines { from: number; to: number; beam: number; /** Deck height amidships and at the bow. */ deck: number; bow: number; /** Share of the length that tapers. */ taper: number }
const halfAt = (l: Lines, y: number): number => {
  const t = (y - l.from) / (l.to - l.from);
  return t < 0 || t > 1 ? 0 : t < l.taper ? l.beam * Math.pow(t / l.taper, 0.6) : l.beam * (1 - Math.max(0, t - 0.85) * 0.5);
};
const deckOf = (l: Lines, y: number): number => l.deck + Math.round((l.bow - l.deck) * Math.max(0, 1 - (y - l.from) / ((l.to - l.from) * 0.45)) ** 1.5);
/** Planing hull: narrower at the water than at the deck. `skin` names the ink of each spot from its height and place. */
function hull(c: Carver, l: Lines, skin: (z: number, top: number, edge: boolean, y: number, x: number) => string): void {
  for (let y = l.from; y <= l.to; y++) {
    const half = halfAt(l, y), top = deckOf(l, y);
    if (half < 0.6) continue;
    for (let z = 0; z <= top; z++) {
      const w = Math.round(half * (0.78 + (0.22 * z) / top));
      for (let x = 0; x <= w; x++) c.pair(x, y, z, skin(z, top, x === w, y, x));
    }
  }
}

/* ---------- pleasure boats ---------- */

/** White with a blue stripe, a cockpit for two and the yellow stern ramp you jump off. */
export const SPEEDBOAT: Model = ((): Model => {
  const c = new Carver({
    W: '#f4f8fb', w: '#cdd9e4', B: '#2f9fea', b: '#1d5f9c', K: '#16202c', T: '#a8754a', t: '#8a5c38', G: '#8fd8f2', g: '#d8f4ff', S: '#f7f9fb',
    s: '#2f6fd0', Y: '#ffd84a', y: '#e2a51a', M: '#ff4f7a', E: '#5c6b7c', e: '#39475a',
  });
  const l: Lines = { from: -43, to: 41, beam: 14, deck: 8, bow: 12, taper: 0.4 };
  hull(c, l, (z, top, edge, y, x) => (z < 2 ? 'K' : z === top ? (edge ? 'w' : Math.abs(x) <= 1 && y < -14 ? 'B' : 'W') : z >= top - 3 && z < top - 1 ? 'B' : z < 4 ? 'b' : 'W'));
  // foredeck: a hatch, a cleat and two chevrons in the paint
  c.block(-3, -27, 11, 3, -21, 11, 'E'); c.block(-2, -26, 11, 2, -22, 11, 'G');
  for (let i = 0; i < 9; i++) c.pair(i, -17 - i + 4, deckOf(l, -13 - i), 'B');
  c.block(0, -40, 13, 0, -38, 13, 'E');
  // the cockpit with its teak floor
  c.cut(-10, -8, 4, 10, 20, 14);
  for (let y = -8; y <= 20; y++) for (let x = 0; x <= 10; x++) c.pair(x, y, 3, x % 3 === 2 ? 't' : 'T');
  // windscreen, raked and wrapped round
  for (let x = 0; x <= 10; x++) for (let z = 0; z < 5; z++) c.pair(x, -9 + Math.round(z * 0.6) + (x > 7 ? (x - 7) * 2 : 0), 9 + z, z === 4 ? 'w' : (x + z) % 5 === 0 ? 'g' : 'G');
  c.block(-9, -7, 4, 9, -5, 8, 'e'); c.block(-7, -6, 9, -3, -6, 9, 'G');
  // seats either side, and the bench
  for (const x of [-5, 5]) { c.block(x - 3, 2, 4, x + 3, 7, 6, 'S'); c.block(x - 3, 7, 7, x + 3, 8, 11, 's'); }
  c.block(-9, 15, 4, 9, 20, 6, 'S'); c.block(-9, 19, 7, 9, 20, 10, 's');
  // engine hatch with its vents
  c.block(-8, 22, 9, 8, 26, 9, 'w'); for (let x = -6; x <= 6; x += 3) c.block(x, 23, 9, x, 25, 9, 'e');
  // the ramp: down to the water, rungs across it, arrows up the middle
  for (let y = 27; y <= 45; y++) {
    const z = Math.round(9 - ((y - 27) / 18) * 8);
    c.cut(-14, y, z + 1, 14, y, 14);
    for (let x = 0; x <= 13; x++) {
      const arrow = Math.abs(((y + x) % 7) - 3) < 1 && x < 6;
      c.pair(x, y, z, x === 13 ? 'w' : arrow ? 'M' : (y - 27) % 4 === 0 ? 'y' : 'Y');
      if (z > 0) c.pair(x, y, z - 1, 'y');
    }
  }
  return c.done();
})();
/** Seats in the speedboat, by the top of the cushion. */
export const SPEEDBOAT_SEATS = [[-5, 5, 7], [5, 5, 7]] as const;

/** Cream and orange, with a tow tower over the cockpit that shows from afar. */
export const TOWBOAT: Model = ((): Model => {
  const c = new Carver({
    W: '#f3ead0', w: '#d6c79c', O: '#ff6a2a', o: '#b8420f', K: '#16202c', T: '#6d7a5e', t: '#56634a', G: '#8fd8f2', g: '#d8f4ff', S: '#fbf6e6',
    s: '#e2541a', M: '#dfeaf2', m: '#8fa2b4', E: '#46545f', Y: '#ffd84a',
  });
  const l: Lines = { from: -40, to: 41, beam: 13.4, deck: 8, bow: 11, taper: 0.38 };
  hull(c, l, (z, top, edge, y, x) => (z < 2 ? 'K' : z === top ? (edge ? 'w' : x >= 4 && x <= 5 && y < -12 ? 'O' : 'W') : z === top - 1 || z === top - 3 ? 'O' : z < 4 ? 'o' : 'W'));
  c.block(-2, -26, 10, 2, -19, 10, 'E');
  c.cut(-9, -9, 4, 9, 18, 14);
  for (let y = -9; y <= 18; y++) for (let x = 0; x <= 9; x++) c.pair(x, y, 3, y % 4 ? 'T' : 't');
  for (let x = 0; x <= 9; x++) for (let z = 0; z < 5; z++) c.pair(x, -10 + Math.round(z * 0.6) + (x > 6 ? (x - 6) * 2 : 0), 9 + z, z === 4 ? 'w' : (x + z) % 5 === 0 ? 'g' : 'G');
  c.block(-8, -8, 4, 8, -6, 8, 'E');
  c.block(-7, 0, 4, -1, 5, 6, 'S'); c.block(-7, 5, 7, -1, 6, 11, 's');
  c.block(2, -1, 4, 8, 3, 6, 'S'); c.block(2, -2, 7, 8, -1, 11, 's');  // this one looks aft
  c.block(-8, 14, 4, 8, 18, 6, 'S');
  // the swim deck, with steps up from the water
  for (let y = 26; y <= 45; y++) {
    const z = Math.round(9 - ((y - 26) / 19) * 8);
    c.cut(-14, y, z + 1, 14, y, 14);
    for (let x = 0; x <= 12; x++) { c.pair(x, y, z, x === 12 ? 'O' : (y - 26) % 5 === 0 ? 'o' : Math.abs(((y + x) % 8) - 3) < 1 && x < 5 ? 'Y' : 'w'); if (z > 0) c.pair(x, y, z - 1, 'o'); }
  }
  // the tower: four legs leaning in, a bar across, racks with a board in them, and the pole
  for (let z = 9; z <= 24; z++) { const x = Math.round(13 - (z - 9) * 0.22); c.pair(x, 8 + Math.round((z - 9) * 0.25), z, 'M'); c.pair(x, 17 - Math.round((z - 9) * 0.3), z, 'm'); }
  c.block(-10, 11, 24, 10, 13, 25, 'M'); c.block(-10, 13, 24, 10, 13, 24, 'm');
  c.block(0, 12, 26, 0, 12, 30, 'O'); c.block(-1, 12, 28, 1, 12, 28, 'O');
  for (let y = 4; y <= 21; y++) { c.put(13, y, 19, 'Y'); c.put(13, y, 20, y % 5 ? 'Y' : 'O'); c.put(-13, y, 19, 'G'); c.put(-13, y, 20, y % 5 ? 'G' : 'O'); }
  return c.done();
})();
export const TOWBOAT_SEATS = [[-4, 3, 7], [5, 1, 7]] as const;
/** Where the rope is made fast. */
export const TOW_POLE = [0, 12, 29] as const;

/** How far the boom is let out. */
const OUT = 0.42;
/** Teak, fine at both ends, with a cabin, a mast and a boom out to starboard. */
export const SAILBOAT: Model = ((): Model => {
  const c = new Carver({
    N: '#7a4a28', n: '#54301a', D: '#c89a62', d: '#a87c48', K: '#1a130d', M: '#e9d3a2', m: '#b08f58', C: '#3c4d5e', B: '#2a6df0', G: '#8fd8f2',
    L: '#f4efe0',
  });
  for (let y = -46; y <= 44; y++) {
    const t = (y + 46) / 90, half = 9.6 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.9)), 0.62), top = 6 + Math.round(4 * Math.max(0, 1 - t * 2.4));
    if (half < 0.6) continue;
    for (let z = 0; z <= top; z++) {
      const w = Math.round(half * (0.72 + (0.28 * z) / top));
      for (let x = 0; x <= w; x++) c.pair(x, y, z, z < 1 ? 'K' : z === top ? (x === w ? 'L' : (x + 40) % 3 ? 'D' : 'd') : z === top - 1 ? 'L' : z > top - 4 ? 'N' : 'n');
    }
  }
  // the cabin with its portholes, the cockpit, and the tiller
  for (let y = -16; y <= 8; y++) for (let x = 0; x <= 5; x++) for (let z = 7; z <= 11; z++) c.pair(x, y, z, z === 11 ? (x > 3 ? 'm' : 'L') : x === 5 && y % 6 === 0 && z === 9 ? 'G' : 'N');
  c.block(-2, -8, 12, 2, -3, 12, 'C');
  c.cut(-6, 14, 5, 6, 33, 12); c.block(-6, 14, 4, 6, 33, 4, 'C'); c.blocks(4, 14, 5, 6, 33, 6, 'D');
  c.block(0, 30, 7, 0, 40, 7, 'M');
  for (let z = 7; z <= 58; z++) c.put(0, -12, z, z % 9 ? 'M' : 'm');
  for (let i = 0; i <= 42; i++) c.put(i * Math.sin(OUT), -11 + i * Math.cos(OUT), 14, 'm');
  c.block(1, -12, 57, 5, -12, 58, 'B');
  return c.done();
})();
/** The main sail on its boom, bellied out by the wind, and the jib that runs down to the bow. Painted with the light behind them. */
export const SAILS: Model = ((): Model => {
  const c = new Carver({ W: '#fffdf4', w: '#eee9da', s: '#c9cfd6', R: '#e84a2f', B: '#2a6df0', S: '#d9dde2' });
  for (let z = 15; z <= 56; z++) {
    const wide = 41 * (1 - (z - 15) / 43);
    for (let i = 0; i <= wide; i += 0.5) {
      const belly = Math.sin(Math.min(1, (i / 41) * 1.15 + 0.05) * Math.PI) * 6 * (1 - (z - 15) / 60);
      const x = i * Math.sin(OUT) + belly * Math.cos(OUT), y = -11 + i * Math.cos(OUT) - belly * Math.sin(OUT) * 0.4;
      const ink = i > wide - 1.4 ? 's' : z > 41 && z < 45 ? 'R' : z > 45 && z < 48 ? 'B' : (z - 15) % 9 === 0 ? 'S' : belly < 3 ? 'w' : 'W';
      for (let d = 0; d < 3; d++) c.put(x + d, y, z, ink);
    }
  }
  for (let z = 12; z <= 48; z++) {
    const q = (z - 12) / 36, fore = -43 + q * 30, wide = 25 * (1 - q);
    for (let i = 0; i <= wide; i += 0.5) {
      const x = Math.sin((i / 26) * Math.PI) * 6 * (1 - q * 0.5) + i * 0.12, ink = i < 1 ? 's' : z % 9 === 3 ? 'S' : i > wide * 0.75 ? 'w' : 'W';
      for (let d = 0; d < 3; d++) c.put(x + d, fore + i, z, ink);
    }
  }
  return c.done(false);
})();
export const SAILBOAT_SEATS = [[4, 25, 7]] as const;

/* ---------- the law ---------- */

/** Harbour patrol: white, blue bands, a wheelhouse and twin outboards. The lamps are not on it: see `beacon`. */
export const PATROL: Model = ((): Model => {
  const c = new Carver({
    W: '#f2f6fa', w: '#c4d2df', B: '#1c46b8', b: '#12307f', K: '#141a22', G: '#39b6ff', g: '#bfeaff', D: '#6e7f90', d: '#4b5968', R: '#ff3b4a', Y: '#ffd23a',
  });
  const l: Lines = { from: -24, to: 17, beam: 8.4, deck: 6, bow: 9, taper: 0.42 };
  hull(c, l, (z, top, edge, y) => (z < 1 ? 'K' : z === top ? (edge ? 'K' : y < -6 && (y + 60) % 11 < 3 ? 'B' : 'W') : z === top - 1 ? 'K' : y > -13 && y < -7 ? 'Y' : z > 1 ? 'B' : 'b'));
  // fenders round the bow
  for (let i = 0; i <= 8; i++) c.pair(i, -25 + Math.round(i * i * 0.13), deckOf(l, -24), 'K');
  c.cut(-6, 7, 5, 6, 15, 10); c.block(-6, 7, 4, 6, 15, 4, 'd');
  // the wheelhouse
  for (let y = -6; y <= 5; y++) for (let x = 0; x <= 5; x++) for (let z = 7; z <= 14; z++) {
    if (y < -6 + (z - 7) * 0.4) continue;
    const pane = z >= 10 && z <= 12, post = x === 5 ? y % 5 === 0 : false;
    c.pair(x, y, z, z === 14 ? (x > 4 ? 'w' : 'W') : pane && !post ? ((x + y + z) % 6 === 0 ? 'g' : 'G') : z === 9 ? 'B' : 'W');
  }
  // the arch that carries the lamps, and the radar in front of it
  for (let z = 10; z <= 17; z++) c.pair(6, 4, z, 'w');
  c.block(-6, 4, 17, 6, 5, 17, 'W'); c.block(-1, -3, 15, 1, -1, 16, 'D'); c.block(-3, -2, 17, 3, -2, 17, 'w');
  for (const x of [-4, 3]) { c.block(x, 15, 3, x + 1, 19, 8, 'K'); c.block(x, 16, 9, x + 1, 18, 9, 'R'); }
  c.block(6, 8, 7, 6, 14, 7, 'D'); c.block(-6, 8, 7, -6, 14, 7, 'D');
  return c.done();
})();
/** Where the lamps go. */
export const PATROL_LAMPS = [0, 4, 18] as const, GUNBOAT_LAMPS = [0, -1, 15] as const;
/** On his feet behind the wheelhouse, on this spot of the deck. */
export const PATROL_POST = [0, 10, 5] as const;

/** Olive drab with patches, a bridge, a mast with a dish on it, and racks of depth charges. The gun turns: see `turret`. */
export const GUNBOAT: Model = ((): Model => {
  const c = new Carver({
    G: '#5a6844', g: '#434f33', D: '#768558', d: '#343e28', K: '#141911', S: '#2a3220', C: '#5fb8c8', c: '#bfe8ea', M: '#8b9484', R: '#ff3b2a', W: '#dfe6cf', B: '#1c2228',
  });
  const l: Lines = { from: -29, to: 22, beam: 9.4, deck: 6, bow: 10, taper: 0.4 };
  const blotch = (x: number, y: number): number => Math.sin(x * 0.55 + y * 0.31) + Math.sin(y * 0.47 - x * 0.2);
  hull(c, l, (z, top, edge, y, x) => (z < 1 ? 'K' : z === top ? (edge ? 'd' : blotch(x, y) > 0.7 ? 'D' : blotch(x, y) < -0.8 ? 'S' : 'G') : z === top - 1 ? 'S' : blotch(z * 2, y) > 0.6 ? 'g' : 'G'));
  // her number on the bow
  for (const [y, z] of [[-14, 5], [-14, 4], [-14, 3], [-11, 5], [-11, 3], [-10, 4], [-12, 4]] as const) c.pair(9, y, z, 'W');
  c.block(-4, -15, 7, 4, -8, 8, 'g');
  for (let y = -4; y <= 7; y++) for (let x = 0; x <= 5; x++) for (let z = 7; z <= 14; z++) {
    if (y < -4 + (z - 7) * 0.35) continue;
    c.pair(x, y, z, z === 14 ? (x > 4 ? 'd' : 'D') : z === 11 || z === 12 ? (y % 4 === 0 && x === 5 ? 'g' : (x + y) % 5 ? 'C' : 'c') : 'G');
  }
  c.block(0, 3, 15, 0, 3, 22, 'M'); c.block(-3, 3, 19, 3, 3, 19, 'M');
  // depth charges in their racks
  for (const x of [-5, 5]) for (const y of [11, 15, 19]) { c.block(x - 1, y, 7, x + 1, y + 2, 9, 'B'); c.block(x - 1, y + 1, 7, x + 1, y + 1, 9, 'R'); }
  return c.done();
})();
/** The lookout stands behind the bridge. */
export const GUNBOAT_POST = [0, 12, 7] as const;
/** The middle of the turret and of the dish. */
export const GUN_AT = [0, -12, 9] as const, DISH_AT = [0, 3, 23] as const;

const gun = new Cubes();
export const GUN_BOX = GUNBOAT.box;
const GUNINK = { G: 0, g: 1, D: 2, d: 3, K: 4, S: 5, M: 10, R: 11 } as const;
/** Twin barrels on a round shield, pointing `yaw` from the bow. `kick` 0 to 1 is the recoil. */
export function turret(yaw: number, kick: number): Cubes {
  gun.clear();
  const s = Math.sin(yaw), c = Math.cos(yaw);
  for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) for (let z = 0; z < 5; z++) {
    if (x * x + y * y > (z > 2 ? 9 : 17)) continue;
    gun.add(x, y, z, z === 4 ? GUNINK.D : z === 0 ? GUNINK.S : GUNINK.g);
  }
  for (const side of [-1.5, 1.5]) for (let i = 2; i <= 13; i += 0.8) {
    const r = i - kick * 3;
    gun.add(side * c + r * s, side * s - r * c, 3, i > 11.5 ? GUNINK.K : GUNINK.M);
  }
  return gun;
}
export function dish(yaw: number): Cubes {
  gun.clear();
  for (let i = -4; i <= 4; i++) gun.add(i * Math.cos(yaw), i * Math.sin(yaw), Math.abs(i) > 2 ? 1 : 0, Math.abs(i) === 4 ? GUNINK.R : GUNINK.M);
  return gun;
}

const lamps = new Cubes();
/** Red, blue, amber and white: lit, and then dark. */
export const LAMP_BOX = Uint32Array.from(['#ff3048', '#3fb8ff', '#ffd23a', '#ffffff', '#6a1420', '#143a66', '#6a5512', '#8a9aa8'], (c) => {
  const n = parseInt(c.slice(1), 16);
  return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
});
/** The light bar, `half` to either side, with one lamp on: 0 red, 1 blue, 2 amber. */
export function beacon(half: number, left: number, right: number, on: 0 | 1 | 2): Cubes {
  lamps.clear();
  for (let x = -half; x <= half; x++) for (let y = 0; y <= 1; y++) for (let z = 0; z <= 2; z++) {
    if (Math.abs(x) < 1) { lamps.add(x, y, z, 7); continue; }
    lamps.add(x, y, z, x < 0 ? left + (on === 1 ? 4 : 0) : right + (on === 0 ? 4 : 0));
  }
  return lamps;
}

/** Attack helicopter: glass nose, engine housing, stub wings with pods, skids and a tail. It is drawn from its middle. */
export const CHOPPER: Model = ((): Model => {
  const c = new Carver({
    G: '#5a6844', g: '#434f33', D: '#7a895c', d: '#2f3825', K: '#141911', C: '#2f7f98', c: '#a8e6f0', M: '#7d8678', R: '#ff3b2a', W: '#dfe6cf', O: '#ff9a2a',
  });
  for (let y = -13; y <= 9; y++) {
    const t = (y + 13) / 22, r = 5 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.1)), 0.6);
    for (let x = 0; x <= 5; x++) for (let z = -5; z <= 5; z++) {
      if (Math.hypot(x, z * 1.05) > r) continue;
      const glass = y < -4 && z > -2 && !(x === 0 && z > 2) && y !== -8;
      c.pair(x, y, z, glass ? (x + y + z) % 5 === 0 ? 'c' : 'C' : Math.sin(x * 0.7 + y * 0.5) + Math.sin(y * 0.8) > 0.8 ? 'D' : z < -2 ? 'g' : 'G');
    }
  }
  c.blocks(1, -2, 4, 3, 7, 6, 'g'); c.blocks(1, 7, 5, 3, 8, 6, 'K'); c.blocks(2, -2, 5, 3, -1, 6, 'O');   // engines
  for (let y = 9; y <= 28; y++) { const w = y < 14 ? 2 : 1; for (let x = 0; x <= w; x++) for (let z = 0; z <= (y < 16 ? 2 : 1); z++) c.pair(x, y, z, (y - 9) % 7 === 3 ? 'D' : 'G'); }
  for (let i = 0; i <= 7; i++) for (let y = 0; y <= 3; y++) c.put(0, 26 + y + Math.round(i * 0.4), 1 + i, i > 5 ? 'R' : y === 3 ? 'd' : 'G');   // fin
  c.block(-5, 23, 1, 5, 25, 1, 'g'); c.blocks(5, 23, 1, 5, 25, 3, 'D');
  c.blocks(4, 0, -1, 10, 3, -1, 'g'); c.blocks(7, -3, -3, 8, 5, -2, 'K'); c.blocks(7, -4, -3, 8, -4, -2, 'R'); c.blocks(10, -1, -2, 10, 4, -1, 'D');
  for (const x of [4]) { c.blocks(x, -7, -8, x, 8, -8, 'M'); c.blocks(x, -4, -7, x, -4, -5, 'M'); c.blocks(x, 4, -7, x, 4, -5, 'M'); }
  c.block(0, 1, 6, 0, 2, 8, 'M'); c.block(-1, 1, 8, 1, 2, 8, 'K');
  return c.done(false);
})();
/** The hub of the rotor, and of the little one on the tail. */
export const HUB = [0, 1.5, 9] as const, TAIL_HUB = [1, 28, 5] as const;
