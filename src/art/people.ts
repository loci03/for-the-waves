import { Rng } from '../core/rng';
import { Px } from '../gfx/px';
import { Sketch } from './sketch';

/** What one person on the beach looks like. The same look follows them from the towel into the water. */
export interface BeachLook {
  skin: string; hair: string; top: string; bottom: string; towel: string; towel2: string;
  twoPiece: boolean; longHair: boolean; shades: boolean;
}
const SKIN = ['#f0c49a', '#e8a878', '#c98a5a', '#9c6238', '#6b4224'];
const HAIR = ['#e8c04a', '#f2e2a0', '#2a1a12', '#6a4a2a', '#a8341c', '#d8dce4', '#3a2416'];
const SWIM = ['#ff2f6e', '#00c2a8', '#2a6df0', '#ffd23a', '#ff5a1f', '#8a2be2', '#f2f7fa', '#12b04a'];
const TOWEL = ['#ff5a7a', '#39b6ff', '#ffd23a', '#8a2be2', '#12b04a', '#ff8a1f'];

function rollLook(r: Rng): BeachLook {
  const twoPiece = r.chance(0.5);
  return {
    skin: r.pick(SKIN), hair: r.pick(HAIR), top: r.pick(SWIM), bottom: r.pick(SWIM), towel: r.pick(TOWEL), towel2: '#ffffff',
    twoPiece, longHair: r.chance(0.45), shades: r.chance(0.5),
  };
}
export const BEACH_LOOKS: readonly BeachLook[] = (() => {
  const r = new Rng(4242), looks = Array.from({ length: 10 }, () => rollLook(r));
  // one of them is unmistakably the guy with gold hair and sunglasses
  looks[0] = {
    ...looks[0]!, skin: '#e8a878', hair: '#e8c04a', top: '#2a6df0', bottom: '#2a6df0',
    twoPiece: false, longHair: false, shades: true,
  };
  return looks;
})();

type Pose = 'sun' | 'drink' | 'walk1' | 'walk2' | 'flee';

function person(pose: Pose, look: BeachLook): Px {
  const s = new Sketch(9, 12), lying = pose === 'sun';
  if (lying) {
    for (let y = 1; y < 12; y++) s.block(0, y, 8, y, y % 3 === 0 ? look.towel2 : look.towel);
    s.block(0, 0, 8, 0, '#00000022');
  }
  const y0 = lying ? 1 : 0;
  // `reach` pixels either side of the middle
  const band = (y: number, reach: number, col: string): void => s.block(4 - reach, y0 + y, 4 + reach, y0 + y, col);
  const both = (y: number, out: number, col: string): void => { s.dot(4 - out, y0 + y, col); s.dot(4 + out, y0 + y, col); };
  band(0, 0, look.hair);
  band(1, 1, look.hair);
  if (look.longHair) both(2, 2, look.hair);
  band(2, 1, look.shades ? '#14181f' : look.skin);
  if (look.shades) both(2, 2, '#3a4048');
  band(3, 0, look.skin);
  const waist = look.twoPiece ? look.skin : look.top;
  band(4, 2, look.top);
  band(5, 2, waist);
  band(6, 1, waist);
  band(7, 2, look.bottom);
  if (pose === 'drink') {
    both(5, 3, look.skin);
    s.dot(8, y0 + 4, look.skin);
    s.dot(8, y0 + 3, '#ffd23a');
  } else {
    const up = pose === 'flee' ? 2 : 5;
    both(up, 3, look.skin);
    both(up + 1, 3, look.skin);
  }
  both(8, 1, look.skin);
  s.dot(pose === 'walk1' ? 2 : 3, y0 + 9, look.skin);
  s.dot(pose === 'walk2' ? 6 : 5, y0 + 9, look.skin);
  if (pose === 'flee') both(9, 2, look.skin);
  return s;
}

/** Two strokes: one arm reaching, one coming back, legs kicking under a haze of foam. */
function swimmer(look: BeachLook, frame: 0 | 1): Px {
  const s = new Sketch(13, 9), FOAM = '#dff0fa', UNDER = '#5f93ad', f = frame ? 1 : -1;
  s.dot(6, 0, look.hair);
  s.block(5, 1, 7, 1, look.hair);
  s.block(5, 2, 7, 2, look.skin);
  s.dot(6 - 2 * f, 2, look.skin); s.dot(6 - 3 * f, 2, look.skin); s.dot(6 - 4 * f, 1, look.skin); s.dot(6 - 5 * f, 1, FOAM);
  s.dot(6 + 2 * f, 3, look.skin); s.dot(6 + 3 * f, 4, look.skin); s.dot(6 + 4 * f, 4, FOAM);
  s.block(5, 3, 7, 3, look.top);
  s.block(5, 4, 7, 4, UNDER);
  s.dot(6, 5, UNDER);
  s.dot(5 + frame, 6, UNDER); s.dot(7 - frame, 6, UNDER);
  s.dot(4 + 2 * frame, 7, FOAM); s.dot(8 - 2 * frame, 7, FOAM);
  s.dot(6, 8, FOAM);
  return s;
}

/** One picture per look: lying on a towel, sitting with a drink, and running for it. */
export const BEACH_SUN = BEACH_LOOKS.map((l) => person('sun', l));
export const BEACH_SIT = BEACH_LOOKS.map((l) => person('drink', l));
export const BEACH_RUN = BEACH_LOOKS.map((l) => person('flee', l));
/** Two frames per look: walking and swimming. */
export const BEACH_WLK = BEACH_LOOKS.map((l) => [person('walk1', l), person('walk2', l)]);
export const BEACH_SWM = BEACH_LOOKS.map((l) => [swimmer(l, 0), swimmer(l, 1)]);

/** On the end of a tow rope: upright, carving to port, carving to starboard. */
const P_SKIER = { H: '#2a1a12', S: '#e8a878', A: '#e8a878', B: '#ff5a1f', L: '#1d3a5c', W: '#e4f0fa' };
export const SKIER_ROWS = [
  Px.rows([
    '...HHH...',
    '...SSS...',
    '..BBBBB..',
    '.ABBBBBA.',
    '.ABBBBBA.',
    '..BBBBB..',
    '...LLL...',
    '..L...L..',
    '..W...W..',
    '..W...W..',
    '..W...W..',
  ], P_SKIER),
  Px.rows([
    '..HHH....',
    '..SSS....',
    '.BBBBB...',
    'ABBBBBA..',
    'ABBBBB.A.',
    '.BBBBB...',
    '..LLL....',
    '.L...L...',
    '.W...W...',
    'W...W....',
    'W...W....',
  ], P_SKIER),
  Px.rows([
    '....HHH..',
    '....SSS..',
    '...BBBBB.',
    '..ABBBBBA',
    '.A.BBBBBA',
    '...BBBBB.',
    '....LLL..',
    '...L...L.',
    '...W...W.',
    '....W...W',
    '....W...W',
  ], P_SKIER),
];
