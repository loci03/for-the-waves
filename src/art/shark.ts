import { FW } from '../core/palette';
import { Rng } from '../core/rng';
import { clamp } from '../core/math';
import { Px } from '../gfx/px';
import { Sketch, Torso, glaze } from './sketch';

/** Dark back, white belly: the same animal in every picture. */
const C = {
  out: '#05090e', back: '#2b3d51', side: '#46607a', flank: '#8fa8bb', belly: '#f6fafc', under: '#cbdae5',
  gill: '#2b3f54', lip: '#16202b', eye: '#04060a', tooth: '#ffffff',
} as const;

/** The fin that cuts the surface, as big as it is drawn close up: a lit front edge, a hollow back one, and foam at its foot. */
function finned(): Px {
  const s = new Sketch(36, 39), foot = 31, W = '#9fc8d8';
  for (let y = 0; y <= foot; y++) {
    const q = y / foot, a = 15 - 12.5 * Math.pow(q, 1.25), b = 16.5 + 11.5 * Math.pow(q, 0.8) - Math.sin(q * Math.PI) * 1.6;
    for (let x = Math.round(a); x <= Math.round(b); x++) {
      const at = (x - a) / Math.max(1, b - a);
      s.dot(x, y, at < 0.2 ? '#46596e' : at < 0.55 ? '#364759' : '#2c3a4a');
    }
  }
  // an old bite out of the back edge, and the marks it left
  for (const [x, y] of [[23, 15], [24, 15], [24, 16], [23, 16], [25, 16], [24, 17], [25, 17]] as const) s.set(x, y, 0);
  s.keyline('#1b2531');
  for (const [x, y] of [[13, 13], [14, 14], [15, 15], [11, 19], [12, 20], [13, 21], [14, 22]] as const) s.over(x, y, '#5b7189');
  for (let x = 0; x < 34; x++) {
    const in01 = Math.sin((x / 33) * Math.PI), y = Math.round(foot + in01 * 3.2), high = 1 + Math.round(in01 * 2 + Math.sin(x * 1.7) * 1.1);
    for (let k = -high; k <= 1 + Math.round(in01 * 2); k++) s.dot(x, y + k, k > in01 ? W : FW);
  }
  return s;
}
export const sprFin = finned();

/** Tail on the left, with its root at (x, y): `up` and `down` are how far the two lobes reach. */
function tail(s: Sketch, x: number, y: number, up: number, down: number): void {
  for (let yy = Math.round(y - 4); yy <= Math.round(y + 4); yy++) s.block(x - 4, yy, x + 1, yy, yy < y ? C.side : C.flank);
  s.tri(x, y - 4, x, y + 4, x - 15, y + up, C.back);
  s.tri(x, y - 3, x, y + 4, x - 12, y + down, C.side);
  s.tri(x, y - 4, x - 6, y - 8, x - 6, y + 5, C.side);
}

/** Gets darker the deeper you look: `depth` is 0 at the lips and 1 at the centre. */
const throat = (tones: readonly string[], depth: number): string =>
  tones[Math.min(tones.length - 1, Math.floor(depth * tones.length))]!;
const ROLL_THROAT = ['#7d1430', '#5e0d22', '#420717', '#2a040e', '#170208'];
const MAW_THROAT = ['#7d1430', '#5e0d22', '#420717', '#2a040e', '#140107', '#08000a'];

function gills(s: Sketch, b: Torso, x: number): void {
  for (let i = 0; i < 5; i++) {
    const gx = x + i * 2, y = b.spine(gx), h = b.half(gx);
    for (let yy = y - h * 0.45; yy <= y + h * 0.15; yy++) s.dot(gx, yy + i * 0.2, C.gill);
  }
}

/** The pounce: whole body out of the water, tail low, head lifted, nose to the right. */
function leaping(): Px {
  const s = new Sketch(76, 46);
  const b = new Torso(14, 71,
    (t) => 25 + (-7.5 * Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), 0.85)) - 3.5 * clamp(t, 0, 1)),
    (t) => (t <= 0 || t >= 1 ? 0 : 11.4 * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.22)), 0.78)), 0.95);
  b.fill(s, 0.5, (f) => (f < 0.34 ? C.back : f < 0.55 ? C.side : f < 0.68 ? C.flank : f > 0.93 ? C.under : C.belly));
  s.tri(33, b.top(33), 47, b.top(47), 26, b.spine(33) - 28, C.back);         // dorsal
  s.tri(45, b.bottom(45), 57, b.bottom(57), 38, b.spine(50) + 31, C.side);   // pectoral
  s.tri(26, b.bottom(26), 34, b.bottom(34), 23, b.spine(28) + 14, C.side);   // pelvic
  s.tri(22, b.top(22), 30, b.top(30), 20, b.spine(26) - 11, C.back);         // second dorsal
  tail(s, 17, b.spine(17), -17, 13);

  // the mouth is a hole in the head: dark lip, pale gum, then the gullet, with teeth on the gums
  const cx = 62, cy = b.spine(62) + 3.4, rx = 8.6, ry = 5.2;
  for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const dx = (x - cx) / rx;
    if (Math.abs(dx) > 1) continue;
    const half = Math.sqrt(Math.max(0, 1 - dx * dx)) * ry, top = cy - half, bottom = cy + half;
    for (let y = Math.round(top); y <= Math.round(bottom); y++) {
      const dy = (y - cy) / ry, d = dx * dx + dy * dy;
      s.over(x, y, d > 0.93 ? C.lip : d > 0.74 ? '#f0f4f6' : y < cy ? '#5e0d22' : '#8c1734');
    }
    if (x % 2 === 0 && Math.abs(dx) < 0.8) {
      const upper = Math.round(top + 1.9), lower = Math.round(bottom - 1.9);
      s.over(x, upper, C.tooth);
      if (lower > upper + 1) s.over(x, lower, C.tooth);
    }
  }
  for (let i = 0; i < 6; i++) s.over(Math.round(cx - rx - i), Math.round(cy - 3 - i * 0.7), C.gill);   // jaw line
  s.over(67, Math.round(b.spine(67) - 1), C.gill);                                                    // nostril
  gills(s, b, 44);
  const eye = b.spine(58) - 6;
  for (let i = 0; i < 9; i++) s.dot(57 + (i % 3), eye + Math.floor(i / 3), C.eye);
  s.dot(59, eye, '#8fb6cc');
  return s.keyline(C.out);
}

/**
 * The corkscrew breach. `roll` turns it from upright (0) over its side to upside down (1), and the white belly
 * sweeps round with it; `gape` opens the jaws. Every frame is painted, never one picture turned.
 */
function rolling(roll: number, gape: number): Px {
  const s = new Sketch(80, 48);
  const up = Math.cos(roll * Math.PI), aside = Math.abs(Math.sin(roll * Math.PI)), flat = 1 - Math.abs(up);
  const mid = 24, side = up >= 0 ? 1 : -1;
  const b = new Torso(7, 75, () => mid, (t) => (t <= 0 || t >= 1 ? 0
    : 12.4 * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.12)), 0.7) * (t > 0.82 ? 1 - (t - 0.82) * 1.7 : 1)), 0.96);
  b.fill(s, 0.5, (f) => {
    if (flat > 0.5 && f > 0.42) return f > 0.9 ? C.under : C.belly;
    const own = 0.5 + (f - 0.5) * up;
    return own < 0.32 ? C.back : own < 0.54 ? C.side : own < 0.7 ? C.flank : own > 0.94 ? C.under : C.belly;
  });
  const back = (x: number): number => (up >= 0 ? b.top(x) : b.bottom(x)), finCol = up >= 0 ? C.back : C.flank;
  const reach = 19 + 11 * aside;
  s.tri(31, back(31), 44, back(44), 25, mid - side * (8 + 19 * Math.abs(up)), finCol);          // dorsal
  s.tri(43, b.bottom(43), 56, b.bottom(56), 36, mid + reach, flat > 0.4 ? C.under : C.side);    // near pectoral
  s.tri(46, b.top(46), 55, b.top(55), 41, mid - reach * 0.62, C.back);                          // far pectoral
  s.tri(20, back(20), 28, back(28), 18, mid - side * (6 + 6 * Math.abs(up)), finCol);           // second dorsal
  const lobe = -17 * side * (0.45 + 0.55 * Math.abs(up));
  tail(s, 10, mid, lobe, -lobe * 0.76);

  const cx = 60, cy = mid + 3.4 * up, rx = 10.6, ry = 1.4 + 5.8 * gape;
  for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const dx = (x - cx) / rx;
    if (Math.abs(dx) > 1) continue;
    const half = Math.sqrt(Math.max(0, 1 - dx * dx)) * ry, top = cy - half, bottom = cy + half;
    for (let y = Math.round(top); y <= Math.round(bottom); y++) {
      const dy = (y - cy) / ry, d = dx * dx + dy * dy;
      s.over(x, y, d > 0.93 ? C.lip : d > 0.74 ? '#eef3f6' : throat(ROLL_THROAT, (0.74 - d) / 0.74));
    }
    // wedges, wide at the gum: single dots read as a dotted line
    if (gape > 0.3 && x % 3 !== 2 && Math.abs(dx) < 0.86) {
      const tall = Math.max(1, Math.round(ry * 0.42)), len = x % 3 === 1 ? tall : Math.max(1, tall - 1);
      for (let k = 0; k < len; k++) {
        const upper = Math.round(top + 1 + k), lower = Math.round(bottom - 1 - k);
        s.over(x, upper, C.tooth);
        if (lower > upper) s.over(x, lower, C.tooth);
      }
    }
  }
  if (gape <= 0.3) {
    // shut: a dark seam, and a few points still showing at the corner
    for (let x = Math.round(cx - rx); x <= Math.round(cx + rx); x++) {
      s.over(x, Math.round(cy + Math.cos(((x - cx) / rx) * 1.35) * 0.9), C.lip);
    }
    for (let i = 0; i < 3; i++) s.over(Math.round(cx - rx + 2 + i * 3), Math.round(cy - 1), C.tooth);
  }
  for (let i = 0; i < 6; i++) s.over(Math.round(cx - rx - i), Math.round(cy - 2.6 * side - i * 0.6 * side), C.gill);   // jaw line
  gills(s, b, 45);
  if (Math.abs(up) > 0.2) {
    const eye = Math.round(mid - 6.4 * up);
    s.block(57, eye, 59, eye + 2, C.eye);
  }
  return s.keyline(C.out);
}

/**
 * The head seen from the front, coming for you: the full-size kill shot, the bite and the charge all come out of
 * here, so they are the same animal. Every measure is for a 70 x 78 picture and shrinks with the one asked for.
 */
function maw(open: number, w = 70, h = 78): Px {
  const s = new Sketch(w, h), cx = w / 2, fx = w / 70, fy = h / 78;
  // blunt snout, heavy cheeks, then a jaw with a chin
  const halfAt = (y: number): number => {
    if (y < 3 || y > 71) return 0;
    if (y < 27) return (2.2 + 15.2 * Math.pow((y - 3) / 24, 0.78)) * fx;
    if (y < 44) return (17.4 + 10.6 * Math.sin(((y - 27) / 17) * Math.PI * 0.5)) * fx;
    return (28 - 10 * Math.pow((y - 44) / 27, 1.5)) * fx;
  };
  for (let y = Math.round(3 * fy); y <= Math.round(71 * fy); y++) {
    const at = y / fy, half = halfAt(at);
    if (half < 1) continue;
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
      const f = Math.abs(x - cx) / half;
      s.dot(x, y, at < 26 ? (f > 0.74 ? C.back : f > 0.42 ? C.side : C.flank)
        : at > 46 ? (f > 0.88 ? C.side : f > 0.55 ? C.under : C.belly)
        : f > 0.82 ? C.back : f > 0.52 ? C.side : C.flank);
    }
  }
  for (const m of [-1, 1]) {
    s.dot(cx + m * 5 * fx, 17 * fy, '#22323f');   // nostril
    eye(s, cx + m * 13.5 * fx, 33 * fy, m, Math.max(1, Math.round(5 * fx)), Math.max(1, Math.round(6 * fy)));
  }
  for (let i = 0; i < Math.round(9 * fy); i++) s.dot(cx - (17 - i * 0.5) * fx, (20 + i) * fy, '#6b7b8a');   // an old scar
  gape(s, cx, 52 * fy, 22 * fx, (3.6 + 12.5 * open) * fy, open > 0.25);
  // pectorals
  for (const m of [-1, 1]) s.tri(cx + m * 22 * fx, 46 * fy, cx + m * 17 * fx, 62 * fy, cx + m * 34 * fx, 74 * fy, C.side);
  if (fx > 0.55) {
    for (let i = 0; i < 4; i++) for (let y = (38 + i) * fy; y < (45 + i) * fy; y++) {
      s.dot(cx - (21 - i * 2) * fx, y, C.gill);
      s.dot(cx + (21 - i * 2) * fx, y, C.gill);
    }
  }
  return s.keyline(C.out);
}

/** Flat black, sunk in a dark socket under a brow: painted straight on the cheek it looks like a cartoon. */
function eye(s: Sketch, x: number, y: number, m: number, w: number, h: number): void {
  for (let i = -1; i <= w; i++) for (let j = -2; j <= h + 1; j++) s.dot(x + m * i, y + j, '#1b2b39');
  for (let i = -1; i <= w + 1; i++) for (let j = -4; j < -1; j++) s.dot(x + m * i, y + j, '#233445');
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) s.dot(x + m * i, y + j, C.eye);
}

/** The open mouth: shallow on top, dropped below and a little askew. A round, even one would look cute. */
function gape(s: Sketch, cx: number, cy: number, rx: number, ry: number, bared: boolean): void {
  const gum = Math.max(1, Math.round(ry * 0.16));
  for (let x = Math.round(cx - rx); x <= Math.round(cx + rx); x++) {
    const dx = (x - cx) / rx;
    if (Math.abs(dx) > 1) continue;
    const half = Math.sqrt(Math.max(0, 1 - dx * dx)) * ry, skew = dx * ry * 0.13;
    const top = Math.round(cy - half * 0.58 + skew), bottom = Math.round(cy + half * 1.34 + skew * 0.5);
    for (let y = top; y <= bottom; y++) {
      const dy = (y - cy) / ry, d = dx * dx + dy * dy * 0.55;
      s.over(x, y, d > 0.95 ? '#131c26' : d > 0.8 ? '#e9eff3' : throat(MAW_THROAT, (0.8 - d) / 0.8));
    }
    if (!bared) continue;
    for (let k = 0; k < gum; k++) {
      s.over(x, top + k, k === 0 ? '#7a2030' : '#a8323f');
      if (bottom - k > top + k) s.over(x, bottom - k, k === 0 ? '#7a2030' : '#93293a');
    }
    if (Math.abs(dx) >= 0.94) continue;
    // ragged teeth: the column decides which are long, short or broken off
    const hash = (x * 2654435761) >>> 0;
    if ((hash >>> 5) % 9 === 0) continue;
    const len = Math.max(1, Math.max(2, Math.round(ry * 0.4)) - ((hash >>> 11) % 3) + ((hash >>> 17) % 7 === 0 ? 2 : 0));
    for (let k = 0; k < len; k++) {
      const upper = top + gum + k, lower = bottom - gum - k;
      s.over(x, upper, C.tooth);
      if (lower > upper) s.over(x, lower, C.tooth);
    }
  }
}

/** The same picture after years of fights: a darker back with pale slashes, never across the mouth. */
function scarred(src: Px, seed: number): Px {
  const px = src.clone(), b = px.bytes, r = new Rng(seed);
  for (let i = 0; i < b.length; i += 4) {
    if (!b[i + 3]) continue;
    b[i]! *= 0.86; b[i + 1]! *= 0.88; b[i + 2]! *= 0.92;
  }
  const hide = (x: number, y: number): boolean => {
    const c = px.get(x, y), red = c & 255, green = (c >> 8) & 255, blue = (c >> 16) & 255;
    return c !== 0 && red <= blue && !(red > 235 && green > 235 && blue > 235);
  };
  for (let n = 0; n < 5; n++) {
    const x0 = 8 + r.next() * (px.w - 22), y0 = 4 + r.next() * (px.h * 0.55);
    const len = 5 + r.next() * 9, dx = 0.35 + r.next() * 0.5;
    for (let k = 0; k < len; k++) {
      const x = x0 + dx * k, y = y0 + 0.85 * k;
      if (x >= px.w - 1 || y >= px.h - 1) break;
      if (hide(Math.round(x), Math.round(y))) glaze(px, Math.round(x), Math.round(y), 'rgba(226,238,246,0.85)');
    }
  }
  return px;
}

export const sprLeapBig = leaping(), sprLeapScar = scarred(sprLeapBig, 991);
/** Out flat with the jaws parting, wide open on its side, then over and snapping shut. */
export const ROLL_F = [
  rolling(0, 0.45), rolling(0.18, 0.85), rolling(0.38, 1), rolling(0.58, 1), rolling(0.78, 0.55), rolling(1, 0.12),
];
export const ROLL_S = ROLL_F.map((f, i) => scarred(f, 900 + i));
/** The kill shot, opening. The `_S` pictures are the same with scars, for the later levels. */
export const MAW_F = [maw(0.45), maw(0.8), maw(1)];
export const MAW_S = MAW_F.map((f, i) => scarred(f, 970 + i));
/** The bite, open and shut, and the head-on charge. */
export const sprJaw = maw(0.95, 40, 44), sprJawShut = maw(0, 40, 44), sprGape = maw(0.85, 26, 30);
