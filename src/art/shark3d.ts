import { parseColor } from '../core/color';
import { clamp } from '../core/math';
import { Cubes } from '../gfx/voxel';
import { body, type Joint } from './spine';

/*
 * The shark: one solid animal for every picture of it, from the shape under your ski to the teeth that close on you. Head to
 * -y, back up, its middle at the shoulder. One cube is one game pixel, however big it is asked for.
 *
 * It is an old great white, not a cartoon of one: near black above, a dirty white below, flat eyes that roll back when it
 * bites, a jaw that comes out of its head, a torn fin, and a harpoon somebody left in it long ago.
 */

const enum Ink { Back, Side, Flank, Belly, Under, Gill, Eye, White, Tooth, Gum, Throat, Scar, Blood, Iron, Glint }
const COATS = [
  '#151e27', '#293742', '#566975', '#d3dad6', '#94a5aa', '#080d12', '#010203', '#c9d2cc', '#f4efdc', '#8a1a2a', '#16040a', '#293742',
  '#a5182c', '#5b4a42', '#e8f4f8',
];
const boxOf = (cols: readonly string[]): Uint32Array => Uint32Array.from(cols, parseColor);
/** From level 6 on the marks of a fight or two show. */
export const SHARK_BOX = boxOf(COATS), SCARRED_BOX = boxOf(COATS.map((c, i) => (i === Ink.Scar ? '#9fb2ba' : c)));
/** Below the surface: the sea takes the colour out of it. */
export const DEEP_BOX = boxOf([
  '#10222f', '#0b1a26', '#07131d', '#07131d', '#07131d', '#020a12', '#010409', '#1c3442', '#1c3442', '#07131d', '#010409', '#284a5b',
  '#07131d', '#1b2f36', '#2f5568',
]);

/** From the snout to the fork of the tail, where the shoulder is, and where the corners of the mouth are. */
const LONG = 104, SHOULDER = 34, MOUTH = 24;
/** The middle of the open mouth: along the body and up, for a shark of its own size. */
export const BITE_Y = 11 - SHOULDER, BITE_Z = -5;
const WIDE = 13;

/** Half its width `t` cubes from the snout: a pointed cone, a bull's shoulders, and nothing but muscle down to the tail. */
const girth = (t: number): number => {
  if (t < 32) return 1.1 + (WIDE - 1.1) * Math.sin((Math.PI / 2) * Math.pow(t / 32, 0.92));
  if (t < 40) return WIDE;
  return 1.9 + (WIDE - 1.9) * Math.pow(clamp(1 - (t - 40) / (LONG - 44), 0, 1), 1.12);
};
/** And half its height: flat on the head, deep behind the gills. */
const depth = (t: number): number => girth(t) * (t < 34 ? 0.78 + 0.2 * (t / 34) : 0.98);

/** Seen from below its shut mouth is a wide bow, from corner to corner: how far from the snout, `edge` of the way to the side. */
const lips = (edge: number): number => 7.5 + (MOUTH - 7.5) * edge ** 2.6;
/** How far the shut jaws stand apart. It never quite closes them. */
const GRIN = 4.2;
/** Below this its jaws are shut, and its teeth only painted on. */
const SHUT = 0.02;
/** From shut (0), a bow on the underside of a cone, to a mouth with a jaw of its own (1): soft at both ends. */
const parted = (gape: number): number => { const q = clamp(gape / 0.42, 0, 1); return q * q * (3 - 2 * q); };
const mix = (a: number, b: number, q: number): number => a + (b - a) * q;
/** What of the head is in front of the mouth: all but the bow while it is shut, nothing once it is open. */
const chin = (edge: number, open: number): number => mix(lips(edge), 0, open);

/** Blotches, never the same twice along a line and never in rows: 0 to 1. */
function mottle(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const at = (a: number, b: number): number => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}
/** Is there blood `d` cubes behind its lips (in front of them if below 0), and `along` them? It runs back from there in streaks. */
const bloody = (d: number, along: number): boolean => mottle(along / 1.9, d / 6 + 7) > 0.42 + (d > 0 ? d / 17 : -d / 5);

const out = new Cubes().round();
export interface SharkShape {
  /** Runs on with every stroke of the tail. */
  sway: number;
  /** How far the jaws are open, 0 to 1. */
  gape: number;
  /** Cubes per cube: the head that comes up under you is not that of a shark in the distance. */
  k?: number;
  /** Only the front of it, up to here (from the snout). */
  upTo?: number;
  /** It has eaten: there is blood round its mouth. */
  fed?: boolean;
  /** How far it bends its whole body to one side, -1 to 1. */
  curl?: number;
  /** How hard it is turning: its whole body lies in the bend, -1 (left) to 1. */
  bent?: number;
  /** Its side fins: laid back along its body at speed (-1), held out (0), or down and forwards to strike (1). Left out, its jaws say. */
  spread?: number;
}
export function shark({ sway, gape, k = 1, upTo = LONG, fed = false, curl = 0, bent = 0, spread = gape * 0.9 }: SharkShape): Cubes {
  out.clear();
  const bend = (t: number): number => {
    const q = t / LONG;
    return Math.sin(sway - 5.4 * q) * (0.6 + q * q * 12) + curl * 26 * (q - 0.33) * Math.abs(q - 0.33) * 2.2 + bent * 34 * (q - 0.33) ** 2;
  };
  // everything is worked out for a shark of its own size, and comes out `k` times as big
  const at = (t: number): Joint => {
    const s = t / k, slope = bend(s + 0.5) - bend(s - 0.5), nod = gape * Math.max(0, 34 - s);
    return { x: bend(s) * k, y: (s - SHOULDER) * k, z: nod * Math.max(0, 34 - s) * 0.0088 * k, yaw: -Math.atan(slope), dip: nod * 0.017 };
  };
  const breath = (n: number): number => clamp(0.3 + 0.3 * Math.sin(sway * 0.55 - n * 0.7) + gape * 0.75, 0, 1);
  const step = k > 1.2 ? 1 : 0.7, long = Math.min(LONG - 4, upTo) * k, rolled = gape > 0.72, open = parted(gape);

  body(out, long, at, (t) => [girth(t / k) * k, depth(t / k) * k], (t, a, u) => {
    const s = t / k, edge = Math.abs(a);
    if (gape > SHUT && s < MOUTH && u < -0.18) {
      const d = s - chin(edge, open);
      if (d >= 0) return u < -0.3 - 0.5 / k / WIDE ? -1 : Ink.Gum;
      if (d > -0.8) return Ink.Gum;
    }
    if (s < 40 && u < -0.1 && gape <= SHUT) {
      // shut, its teeth still show: two rows of them that do not fit together
      const d = s - lips(edge), along = Math.atan2(a, -u) * girth(s);
      if (d > -0.8 && d < 0) return Ink.Gum;
      if (d >= 0 && d < GRIN) {
        const row = Math.abs((((along / 2.6) % 1) + 1) % 1 - 0.5) * 2, low = Math.abs((((along / 2.6 + 0.5) % 1) + 1) % 1 - 0.5) * 2;
        return d < GRIN * 0.85 * row || GRIN - d < GRIN * 0.5 * low ? Ink.Tooth : Ink.Throat;
      }
      if (fed && bloody(d > 0 ? d - GRIN : d, along)) return Ink.Blood;
    }
    // a black eye, sunk under a ridge that slants down to the snout, with the light in it
    const e = (s - 12.4) / 2.1, h = (u - 0.27 - e * 0.04) / 0.2;
    if (edge > 0.6 && u > -0.1) {
      if (e * e + h * h < 1) return rolled ? Ink.White : Math.abs(e + 0.3) < 0.3 && Math.abs(h - 0.35) < 0.36 ? Ink.Glint : Ink.Eye;
      if (Math.abs(e) < 1.7 && h > 0.7 && h < 1.7) return Ink.Gill;
      if (e * e + h * h < 2.4) return Ink.Flank;
    }
    if (s > 3 && s < 4.4 && edge > 0.42 && edge < 0.78 && u > 0) return Ink.Eye;
    // five long gills. It breathes with them, one after the other; its jaws wide open tear them open too, and they are red inside
    if (s > 26 && s < 38 && u > -0.62 && u < 0.36 && edge > 0.5) {
      const n = Math.floor((s - 26) / 2.4), slit = s - 26 - n * 2.4, wide = 0.75 + breath(n) * 1.15;
      if (slit < wide) return wide > 1.5 && slit > 0.5 && slit < wide - 0.35 && u > -0.5 && u < 0.24 ? Ink.Gum : Ink.Gill;
    }
    // what hooks, nets and others of its kind have left
    if (u > 0.25 && a > -0.5 && a < 0.72 && Math.abs(((s - 13 - a * 5) % 5.2) - 2.6) < 0.55 && s > 14 && s < 27) return Ink.Scar;
    if (u > 0.05 && a < -0.35 && s > 52 && s < 72 && Math.abs(((s + u * 9) % 6) - 3) < 0.6) return Ink.Scar;
    // dark above and white below, with a torn edge between
    const line = u + Math.sin(s * 0.8) * 0.05 + Math.sin(s * 2.9 + a) * 0.05;
    if (fed && gape > SHUT && s < 40 && u < 0.5 && bloody(s < MOUTH ? (u + 0.2) * WIDE * 1.5 + (1 - open) * 9 : s - MOUTH + Math.max(0, u) * WIDE, s < MOUTH ? s : 30 + u * WIDE)) return Ink.Blood;
    return line > 0.36 ? Ink.Back : line > 0 ? Ink.Side : line > -0.24 ? Ink.Flank : u < -0.82 ? Ink.Under : Ink.Belly;
  }, step);
  if (gape > SHUT) mouth(gape, k, at, step, fed);

  const blade = (t: number, side: number, up: number, d: readonly [number, number, number], reach: number, wide: number, sweep: number, c: number, torn = 0, flex = 0, rest = d): void => {
    if (t > upTo) return;
    const j = at(t * k);
    fin([j.x + side * girth(t) * k * 0.85, j.y, j.z + up * depth(t) * k], d, reach * k, wide * k, sweep, c, torn, flex, rest);
  };
  // as thick as two cubes, or they would vanish seen from the edge
  for (const s of [-1, 1]) {
    // it sculls with them, the tips late; in a turn the inner one digs in and the outer one lifts
    const beat = sway * 0.5 + s * 0.35, lift = -0.3 + Math.sin(beat) * 0.17 - spread * 0.3 - s * bent * 0.34, flex = -Math.cos(beat) * 0.1 - 0.05;
    const sweep = 0.78 - spread * (spread > 0 ? 0.42 : 0.5), dx = s * Math.cos(lift), dz = Math.sin(lift);
    for (const thick of [0, 1, 2]) {
      blade(33 + thick, s, -0.32 - thick * 0.08, [dx, 0, dz], 29 - thick * 2, 15 - thick, sweep, thick === 2 ? Ink.Flank : thick ? Ink.Side : Ink.Back, s < 0 ? 2 : 0, flex, [s * 0.94, 0, -0.3]);
      blade(70 + thick, s, -0.5, [s * 0.88, 0, -0.34], 8, 6, 0.7, Ink.Side);
    }
  }
  blade(41, 0, 0.8, [0, 0, 1], 21, 18, 0.72, Ink.Back, 3);
  blade(41, 0.09, 0.8, [0, 0, 1], 19, 17, 0.72, Ink.Side, 3);
  blade(80, 0, 0.8, [0, 0, 1], 4, 5, 0.8, Ink.Back);
  harpoon(k, at, upTo);
  if (upTo >= LONG) {
    // the tail leans over with the beat, so it shows from above as well
    const j = at((LONG - 5) * k), whip = Math.cos(sway - 5.4) * 0.85;
    for (const thick of [0, 1]) {
      fin([j.x + thick, j.y - 2 * k, j.z], [whip, 0.42, 0.88], 24 * k, 9 * k, 0.42, Ink.Back, 2);
      fin([j.x + thick, j.y - 2 * k, j.z], [-whip * 0.8, 0.42, -0.84], 18 * k, 8 * k, 0.34, Ink.Side, 0);
    }
  }
  return out;
}

/**
 * A blade of a fin, `reach` long, `wide` at its root and swept back. `torn` is how many bites are out of its back edge,
 * `flex` how far its tip gives. The light falls on it as it lies at `rest`, or it would blink with every stroke.
 */
function fin(from: readonly [number, number, number], d: readonly [number, number, number], reach: number, wide: number, sweep: number, c: number, torn: number, flex = 0, rest = d): void {
  // both of its sides are flat: the light sees one of them
  const flat = Math.hypot(rest[0], rest[2]) || 1, nx = -rest[2] / flat, nz = rest[0] / flat;
  for (let i = 0; i <= reach; i++) {
    const q = i / (reach + 1), hollow = 0.16 * Math.sin(q * Math.PI);
    let w = wide * (Math.pow(1 - q, 0.9) - hollow);
    for (let n = 0; n < torn; n++) {
      const off = Math.abs(q - (0.3 + n * 0.23)) * 9;
      if (off < 1) w -= wide * 0.24 * (1 - off) * (n % 2 ? 1 : 0.7);
    }
    for (let m = 0; m <= Math.max(1, w); m += 0.8) {
      out.hide(from[0] + d[0] * i, from[1] + d[1] * i + i * sweep + m, from[2] + d[2] * i + flex * i * q, m > w - 1.4 && i > 3 ? Ink.Gill : c, nx, 0, nz);
    }
  }
}

/** What of it cuts the surface: how tall the fin stands, and how long it is at its foot. */
const TALL = 39, FOOT = 27, NICKS = [[0.3, 3.4], [0.5, 2.2], [0.72, 4.2]] as const;
const above = new Cubes().round();
/** The tip of the surface fin, in its own cubes. */
export const PEAK: readonly [number, number, number] = [0, 13, TALL];
/** The fin that cuts the water, with a strip of its back: `k` times its own size, its foot at the middle. Something bigger bit pieces out of it. */
export function sail(k = 1): Cubes {
  above.clear();
  for (let z = 0; z <= TALL * k; z += 0.85) {
    const q = 1 - z / (TALL * k), front = (12 - 25 * q ** 0.86) * k, torn = NICKS.reduce((most, [at, deep]) => Math.max(most, deep * (1 - Math.abs(q - at) * 15)), 0);
    const back = (14 + 8.5 * q ** 1.5 - Math.sin(q * Math.PI) * 4.2 - torn) * k, long = Math.max(1, back - front);
    for (let y = front; y <= back; y += 0.85) {
      const c = (y - front) / long, thick = (0.5 + 6.4 * q ** 0.8 * Math.sqrt(c) * (1 - c)) * k, lead = c < 0.16 ? -0.9 : c > 0.7 ? 0.25 : 0;
      const net = (q > 0.55 && q < 0.86 && Math.abs(((y / k - q * 24) % 9) - 4) < 0.5) || (q > 0.36 && q < 0.44 && c > 0.2 && c < 0.6 && Math.abs(q * 24 - y / k - 7) < 0.6);
      const ink = c > 0.92 ? Ink.Gill : y < front + 1.4 ? Ink.Under : y < front + 3 ? Ink.Flank : net ? Ink.Flank : c < 0.42 ? Ink.Side : Ink.Back, n = Math.hypot(1, lead, 0.2);
      for (const s of [-1, 1]) for (let x = c < 0.1 ? 0 : Math.max(0, thick - 1); x <= thick; x += 0.9) above.hide(s * x, y, z, ink, s / n, lead / n, 0.2 / n);
    }
  }
  // the ridge of its back, only just awash
  for (let y = -FOOT * 0.72 * k; y <= FOOT * 0.95 * k; y += 0.85) {
    const e = Math.sqrt(Math.max(0, 1 - (y > 0 ? y / (FOOT * 0.95 * k) : y / (FOOT * 0.72 * k)) ** 2)), w = 4.5 * e * k, h = 2.6 * e * k;
    for (let x = -w; x <= w; x += 0.9) { const u = Math.sqrt(Math.max(0, 1 - (x / Math.max(0.5, w)) ** 2)); above.hide(x, y, h * u - 0.6, Ink.Side, (x / Math.max(1, w)) * 0.8, 0, 0.6 + u * 0.4); }
  }
  return above;
}

/** Snapped off short, and healed in behind the fin. */
function harpoon(k: number, at: (t: number) => Joint, upTo: number): void {
  if (upTo < 62) return;
  const j = at(58 * k), z = j.z + depth(58) * k * 0.8, x = j.x + 3 * k;
  for (let i = 0; i < 10 * k; i += 0.8) for (const o of [0, 1]) out.add(x + i * 0.3 + o, j.y + i * 0.62, z + i * 0.72, Ink.Iron);
}

/**
 * The lower jaw on its hinge, the upper one pushed out under the snout, and the dark behind them. It starts as the piece of the
 * shut head behind the bow of its lips, and has become a long jaw by the time you can see into it.
 */
function mouth(gape: number, k: number, at: (t: number) => Joint, step: number, fed: boolean): void {
  const open = parted(gape), hinge = at(MOUTH * k), drop = gape * 1.12, c = Math.cos(drop), s = Math.sin(drop), long = 21, low = 0.32 * WIDE;
  /** A spot of the jaw: `t` forwards from the hinge, `up` from the line through it. Both as big as the shark is. */
  const jaw = (t: number, up = 0): Joint => ({
    x: mix(at(MOUTH * k - t).x, hinge.x, open), y: hinge.y - c * t - s * up, z: hinge.z - low * k - s * t + c * up, yaw: hinge.yaw, dip: -drop,
  });
  const wide = (t: number): number => girth(MOUTH - t * 0.98) * mix(1, 0.86, open), high = (t: number): number => mix(depth(MOUTH - t), 2.4 + (1 - t / long) * 3.4, open);
  /** The middle of it above the line through the hinge, and how much of it is jaw: no more than the lower half while it is shut. */
  const lift = low * (1 - open), top = mix(-0.2, 1, open), gum = mix(-0.28, 0.1, open);
  const front = (edge: number): number => MOUTH - chin(edge, open) - GRIN * (1 - open);
  body(out, long * k, (t) => jaw(t, lift * k), (t) => [wide(t / k) * k, high(t / k) * k], (t, a, u) => {
    const edge = Math.abs(a);
    if (u > top || t / k > front(edge)) return -1;
    if (u > gum) return edge > 0.6 ? Ink.Gum : Ink.Throat;
    if (fed && bloody((0.1 - u) * 7, t / k + (a < 0 ? 40 : 0))) return Ink.Blood;
    return u > -0.3 && edge > 0.8 ? Ink.Flank : u < -0.75 ? Ink.Under : Ink.Belly;
  }, step);
  // its floor, for as long as the jaw is an open half
  if (top < 0.9) for (let t = 0; t < front(0.5) * k; t += step) {
    const j = jaw(t, (lift + top * high(t / k)) * k), w = wide(t / k) * Math.sqrt(1 - top * top) * k;
    for (let a = -Math.round(w); a <= w; a++) if (t / k < front(Math.abs(a) / Math.max(1, w))) out.add(j.x + a, j.y, j.z, Math.abs(a) > w * 0.7 ? Ink.Gum : Ink.Throat);
  }
  // the upper jaw comes forward and down as it opens: gums first
  const push = gape * 3.2 * k;
  for (let t = 1.5 * k; t < MOUTH * k; t += step) {
    const j = at(t), w = (girth(t / k) - 0.6) * k, z = j.z - 0.2 * girth(t / k) * k;
    for (let a = -Math.round(w); a <= w; a++) {
      const lip = Math.abs(a) > w * 0.7;
      out.add(j.x + a, j.y, z, lip ? Ink.Gum : Ink.Throat);
      if (lip) for (let d = 1; d <= push; d++) out.add(j.x + a, j.y - d * 0.35, z - d, Ink.Gum);
    }
  }
  // you never see out of the back of it: a wall across the inside, and nothing of it outside
  const back = at((MOUTH + 1) * k), r = girth(MOUTH + 1) * k - 1.4, h = depth(MOUTH + 1) * k - 1.4;
  for (let a = -Math.floor(r); a <= r; a++) for (let u = -Math.floor(h); u <= h * 0.3; u++) if ((a / r) ** 2 + (u / h) ** 2 < 1) out.add(back.x + a, back.y, back.z + u, Ink.Throat);

  /** A blade, wide at the gum and ragged: no two are as long, and here and there one is missing. */
  const tooth = (x: number, y: number, z: number, dy: number, dz: number, n: number): void => {
    for (let i = 0; i < n; i++) {
      const half = ((n - i) / n) * 1.25 * Math.sqrt(k);
      for (let b = -Math.round(half); b <= Math.round(half); b++) out.add(x, y + b * 0.9 + dy * i, z + dz * i, Ink.Tooth);
    }
  };
  let i = 0;
  for (let t = 1.6; t < MOUTH - 3; t += 3.1 / Math.sqrt(k), i++) {
    const rag = [1, 0.62, 0.86, 0.7, 1.08, 0.55][i % 6]!, up = at(t * k), w = girth(t) * 0.88;
    const tall = Math.max(2, Math.round(4.6 * k * rag * (0.55 + 0.45 * gape)));
    // shut, the row runs along the bow, and its teeth point back along the skin
    const bow = clamp((t - lips(0)) / (MOUTH - lips(0)), 0, 1) ** (1 / 2.6), under = -Math.sqrt(1 - bow * bow), s0 = Math.max(t, lips(0));
    const f = Math.min(long - 1, MOUTH - t - 1), lower = jaw(f * k), lw = wide(f) * 0.84, shut = jaw((MOUTH - s0 - GRIN * 0.8) * k, (low + under * depth(s0)) * k);
    for (const side of [-1, 1]) {
      if ((i + (side > 0 ? 2 : 0)) % 7 !== 5) {
        tooth(mix(up.x + side * bow * girth(s0) * k, up.x + side * w * k, open), mix(up.y + (s0 - t) * k, up.y - push * 0.35, open),
          mix(up.z + under * depth(s0) * k, up.z - 0.3 * girth(t) * k - push, open), 1 - open, -mix(0.35, 1, open), tall);
      }
      if ((i + (side > 0 ? 3 : 1)) % 6 !== 4 && (open > 0.3 || s0 + GRIN < MOUTH)) {
        tooth(mix(shut.x + side * bow * girth(s0) * k, lower.x + side * lw * k, open), mix(shut.y, lower.y - s * 2 * k, open), mix(shut.z, lower.z + c * 2 * k, open),
          -mix(1, s, open), mix(-0.1, c, open), Math.max(2, Math.round(tall * 0.8)));
      }
    }
  }
  // the long ones, across the front
  if (open < 0.5) return;
  const tip = at(1.6 * k), end = jaw((long - 0.6) * k);
  for (let a = -2; a <= 2; a++) {
    tooth(tip.x + a * 1.5 * k, tip.y - push * 0.35, tip.z - 1.4 * k - push, 0, -1, Math.round((a % 2 ? 4.2 : 3.4) * k));
    tooth(end.x + a * 1.5 * k, end.y - s * 2 * k, end.z + c * 1.8 * k, -s, c, Math.round((a % 2 ? 3 : 3.8) * k));
  }
}
