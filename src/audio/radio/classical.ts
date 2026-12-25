import type { Track } from './score';

/* Their writers have been dead for more than a hundred years, so the tunes belong to everybody. The bands are ours. */

export const CLASSICAL: readonly Track[] = [
  {
    // it starts on tiptoe and ends running for its life, and so do you
    title: 'MOUNTAIN KING', by: 'GRIEG', bpm: 126, key: 62, hit: 0.9,
    band: { lead: ['pizzicato', 0.12], second: ['strings', 0.04], bass: ['upright', 0.13, 35], comp: ['pizzicato', 0.04, 54] },
    beats: {
      tick: { hat: '..x...x...x...x.' },
      walk: { kick: 'x.......x.......', hat: '..x...x...x...x.', rim: '....x.......x...' },
      run: { kick: 'x...x...x...x...', snare: '....x.......x.x.', hat: 'x.x.x.x.x.x.x.x.', crash: 'x' },
    },
    parts: {
      A: {
        chords: 'B5 B5 B5 D', bass: '1...5...1...5...', drums: 'tick',
        lead: 'b3 c#4 d4 e4 f#4 d4 f#4:4 | f4 c#4 f4:4 e4 c4 e4:4 | b3 c#4 d4 e4 f#4 d4 f#4 b4 | a4 f#4 d4 f#4 a4:8',
      },
      B: {
        chords: 'F#5 F#5 F#5 F#5', bass: '1...5...1...5...', drums: 'walk', comp: '..x...x...x...x.', pace: 1.08,
        lead: 'f#4 g#4 a#4 b4 c#5 a#4 c#5:4 | d5 a#4 d5:4 c#5 a#4 c#5:4 | f#4 g#4 a#4 b4 c#5 a#4 c#5:4 | d5 a#4 d5:4 c#5:8',
      },
      C: {
        chords: 'B5 B5 B5 D', bass: '1...5...1...5...', drums: 'walk', comp: '..x...x...x...x.', pace: 1.16,
        lead: 'b4 c#5 d5 e5 f#5 d5 f#5:4 | f5 c#5 f5:4 e5 c5 e5:4 | b4 c#5 d5 e5 f#5 d5 f#5 b5 | a5 f#5 d5 f#5 a5:8',
      },
      D: {
        chords: 'F#5 F#5 F#5 F#5', bass: '1.5.1.5.1.5.1.5.', drums: 'run', comp: '..x...x...x...x.', pace: 1.3,
        lead: 'f#5 g#5 a#5 b5 c#6 a#5 c#6:4 | d6 a#5 d6:4 c#6 a#5 c#6:4 | f#5 g#5 a#5 b5 c#6 a#5 c#6:4 | d6 a#5 d6:4 c#6:8',
        second: 'f#4 g#4 a#4 b4 c#5 a#4 c#5:4 | d5 a#4 d5:4 c#5 a#4 c#5:4 | f#4 g#4 a#4 b4 c#5 a#4 c#5:4 | d5 a#4 d5:4 c#5:8',
      },
      E: {
        chords: 'B5 B5 B5 D', bass: '1.5.1.5.1.5.1.5.', drums: 'run', comp: '..x...x...x...x.', pace: 1.42,
        lead: 'b4 c#5 d5 e5 f#5 d5 f#5:4 | f5 c#5 f5:4 e5 c5 e5:4 | b4 c#5 d5 e5 f#5 d5 f#5 b5 | a5 f#5 d5 f#5 a5:8',
        second: 'b4 c#5 d5 e5 f#5 d5 f#5:4 | f5 c#5 f5:4 e5 c5 e5:4 | b4 c#5 d5 e5 f#5 d5 f#5 b5 | a5 f#5 d5 f#5 a5:8',
      },
      F: { chords: 'B5 B5', bass: '1-..............', drums: 'run', pace: 1.42, lead: 'b5! .:6 b5! .:6 | b5! b5! b5! b5! b5! . b4!:4', second: 'b4! .:6 b4! .:6 | b4! b4! b4! b4! b4! . b3!:4' },
    },
    form: 'AABACCDCEEDEEF',
  },
  {
    title: 'WILLIAM TELL', by: 'ROSSINI', bpm: 148, key: 64,
    band: { lead: ['brass', 0.055], second: ['strings', 0.03], bass: ['upright', 0.13, 33], comp: ['strings', 0.018, 56] },
    beats: {
      gallop: { kick: 'x...x...x...x...', snare: '..oo..oo..oo..oo', hat: 'x.xxx.xxx.xxx.xx' },
      charge: { kick: 'x...x...x...x...', snare: 'x.oox.oox.oox.x.', hat: 'x.xxx.xxx.xxx.xx', crash: 'x' },
      stop: { snare: 'x.xxx.xxx.x.x.x.' },
    },
    parts: {
      I: { chords: 'E B7', bass: '1...........1...', drums: 'stop', lead: 'b4! b4:1 b4:1 b4 b4:1 b4:1 b4 b4 b4 b4 | b4! b4:1 b4:1 b4 b4:1 b4:1 b4 . . b4:1 b4:1' },
      A: {
        chords: 'E E,B7 E B7,E E E,B7 E B7,E', bass: '1...5...1...5...', comp: '..x...x...x...x.', drums: 'gallop',
        lead: 'b4! b4:1 b4:1 b4! b4:1 b4:1 e5! f#5 g#5! b4:1 b4:1 | b4! b4:1 b4:1 b4! b4:1 b4:1 e5! g#5:1 g#5:1 f#5 d#5'
          + ' | b4! b4:1 b4:1 b4! b4:1 b4:1 e5! f#5 g#5! e5:1 g#5:1 | b5!:5 a5:1 g#5:1 f#5:1 e5! g#5! e5! b4:1 b4:1'
          + ' | b4! b4:1 b4:1 b4! b4:1 b4:1 e5! f#5 g#5! b4:1 b4:1 | b4! b4:1 b4:1 b4! b4:1 b4:1 e5! g#5:1 g#5:1 f#5 d#5'
          + ' | b4! b4:1 b4:1 b4! b4:1 b4:1 e5! f#5 g#5! e5:1 g#5:1 | b5!:5 a5:1 g#5:1 f#5:1 e5! g#5! e5!:4',
      },
      B: {
        chords: 'C#m C#m G#7 C#m C#m F#m G#7 C#m', bass: '1.5.1.5.1.5.1.5.', comp: '..x...x...x...x.', drums: 'gallop',
        lead: 'g#5 g#5:1 g#5:1 g#5 f#5:1 e5:1 d#5 e5 c#5:4 | e5 e5:1 e5:1 e5 d#5:1 c#5:1 b4 c#5 g#4:4 | d#5 d#5:1 d#5:1 d#5 e5:1 f#5:1 g#5 f#5 d#5:4 | e5 d#5 c#5 b4 c#5:8'
          + ' | g#5 g#5:1 g#5:1 g#5 a5:1 g#5:1 f#5 e5 c#5:4 | a5 a5:1 a5:1 a5 g#5:1 f#5:1 e5 f#5 c#5:4 | d#5 e5 f#5 g#5 a5 g#5 f#5 d#5 | c#5:4 g#5:4 c#5:4 b4:4',
      },
      C: {
        chords: 'E E,B7 E B7,E E E,B7 E B7,E', bass: '1.5.1.5.1.5.1.5.', comp: '..x...x...x...x.', drums: 'charge',
        lead: 'b4! b4:1 b4:1 b4! b4:1 b4:1 e5! f#5 g#5! b4:1 b4:1 | b4! b4:1 b4:1 b4! b4:1 b4:1 e5! g#5:1 g#5:1 f#5 d#5'
          + ' | b4! b4:1 b4:1 b4! b4:1 b4:1 e5! f#5 g#5! e5:1 g#5:1 | b5!:5 a5:1 g#5:1 f#5:1 e5! g#5! e5! b4:1 b4:1'
          + ' | b4! b4:1 b4:1 b4! b4:1 b4:1 e5! f#5 g#5! b4:1 b4:1 | b4! b4:1 b4:1 b4! b4:1 b4:1 e5! g#5:1 g#5:1 f#5 d#5'
          + ' | b4! b4:1 b4:1 b4! b4:1 b4:1 e5! f#5 g#5! e5:1 g#5:1 | b5!:5 a5:1 g#5:1 f#5:1 e5! g#5! e5!:4',
        second: 'e5:8 g#5:8 | e5:8 g#5:4 f#5:4 | e5:8 g#5:8 | b5:8 g#5:8 | e5:8 g#5:8 | e5:8 g#5:4 f#5:4 | e5:8 g#5:8 | b5:8 g#5:8',
      },
    },
    form: 'IAABACBCC',
  },
  {
    title: 'MOZART MEGAMIX', by: 'MOZART', bpm: 104, key: 70,
    band: { lead: ['harpsichord', 0.06], second: ['strings', 0.03], bass: ['bass', 0.13, 38], comp: ['pluck', 0.024, 57] },
    beats: {
      half: { kick: 'x.........x.....', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' },
      full: { kick: 'x..x..x...x..x..', clap: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', open: '......x.......x.', crash: 'x' },
      strut: { kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.' },
    },
    parts: {
      // the fortieth symphony
      I: { chords: 'Gm Gm', comp: 'x.xxx.xxx.xxx.xx', drums: 'half', lead: '.:16 | .:14 eb5:1 d5:1' },
      A: {
        chords: 'Gm Gm,Cm D7 D7,Gm', bass: '1..1..1.1..1..5.', comp: '..x...x...x...x.', drums: 'half',
        lead: 'd5 eb5:1 d5:1 d5 eb5:1 d5:1 d5 bb5 . bb5:1 a5:1 | g5 g5:1 f5:1 eb5 eb5:1 d5:1 c5 c5 . d5:1 c5:1'
          + ' | c5 d5:1 c5:1 c5 d5:1 c5:1 c5 a5 . a5:1 g5:1 | f#5 f#5:1 eb5:1 d5 d5:1 c5:1 bb4 bb4 . eb5:1 d5:1',
      },
      B: {
        chords: 'Gm Gm,Cm D7 D7,Gm', bass: '1..1..1.1..1..5.', comp: '..x...x...x...x.', drums: 'full',
        lead: 'd5 eb5:1 d5:1 d5 eb5:1 d5:1 d5 bb5 . bb5:1 a5:1 | g5 g5:1 f5:1 eb5 eb5:1 d5:1 c5 c5 . d5:1 c5:1'
          + ' | c5 d5:1 c5:1 c5 d5:1 c5:1 c5 a5 . a5:1 g5:1 | f#5 f#5:1 eb5:1 d5 d5:1 c5:1 bb4 bb4 .:4',
        second: 'bb4:8 d5:8 | bb4:8 g4:8 | f#4:8 a4:8 | a4:8 g4:8',
      },
      // a little night music
      N: {
        chords: 'G G D7 D7', bass: '1...1...1...1...', drums: 'strut', pace: 1.24,
        lead: 'g5!:4 . d5 g5!:4 . d5 | g5 d5 g5 b5 d6!:4 .:4 | c6!:4 . a5 c6!:4 . a5 | c6 a5 f#5 a5 d5!:4 .:4',
        second: 'g4:4 . d4 g4:4 . d4 | g4 d4 g4 b4 d5:4 .:4 | c5:4 . a4 c5:4 . a4 | c5 a4 f#4 a4 d4:4 .:4',
      },
      O: {
        chords: 'G G,D7 G,C G,D7', bass: '1.1.1.1.1.1.1.1.', comp: 'x.x.x.x.x.x.x.x.', drums: 'strut', pace: 1.24,
        lead: 'g4 . g4:4 b4:1 a4:1 g4 g4 f#4 | f#4:4 .:4 a4 c5 f#4 a4 | g4 . g4:4 b4:1 a4:1 g4 g5 e5 | d5 b4 a4 c5 b4:4 a4:4',
      },
    },
    form: 'IAABNNOOIABNOABB',
  },
  {
    title: 'CAN-CAN', by: 'OFFENBACH', bpm: 152, key: 60,
    band: { lead: ['square', 0.034], second: ['brass', 0.034], bass: ['upright', 0.14, 36], comp: ['piano', 0.02, 60] },
    beats: {
      kick: { kick: 'x...x...x...x...', snare: '..x...x...x...x.', hat: 'x.x.x.x.x.x.x.x.' },
      high: { kick: 'x...x...x...x...', snare: '..x...x...x...x.', hat: 'xxxxxxxxxxxxxxxx', open: '..x...x...x...x.', crash: 'x' },
    },
    parts: {
      I: { chords: 'G7 G7', bass: '1...1...1...1...', drums: 'kick', lead: 'g4 g4 g4 g4 a4 a4 a4 a4 | b4 b4 b4 b4 d5 d5 d5 d5' },
      A: {
        chords: 'C,G7 C,F G7 C,G7 C,G7 C,F G7 G7,C', bass: '1...5...1...5...', comp: '..x...x...x...x.', drums: 'kick',
        lead: 'c5!:8 d5 f5 e5 d5 | g5!:4 g5!:4 g5 a5 e5 f5 | d5!:4 d5!:4 d5 f5 e5 d5 | c5 c6 b5 a5 g5 f5 e5 d5'
          + ' | c5!:8 d5 f5 e5 d5 | g5!:4 g5!:4 g5 a5 e5 f5 | d5!:4 d5!:4 d5 f5 e5 d5 | c5 g5 d5 e5 c5!:4 .:4',
      },
      B: {
        chords: 'C G7 G7 C C F G7 C', bass: '1...5...1...5...', comp: '..x...x...x...x.', drums: 'kick',
        lead: 'e5:4 g5:4 e5:4 g5:4 | f5 e5 d5 c5 b4:4 .:4 | f5:4 a5:4 f5:4 a5:4 | g5 f5 e5 d5 c5:4 .:4 | e5:4 g5:4 c6:4 g5:4 | a5 g5 f5 e5 f5:4 a5:4 | g5 a5 g5 f5 e5 f5 d5 b4 | c5:4 e5:4 c5:4 .:4',
      },
      C: {
        chords: 'C,G7 C,F G7 C,G7 C,G7 C,F G7 G7,C', bass: '1.5.1.5.1.5.1.5.', comp: '..x...x...x...x.', drums: 'high', pace: 1.1,
        lead: 'c5!:8 d5 f5 e5 d5 | g5!:4 g5!:4 g5 a5 e5 f5 | d5!:4 d5!:4 d5 f5 e5 d5 | c5 c6 b5 a5 g5 f5 e5 d5'
          + ' | c5!:8 d5 f5 e5 d5 | g5!:4 g5!:4 g5 a5 e5 f5 | d5!:4 d5!:4 d5 f5 e5 d5 | c5 g5 d5 e5 c5!:4 .:4',
        second: 'e4!:8 f4 a4 g4 f4 | e4:4 e4:4 e4 f4 c4 a3 | g4:4 g4:4 f4 a4 g4 f4 | e4 e5 d5 c5 b4 a4 g4 f4 | e4!:8 f4 a4 g4 f4 | e4:4 e4:4 e4 f4 c4 a3 | g4:4 g4:4 f4 a4 g4 f4 | e4 g4 f4 g4 e4!:4 .:4',
      },
    },
    form: 'IABACBCC',
  },
];
