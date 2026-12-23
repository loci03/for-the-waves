import { CY, FW, MG, OR, YL } from '../core/palette';
import { Px } from '../gfx/px';

/**
 * The jet ski and its rider, seen from above, nose up. Every picture here is drawn at (-7, -13) from the
 * ski's centre, whatever its size; only `sprSkiNothing` and the loose rider have places of their own, below.
 */
export const P_SKI = {
  K: '#0a0e14',                                                       // outline
  C: CY, M: MG, m: '#96054e', W: FW,                                  // trim
  H: '#dcc6ff', P: '#b48ae8', u: '#6a41a8',                           // hull, light to dark
  R: '#e0283a', r: '#ff6a6a', V: '#141c2a',                           // helmet and visor
  B: '#2a6df0', b: '#1c4ec4', N: '#16389a', S: '#e8a878',             // shirt, shoes, shorts, skin
  G: '#3c4356', O: OR, Y: YL, s: '#101319',                           // bars, nozzle, belly lamp, seat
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
const BELLY_ROWS = [
  '......KMK......',
  '.....KMMMK.....',
  '.....KuPuK.....',
  '....KuPPPuK....',
  '....KuPPPuK....',
  '...KuPPPPPuK...',
  '...KuPPPPPuK...',
  '..KuPPPPPPPuK..',
  '..KuPGGGGGPuK..',
  '..KuPGuGuGPuK..',
  '..KuPGGGGGPuK..',
  '..KuPPPPPPPuK..',
  '..KuPGuGuGPuK..',
  '..KuPPPPPPPuK..',
  '..KuPGuGuGPuK..',
  '..KuPPPPPPPuK..',
  '..KuPPPPPPPuK..',
  '...KuPPPPPuK...',
  '...KuPPPPPuK...',
  '...KuPOOOPuK...',
  '...KuPOYOPuK...',
  '....KuOOOuK....',
  '....KuOYOuK....',
  '.....KuOuK.....',
  '.....KmMmK.....',
  '......KMK......',
];
export const sprSki = Px.rows(SKI_ROWS, P_SKI);
export const sprSkiBelly = Px.rows(BELLY_ROWS, P_SKI);

/** The seated picture with a few rows swapped, and more added below when the rider trails behind. */
function pose(edits: Readonly<Record<number, string>>, below: readonly string[] = []): Px {
  return Px.rows([...SKI_ROWS.map((row, y) => edits[y] ?? row), ...below], P_SKI);
}

/** Body thrown out behind the ski, arms locked on the bars, legs past the nozzle. */
export const sprSkiSuper = pose({
  10: '..KHBBBBBBBuK..',
  11: '..KHBBBBBBBuK..',
  12: '..KHBrRRRrBuK..',
  13: '..KHBBBBBBBuK..',
  14: '..KHBBBBBBBuK..',
}, [
  '...KBVVVBK.....',
  '...KBVVVBK.....',
  '....KVVVK......',
  '...KS...SK.....',
  '..KS.....SK....',
  '.KS.......SK...',
]);
/** Knees up, shoulders in: for spins. */
export const sprSkiTuck = pose({
  10: '..KHBBBBBBBuK..',
  11: '...KBBVVVBBK...',
  12: '...KBrRRRrBK...',
  13: '...KBBrrrBBK...',
  14: '...KHBBBBBuK...',
});
/** One arm flung out wide. */
export const sprSkiOneHand = pose({
  8: 'KSSKHPPPuSSK...',
  9: '.SKHSPPPPPSuK..',
  10: '..KHBBBBBBBuK..',
  11: '..KHBBVVVBBuK..',
  12: '..KHBrRRRrBuK..',
});
/** A leg swung over the seat to the far side. Lopsided on purpose. */
export const sprSkiNac = pose({
  8: '..KSSHPPPuSSKS.',
  9: '..KHSPPPPPSuKS.',
  10: '..KHBBBBBBBuKS.',
  11: '..KHBBVVVBBNNK.',
  12: '..KHBrRRRrBNNK.',
  13: '..KHBrRRRrBBK..',
  14: '..KHBBrrrBBBK..',
});

/* ---------- off the seat ---------- */

/** Holding on at arm's length, the whole body stretched out behind the seat. */
export const sprSkiSkydive = pose({
  8: '..KSPPPPPPPSK..',
  9: '..KSPPPPPPPSK..',
  10: '..KSPsssssPSK..',
  11: '..KSPsGGGsPSK..',
  12: '..KSPsssssPSK..',
  13: '..KSPsGGGsPSK..',
  14: '..KHSsssssSuK..',
  15: '..KHSKVVVKSuK..',
  16: '..KHBKRRRKBuK..',
  17: '...KBBrRrBBK...',
  18: '...KCBBBBBCK...',
  19: '...KCBBBBBCK...',
  20: '...KCNNNNNCK...',
  21: '....KNNPNNK....',
  22: '....KCSPSuK....',
  23: '.....KSPSK.....',
  24: '.....KSMSK.....',
  25: '......SOS......',
}, [
  '.....KSKSK.....',
  '.....KSKSK.....',
  '.....KbKbK.....',
  '......K.K......',
]);
/** Hands on the bars, both legs kicked out over the right side. Three columns wider than the ski, for the feet. */
export const sprSkiCancan = Px.rows([
  ...SKI_ROWS.slice(0, 15).map((row) => row + '...'),
  '..KHPBBBBBPuKKKKK.',
  '..KHPPNNNSSSSSSbbK',
  '...KCPNNSPCK.KKKK.',
  '...KCPNNNSCK......',
  '...KCPPNPPSK......',
  '...KCHPPPuCS......',
  '....KCHPPuK.SK....',
  '....KCHPPuKKbbK...',
  '.....KHPuK..KK....',
  '.....KmMmK........',
  '......KOK.........',
], P_SKI);
/** Leaning back with the legs thrown forward over the bars, heels meeting above the nose. */
export const sprSkiHeel = pose({
  1: '.....KbKbK.....',
  2: '.....KbubK.....',
  3: '....KKSuSKK....',
  4: '....KKSuSKK....',
  5: '...KCKSuSKCK...',
  6: '...KCKSuSKCK...',
  7: '..KWGKSuSKGWK..',
  8: '..KSPKSuSKPSK..',
  9: '..KSPKSuSKPSK..',
  10: '..KSPKSuSKPSK..',
  11: '..KSPKSuSKPSK..',
  12: '..KHSsNNNsSuK..',
  13: '..KHPBBBBBPuK..',
  14: '..KHPBBBBBPuK..',
  15: '..KHPKRRRKPuK..',
  16: '..KHPKrRrKPuK..',
  17: '...KCPKKKPCK...',
  18: '...KCPPPPPCK...',
  19: '...KCPPPPPCK...',
});
/** Nobody on it. */
export const sprSkiEmpty = pose({
  8: '..KHPPPPPPPuK..',
  9: '..KHPPPPPPPuK..',
  10: '..KHPsssssPuK..',
  11: '..KHPsGGGsPuK..',
  12: '..KHPsssssPuK..',
  13: '..KHPsGGGsPuK..',
  14: '..KHPsssssPuK..',
  15: '..KHPPPPPPPuK..',
  16: '..KHPPPPPPPuK..',
  17: '...KCPPPPPCK...',
  18: '...KCPPPPPCK...',
  19: '...KCPPPPPCK...',
});
/** The rider alone, arms and legs spread. */
export const sprRiderNothing = Px.rows([
  '....KKK....',
  '...KVVVK...',
  '...KRRRK...',
  '.K.KrRrK.K.',
  'KSKKBBBKKSK',
  '.KSBBBBBSK.',
  '..KBBBBBK..',
  '...KNNNK...',
  '..KSKKKSK..',
  '.KSK...KSK.',
  'KbK.....KbK',
  'KK.......KK',
], P_SKI);
/** Top-left corner of the loose rider from the ski's centre: let go at full stretch, and over the seat. */
export const RIDER_OUT = { x: -15, y: -23 } as const, RIDER_SEAT = { x: -5, y: -3 } as const;
/** Ski and rider at full stretch in one picture, for shadows and trails. Its top-left corner is RIDER_OUT. */
export const sprSkiNothing = new Px(-7 - RIDER_OUT.x + sprSkiEmpty.w, -13 - RIDER_OUT.y + sprSkiEmpty.h)
  .draw(sprSkiEmpty, -7 - RIDER_OUT.x, -13 - RIDER_OUT.y).draw(sprRiderNothing, 0, 0);

/* ---------- looks ---------- */

/** Hands off the bars, both fists up, after a combo landing. */
function cheering(base: Px): Px {
  const px = base.clone();
  for (const x of [1, 12]) for (let i = 0; i < 4; i++) px.set(x + (i & 1), 8 + (i >> 1), 0);
  for (const x of [0, 12]) px.fill(x, 4, 3, 1, P_SKI.K).fill(x, 9, 3, 1, P_SKI.K);
  for (const x of [1, 12]) px.fill(x, 5, 2, 4, P_SKI.S).fill(x, 5, 2, 1, FW);
  return px;
}
export const sprSkiCele = cheering(sprSki);

/** Paint jobs the crate can roll, in the order you win them. `ov` swaps hull and trim colours. */
export const PAINTS: readonly { name: string; ov: Readonly<Record<string, string>> }[] = [
  { name: 'INFERNO', ov: { H: '#ff8a5c', P: '#e0431f', u: '#6d1a0b', C: '#ffb300', M: '#ffe600', m: '#9a8a10' } },
  { name: 'VENOM', ov: { H: '#7ef0a4', P: '#39c46a', u: '#12522a', C: '#c8ff00', M: '#00ffc8', m: '#00a383' } },
  { name: 'MIDNIGHT', ov: { H: '#5a6690', P: '#2b3350', u: '#0f1322', C: '#7d5bff', M: '#ff3fa4', m: '#a3186a' } },
  { name: 'SUNBURST', ov: { H: '#ffe98a', P: '#ffcf3a', u: '#8a6300', C: '#ff6b00', M: '#ff0080', m: '#96054e' } },
];
export const PAINT_SPR = PAINTS.map((p) => Px.rows(SKI_ROWS, { ...P_SKI, ...p.ov }));
export const PAINT_BELLY = PAINTS.map((p) => Px.rows(BELLY_ROWS, { ...P_SKI, ...p.ov }));
