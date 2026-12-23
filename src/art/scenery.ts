import { YL } from '../core/palette';
import { Px } from '../gfx/px';

/** Far island on the horizon, a flat shape against the sky. */
export const sprIsle = Px.rows([
  '......................p.......................',
  '.....................pp.p....................',
  '.............p.......ppp.....................',
  '............ppp.....p.pp.p...................',
  '.............p.p......pp.....................',
  '.............pp.......pp.....................',
  '..............p.......p......................',
  '..............p......pp......................',
  '..............pp.....p.......................',
  '...............p....pp.......................',
  '...............IIIIIII.......................',
  '.............IIIIIIIIIII.....................',
  '..........IIIIIIIIIIIIIIII...................',
  '.......IIIIIIIIIIIIIIIIIIIIII................',
  '....IIIIIIIIIIIIIIIIIIIIIIIIIIII.............',
  '.IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII.........',
  'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII.....',
  'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII.',
], { I: '#120a28', p: '#1c1240' });

export const sprLH = Px.rows([
  '...YYY...',
  '..KYYYK..',
  '..KKKKK..',
  '..WWWWW..',
  '..RRRRR..',
  '..WWWWW..',
  '..WWWWW..',
  '..RRRRR..',
  '..WWWWW..',
  '.WWWWWWW.',
  '.WWwWWwW.',
  '.WWWWWWW.',
  '.RRRRRRR.',
  '.WWWWWWW.',
  '.WWwWWwW.',
  '.WWWWWWW.',
  'dWWWWWWWd',
  'ddWWWWWdd',
  'ddddddddd',
  '.ddddddd.',
], { W: '#e8e2d4', w: '#b8b2a4', R: '#c22a4a', Y: YL, K: '#14161d', d: '#3a3428' });

export const sprPalm = Px.rows([
  'gG...Gg',
  'GgG.gGg',
  '.GgGgG.',
  '..GtG..',
  '..Gt...',
  '...t...',
  '...T...',
  '...t...',
  '...T...',
  '..t....',
  '..t....',
], { t: '#6a4a34', T: '#8a6548', g: '#1d6b48', G: '#2a8a5e' });

/** Kelp just under the surface. */
const P_KLP = { g: '#0e3a26', G: '#145238', l: '#1d6b48' };
export const KLP_F = [
  Px.rows([
    '..g....G....g.....',
    '.gGg..gGg..gGg....',
    '..g.l..G..l.g.....',
    '....gGg.gGg.......',
    '.g...G...G...g....',
    'gGg.l.g.g.l.gGg...',
    '.g....G.G....g....',
    '...l.gGgGg.l......',
    '......g.g.........',
    '..................',
  ], P_KLP),
  Px.rows([
    '....g....G........',
    '...gGg..gGg..g....',
    '..l.g.l..G..gGg...',
    '.gGg...gGg...g....',
    '..G..l..G..l......',
    '.g.gGg...gGg.g....',
    'gGg.G..l..G.gGg...',
    '.g.....gGg....g...',
    '........g.........',
    '..................',
  ], P_KLP),
];
