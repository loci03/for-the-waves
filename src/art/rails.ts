import { FW } from '../core/palette';
import { Px } from '../gfx/px';

/**
 * Grind rails: a teal pipe on short steel posts. The scene draws the pipe itself, piece by piece. Across a
 * seven-pixel pipe the colours go edge, light, light, shine, base, base, edge, with the light on the left.
 */
export const RAIL = { edge: '#06222b', base: '#1f9393', light: '#51ece3', shine: '#e6fffb' } as const;

/** Stands on the water, so never turn it. The pipe rests on the middle of the top row; the foam is the waterline. */
export const sprRailPost = Px.rows([
  '....KKKKK....',
  '....KLGDK....',
  '....KLGDK....',
  '....KLGDK....',
  '...KKLGDKK...',
  '..KLLGGGDDK..',
  '..KLGGGGDDK..',
  '.wKLGGGDDDKw.',
  'wWKKLGGDDKKWw',
  'W..KKKKKKK..W',
  'wW.........Ww',
  '.wWWw.w.wWWw.',
  '...wwWWWww...',
], { K: '#0b1017', L: '#d2d4e0', G: '#9da2b2', D: '#686c80', W: FW, w: '#9fc8d8' });

/** Flared cap for either end of the pipe. Drawn with the rail running down from the middle of its bottom row. */
export const sprRailEnd = Px.rows([
  '..KKKKKKK..',
  '.KlllssbbK.',
  'KlllllsbbbK',
  'KlllllsbbbK',
  '.KKllsbbKK.',
  '..KllsbbK..',
], { K: RAIL.edge, l: RAIL.light, s: RAIL.shine, b: RAIL.base });
