import type { Track } from './score';

/* Four on the floor, a long climb, and the drop. */

export const ELECTRIC: readonly Track[] = [
  {
    title: 'VOLTAGE BAY', bpm: 126, key: 63,
    band: { lead: ['pluck', 0.05], second: ['super', 0.024], bass: ['bass', 0.15, 36], comp: ['organ', 0.018, 55], arp: ['pluck', 0.024, 60] },
    beats: {
      four: { kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '....x.......x...' },
      full: { kick: 'x...x...x...x...', open: '..x...x...x...x.', clap: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', rim: '...x..x....x..x.', crash: 'x' },
      rise: { snare: 'x...x...x...x...x...x...x...x...x.x.x.x.x.x.x.x.xxxxxxxxxxxxxxxx', hat: '..x...x...x...x.' },
    },
    parts: {
      I: { chords: 'Cm7 Cm7 Fm7 Gm7', comp: '..x..x....x..x..', drums: 'four' },
      A: {
        chords: 'Cm7 Cm7 Fm7 Gm7', comp: '..x..x....x..x..', bass: '..1...1...1..1.8', drums: 'full',
        lead: 'c5:1 .:2 eb5:1 .:2 g5 .:1 f5:1 .:2 eb5 c5 | c5:1 .:2 eb5:1 .:2 bb5 .:1 g5:1 .:2 f5 eb5 | f5:1 .:2 ab5:1 .:2 c6 .:1 ab5:1 .:2 g5 f5 | g5:1 .:2 f5:1 .:2 d5 .:1 bb4:1 .:2 g4 bb4',
      },
      R: { chords: 'Ab Bb Cm Cm', arp: '0123012301230123', comp: 'x-------x-------', drums: 'rise', second: 'eb5:16 | f5:16 | g5:16 | g5:4 ab5:4 bb5:4 .:4' },
      B: {
        chords: 'Ab Bb Cm Gm Ab Bb Cm Cm', bass: '..1...1...1...1.', comp: 'x..x..x...x..x..', drums: 'full',
        second: 'c6!:3 bb5!:3 g5 eb5:4 g5 bb5 | d6!:3 bb5!:3 f5 d5:4 f5 bb5 | eb6!:3 d6!:3 c6 g5:4 c6 d6 | d6!:3 bb5!:3 g5 d5:4 .:4 | c6!:3 bb5!:3 g5 eb5:4 g5 bb5 | d6!:3 eb6!:3 f6 d6:4 bb5 d6 | eb6!:3 d6!:3 c6 g5:4 eb5:4 | c6!:8 .:8',
      },
    },
    form: 'IAARBAARBB',
  },
  {
    title: 'DROP ANCHOR', bpm: 128, key: 68,
    band: { lead: ['super', 0.034], second: ['pluck', 0.034], bass: ['acid', 0.13, 29], comp: ['pad', 0.02, 53] },
    beats: {
      air: { hat: '..x...x...x...x.', clap: '....x.......x...' },
      rise: { snare: 'x...x...x...x...x.x.x.x.x.x.x.x.', kick: 'x...x...x...x...x.x.x.x.x.x.x.x.' },
      drop: { kick: 'X...X...X...X...', clap: '....x.......x...', open: '..x...x...x...x.', crash: 'x', tom: '.......x.....x.x' },
    },
    parts: {
      I: { chords: 'Fm Db Ab Eb', comp: 'x---------------', drums: 'air', second: 'f5 c5 ab4 c5 f5 c5 ab4 c5 | f5 db5 ab4 db5 f5 db5 ab4 db5 | eb5 c5 ab4 c5 eb5 c5 ab4 c5 | eb5 bb4 g4 bb4 eb5 bb4 g4 bb4' },
      A: {
        chords: 'Fm Db Ab Eb', comp: 'x---------------', drums: 'air',
        lead: 'c5:6 ab4 f4 ab4 c5:4 | db5:6 c5 ab4:8 | eb5:6 c5 ab4 c5 eb5:4 | f5:4 eb5:4 bb4:8',
        second: 'f5 c5 ab4 c5 f5 c5 ab4 c5 | f5 db5 ab4 db5 f5 db5 ab4 db5 | eb5 c5 ab4 c5 eb5 c5 ab4 c5 | eb5 bb4 g4 bb4 eb5 bb4 g4 bb4',
      },
      R: { chords: 'Fm Fm', drums: 'rise', lead: 'f5:1 f5:1 f5:1 f5:1 f5:1 f5:1 f5:1 f5:1 f5:1 f5:1 f5:1 f5:1 f5:1 f5:1 f5:1 f5:1 | ab5:1 ab5:1 ab5:1 ab5:1 ab5:1 ab5:1 ab5:1 ab5:1 c6:1 c6:1 c6:1 c6:1 .:4' },
      B: {
        chords: 'Fm Fm Db Eb', drums: 'drop', bass: 'f1:3 f1:3 f1 f2 f1 ab1 f1 | f1:3 f1:3 f1 f2 f1 c2 ab1 | c#1:3 c#1:3 c#1 c#2 c#1 f1 c#1 | eb1:3 eb1:3 eb1 eb2 eb1 g1 bb1',
        lead: 'f5!:3 f5!:3 ab5! f5! . c5! eb5! | f5!:3 f5!:3 c6! ab5! . f5! ab5! | f5!:3 f5!:3 ab5! f5! . db5! f5! | g5!:3 g5!:3 bb5! g5! . eb5! c5!',
      },
    },
    form: 'IARBBIARBBB',
  },
  {
    title: 'NEON JELLYFISH', bpm: 138, key: 60,
    band: { lead: ['super', 0.03], second: ['bell', 0.03], bass: ['bass', 0.14, 33], comp: ['pad', 0.022, 55], arp: ['pluck', 0.032, 57] },
    beats: {
      float: { kick: 'x...x...x...x...', hat: '..x...x...x...x.' },
      fly: { kick: 'x...x...x...x...', open: '..x...x...x...x.', clap: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', crash: 'x' },
    },
    parts: {
      I: { chords: 'Am F C G', arp: '0.2.4.2.1.3.4.2.', drums: 'float' },
      A: { chords: 'Am F C G', arp: '0.2.4.2.1.3.4.2.', bass: '..11..11..11..11', drums: 'fly', second: 'e6:6 c6:10 | a5:6 c6:10 | g5:6 e6:10 | d6:6 b5:10' },
      C: { chords: 'F G Am Em F G Am Am', comp: 'x---------------', second: 'a5:8 c6:8 | b5:8 d6:8 | c6:8 e6:8 | b5:8 g5:8 | a5:8 c6:8 | b5:8 d6:8 | e6:16 | e6:4 d6:4 c6:4 b5:4' },
      B: {
        chords: 'Am F C G Am F C G', comp: 'x---x---x---x---', arp: '0123432101234321', bass: '..11..11..11..11', drums: 'fly',
        lead: 'e5:4 a5:4 c6:4 b5 a5 | a5:6 g5 f5:4 a5:4 | g5:4 e5:4 c5:4 e5:4 | d5:6 e5 b4:8 | e5:4 a5:4 c6:4 d6 e6 | f6:6 e6 c6:4 a5:4 | g5:4 c6:4 e6:4 c6:4 | d6:6 c6 b5:8',
      },
    },
    form: 'IAABCBABB',
  },
  {
    // the breaks: twice as fast on top as underneath
    title: 'BREAKWATER', bpm: 172, level: 0.62, key: 65,
    band: { lead: ['flute', 0.075], second: ['strings', 0.026], bass: ['reese', 0.17, 31], comp: ['keys', 0.032, 57] },
    beats: {
      two: { kick: 'x.........x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' },
      amen: { kick: 'x.x.......x.....x.x.......x..x..', snare: '....X..o.o..X..o....X..o.o..X.o.', ride: 'x.x.x.x.x.x.x.x.', hat: 'x.xxx.xxx.xxx.xx', crash: 'x' },
      calm: { hat: 'x.x.x.x.x.x.x.x.' },
    },
    parts: {
      I: { chords: 'Dm9 Bbmaj7 Gm9 Am7', comp: 'x-----x-----x---', drums: 'calm' },
      A: {
        chords: 'Dm9 Bbmaj7 Gm9 Am7', comp: 'x-----x-----x---', bass: '1-----1---5-----', drums: 'two',
        lead: 'a5:6 f5 d5:8 | c5:4 d5:4 f5:8 | bb5:6 a5 f5:8 | e5:4 g5:4 a5:8',
      },
      B: {
        chords: 'Dm9 Bbmaj7 Gm9 Am7 Dm9 Bbmaj7 C C', comp: 'x-----x-----x---', bass: '1-----1---8---5-', drums: 'amen',
        lead: 'd6:3 c6:3 a5 f5:4 a5 c6 | d6:3 c6:3 a5 bb5:8 | d6:3 bb5:3 a5 g5:4 a5 bb5 | c6:3 a5:3 g5 e5:8 | d6:3 c6:3 a5 f5:4 a5 c6 | f6:3 d6:3 bb5 a5:8 | g5:4 c6:4 e6:4 d6:4 | c6:12 .:4',
        second: 'f5:16 | f5:16 | g5:16 | e5:16 | f5:16 | d5:16 | e5:16 | g5:16',
      },
    },
    form: 'IAABIABBAB',
  },
];
