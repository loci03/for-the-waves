import { Px } from './px';

/** The game's 5x7 letters: seven rows each, a row's five pixels as one base-32 digit. */
const GLYPHS: Readonly<Record<string, string>> = {
  'A': 'ehhvhhh', 'B': 'uhuhhhu', 'C': 'fgggggf', 'D': 'uhhhhhu', 'E': 'vgugggv', 'F': 'vgugggg', 'G': 'fggnhhf',
  'H': 'hhvhhhh', 'I': 'v44444v', 'J': '72222ic', 'K': 'hisihhh', 'L': 'ggggggv', 'M': 'hrllhhh', 'N': 'hpljhhh',
  'O': 'ehhhhhe', 'P': 'uhhuggg', 'Q': 'ehhhlid', 'R': 'uhhuihh', 'S': 'fgge11u', 'T': 'v444444', 'U': 'hhhhhhe',
  'V': 'hhhhha4', 'W': 'hhhllrh', 'X': 'ha44ahh', 'Y': 'hha4444', 'Z': 'v1248gv', '0': 'ejlllpe', '1': '4c4444e',
  '2': 'eh168gv', '3': 'u11e11u', '4': '26aiv22', '5': 'vgu11he', '6': 'egguhhe', '7': 'v124888', '8': 'ehhehhe',
  '9': 'ehhf11e', '!': '4444404', '?': 'eh16404', '.': '0000004', ',': '0000048', ':': '0400040', '/': '122488g',
  '+': '044v440', '-': '000v000', '\'': '4400000', ' ': '0000000', '>': '8421248', '<': '248g842', '=': '00v0v00',
  '%': 'pq248bj',
};
const COLS = 5, ROWS = 7;

export interface Glyph { face: Px; edge: Px }
const cache = new Map<string, Glyph>();

/**
 * One letter at a whole-number size: its face, and the face grown by a pixel for the
 * outline. Both are white and get their colour when drawn; both have a 1 px margin.
 */
export function glyph(ch: string, sc: number): Glyph {
  const key = ch + sc;
  let g = cache.get(key);
  if (!g) cache.set(key, (g = cut(GLYPHS[ch] ?? GLYPHS['?']!, sc)));
  return g;
}
function cut(code: string, sc: number): Glyph {
  const face = new Px(COLS * sc + 2, ROWS * sc + 2), edge = new Px(face.w, face.h);
  for (let y = 0; y < ROWS; y++) {
    const row = parseInt(code[y]!, 32);
    for (let x = 0; x < COLS; x++) {
      if (!(row & (16 >> x))) continue;
      const X = 1 + x * sc, Y = 1 + y * sc;
      face.fill(X, Y, sc, sc, '#fff');
      edge.fill(X - 1, Y, sc + 2, sc, '#fff').fill(X, Y - 1, sc, sc + 2, '#fff');
    }
  }
  return { face, edge };
}
