import { clamp } from '../core/math';
import { Px } from '../gfx/px';
import { Sketch, Torso } from './sketch';

/** Barracuda from above, for swimming, and from the side, for the leap. */
const P_BAR = { D: '#3f7a63', G: '#94c9ad', L: '#e6f5ec', d: '#14231d', E: '#0b0f0d', T: '#ffffff' };
export const sprBarra = Px.rows([
  '...d...',
  '...G...',
  '..dGd..',
  '..GGG..',
  '..GEG..',
  '.dGGGd.',
  '.GGLGG.',
  '.GGLGG.',
  '.dGLGd.',
  'dGGLGGd',
  '.GGLGG.',
  '.GGLGG.',
  '.dGLGd.',
  '..GGG..',
  '..GGG..',
  '..dGd..',
  '..dGd..',
  '.d.G.d.',
  'd..G..d',
  'd..d..d',
], P_BAR);
export const sprBarraSide = Px.rows([
  'd....................d',
  'dd.........dd........d',
  '.dDddddddddDDdddddddd.',
  'dDDDGGGGGGGGGGGGGGGGE.',
  'dDLLGGGGGGGGGGGGGGGTT.',
  '.dLLLLLLLLLLLLLLLLLTd.',
  'dd.........dd........d',
  'd....................d',
], P_BAR);

/** Alligator from above, and lurking with only the eyes and snout out of the water. */
const P_GAT = { G: '#2f6b3a', g: '#1b4325', r: '#3f8a4c', d: '#122e19', Y: '#ffd23a', E: '#0e1f14' };
export const sprGator = Px.rows([
  '...ddd...',
  '..dGGGd..',
  '..dGEGd..',
  '..dGGGd..',
  '.dGYGYGd.',
  '.dGrGrGd.',
  'dGGGGGGGd',
  'dGGrGrGGd',
  'gGGGGGGGg',
  '.dGrGrGd.',
  '.dGGGGGd.',
  'gGGGGGGGg',
  '.dGrGrGd.',
  '.dGGGGGd.',
  '..dGrGd..',
  '..dGGGd..',
  '..dGrGd..',
  '..dGGGd..',
  '...dGd...',
  '...dGd...',
  '...ddd...',
  '....d....',
], P_GAT);
export const sprGatorLurk = Px.rows([
  '....d....',
  '...dGd...',
  '..dGGGd..',
  '.dGYGYGd.',
  '..dGGGd..',
  '...ddd...',
], P_GAT);

/** Bottlenose in mid leap, nose to the right. */
function dolphin(): Px {
  const TOP = '#3f6a92', MID = '#5f8cb5', EYE = '#05070c';
  const s = new Sketch(46, 30);
  const b = new Torso(9, 43,
    (t) => 17 + (-5.5 * Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), 0.9)) - 2.5 * clamp(t, 0, 1)),
    (t) => (t <= 0 || t >= 1 ? 0
      : t > 0.88 ? 2.1 * (1 - (t - 0.88) / 0.12) + 0.6   // the beak
      : 6.9 * Math.pow(Math.sin(Math.PI * Math.pow(t / 0.88, 1.15)), 0.7)), 0.95);
  b.fill(s, 0.4, (f) => (f < 0.32 ? TOP : f < 0.52 ? MID : f < 0.66 ? '#9fc2da' : f > 0.92 ? '#c8b9ab' : '#e9dfd4'));
  s.tri(23, b.top(23), 30, b.top(30), 19, b.spine(24) - 14, TOP);         // hooked dorsal
  s.tri(28, b.bottom(28), 34, b.bottom(34), 25, b.spine(30) + 12, MID);   // pectoral
  const root = b.spine(11);
  s.block(8, root - 2.5, 11, root + 2.5, MID);
  s.tri(11, root - 3, 11, root + 3, 2, root - 8, TOP);                    // flukes
  s.tri(11, root - 3, 11, root + 3, 2, root + 8, MID);
  for (let x = 36; x <= 42; x++) s.dot(x, b.bottom(x) - 0.5, '#26445e');   // the smile
  const eye = b.spine(34) - 2;
  s.dot(34, eye, EYE); s.dot(35, eye, EYE); s.dot(34, eye - 1, EYE);
  s.dot(35, eye - 1, '#cfe4f0');
  for (let x = 16; x < 30; x += 2) s.dot(x, b.top(x) + 1.5, '#b8dcf0');    // wet shine along the back
  return s.keyline('#101c2a');
}
export const sprDolphinBig = dolphin(), sprDolphinFlip = sprDolphinBig.flipX();

/** The little ones out by the horizon: rising and falling. */
const P_DOL = { D: '#4a6a8a', d: '#2e4a66', L: '#9fc8d8', E: '#0b0d12' };
export const DOL_F = [
  Px.rows([
    '......ddd........',
    '....ddDDDdd..d...',
    '...dDDDDDDDddd...',
    '..dDDDDDDDDDd....',
    '.dLDDEDDDDDDdd...',
    '.dLLDDDDDDdd.....',
    '..dLLLDDDd.......',
    '...ddddd.........',
    '.................',
    '.................',
  ], P_DOL),
  Px.rows([
    '.................',
    '......ddd....d...',
    '....ddDDDdd.dd...',
    '...dDDDDDDDdd....',
    '..dDDDDDDDDDd....',
    '.dLDDEDDDDDdd....',
    '.dLLDDDDDdd......',
    '..dLLLDDd........',
    '...ddddd.........',
    '.................',
  ], P_DOL),
];

const P_FISH = { b: '#7fd4e8', d: '#2f7f96', l: '#d8f2fa' };
export const FISH_F = [
  Px.rows([
    '..bbb..',
    '.bblbb.',
    'dbbbbbd',
    '.bbbbb.',
    '..ddd..',
  ], P_FISH),
  Px.rows([
    '..bbb..',
    '.bbbbb.',
    'dbblbbd',
    '.bbbbb.',
    '...dd..',
  ], P_FISH),
];

const P_GULL = { W: '#e8f4ff', G: '#8a9bb0' };
export const GULL_F = [
  Px.rows([
    'W.......W',
    'WW.....WW',
    '.WWGGGWW.',
    '...GGG...',
    '.........',
  ], P_GULL),
  Px.rows([
    '.........',
    '...GGG...',
    '.WWGGGWW.',
    'WW.....WW',
    'W.......W',
  ], P_GULL),
];
