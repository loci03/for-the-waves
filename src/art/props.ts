import { lerp } from '../core/math';
import { CY, FW, MG, YL } from '../core/palette';
import { Px } from '../gfx/px';
import { Sketch, glaze } from './sketch';

/** A gold ring `wide` pixels across: narrower ones are the same ring turning away. */
function ring(wide: number): Px {
  const s = new Sketch(13, 11), hole = wide > 6 ? 0.42 : wide > 3 ? 0.2 : -1;
  for (let y = 0; y < 11; y++) for (let x = 0; x < 13; x++) {
    const dx = (x - 6) / (wide / 2), dy = (y - 5) / 5, d = dx * dx + dy * dy;
    if (d <= 1 && d >= hole) s.dot(x, y, y <= 3 && x <= 6 ? FW : y >= 8 ? '#c98a00' : YL);
  }
  return s;
}
export const RING_F = [ring(13), ring(9), ring(5), ring(2.4)];

const BUOY = [
  '....Y......',
  '....Y......',
  '...KKK.....',
  '..KMMMK....',
  '.KMMMMMK...',
  '.KWWWWWK...',
  '.KMMMMMK...',
  '.KMMMMMK...',
  '..KMMMK....',
  '...KKK.....',
  '..dwwwd....',
  '.dwwwwwd...',
  '..ddddd....',
  '...........',
];
const P_BUOY = { M: MG, W: FW, w: '#b9c6d8', K: '#14161d', Y: YL, d: '#0a2040' };
export const sprBuoy = Px.rows(BUOY, P_BUOY);
/** The checkpoint: the same buoy in gold and black. */
export const sprCP = Px.rows(BUOY, { ...P_BUOY, M: YL, W: '#0b0d12', Y: CY });

/** Checkered race flag on a mast, fluttering. */
const P_FLAG = { W: '#ffffff', K: '#14161d', P: '#c9d6e0', p: '#7a8a9a' };
export const FLAG_F = [
  Px.rows([
    'PWKWKWKWK..',
    'PKWKWKWKWK.',
    'PWKWKWKWKW.',
    'PKWKWKWKW..',
    'PWKWKWKW...',
    'P..........',
    'P..........',
    'p..........',
    'p..........',
  ], P_FLAG),
  Px.rows([
    'PKWKWKWKW..',
    'PWKWKWKWK..',
    'PKWKWKWKWK.',
    'PWKWKWKWKW.',
    'PKWKWKWK...',
    'P..........',
    'P..........',
    'p..........',
    'p..........',
  ], P_FLAG),
];

export const sprLog = Px.rows([
  '..dbbbbbbbbbbbbbbbbbbbd...',
  '.dbBBBbBBBBBbBBBBBBbBBbd..',
  'dbBBdBBBBdBBBBBdBBBBBBbbd.',
  'dbBBBBBdBBBBBBBBBBdBBBBbd.',
  '.dbBBBBBBBdBBBBBBBBBBbd...',
  '..ddbbBBBBBBBBbBBBbbdd....',
  '.wW.wddddddddddddddw.Ww...',
  '..w....w..ww...w..w.......',
], { B: '#4a3527', b: '#6b4c36', d: '#2e2018', w: '#9fc8d8', W: FW });

/** Mystery crate: a floating strongbox with a question mark. */
export const sprCrate = Px.rows([
  '..KKKKKKKK..',
  '.KDDDDDDDDK.',
  'KDWWWWWWWWDK',
  'KDWKKQQKKWDK',
  'KDWKQQQQKWDK',
  'KDWKKKQQKWDK',
  'KDWWKKQQKWDK',
  'KDWWWKKKWWDK',
  'KDWWWKQKWWDK',
  'KDWWWWWWWWDK',
  '.KDDDDDDDDK.',
  '..KKKKKKKK..',
  '.wwww..wwww.',
], { W: '#e8c840', w: '#a8860f', K: '#2a2013', D: '#4a3a1c', Q: '#ffffff' });

/** The mischief rider's fake: pinker, with a ribbon and a bow. A small tell that you can learn to spot. */
function gifted(crate: Px): Px {
  const px = crate.clone(), b = px.bytes, cx = Math.floor(px.w / 2);
  for (let i = 0; i < b.length; i += 4) {
    if (!b[i + 3]) continue;
    b[i] = b[i]! * 1.12 + 40;
    b[i + 1]! *= 0.72;
    b[i + 2] = b[i + 2]! * 0.9 + 46;
  }
  px.fill(cx - 1, 0, 2, px.h, '#ff4fa3').fill(0, Math.floor(px.h / 2) - 1, px.w, 2, '#ff4fa3');
  return px.fill(cx - 3, 0, 2, 2, '#ffd0e6').fill(cx + 1, 0, 2, 2, '#ffd0e6');
}
export const sprCrateFake = gifted(sprCrate);

/** A floating jump ramp seen from behind: narrow lip at the top, hazard strips, two chevrons and foam. */
function ramp(w: number, h: number, mega: boolean): Px {
  const px = new Px(w, h), strip = mega ? MG : '#d4256a', arrow = mega ? '#8a2be2' : '#8a5a00';
  for (let y = 0; y < h; y++) {
    const t = y / h, wide = Math.round(lerp(w * 0.42, w, t)), x0 = Math.round((w - wide) / 2);
    px.fill(x0, y, wide, 1, y < 2 ? FW : y === 2 ? CY : t < 0.3 ? '#ffd84a' : '#f2b41d');
    px.fill(x0, y, 1, 1, CY).fill(x0 + wide - 1, y, 1, 1, CY);
    if (y > 4 && y < h - 3 && (y + (mega ? 0 : 2)) % 8 < 2) {
      const sw = Math.max(2, Math.round(wide * 0.14));
      px.fill(w / 2 - wide * 0.3, y, sw, 1, strip).fill(Math.round(w / 2 + wide * 0.3 - sw), y, sw, 1, strip);
    }
  }
  const cx = Math.round(w / 2), cy = Math.round(h * 0.42);
  for (const y of [cy, cy + 5]) for (let i = 0; i < (mega ? 6 : 4); i++) {
    px.fill(cx - i, y + i, 1, 1, arrow).fill(cx + i, y + i, 1, 1, arrow);
  }
  for (let x = 0; x < w; x += 2) glaze(px, x, h - (x % 3 === 0 ? 2 : 1), 'rgba(232,244,255,0.85)');
  return px;
}
export const sprKicker = ramp(25, 20, false), sprMega = ramp(39, 28, true);
