import type { Track } from './score';

/* Four chords and a tune you are still humming when the shark has you. */

export const POP: readonly Track[] = [
  {
    title: 'SUNSCREEN', bpm: 118, key: 60,
    band: { lead: ['saw', 0.05], second: ['bell', 0.036], bass: ['bass', 0.13, 36], comp: ['super', 0.013, 57], arp: ['pluck', 0.026, 60] },
    beats: {
      verse: { kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.' },
      hook: { kick: 'x...x...x...x...', clap: '....x.......x...', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', open: '..x...x...x...x.', crash: 'x' },
      rise: { snare: 'x...x...x...x...x.x.x.x.xxxxxxxx' },
    },
    parts: {
      I: { chords: 'C G Am F', arp: '0.2.1.2.0.2.1.2.', drums: 'verse' },
      A: {
        chords: 'C G Am F C G F F', arp: '0.2.1.2.0.2.1.2.', bass: '1..1..1.1..1..5.', drums: 'verse',
        lead: 'g4 g4 . e5:3 d5:3 c5 . | b4 b4 . d5:3 c5:3 b4 . | a4 a4 . c5:3 b4:3 a4 . | c5:3 a4:3 f4 a4:6 . | g4 g4 . e5:3 d5:3 c5 . | b4 b4 . d5:3 g5:3 d5 . | c5:3 a4:3 c5 f5:4 e5:4 | d5:4 c5:4 a4:4 .:4',
      },
      P: { chords: 'Dm Em F G', bass: '1.1.1.1.1.1.1.1.', comp: 'x-----x-----x---', drums: 'rise', lead: 'f5:3 f5:3 f5 e5:3 d5:3 f5 | g5:3 g5:3 g5 f5:3 e5:3 g5 | a5:3 a5:3 a5 g5:3 f5:3 a5 | b5:8 .:4 . d5' },
      B: {
        chords: 'C G Am F C G Am F', bass: '1..1..1.1..1..5.', comp: 'X..x..x...x.x...', drums: 'hook',
        lead: 'g5!:3 e5:3 d5 e5:4 c5 d5 | d5!:3 b4:3 g4 b4:4 . d5 | e5!:3 c5:3 a4 c5:4 d5 e5 | f5!:3 e5:3 c5 a4:4 .:4 | g5!:3 e5:3 d5 e5:4 g5 a5 | b5!:3 g5:3 d5 g5:4 . g5 | a5!:3 g5:3 e5 c5:4 d5 e5 | f5:4 e5:4 d5:4 c5:4',
        second: '.:8 c6 g5 e6 c6 | .:8 b5 g5 d6 b5 | .:8 a5 e5 c6 a5 | .:8 a5 f5 c6 a5 | .:8 c6 g5 e6 c6 | .:8 b5 g5 d6 b5 | .:8 a5 e5 c6 a5 | .:8 a5 f5 c6 f6',
      },
    },
    form: 'IAPBAPBB',
  },
  {
    title: 'TWO ON A SKI', bpm: 112, key: 65,
    band: { lead: ['square', 0.03], second: ['strings', 0.026], bass: ['slap', 0.11, 34], comp: ['keys', 0.034, 57], arp: ['pluck', 0.022, 60] },
    beats: {
      walk: { kick: 'x.....x.x.......', clap: '....x.......x...', shaker: 'x.x.x.x.x.x.x.x.' },
      dance: { kick: 'x...x...x...x...', clap: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', open: '..x...x...x...x.' },
    },
    parts: {
      I: { chords: 'F C Dm Bb', comp: 'x..x..x...x..x..', drums: 'walk' },
      A: {
        chords: 'F C Dm Bb', comp: 'x..x..x...x..x..', bass: '1.....1.5.....8.', drums: 'walk',
        lead: 'a4 c5 . c5:4 bb4 a4 g4 | g4 c5 . c5:4 bb4 g4 e4 | f4 a4 . a4:4 g4 f4 a4 | bb4:3 a4:3 g4 f4:4 .:4',
      },
      B: {
        chords: 'Bb C Am Dm Bb C F F', comp: 'x..x..x...x..x..', bass: '1.8.1.8.1.8.1.8.', arp: '0123210101232101', drums: 'dance',
        lead: 'd5:3 d5:3 d5 f5:6 . | e5:3 e5:3 c5 g5:6 . | e5:3 e5:3 c5 a5:4 g5:4 | f5:6 e5 d5:6 . | d5:3 d5:3 f5 bb5:6 . | a5:3 g5:3 e5 g5:4 bb5:4 | a5:6 g5 f5:8 | .:4 c5 d5 f5 g5 a5 c6',
        second: 'f5:16 | g5:16 | e5:16 | f5:16 | f5:16 | e5:16 | c5:16 | a5:16',
      },
      C: { chords: 'Gm Am Bb C', comp: 'x-------x-------', bass: '1-------1-------', drums: 'walk', lead: 'bb4:4 d5:4 g5:8 | c5:4 e5:4 a5:8 | d5:4 f5:4 bb5:8 | c6:4 bb5:4 a5:4 g5:4' },
    },
    form: 'IAABACBB',
  },
  {
    title: 'HEART OVERBOARD', bpm: 124, key: 60,
    band: { lead: ['super', 0.03], second: ['pluck', 0.034], bass: ['bass', 0.14, 33], comp: ['pad', 0.02, 55], arp: ['bell', 0.018, 69] },
    beats: {
      soft: { kick: 'x...x...x...x...', hat: '..x...x...x...x.', rim: '....x.......x...' },
      loud: { kick: 'x...x...x...x...', snare: '....x.......x...', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '..x...x...x...x.', tom: '.............x.x', crash: 'x' },
    },
    parts: {
      I: { chords: 'Am F C G', second: 'a4 e5 c5 e5 a4 e5 c5 e5 | a4 f5 c5 f5 a4 f5 c5 f5 | g4 e5 c5 e5 g4 e5 c5 e5 | g4 d5 b4 d5 g4 d5 b4 d5', drums: 'soft' },
      A: {
        chords: 'Am F C G', comp: 'x---------------', bass: '1.1.1.1.1.1.1.1.', drums: 'soft',
        lead: 'e5:4 c5 d5 e5:4 . a4 | c5:4 a4 c5 f5:4 e5 d5 | e5:4 c5 g4 c5:4 . c5 | d5:4 b4 c5 d5:4 .:4',
        second: 'a4 e5 c5 e5 a4 e5 c5 e5 | a4 f5 c5 f5 a4 f5 c5 f5 | g4 e5 c5 e5 g4 e5 c5 e5 | g4 d5 b4 d5 g4 d5 b4 d5',
      },
      B: {
        chords: 'F G Am C F G Am G', comp: 'x---x---x---x---', bass: '1.8.1.8.1.8.1.8.', arp: '..2...1...2...3.', drums: 'loud',
        lead: 'a5!:6 g5 f5 e5 c5:4 | b4:4 d5:4 g5:4 f5:4 | e5!:6 c5 a4:8 | g5:4 e5:4 c5 d5 e5:4 | a5!:6 g5 f5 a5 c6:4 | b5:4 g5:4 d5:4 g5:4 | a5!:12 g5 e5 | d5:8 b4:8',
      },
    },
    form: 'IAABAABB',
  },
  {
    title: 'POSTCARD', bpm: 104, level: 0.76, swing: 0.14, key: 62,
    band: { lead: ['flute', 0.08], second: ['bell', 0.034], bass: ['upright', 0.15, 33], comp: ['keys', 0.032, 57] },
    beats: {
      sand: { kick: 'x..x..x.x..x..x.', rim: '...x..x....x..x.', shaker: 'x.xxx.xxx.xxx.xx' },
      party: { kick: 'x..x..x.x..x..x.', clap: '...x..x....x..x.', hat: 'x.xxx.xxx.xxx.xx', bell: 'x.....x...x.....', open: '......x.......x.' },
    },
    parts: {
      I: { chords: 'D A Bm G', comp: 'x..x..x.x..x..x.', drums: 'sand' },
      A: {
        chords: 'D A Bm G', comp: 'x..x..x.x..x..x.', bass: '1..5..8.1..5..8.', drums: 'sand',
        lead: 'f#5:3 e5:3 d5 a4:4 . d5 | e5:3 c#5:3 a4 c#5:4 .:4 | d5:3 c#5:3 b4 f#4:4 . b4 | d5:3 b4:3 g4 b4:4 a4:4',
      },
      B: {
        chords: 'G A D Bm G A D D', comp: 'x..x..x.x..x..x.', bass: '1..5..8.1..5..8.', drums: 'party',
        lead: 'b5:3 b5:3 a5 g5:4 a5 b5 | a5:3 g5:3 e5 c#5:4 . e5 | f#5:3 a5:3 f#5 d5:4 e5 f#5 | d5:3 c#5:3 b4 f#5:4 .:4 | b5:3 b5:3 a5 g5:4 b5 d6 | c#6:3 b5:3 a5 e5:4 . a5 | f#5:3 e5:3 d5 a5:8 | .:4 a4 b4 d5 e5 f#5 a5',
        second: '.:8 d6 b5 g5 b5 | .:8 c#6 a5 e5 a5 | .:8 a5 f#5 d5 f#5 | .:8 b5 f#5 d5 f#5 | .:8 d6 b5 g5 b5 | .:8 c#6 a5 e5 a5 | .:8 a5 f#5 d6 a5 | .:16',
      },
    },
    form: 'IAABABB',
  },
];
