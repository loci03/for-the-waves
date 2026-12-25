/* The 21 tracks, one per level: seven zones of three acts. Each act keeps its zone's sound but has its own key,
   chords, melody and drums. Everything sits on a grid of 16th notes, sixteen to the bar. */

export type Chord = 'min' | 'min7' | 'maj' | 'maj7' | 'dom7';
export interface Song {
  title: string; bpm: number;
  /** How late the off-beat 16ths fall, as a share of a 16th. */
  swing: number;
  /** One chord per bar: MIDI root and kind. */
  chords: readonly (readonly [root: number, kind: Chord])[];
  pad: { wave: OscillatorType; vol: number };
  /** '1' is the root, '2' an octave up, '5' the fifth. */
  bass: { wave: OscillatorType; vol: number; beat: string };
  /** `order` picks the chord tones, one per 16th. `oct` is in semitones. */
  arp: { wave: OscillatorType; vol: number; beat: string; order: readonly number[]; oct: number };
  /** Two four-bar phrases, played in turn: MIDI notes, 0 is a rest. */
  lead: { wave: OscillatorType; vol: number; a: readonly number[]; b: readonly number[] };
  /** Kick and snare change pattern with the lead's phrase. */
  drums: { kick: readonly [string, string]; snare: readonly [string, string]; hat: string; ride: string; hatVol: number };
}

export const midiHz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

const CHORDS: Record<Chord, readonly number[]> = {
  min: [0, 3, 7, 12], min7: [0, 3, 7, 10], maj: [0, 4, 7, 12], maj7: [0, 4, 7, 11], dom7: [0, 4, 7, 10],
};
/** The four notes of a chord, as semitones above its root. */
export const chordTones = (kind: Chord): readonly number[] => CHORDS[kind];

const NOTE: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** Four bars of 16ths: 'a4' is a note (c4 = 60, '#' sharpens), '.' a rest, '|' a bar line for the reader. */
function tune(score: string): number[] {
  return score.split(' ').filter(tok => tok !== '|').map(tok => {
    if (tok === '.') return 0;
    const sharp = tok[1] === '#' ? 1 : 0;
    return NOTE[tok[0]!]! + sharp + (Number(tok[1 + sharp]) + 1) * 12;
  });
}

export const SONGS: readonly Song[] = [
  // SUNSET BAY: eighties outrun
  {
    title: 'CHROME SUNSET', bpm: 128, swing: 0,
    chords: [[57, 'min'], [65, 'maj'], [60, 'maj'], [67, 'maj']],
    pad: { wave: 'sawtooth', vol: 0.02 },
    bass: { wave: 'sawtooth', vol: 0.15, beat: '1.1.2.1.1.1.2.1.' },
    arp: { wave: 'square', vol: 0.022, beat: '1.1.1.1.1.1.1.1.', order: [0, 2, 1, 3], oct: 0 },
    lead: {
      wave: 'sawtooth', vol: 0.05,
      a: tune(
        'a4 . . . c5 . e5 . d5 . . . a4 . . . | g4 . . . b4 . d5 . c5 . . . g4 . . .' +
        ' | e4 . g4 . c5 . . . b4 . . . a4 . . . | d5 . c5 . b4 . . . a4 . . . . . . .',
      ),
      b: tune(
        'e5 . . . d5 . c5 . b4 . . . c5 . d5 . | e5 . . . g5 . e5 . d5 . . . b4 . . .' +
        ' | c5 . e5 . g5 . . . f5 . e5 . d5 . . . | e5 . d5 . c5 . b4 . a4 . . . . . . .',
      ),
    },
    drums: {
      kick: ['1...1...1...1...', '1...1...1..11...'], snare: ['....1.......1...', '....1.......1...'],
      hat: '..1...1...1...1.', ride: '....1.......1...', hatVol: 0.024,
    },
  },
  {
    title: 'NIGHT DRIVE', bpm: 132, swing: 0,
    chords: [[57, 'min'], [67, 'maj'], [65, 'maj'], [64, 'dom7']],
    pad: { wave: 'triangle', vol: 0.022 },
    bass: { wave: 'sawtooth', vol: 0.16, beat: '1..12..11..12...' },
    arp: { wave: 'square', vol: 0.024, beat: '1.1.1.1.1.1.1.1.', order: [0, 1, 2, 3], oct: 0 },
    lead: {
      wave: 'sawtooth', vol: 0.05,
      a: tune(
        'c5 . b4 . a4 . . . e5 . . . d5 . . . | b4 . a4 . g#4 . . . b4 . . . e5 . . .' +
        ' | a4 . c5 . e5 . d5 . c5 . b4 . a4 . . . | g#4 . b4 . a4 . . . . . . . . . . .',
      ),
      b: tune(
        'a5 . . . g5 . e5 . d5 . c5 . b4 . . . | c5 . e5 . a5 . . . g5 . . . e5 . . .' +
        ' | f5 . e5 . d5 . c5 . b4 . g#4 . a4 . . . | . . e5 . a5 . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1...1...1...1...', '1..11...1...1.1.'], snare: ['....1.......1...', '....1.......1...'],
      hat: '1.1.1.1.1.1.1.1.', ride: '................', hatVol: 0.022,
    },
  },
  {
    title: 'AFTERBURN', bpm: 136, swing: 0,
    chords: [[62, 'min'], [70, 'maj'], [65, 'maj'], [60, 'maj']],
    pad: { wave: 'sawtooth', vol: 0.018 },
    bass: { wave: 'sawtooth', vol: 0.17, beat: '1.121.121.121.12' },
    arp: { wave: 'square', vol: 0.02, beat: '1111111111111111', order: [0, 2, 3, 2], oct: 0 },
    lead: {
      wave: 'sawtooth', vol: 0.052,
      a: tune(
        'd5 . f5 . a5 . . . g5 . f5 . d5 . . . | a#4 . d5 . f5 . . . a4 . . . f5 . . .' +
        ' | c5 . e5 . g5 . . . f5 . e5 . c5 . . . | d5 . f5 . a5 . g5 . f5 . . . . . . .',
      ),
      b: tune(
        'a5 . . . a#5 . a5 . g5 . f5 . d5 . . . | f5 . a5 . d6 . . . c6 . a#5 . a5 . . .' +
        ' | g5 . f5 . e5 . d5 . c5 . a4 . d5 . . . | f5 . a5 . d6 . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1...1..11...1...', '1.1.1..11.1.1..1'], snare: ['....1.......1...', '....1.......1...'],
      hat: '1.1.1.1.1.1.1.11', ride: '................', hatVol: 0.024,
    },
  },

  // CORAL SHALLOWS: steel pan calypso
  {
    title: 'STEEL PAN CRUISE', bpm: 102, swing: 0.16,
    chords: [[60, 'maj'], [65, 'maj'], [67, 'maj'], [60, 'maj']],
    pad: { wave: 'triangle', vol: 0.016 },
    bass: { wave: 'triangle', vol: 0.2, beat: '1...5...1...5...' },
    arp: { wave: 'triangle', vol: 0.04, beat: '..1..1..1..1..1.', order: [0, 2, 1, 3], oct: 0 },
    lead: {
      wave: 'triangle', vol: 0.062,
      a: tune(
        'g4 . a4 c5 . e5 . d5 . c5 . a4 . g4 . . | a4 . c5 e5 . g5 . e5 . d5 . c5 . . . c5' +
        ' | . d5 e5 . f5 . e5 . d5 . c5 . a4 . g4 . | a4 c5 . e5 . g5 . e5 . c5 . . . . . .',
      ),
      b: tune(
        'e5 . g5 a5 . g5 . e5 . d5 . c5 . . . d5 | . e5 g5 . a5 . g5 . e5 . d5 . . . c5 .' +
        ' | e5 g5 . c6 . a5 . g5 . e5 . d5 . c5 . a4 | . g4 . . . c5 . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1.......1.......', '1.....1.1.......'], snare: ['....1.......1...', '....1.......1...'],
      hat: '..1..1..1..1..1.', ride: '................', hatVol: 0.03,
    },
  },
  {
    title: 'TURQUOISE', bpm: 104, swing: 0.18,
    chords: [[57, 'min'], [65, 'maj'], [60, 'maj'], [67, 'maj']],
    pad: { wave: 'triangle', vol: 0.016 },
    bass: { wave: 'triangle', vol: 0.2, beat: '1...5..21...5...' },
    arp: { wave: 'triangle', vol: 0.038, beat: '..1..1..1..1..1.', order: [0, 1, 2, 3], oct: 0 },
    lead: {
      wave: 'triangle', vol: 0.06,
      a: tune(
        'a4 . c5 . e5 . . d5 . c5 . b4 . a4 . . | f4 . a4 . c5 . . e5 . d5 . c5 . . . e4' +
        ' | . g4 . c5 . . b4 . g4 . e4 . . . d5 . | b4 . g4 . a4 . . . . . . . . . . .',
      ),
      b: tune(
        'c5 . e5 . a5 . . g5 . e5 . d5 . c5 . . | a4 . c5 . f5 . . e5 . d5 . c5 . a4 . g4' +
        ' | . b4 . e5 . . d5 . b4 . g4 . . . a4 . | c5 . e5 . a5 . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1.......1.......', '1....1..1.....1.'], snare: ['....1.......1...', '....1.......1...'],
      hat: '..1..1..1..1..11', ride: '................', hatVol: 0.03,
    },
  },
  {
    title: 'REEF PARADE', bpm: 106, swing: 0.16,
    chords: [[65, 'maj'], [70, 'maj'], [60, 'maj'], [65, 'maj']],
    pad: { wave: 'triangle', vol: 0.017 },
    bass: { wave: 'triangle', vol: 0.21, beat: '1...5...1..25...' },
    arp: { wave: 'triangle', vol: 0.04, beat: '..1..1..1..1..1.', order: [0, 2, 3, 1], oct: 0 },
    lead: {
      wave: 'triangle', vol: 0.062,
      a: tune(
        'f5 . e5 . c5 . a4 . f4 . a4 . c5 . . . | a#4 . d5 . f5 . d5 . a#4 . . . a4 . . .' +
        ' | c5 . e5 . g5 . e5 . c5 . . . g4 . . . | f5 . e5 . d5 . c5 . a4 . f4 . . . . .',
      ),
      b: tune(
        'a5 . g5 . f5 . e5 . f5 . . . c5 . . . | d6 . c6 . a#5 . a5 . f5 . . . d5 . . .' +
        ' | e5 . g5 . c6 . g5 . e5 . c5 . . . f5 . | a5 . c6 . f6 . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1.......1...1...', '1.....1.1...1.1.'], snare: ['....1.......1...', '....1.......1...'],
      hat: '..1..1..1..1..1.', ride: '................', hatVol: 0.032,
    },
  },

  // MANGROVE DELTA: jungle breaks
  {
    title: 'BAYOU BREAKS', bpm: 168, swing: 0,
    chords: [[62, 'min7'], [67, 'dom7'], [62, 'min7'], [60, 'maj7']],
    pad: { wave: 'triangle', vol: 0.02 },
    bass: { wave: 'sine', vol: 0.26, beat: '1.......1...1...' },
    arp: { wave: 'triangle', vol: 0.024, beat: '..1...1...1...1.', order: [0, 2, 1, 3], oct: -12 },
    lead: {
      wave: 'square', vol: 0.044,
      a: tune(
        'd5 . f5 . a5 . . . g5 . f5 . d5 . . . | c5 . d5 . f5 . . . a4 . . . . . . .' +
        ' | a#4 . d5 . f5 . . . e5 . d5 . c5 . . . | d5 . . . f5 . . . a5 . . . . . . .',
      ),
      b: tune(
        'a5 . . . g5 . f5 . d5 . c5 . a4 . . . | d5 . f5 . a5 . c6 . a5 . g5 . f5 . . .' +
        ' | c5 . e5 . g5 . e5 . d5 . . . f5 . a5 . | d6 . . . . . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1.....1...1.....', '1...1.....1...1.'], snare: ['....1......1..1.', '....1..1...1....'],
      hat: '1.111.111.111.11', ride: '................', hatVol: 0.018,
    },
  },
  {
    title: 'MANGROVE ROLL', bpm: 172, swing: 0,
    chords: [[62, 'min7'], [70, 'maj7'], [69, 'min7'], [67, 'dom7']],
    pad: { wave: 'triangle', vol: 0.02 },
    bass: { wave: 'sine', vol: 0.27, beat: '1.......1.....1.' },
    arp: { wave: 'triangle', vol: 0.022, beat: '..1...1...1...1.', order: [0, 1, 2, 3], oct: -12 },
    lead: {
      wave: 'square', vol: 0.044,
      a: tune(
        'f5 . . . e5 . d5 . c5 . a4 . d5 . . . | a#5 . a5 . f5 . d5 . a#4 . . . . . . .' +
        ' | a5 . g5 . e5 . c5 . a4 . . . g5 . f5 . | d5 . c5 . a4 . . . . . . . . . . .',
      ),
      b: tune(
        'd6 . c6 . a5 . f5 . d5 . . . f5 . a5 . | a#5 . a5 . g5 . f5 . d5 . . . a#4 . . .' +
        ' | c6 . a5 . g5 . e5 . c5 . . . d5 . f5 . | a5 . d6 . . . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1.....1...1...1.', '1...1...1.....1.'], snare: ['....1......1....', '....1..1...1..1.'],
      hat: '1.111.111.111.11', ride: '................', hatVol: 0.018,
    },
  },
  {
    title: 'FOG LINE', bpm: 174, swing: 0,
    chords: [[67, 'min7'], [62, 'min7'], [63, 'maj7'], [65, 'dom7']],
    pad: { wave: 'triangle', vol: 0.022 },
    bass: { wave: 'sine', vol: 0.27, beat: '1.....1.1.......' },
    arp: { wave: 'triangle', vol: 0.022, beat: '..1...1...1...1.', order: [0, 2, 3, 1], oct: -12 },
    lead: {
      wave: 'square', vol: 0.046,
      a: tune(
        'g5 . a#5 . d6 . . . c6 . a#5 . g5 . . . | d5 . f5 . a5 . . . f5 . d5 . . . . .' +
        ' | d#5 . g5 . a#5 . . . a5 . g5 . f5 . . . | f5 . a5 . c6 . a5 . f5 . . . . . . .',
      ),
      b: tune(
        'd6 . c6 . a#5 . a5 . g5 . f5 . d5 . . . | a#5 . d6 . f6 . d6 . c6 . a#5 . g5 . . .' +
        ' | a#5 . a5 . g5 . f5 . d5 . c5 . d5 . f5 . | a5 . d6 . . . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1.....1...1.....', '1...1.1...1...1.'], snare: ['....1......1..1.', '....1...1..1....'],
      hat: '1.111.111.111.11', ride: '................', hatVol: 0.02,
    },
  },

  // STORM FRONT: cinematic
  {
    title: 'EYE OF IT', bpm: 150, swing: 0,
    chords: [[62, 'min'], [70, 'maj'], [65, 'maj'], [60, 'maj']],
    pad: { wave: 'sawtooth', vol: 0.026 },
    bass: { wave: 'sawtooth', vol: 0.19, beat: '1...1...1...1...' },
    arp: { wave: 'sawtooth', vol: 0.016, beat: '1111111111111111', order: [0, 1, 2, 1], oct: -12 },
    lead: {
      wave: 'sawtooth', vol: 0.048,
      a: tune(
        'd5 . . . a5 . . . g5 . f5 . e5 . d5 . | a#4 . . . f5 . . . e5 . d5 . c5 . . .' +
        ' | f4 . . . c5 . . . a4 . . . f4 . . . | a4 . d5 . f5 . a5 . . . . . . . . .',
      ),
      b: tune(
        'a5 . . . d6 . . . c6 . a#5 . a5 . g5 . | f5 . . . a5 . . . g5 . f5 . e5 . . .' +
        ' | d5 . f5 . a5 . d6 . c6 . a5 . f5 . d5 . | a4 . d5 . . . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1...1...1...1...', '1..11...1..11...'], snare: ['....1.......1...', '....1.......1...'],
      hat: '..1...1...1...1.', ride: '1...1...1...1...', hatVol: 0.02,
    },
  },
  {
    title: 'SQUALL', bpm: 154, swing: 0,
    chords: [[62, 'min'], [69, 'dom7'], [62, 'min'], [67, 'min']],
    pad: { wave: 'sawtooth', vol: 0.026 },
    bass: { wave: 'sawtooth', vol: 0.2, beat: '1.1.1.1.1.1.1.1.' },
    arp: { wave: 'sawtooth', vol: 0.016, beat: '1111111111111111', order: [0, 2, 1, 3], oct: -12 },
    lead: {
      wave: 'sawtooth', vol: 0.05,
      a: tune(
        'a4 . d5 . f5 . a5 . g#5 . a5 . f5 . d5 . | c#5 . e5 . a5 . . . g5 . f5 . e5 . . .' +
        ' | d5 . f5 . a5 . d6 . c#6 . a5 . f5 . d5 . | e5 . c#5 . a4 . . . . . . . . . . .',
      ),
      b: tune(
        'd6 . . . c#6 . a5 . f5 . d5 . a4 . . . | a#5 . a5 . g5 . f5 . e5 . d5 . c#5 . . .' +
        ' | f5 . a5 . d6 . f6 . e6 . c#6 . a5 . f5 . | d5 . a4 . d5 . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1...1...1...1...', '1.1.1...1.1.1...'], snare: ['....1.......1...', '....1.......1...'],
      hat: '1.1.1.1.1.1.1.1.', ride: '................', hatVol: 0.022,
    },
  },
  {
    title: 'BLACK WATER', bpm: 158, swing: 0,
    chords: [[67, 'min'], [63, 'maj'], [70, 'maj'], [65, 'maj']],
    pad: { wave: 'sawtooth', vol: 0.028 },
    bass: { wave: 'sawtooth', vol: 0.21, beat: '1..1.1..1..1.1..' },
    arp: { wave: 'sawtooth', vol: 0.016, beat: '1111111111111111', order: [0, 3, 2, 1], oct: -12 },
    lead: {
      wave: 'sawtooth', vol: 0.05,
      a: tune(
        'g5 . . . d6 . . . c6 . a#5 . g5 . . . | d#5 . g5 . a#5 . . . a5 . g5 . f5 . . .' +
        ' | a#4 . d5 . f5 . a#5 . a5 . g5 . f5 . d5 . | g5 . a#5 . d6 . . . . . . . . . . .',
      ),
      b: tune(
        'd6 . f6 . d6 . c6 . a#5 . g5 . d5 . . . | f5 . a#5 . d6 . f6 . d6 . c6 . a#5 . . .' +
        ' | g5 . a#5 . d6 . g6 . f6 . d6 . a#5 . g5 . | d5 . g5 . . . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1...1..11...1...', '1..11..11..11...'], snare: ['....1.......1...', '....1.......1...'],
      hat: '..1...1...1...1.', ride: '1...1...1...1...', hatVol: 0.022,
    },
  },

  // NEON NIGHT: italo-disco
  {
    title: 'LASER GRID', bpm: 132, swing: 0,
    chords: [[57, 'min'], [65, 'maj'], [67, 'maj'], [64, 'min']],
    pad: { wave: 'sawtooth', vol: 0.02 },
    bass: { wave: 'sawtooth', vol: 0.17, beat: '1.2.1.2.1.2.1.2.' },
    arp: { wave: 'square', vol: 0.02, beat: '1111111111111111', order: [0, 1, 2, 3], oct: 0 },
    lead: {
      wave: 'square', vol: 0.048,
      a: tune(
        'a5 . . . e5 . a5 . c6 . . . b5 . a5 . | f5 . . . c6 . f5 . a5 . . . g5 . . .' +
        ' | g5 . . . d5 . g5 . b5 . . . a5 . g5 . | e5 . . . b4 . . . e5 . . . . . . .',
      ),
      b: tune(
        'c6 . b5 . a5 . g5 . a5 . . . e5 . . . | f5 . a5 . c6 . f6 . e6 . c6 . a5 . . .' +
        ' | g5 . b5 . d6 . g6 . f6 . d6 . b5 . g5 . | e5 . a5 . c6 . e6 . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1...1...1...1...', '1...1...1...1.1.'], snare: ['....1.......1...', '....1.......1...'],
      hat: '..1...1...1...1.', ride: '..1...1...1...1.', hatVol: 0.026,
    },
  },
  {
    title: 'VELVET SPEED', bpm: 136, swing: 0,
    chords: [[57, 'min'], [62, 'min'], [64, 'dom7'], [57, 'min']],
    pad: { wave: 'sawtooth', vol: 0.02 },
    bass: { wave: 'sawtooth', vol: 0.18, beat: '1.2.1.2.1.2.1.2.' },
    arp: { wave: 'square', vol: 0.02, beat: '1111111111111111', order: [0, 2, 1, 3], oct: 0 },
    lead: {
      wave: 'square', vol: 0.048,
      a: tune(
        'e5 . a5 . c6 . a5 . b5 . . . e5 . . . | d5 . f5 . a5 . f5 . g5 . . . d5 . . .' +
        ' | g#5 . b5 . e6 . b5 . a5 . g#5 . e5 . . . | a5 . . . . . . . . . . . . . . .',
      ),
      b: tune(
        'a5 . c6 . e6 . c6 . b5 . a5 . g#5 . . . | f5 . a5 . d6 . a5 . g5 . f5 . e5 . . .' +
        ' | b5 . e6 . g#6 . e6 . d6 . b5 . a5 . . . | e5 . a5 . . . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1...1...1...1...', '1...1..11...1...'], snare: ['....1.......1...', '....1.......1...'],
      hat: '..1...1...1...11', ride: '..1...1...1...1.', hatVol: 0.026,
    },
  },
  {
    title: 'AFTERGLOW', bpm: 138, swing: 0,
    chords: [[60, 'maj'], [67, 'maj'], [57, 'min'], [65, 'maj']],
    pad: { wave: 'sawtooth', vol: 0.02 },
    bass: { wave: 'sawtooth', vol: 0.18, beat: '1.2.1.2.1.2.1.21' },
    arp: { wave: 'square', vol: 0.021, beat: '1111111111111111', order: [0, 1, 3, 2], oct: 0 },
    lead: {
      wave: 'square', vol: 0.048,
      a: tune(
        'c6 . . . g5 . e5 . g5 . . . c6 . . . | b5 . . . g5 . d5 . g5 . b5 . d6 . . .' +
        ' | a5 . . . e5 . c5 . e5 . a5 . c6 . . . | f5 . a5 . c6 . f6 . . . . . . . . .',
      ),
      b: tune(
        'e6 . d6 . c6 . g5 . e5 . g5 . c6 . . . | d6 . b5 . g5 . d5 . g5 . b5 . d6 . . .' +
        ' | c6 . a5 . e5 . a5 . c6 . e6 . . . a5 . | c6 . f6 . a6 . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1...1...1...1...', '1...1..11...1..1'], snare: ['....1.......1...', '....1.......1...'],
      hat: '..1...1...1...1.', ride: '..1...1...1...1.', hatVol: 0.026,
    },
  },

  // ASH HARBOR: big beat
  {
    title: 'FOUNDRY', bpm: 130, swing: 0.08,
    chords: [[64, 'min'], [60, 'maj'], [67, 'maj'], [62, 'maj']],
    pad: { wave: 'sawtooth', vol: 0.022 },
    bass: { wave: 'sawtooth', vol: 0.22, beat: '1..1..1.1..1..1.' },
    arp: { wave: 'sawtooth', vol: 0.026, beat: '1.1.1.1.1.1.1.1.', order: [0, 0, 2, 2], oct: -12 },
    lead: {
      wave: 'sawtooth', vol: 0.05,
      a: tune(
        'e5 . . . g5 . . . e5 . d5 . b4 . . . | c5 . . . e5 . . . d5 . . . b4 . . .' +
        ' | g4 . b4 . d5 . g5 . f#5 . d5 . b4 . . . | a4 . d5 . f#5 . a5 . . . . . . . . .',
      ),
      b: tune(
        'b5 . . . a5 . g5 . e5 . d5 . b4 . . . | e5 . g5 . b5 . e6 . d6 . b5 . g5 . . .' +
        ' | d6 . b5 . g5 . d5 . b4 . g4 . . . a4 . | d5 . f#5 . b5 . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1.....1...1.....', '1...1.1...1...1.'], snare: ['....1......1..1.', '....1..1...1....'],
      hat: '1.111.111.111.11', ride: '................', hatVol: 0.022,
    },
  },
  {
    title: 'SLAG HEAP', bpm: 134, swing: 0.08,
    chords: [[64, 'min'], [59, 'min'], [60, 'maj'], [62, 'maj']],
    pad: { wave: 'sawtooth', vol: 0.024 },
    bass: { wave: 'sawtooth', vol: 0.23, beat: '1..1..1.1..1.1..' },
    arp: { wave: 'sawtooth', vol: 0.026, beat: '1.1.1.1.1.1.1.1.', order: [0, 2, 0, 3], oct: -12 },
    lead: {
      wave: 'sawtooth', vol: 0.05,
      a: tune(
        'e5 . g5 . b5 . g5 . e5 . . . d5 . b4 . | b4 . d5 . f#5 . d5 . b4 . . . a4 . . .' +
        ' | c5 . e5 . g5 . e5 . c5 . . . d5 . f#5 . | a5 . d6 . a5 . f#5 . d5 . . . . . . .',
      ),
      b: tune(
        'b5 . a5 . g5 . e5 . d5 . b4 . g4 . . . | f#5 . d5 . b4 . f#4 . . . b4 . d5 . f#5 .' +
        ' | g5 . b5 . e6 . b5 . g5 . e5 . . . a5 . | d6 . f#6 . d6 . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1.....1...1...1.', '1...1.1.1.1...1.'], snare: ['....1......1....', '....1..1...1..1.'],
      hat: '1.111.111.111.11', ride: '................', hatVol: 0.022,
    },
  },
  {
    title: 'CINDERFALL', bpm: 138, swing: 0.08,
    chords: [[57, 'min'], [65, 'maj'], [60, 'maj'], [64, 'dom7']],
    pad: { wave: 'sawtooth', vol: 0.024 },
    bass: { wave: 'sawtooth', vol: 0.24, beat: '1..1.1..1..1.1.1' },
    arp: { wave: 'sawtooth', vol: 0.026, beat: '1.1.1.1.1.1.1.1.', order: [0, 3, 2, 1], oct: -12 },
    lead: {
      wave: 'sawtooth', vol: 0.052,
      a: tune(
        'a5 . . . g5 . e5 . c5 . a4 . . . e5 . | f5 . . . c6 . a5 . f5 . e5 . c5 . . .' +
        ' | c6 . . . g5 . e5 . c5 . . . g#5 . b5 . | e6 . b5 . g#5 . e5 . . . . . . . . .',
      ),
      b: tune(
        'e6 . c6 . a5 . e5 . c5 . a4 . . . e5 . | a5 . c6 . f6 . c6 . a5 . f5 . c5 . . .' +
        ' | e5 . g5 . c6 . e6 . g#5 . b5 . e6 . g#6 . | e6 . b5 . g#5 . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1.....1...1.....', '1.1.1.1...1.1.1.'], snare: ['....1......1..1.', '....1..1...1....'],
      hat: '1.111.111.111.11', ride: '................', hatVol: 0.024,
    },
  },

  // THE ABYSS: sparse dread
  {
    title: 'PRESSURE', bpm: 92, swing: 0,
    chords: [[57, 'min'], [65, 'maj'], [62, 'min'], [64, 'maj']],
    pad: { wave: 'triangle', vol: 0.03 },
    bass: { wave: 'sine', vol: 0.3, beat: '1.......1.......' },
    arp: { wave: 'sine', vol: 0.03, beat: '........1.......', order: [0, 2, 1, 3], oct: 0 },
    lead: {
      wave: 'sine', vol: 0.075,
      a: tune(
        'a4 . . . . . . . c5 . . . . . . . | e5 . . . . . . . d5 . . . . . . .' +
        ' | f4 . . . . . . . a4 . . . . . . . | e4 . . . . . . . . . . . . . . .',
      ),
      b: tune(
        'e5 . . . . . . . d5 . . . c5 . . . | a4 . . . . . . . e4 . . . . . . .' +
        ' | f4 . . . a4 . . . c5 . . . . . . . | a4 . . . . . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1.......1.......', '1.......1...1...'], snare: ['................', '............1...'],
      hat: '....1.......1...', ride: '................', hatVol: 0.014,
    },
  },
  {
    title: 'FATHOMS', bpm: 88, swing: 0,
    chords: [[62, 'min'], [70, 'maj'], [67, 'min'], [69, 'dom7']],
    pad: { wave: 'triangle', vol: 0.032 },
    bass: { wave: 'sine', vol: 0.31, beat: '1.......1...1...' },
    arp: { wave: 'sine', vol: 0.03, beat: '........1.......', order: [0, 1, 2, 3], oct: 0 },
    lead: {
      wave: 'sine', vol: 0.078,
      a: tune(
        'd5 . . . . . . . f5 . . . . . . . | a5 . . . . . . . g5 . . . f5 . . .' +
        ' | a#4 . . . . . . . d5 . . . . . . . | a4 . . . . . . . . . . . . . . .',
      ),
      b: tune(
        'a5 . . . . . . . g5 . . . f5 . . . | d5 . . . . . . . a4 . . . . . . .' +
        ' | a#4 . . . d5 . . . f5 . . . . . . . | d5 . . . . . . . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1.......1.......', '1.....1.1.......'], snare: ['................', '............1...'],
      hat: '....1.......1...', ride: '................', hatVol: 0.014,
    },
  },
  {
    title: 'THE LAST LIGHT', bpm: 96, swing: 0,
    chords: [[57, 'min'], [64, 'min'], [65, 'maj'], [60, 'maj']],
    pad: { wave: 'triangle', vol: 0.034 },
    bass: { wave: 'sine', vol: 0.32, beat: '1.......1...1..1' },
    arp: { wave: 'sine', vol: 0.032, beat: '....1...1...1...', order: [0, 2, 3, 1], oct: 0 },
    lead: {
      wave: 'sine', vol: 0.08,
      a: tune(
        'a4 . . . c5 . . . e5 . . . . . . . | b4 . . . e5 . . . g5 . . . . . . .' +
        ' | c5 . . . f5 . . . a5 . . . . . . . | g5 . e5 . c5 . a4 . . . . . . . . .',
      ),
      b: tune(
        'e5 . . . a5 . . . c6 . . . b5 . . . | g5 . . . e5 . . . b4 . . . . . . .' +
        ' | a5 . . . f5 . . . c5 . . . . . . . | a4 . c5 . e5 . a5 . . . . . . . . .',
      ),
    },
    drums: {
      kick: ['1.......1...1...', '1...1...1...1...'], snare: ['............1...', '....1.......1...'],
      hat: '....1.......1...', ride: '................', hatVol: 0.016,
    },
  },
];

/** The home note of a level's song. */
export const homeOf = (song: number): number => SONGS[Math.min(song, SONGS.length - 1)]!.chords[0]![0];
