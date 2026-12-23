import { CY, FW, MG, OR, YL } from '../core/palette';
import { Px } from '../gfx/px';

/**
 * The jet ski and its rider, seen from above, nose up, drawn at (-7, -13) from the ski's centre. In the shark's jaws and on
 * the results it is this flat picture; everywhere else it is made of cubes in the same colours, see ski3d.ts.
 */
export const P_SKI = {
  K: '#0a0e14',                                                       // outline
  C: CY, M: MG, m: '#96054e', W: FW,                                  // trim
  H: '#dcc6ff', P: '#b48ae8', u: '#6a41a8',                           // hull, light to dark
  R: '#e0283a', r: '#ff6a6a', V: '#141c2a',                           // helmet and visor
  B: '#2a6df0', b: '#1c4ec4', N: '#16389a', S: '#e8a878',             // shirt, shoes, shorts, skin
  G: '#3c4356', O: OR, Y: YL, s: '#101319',                           // bars, nozzle, lamps, seat
} as const;
export const SKI_ROWS = [
  '......KMK......',
  '.....KMMMK.....',
  '.....KmMmK.....',
  '....KCHPPCK....',
  '....KCHPPuK....',
  '...KCHPPPuCK...',
  '...KCHPPPuCK...',
  '..KWGGGGGGGWK..',
  '..KSSHPPPuSSK..',
  '..KHSPPPPPSuK..',
  '..KHBBBBBBBuK..',
  '..KHBBVVVBBuK..',
  '..KHBrRRRrBuK..',
  '..KHBrRRRrBuK..',
  '..KHBBrrrBBuK..',
  '..KHPBBBBBPuK..',
  '..KHPPNNNPPuK..',
  '...KCPNNNPCK...',
  '...KCPNNNPCK...',
  '...KCPPNPPCK...',
  '...KCHPPPuCK...',
  '....KCHPPuK....',
  '....KCHPPuK....',
  '.....KHPuK.....',
  '.....KmMmK.....',
  '......KOK......',
];
export const sprSki = Px.rows(SKI_ROWS, P_SKI);

/** Paint jobs the crate can roll, in the order you win them. `ov` swaps hull and trim colours. */
export const PAINTS: readonly { name: string; ov: Readonly<Record<string, string>> }[] = [
  { name: 'INFERNO', ov: { H: '#ff8a5c', P: '#e0431f', u: '#6d1a0b', C: '#ffb300', M: '#ffe600', m: '#9a8a10' } },
  { name: 'VENOM', ov: { H: '#7ef0a4', P: '#39c46a', u: '#12522a', C: '#c8ff00', M: '#00ffc8', m: '#00a383' } },
  { name: 'MIDNIGHT', ov: { H: '#5a6690', P: '#2b3350', u: '#0f1322', C: '#7d5bff', M: '#ff3fa4', m: '#a3186a' } },
  { name: 'SUNBURST', ov: { H: '#ffe98a', P: '#ffcf3a', u: '#8a6300', C: '#ff6b00', M: '#ff0080', m: '#96054e' } },
];
