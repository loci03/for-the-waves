import { parseColor } from '../core/color';
import { Cubes } from '../gfx/voxel';
import { BEACH_LOOKS, type BeachLook } from './people';
import { bend, type Body, type Pair, type V3 } from './ski3d';

/* People who are not on a jet ski: on the beach, in the water, in boats and behind them. One cube is one pixel of a rider. */

const enum Ink { Skin, Hair, Top, Bottom, Feet, Dark, Hat, Trim, Extra }
/** What somebody wears. Without `sleeves` or `trousers` it is skin. */
export interface Dress {
  box: Uint32Array;
  twoPiece?: boolean; longHair?: boolean; shades?: boolean; sleeves?: boolean; trousers?: boolean;
  hat?: 'cap' | 'sun' | 'helmet';
}
const dress = (cols: Partial<Record<'skin' | 'hair' | 'top' | 'bottom' | 'feet' | 'hat' | 'trim' | 'extra', string>>, rest: Omit<Dress, 'box'> = {}): Dress => ({
  box: Uint32Array.from([
    cols.skin ?? '#c98a5a', cols.hair ?? '#2a1a12', cols.top ?? '#2a6df0', cols.bottom ?? '#1d3a5c', cols.feet ?? cols.skin ?? '#c98a5a',
    '#14181f', cols.hat ?? '#f2f7fa', cols.trim ?? '#f2f7fa', cols.extra ?? '#ffd23a',
  ], parseColor), ...rest,
});
const beachDress = (l: BeachLook): Dress =>
  dress({ skin: l.skin, hair: l.hair, top: l.top, bottom: l.bottom }, { twoPiece: l.twoPiece, longHair: l.longHair, shades: l.shades });
/** The ten swimsuits of the bay, in the same order as ever. */
export const BATHERS: readonly Dress[] = BEACH_LOOKS.map(beachDress);

/** Skipper in a white cap, and his passenger. */
export const SKIPPER = dress({ skin: '#e8a878', top: '#2a6df0', bottom: '#3a4655', feet: '#2c3644', hat: '#f2f7fa' }, { hat: 'cap', sleeves: true, trousers: true });
export const PASSENGER = dress({ skin: '#e8a878', hair: '#6a4a2a', top: '#ff2f6e', bottom: '#ff2f6e' }, { twoPiece: true, longHair: true, shades: true });
/** At the wheel of the tow boat, and looking back at the skier. */
export const TOWER = dress({ skin: '#e8a878', hair: '#1c1410', top: '#f2b41d', bottom: '#3a4655' }, { shades: true });
export const SPOTTER = dress({ skin: '#e8a878', hair: '#7a4a1e', top: '#00c2a8', bottom: '#2c3644' }, { longHair: true });
export const HELMSMAN = dress({ skin: '#e8a878', top: '#e84a2f', bottom: '#efe6c9', hat: '#efe6c9' }, { hat: 'sun' });
export const SKIER = dress({ skin: '#e8a878', hair: '#2a1a12', top: '#ff5a1f', bottom: '#1d3a5c', feet: '#1d3a5c' }, {});
export const OFFICER = dress({ skin: '#8d5a34', top: '#1c46b8', bottom: '#141a22', feet: '#141a22', hat: '#f2f7fa', trim: '#ffd23a' }, { hat: 'cap', sleeves: true, trousers: true, shades: true });
export const GUNNER = dress({ skin: '#c98a5a', top: '#5a6844', bottom: '#3c4630', feet: '#161b14', hat: '#68764f' }, { hat: 'helmet', sleeves: true, trousers: true });

/** Which way the face looks, and which way is up for the head. */
interface Set3 { face: V3; up: V3 }
const upright = (look: number): Set3 => ({ face: [Math.sin(look), -Math.cos(look), 0], up: [0, 0, 1] });
/** On the back, looking at the sky. */
const SKYWARD: Set3 = { face: [0, 0, 1], up: [0, -1, 0] };

const out = new Cubes();
function limb(a: V3, b: V3, hx: number, hy: number, hz: number, c: Ink): void {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]))));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.block(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, hx, hy, hz, c);
  }
}
const part = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function head(at: V3, d: Dress, s: Set3): void {
  const { face, up } = s, x0 = Math.round(at[0]), y0 = Math.round(at[1]), z0 = Math.round(at[2]);
  const helmet = d.hat === 'helmet', R = helmet ? 2.9 : 2.5;
  for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) {
    if (x * x + y * y + z * z > R * R) continue;
    const f = x * face[0] + y * face[1] + z * face[2], u = x * up[0] + y * up[1] + z * up[2];
    let c = Ink.Hair;
    if (d.hat && u > (helmet ? -0.6 : 0.6)) c = Ink.Hat;
    else if (f > 0.4 && u < 1.4) c = d.shades && u > -0.6 && u < 0.8 && f > 1.1 ? Ink.Dark : Ink.Skin;
    out.add(x0 + x, y0 + y, z0 + z, c);
  }
  // to the back of the head and down
  if (d.longHair) for (let i = 0; i < 5; i++) {
    const k = 1.8 - i * 0.12;
    for (let w = -1; w <= 1; w++) {
      const side = [face[1] * up[2] - face[2] * up[1], face[2] * up[0] - face[0] * up[2], face[0] * up[1] - face[1] * up[0]] as const;
      out.add(x0 - face[0] * k + side[0] * w - up[0] * i, y0 - face[1] * k + side[1] * w - up[1] * i, z0 - face[2] * k + side[2] * w - up[2] * i, Ink.Hair);
    }
  }
  if (d.hat === 'cap') for (let i = 2; i <= 4; i++) for (let w = -1; w <= 1; w++) {
    out.add(x0 + face[0] * i + face[1] * w, y0 + face[1] * i - face[0] * w, z0 + 1, Ink.Hat);
  }
  if (d.hat === 'sun') for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) if (x * x + y * y < 18) out.add(x0 + x, y0 + y, z0 + 1, Ink.Hat);
}

/** Somebody holding himself like `b`, on z = 0 from the feet up. The list is used again by the next call. */
export function figure(b: Body, d: Dress, set: Set3 = upright(b.look)): Cubes {
  out.clear();
  const { hips, chest } = b, waist = part(hips, chest, 0.45);
  limb(hips, waist, 1.5, 1, 1, d.twoPiece ? Ink.Skin : Ink.Top);
  limb(part(hips, chest, 0.75), chest, 2, 1, 1, Ink.Top);
  limb(hips, hips, 2, 1, 1, Ink.Bottom);
  for (const s of [0, 1] as const) {
    const side = s ? 1 : -1, hand = b.hands[s], foot = b.feet[s];
    const shoulder: V3 = [chest[0] + side * 3, chest[1], chest[2] + 0.5], hip: V3 = [hips[0] + side * 1.5, hips[1], hips[2] - 0.5];
    const elbow = bend(shoulder, hand, 5, b.elbow[s]), knee = bend(hip, foot, 6.2, b.knee[s]);
    limb(shoulder, elbow, 0.5, 0.5, 0.5, d.sleeves ? Ink.Top : Ink.Skin);
    limb(elbow, hand, 0, 0.5, 0.5, Ink.Skin);
    limb(hip, part(hip, knee, 0.5), 0.5, 0.5, 0.5, Ink.Bottom);
    limb(part(hip, knee, 0.5), knee, 0.5, 0.5, 0.5, d.trousers ? Ink.Bottom : Ink.Skin);
    limb(knee, foot, 0.5, 0.5, 0.5, d.trousers ? Ink.Bottom : Ink.Skin);
    limb(foot, foot, 0.5, 1, 0.5, Ink.Feet);
  }
  head(b.head, d, set);
  return out;
}

/* ---------- how they hold themselves ---------- */

const ELBOW: Pair = [[-0.6, 0.8, -0.4], [0.6, 0.8, -0.4]], KNEE: Pair = [[-0.15, -1, 0], [0.15, -1, 0]];
/** On his feet, arms down. Everything else starts from here. */
export const UPRIGHT: Body = {
  hips: [0, 0, 11.5], chest: [0, 0, 17], head: [0, -0.5, 22], look: 0,
  hands: [[-4.5, 0, 9.5], [4.5, 0, 9.5]], feet: [[-2.6, 0, 0.5], [2.6, 0, 0.5]], elbow: ELBOW, knee: KNEE,
};
/** One step each half turn of `p`. `hurry` 0 is a stroll, 1 is running for it with the arms in the air. */
export function walking(p: number, hurry: number): Body {
  const s = Math.sin(p), c = Math.cos(p), step = 4 + hurry * 4, lift = 1.6 + hurry * 3, up = Math.abs(c) * (0.6 + hurry);
  const lean = hurry * 2.5, wild = Math.sin(p * 1.5) * 2;
  return {
    hips: [s * 0.4, 0, 11 + up], chest: [0, -lean, 16.5 + up], head: [0, -lean * 1.4 - 0.5, 21.5 + up], look: hurry ? Math.sin(p * 0.5) * 0.5 : 0,
    hands: hurry > 0.5 ? [[-8 + wild, -lean, 24 + up + wild], [8 + wild, -lean, 24 + up - wild]]
      : [[-4.5, -s * 4, 10 + Math.abs(s)], [4.5, s * 4, 10 + Math.abs(s)]],
    feet: [[-1.8, s * step, 0.5 + Math.max(0, c) * lift], [1.8, -s * step, 0.5 + Math.max(0, -c) * lift]],
    elbow: hurry > 0.5 ? [[-1, 0, 0], [1, 0, 0]] : ELBOW, knee: KNEE,
  };
}
/** Flat on the back on a towel, one knee up and a foot keeping time. */
export function basking(t: number): Body {
  const tap = Math.max(0, Math.sin(t * 5)) * 1.2, air = Math.sin(t * 1.6) * 0.4;
  return {
    hips: [0, 3, 2.2], chest: [0, -3, 2.4 + air * 0.5], head: [0, -8.5, 3], look: 0,
    hands: [[-2.5, -11, 2], [2.5, -11, 2]], feet: [[-2.2, 14.5, 1.5 + tap], [2.4, 8.5, 1]],
    elbow: [[-1, -0.2, 0], [1, -0.2, 0]], knee: [[0, 0, 1], [0.2, 0, 1]],
  };
}
export const SUNNY = SKYWARD;
/** Leaning back in a low chair. `sip` 1 brings the glass to the mouth. */
export function lounging(t: number, sip: number): Body {
  const glass: V3 = [5.5 - sip * 3.5, -3 - sip * 0.5, 9 + sip * 6];
  return {
    hips: [0, 2, 4], chest: [0, 4, 10], head: [0, 3.5, 15.5], look: Math.sin(t * 0.5) * 0.5,
    hands: [[-5.5, -1, 6], glass], feet: [[-2, -8, 0.5], [2, -8, 0.5 + Math.max(0, Math.sin(t * 4))]],
    elbow: [[-1, 0.5, -0.2], [1, 0.5, -0.5]], knee: [[-0.3, 0, 1], [0.3, 0, 1]],
  };
}
/** Both arms up and jumping, or one arm waving. */
export function cheering(t: number): Body {
  const hop = Math.abs(Math.sin(t * 7)) * 3, w = Math.sin(t * 14);
  return {
    ...UPRIGHT, hips: [0, 0, 11.5 + hop], chest: [0, 0, 17 + hop], head: [0, 0, 22 + hop],
    hands: [[-7 - w, -1, 26 + hop], [7 - w, -1, 26 + hop]], feet: [[-2.4, 0, 0.5 + hop], [2.4, 0, 0.5 + hop]], elbow: [[-1, 0, 0], [1, 0, 0]],
  };
}
export function greeting(b: Body, t: number, k: number): Body {
  const hand: V3 = [b.chest[0] + 7 + Math.sin(t * 11) * 2.5, b.chest[1] - 1, b.chest[2] + 8.5];
  return { ...b, hands: [b.hands[0], part(b.hands[1], hand, k)], elbow: [b.elbow[0], [1, 0, 0]] };
}
/** Waist deep: splashing about. The sea starts at WADING. */
export const WADING = 9;
export function splashing(t: number): Body {
  const a = Math.sin(t * 5), b = Math.sin(t * 5 + 1.4), hop = Math.max(0, Math.sin(t * 2.2)) * 2;
  return {
    ...UPRIGHT, hips: [0, 0, 11 + hop], chest: [0, 0, 16.5 + hop], head: [0, -0.5, 21.5 + hop], look: Math.sin(t * 0.9) * 0.6,
    hands: [[-7.5, -3 - a * 2, 12 + a * 4 + hop], [7.5, -3 - b * 2, 12 + b * 4 + hop]], elbow: [[-1, 0.4, 0], [1, 0.4, 0]],
  };
}
/** A lazy crawl. The sea starts at CRAWLING: a head, the shoulders and whichever arm is coming over are out of it. */
export const CRAWLING = 4.3;
export function crawling(t: number, hurry: number): Body {
  const a = t * (3.4 + hurry * 9), arm = (s: number, q: number): V3 => {
    const c = Math.cos(q), k = Math.sin(q);
    return [s * (3.5 + 1.5 * Math.abs(k)), -3 - c * 9, 3.5 + Math.max(-1, k) * (k > 0 ? 8 : 3)];
  };
  const kick = Math.sin(a * 3) * 1.8, roll = Math.sin(a) * 0.8;
  return {
    hips: [0, 5, 2.4], chest: [roll * 0.5, -1.5, 4], head: [roll, -6.5, 5.4], look: roll * 1.1,
    hands: [arm(-1, a), arm(1, a + Math.PI)], feet: [[-1.6, 16, 2.4 + kick], [1.6, 16, 2.4 - kick]],
    elbow: [[-1, 0, 0.6], [1, 0, 0.6]], knee: [[0, 0, 1], [0, 0, 1]],
  };
}
/** Head and shoulders out of the water, waving for the boat. The sea starts at WADING. */
export function calling(t: number): Body {
  const w = Math.sin(t * 9) * 2.5, bob = Math.sin(t * 3) * 0.8;
  return {
    ...UPRIGHT, hips: [0, 0, 4 + bob], chest: [0, 0, 9 + bob], head: [0, -0.5, 14 + bob], look: Math.sin(t) * 0.5,
    hands: [[-7, -1, 9.5 + Math.sin(t * 5)], [6 + w, 0, 19 + bob]], feet: [[-1, 0, 0], [1, 0, 0]], elbow: [[-1, 0, 0.4], [1, 0, 0]],
  };
}
/** On a seat whose top is at z = 0, hands on a wheel in front. */
export const AT_THE_WHEEL: Body = {
  hips: [0, 0, 1.5], chest: [0, 0, 7], head: [0, -0.5, 12], look: 0,
  hands: [[-3, -5.5, 5.5], [3, -5.5, 5.5]], feet: [[-2, -6, -4], [2, -6, -4]], elbow: [[-1, 0.3, -0.4], [1, 0.3, -0.4]], knee: [[-0.2, -0.5, 1], [0.2, -0.5, 1]],
};
/** Along for the ride, one arm on the backrest. */
export const RIDING_ALONG: Body = { ...AT_THE_WHEEL, hands: [[-6.5, 2.5, 6], [3.5, -4, 2.5]], feet: [[-2, -6.5, -4], [2.5, -5.5, -4]] };
/** On the end of the rope: arms out, leaning back against the pull. */
export function towed(lean: number, t: number, high: number): Body {
  const give = Math.sin(t * 8) * (high ? 0.2 : 0.7), tuck = Math.min(1, high / 14);
  return {
    hips: [lean * 1.5, 2.5, 8 + give + tuck], chest: [lean * 3, 3, 14 + give + tuck], head: [lean * 3.4, 1.5, 18.8 + give + tuck], look: -lean * 0.3,
    hands: [[-1.2, -4.5, 13 + give], [1.2, -4.5, 13 + give]], feet: [[-1.8, -1, 1.5 + tuck * 3], [1.8, -1, 1.5 + tuck * 3]],
    elbow: [[-1, 0, -0.7], [1, 0, -0.7]], knee: [[-0.3, -1, 0.2], [0.3, -1, 0.2]],
  };
}
/** The whole body turned round his own middle, clockwise from above. */
export function turned(b: Body, a: number): Body {
  const c = Math.cos(a), s = Math.sin(a), r = (v: V3): V3 => [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]], two = (q: Pair): Pair => [r(q[0]), r(q[1])];
  return { hips: r(b.hips), chest: r(b.chest), head: r(b.head), look: b.look + a, hands: two(b.hands), feet: two(b.feet), elbow: two(b.elbow), knee: two(b.knee) };
}

/* ---------- what they have with them ---------- */

const props = new Cubes();
/** A towel in his own colours, laid out under a sunbather. The inks are those of `TOWELS`. */
export const TOWEL = ((): Cubes => {
  const c = new Cubes();
  for (let x = -6; x <= 6; x++) for (let y = -13; y <= 17; y++) {
    const fringe = y === -13 || y === 17;
    if (!fringe || x % 2 === 0) c.add(x, y, 0, fringe || Math.floor((y + 13) / 3) % 3 === 0 ? 1 : 0);
  }
  return c;
})();
export const TOWELS = BEACH_LOOKS.map((l) => Uint32Array.from([l.towel, l.towel2], parseColor));
/** A folding chair and a parasol behind it, in the colours of a towel. 2 is wood, 3 the shade under the canopy. */
export const CHAIR = ((): Cubes => {
  const c = new Cubes();
  for (let x = -4; x <= 4; x++) {
    for (let y = -4; y <= 4; y++) c.add(x, y, 2, Math.abs(x) % 4 < 2 ? 0 : 1);
    for (let i = 0; i <= 9; i++) c.add(x, 5 + i * 0.35, 3 + i, Math.abs(x) % 4 < 2 ? 0 : 1);
  }
  for (const x of [-5, 5]) { for (let y = -5; y <= 8; y++) c.add(x, y, 1, 2); for (let z = 0; z < 6; z++) c.add(x, -4, z, 2); }
  return c;
})();
export const PARASOL = ((): Cubes => {
  const c = new Cubes(), R = 12;
  for (let z = 0; z < 31; z++) c.add(0, 0, z, 2);
  for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) {
    const r = Math.hypot(x, y);
    if (r > R + 0.3) continue;
    const gore = Math.floor(((Math.atan2(y, x) / Math.PI + 1) * 4 + 0.25) % 8) % 2, z = 32 - Math.round((r / R) ** 1.6 * 6);
    c.add(x, y, z, r < 1.5 ? 2 : gore);
    if (r > R - 1) c.add(x, y, z - 1, gore);
  }
  return c;
})();
export const CHAIRS = BEACH_LOOKS.map((l) => Uint32Array.from([l.towel, l.towel2, '#8a6236', '#00000000'], parseColor));
/** A tall glass with a straw in the hand of `b`, painted from his own box. */
export function glassIn(b: Body): Cubes {
  props.clear();
  const [x, y, z] = b.hands[1];
  props.block(x, y - 1, z + 1.5, 0.5, 0.5, 1, Ink.Extra);
  props.add(Math.round(x) + 1, Math.round(y - 1), Math.round(z + 4), Ink.Trim);
  return props;
}
/** The boards under a water-skier and the bar in his hands. */
export function skisOf(b: Body): Cubes {
  props.clear();
  for (const f of b.feet) for (let i = -9; i <= 6; i++) {
    for (let w = -1; w <= 1; w++) props.add(f[0] + w, f[1] + i, f[2] - 1 + (i < -6 ? -6 - i : 0), w ? Ink.Trim : Ink.Extra);
  }
  for (let x = -3; x <= 3; x++) props.add(x + (b.hands[0][0] + b.hands[1][0]) / 2, b.hands[0][1] - 1, b.hands[0][2], Ink.Dark);
  return props;
}
/** A loudhailer in the right hand. */
export function hailerIn(b: Body): Cubes {
  props.clear();
  const [x, y, z] = b.hands[1];
  for (let i = 0; i < 5; i++) props.block(x - 0.5, y - 1 - i, z + 0.5, i * 0.3, 0, i * 0.3, i === 4 ? Ink.Dark : Ink.Trim);
  return props;
}
