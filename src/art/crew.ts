import { Px } from '../gfx/px';
import { P_SKI, SKI_ROWS } from './ski';
import { bareheaded, paintBox } from './ski3d';

/* ---------- other people on skis: the player's rows in their own colours ---------- */

type Colours = Readonly<Record<string, string>>;
const NPC_BASE: Colours = {
  H: '#39404f', P: '#242936', u: '#10131a', B: '#1a2030', N: '#141824', S: '#c9986a', G: '#2c3240',
};
const onSki = (own: Colours): Px => Px.rows(SKI_ROWS, { ...P_SKI, ...own });

/** The rivals: VIPER, ACID, SOL and GHOST. Dark hulls; helmet, visor, shirt and skin tell them apart. */
const NPC_COLOURS: readonly Colours[] = [
  {
    ...NPC_BASE, R: '#FF0080', r: '#ff6ab8', C: '#FF0080', M: '#FFE600', m: '#9a8a10',
    B: '#1d7a4a', S: '#8d5a34', V: '#2a0a18',
  },
  {
    ...NPC_BASE, R: '#00FF85', r: '#7dffc0', C: '#00FF85', M: '#FF6B00', m: '#963e05',
    B: '#7a1d5a', S: '#f0c49a', V: '#04241a',
  },
  {
    ...NPC_BASE, R: '#FFE600', r: '#fff29a', C: '#FFE600', M: '#00F5FF', m: '#0a89a8',
    B: '#1d3a7a', S: '#6b4224', V: '#2a2404',
  },
  {
    ...NPC_BASE, R: '#E8F4FF', r: '#ffffff', C: '#c9d4e0', M: '#FF0080', m: '#96054e',
    B: '#7a3a1d', S: '#c98a5a', V: '#3a4048',
  },
];
/** The mischief rider: hot pink hull, blonde, white top. All smiles to your face. */
const PINK_COLOURS: Colours = {
  ...NPC_BASE, P: '#ff4fa3', u: '#8d1a4e', R: '#ffe600', r: '#fff29a', C: '#ff9ed2',
  B: '#f2f7fa', M: '#00F5FF', m: '#0a89a8', S: '#f0c49a',
};
/** The Raider: green hull, black rider, a green stripe on the helmet. */
const RAIDER_COLOURS: Colours = {
  P: '#1f8a42', u: '#0d3f1f', C: '#39ff8a', M: '#39ff8a', m: '#0a6a3a',
  R: '#12171c', r: '#39ff8a', B: '#171d22', N: '#10151a', S: '#c9986a', G: '#2c3240',
};
/** Flat pictures of them, for the results and the shark's meals; and their paint boxes for the ski made of cubes. */
export const NPC_SKINS = NPC_COLOURS.map(onSki), sprPink = onSki(PINK_COLOURS), sprRaider = onSki(RAIDER_COLOURS);
export const NPC_BOX = NPC_COLOURS.map(paintBox), PINK_BOX = paintBox(PINK_COLOURS), RAIDER_BOX = paintBox(RAIDER_COLOURS);
/** The colours of the rivals' helmets, and the rivals without them. */
export const LIDS = NPC_COLOURS.map((c) => c.R!);
export const NPC_BARE = ['#2a1a12', '#6b3a1c', '#14100e', '#c08a3a'].map((hair, i) => bareheaded(NPC_BOX[i]!, hair));

const HEART = [
  '.MM.MM.',
  'MMMMMMM',
  'MMMMMMM',
  '.MMMMM.',
  '..MMM..',
  '...M...',
];
/** What the mischief rider blows at you: two frames, hot and pale. */
export const HEART_F = [Px.rows(HEART, { M: '#ff4fa3' }), Px.rows(HEART, { M: '#ff9ed2' })];

/* ---------- the law ---------- */

/** Harbour patrol: white hull, blue bands, light bar on the cabin. */
export const sprPolice = Px.rows([
  '......d......',
  '.....dWd.....',
  '....dWWWd....',
  '...dWWWWWd...',
  '...dWWWWWd...',
  '..dWWWWWWWd..',
  '..dWBBBBBWd..',
  '..dWWWWWWWd..',
  '..dWKKKKKWd..',
  '..dWKCCCKWd..',
  '..dWKKKKKWd..',
  '..dWWWWWWWd..',
  '..dWBBBBBWd..',
  '..dWWWWWWWd..',
  '..dWWGGGWWd..',
  '..dWWGGGWWd..',
  '..dWWWWWWWd..',
  '..dWBBBBBWd..',
  '..dWWWWWWWd..',
  '..dWWWWWWWd..',
  '..dKKKKKKKd..',
  '...dKKKKKd...',
  '...dKKKKKd...',
  '....ddddd....',
  '.....www.....',
  '......w......',
  '.............',
  '.............',
  '.............',
  '.............',
], { W: '#eef3f8', K: '#141a22', B: '#1c46b8', C: '#39b6ff', G: '#3c4657', d: '#0a0e14', w: '#b3c3d2' });

/** Military gunboat: olive hull, armour plate, deck gun. */
export const sprMilitary = Px.rows([
  '......d......',
  '.....dGd.....',
  '....dGGGd....',
  '...dGGGGGd...',
  '...dGDDDGd...',
  '..dGGDDDGGd..',
  '..dGSSSSSGd..',
  '..dGGGGGGGd..',
  '..dGKKKKKGd..',
  '..dGKWWWKGd..',
  '..dGKKKKKGd..',
  '..dGGGGGGGd..',
  '..dGSSSSSGd..',
  '..dGGDDDGGd..',
  '..dGGDDDGGd..',
  '..dGGGGGGGd..',
  '..dGSSSSSGd..',
  '..dGGGGGGGd..',
  '..dGGKKKGGd..',
  '..dGGKKKGGd..',
  '..dKKKKKKKd..',
  '...dKKKKKd...',
  '...dKKKKKd...',
  '....ddddd....',
  '.....www.....',
  '......w......',
  '.............',
  '.............',
  '.............',
  '.............',
], { G: '#4a5638', K: '#161b14', D: '#68764f', W: '#c8d0b8', d: '#0a0e08', S: '#2a3220', w: '#b3c3d2' });

/** Attack helicopter without its rotor, which the scene spins. */
export const sprHeli = Px.rows([
  '........d........',
  '.......dGd.......',
  '......dGCGd......',
  '.....dGCCCGd.....',
  '.....dGCCCGd.....',
  '....dGGGGGGGd....',
  '...dGGGGGGGGGd...',
  '..dGGDDDDDGGGd...',
  '..dGGDDDDDGGGd...',
  '..dGGGGGGGGGGd...',
  '...dGGGGGGGGd....',
  '....dGGGGGGd.....',
  '.....dGGGGd......',
  '.....dGGGGd......',
  '......dGGd.......',
  '......dGGd.......',
  '......dGGd.......',
  '.....dGGGGd......',
  '....dGdddGd......',
  '....dd...dd......',
  '.................',
], { G: '#4a5638', D: '#68764f', C: '#1c3a4a', d: '#0a0e08' });

/** A coil of barbed wire laid across the water. */
export const sprWire = Px.rows([
  '..K...K...K...K...K...K.',
  '.KGK.KGK.KGK.KGK.KGK.KGK',
  'KGWGKGWGKGWGKGWGKGWGKGWG',
  'GWGGGWGGGWGGGWGGGWGGGWGG',
  'KGWGKGWGKGWGKGWGKGWGKGWG',
  '.KGK.KGK.KGK.KGK.KGK.KGK',
  '..K...K...K...K...K...K.',
], { K: '#2a2f38', G: '#6a7482', W: '#c8d4e0' });
