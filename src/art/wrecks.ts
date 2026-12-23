import { Px } from '../gfx/px';
import { Sketch, glaze } from './sketch';

const OUT = '#0a0e14';

/**
 * The SEA WOLF, a broken freighter half out of the water. The stern is solid steel; the tilted bow deck, with
 * the yellow lane down the middle, is a huge ramp.
 */
function freighter(): Px {
  const RUST = '#7a4326', DARK = '#5a2f18';
  const s = new Sketch(44, 92);
  for (let y = 6; y < 88; y++) {
    const half = 4 + 14 * Math.pow(Math.sin(Math.PI * Math.pow((y - 6) / 82, 0.85)), 0.6);
    const mid = 22 + Math.sin(y * 0.06) * 1.5;
    for (let x = Math.round(mid - half); x <= Math.round(mid + half); x++) {
      const f = (x - (mid - half)) / (2 * half), off = Math.abs(f - 0.5);
      s.dot(x, y, y < 30 ? (off < 0.3 ? (y % 4 < 2 ? '#f2b41d' : '#c9950d') : y % 6 < 2 ? DARK : f < 0.5 ? '#6d5142' : '#54402f')
        : y < 38 ? (off < 0.34 ? '#e8f4ff' : '#b9c2c9')   // the lip you launch off
        : f < 0.28 ? '#3d4a56' : f > 0.78 ? '#2a343d' : y % 7 < 2 ? DARK : RUST);
    }
    s.dot(mid - half, y, OUT); s.dot(mid + half, y, OUT);
  }
  // bridge and broken funnel on the stern
  s.block(13, 51, 30, 70, OUT);
  for (let y = 52; y < 70; y++) for (let x = 14; x < 30; x++) s.dot(x, y, (x + y) % 5 === 0 ? DARK : '#6a7482');
  s.block(17, 54, 26, 59, '#1c3a4a');
  s.block(19, 62, 24, 67, DARK);
  for (let x = 6; x < 38; x++) {   // the gash where she broke her back
    const y = 46 + Math.round(Math.sin(x * 0.7) * 1.6);
    s.dot(x, y, OUT); s.dot(x, y + 1, '#151b22');
  }
  for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) {   // chevrons up the ramp
    s.dot(22 - i, 11 + k * 7 + i, '#8a2be2'); s.dot(22 + i, 11 + k * 7 + i, '#8a2be2');
  }
  for (let k = 0; k < 14; k++) for (let i = 0; i < 3 + (k % 4); i++) {   // rust weeping down the plates
    s.dot(5 + ((k * 7) % 34), 40 + ((k * 11) % 40) + i, i % 2 ? '#8a5230' : DARK);
  }
  for (let x = 4; x < 40; x++) {   // algae along the waterline
    const y = 74 + Math.round(Math.sin(x * 0.5) * 2);
    if ((x + y) % 3) s.dot(x, y, '#2f4a33');
  }
  for (let i = 0; i < 22; i++) s.dot(20 + Math.round(i * 0.45), 30 + i, i % 5 === 0 ? '#2a1c12' : '#4a3527');   // snapped mast
  for (let x = 2; x < 42; x += 2) glaze(s, x, x % 4 === 0 ? 89 : 88, 'rgba(232,244,255,0.8)');   // foam
  return s;
}
export const sprWreck = freighter();

/**
 * A downed airliner from above, nose up. The wings are the ramps, so their place in the picture matters.
 * One still has both wings and its tail; the `broken` one lost its right wing and everything behind the cabin.
 */
function airliner(broken: boolean): Px {
  const LIT = '#e9eff4', SKIN = '#c8d2dc', SHADE = '#8d9aa8', DARK = '#5b6672', SOOT = '#2a2f36', GLASS = '#16324a', MID = 48;
  const s = new Sketch(96, 108);
  for (let y = 6; y <= 96; y++) {
    const half = y < 20 ? 2 + 4.5 * Math.pow((y - 6) / 14, 0.6) : y < 74 ? 6.5 : 6.5 - 4.4 * Math.pow((y - 74) / 22, 1.3);
    for (let x = Math.round(MID - half); x <= Math.round(MID + half); x++) {
      const f = (x - MID) / half;
      s.dot(x, y, f < -0.55 ? LIT : f < 0.15 ? SKIN : f < 0.72 ? SHADE : DARK);
    }
  }
  s.block(MID - 3, 10, MID + 3, 16, GLASS);
  for (let y = 26; y < 70; y += 6) { s.dot(MID - 5, y, GLASS); s.dot(MID + 5, y, GLASS); }
  s.block(MID + 7, 20, MID + 7, 90, '#b02a3a');
  const wing = (side: 1 | -1, len: number): void => {
    for (let i = 0; i < len; i++) {
      const y0 = 40 + i * 0.62, thick = 13 - (i / len) * 8.5;
      for (let y = Math.round(y0); y < Math.round(y0 + thick); y++) {
        s.dot(MID + side * (7 + i), y, y < y0 + thick * 0.34 ? LIT : y < y0 + thick * 0.7 ? SKIN : SHADE);
      }
    }
    const engine = MID + side * 20;
    s.block(engine - 3, 50, engine + 3, 52, '#454e59');
    s.block(engine - 3, 53, engine + 3, 59, DARK);
  };
  wing(-1, 34);
  wing(1, broken ? 12 : 34);
  if (broken) {
    for (let y = 80; y <= 96; y++) for (let x = 0; x < s.w; x++) s.set(x, y, 0);
    for (let y = 74; y < 80; y++) for (let x = MID - 6; x <= MID + 6; x++) if ((x + y) % 2 === 0) s.over(x, y, SOOT);
    for (let y = 70; y < 79; y += 3) for (let x = MID - 5; x <= MID + 5; x += 4) s.dot(x, y, DARK);   // bare ribs
  } else {
    for (let i = 0; i < 15; i++) for (const m of [-1, 1]) {
      const y0 = 84 + i * 0.3;
      for (let y = y0; y < y0 + 6 - i * 0.28; y++) s.dot(MID + m * (5 + i), y, i < 8 ? SKIN : SHADE);
    }
    s.block(MID - 2, 78, MID - 1, 95, LIT);
    s.block(MID, 78, MID + 2, 95, SHADE);
  }
  for (let y = 34; y < 66; y++) for (let x = MID - 9; x <= MID + 9; x++) if ((x * 3 + y * 5) % 11 === 0) s.over(x, y, SOOT);
  return s.keyline(OUT);
}
export const sprPlaneA = airliner(false), sprPlaneB = airliner(true);
