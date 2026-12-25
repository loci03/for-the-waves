import type { Track } from './score';

/* Head-nodders: dusty keys, a lazy beat, and one for the west coast. */

export const HIPHOP: readonly Track[] = [
  {
    title: 'SALT ON THE CHAIN', bpm: 92, swing: 0.24, key: 65,
    band: { lead: ['piano', 0.05], second: ['strings', 0.022], bass: ['upright', 0.17, 33], comp: ['keys', 0.036, 53] },
    beats: {
      drop: { kick: 'x..x......x.....x..x...x..x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.xx', open: '..............x.................' },
      dust: { kick: 'x..x......x.....', hat: 'x.x.x.x.x.x.x.x.' },
    },
    parts: {
      I: { chords: 'Dm9 Bbmaj7 Gm7 A7', comp: 'X-----x-....x-..', drums: 'dust' },
      A: {
        chords: 'Dm9 Bbmaj7 Gm7 A7', comp: 'X-----x-....x-..', bass: '1-....1.3.5-..1.', drums: 'drop',
        lead: '. a4:1 c5:1 d5:3 a4:5 .:4 | . f4:1 a4:1 bb4:3 a4:5 .:4 | . g4:1 bb4:1 d5:3 c5:3 bb4 a4 g4 | a4:3 c#5:3 e5 a4:4 .:4',
      },
      B: {
        chords: 'Dm9 Bbmaj7 Gm7 A7 Dm9 Bbmaj7 Gm7 A7', comp: 'X--x--x-..x-x-..', bass: '1-..1.8.3.5-7.1.', drums: 'drop',
        lead: 'f5:3 e5:3 d5:4 a4 c5 d5 | f5:3 e5:3 d5:4 c5 bb4 a4 | g4:3 bb4:3 d5:4 f5 e5 d5 | c#5:3 e5:3 a4:6 .:4 | f5:3 g5:3 a5:4 f5 e5 d5 | d5:3 e5:3 f5:4 d5 c5 a4 | bb4:3 d5:3 g5:4 f5 e5 d5 | e5:3 c#5:3 a4:6 .:4',
        second: 'a4:16 | f4:16 | g4:16 | e4:16 | a4:16 | f4:16 | g4:16 | e4:8 g4:8',
      },
    },
    form: 'IAABAABAB',
  },
  {
    // the top is down, although it never had one
    title: 'LOWRIDER TIDE', bpm: 96, swing: 0.12, key: 67,
    band: { lead: ['whine', 0.034], second: ['keys', 0.03], bass: ['slap', 0.12, 33], comp: ['organ', 0.014, 57] },
    beats: {
      roll: { kick: 'x......x..x.....', clap: '....x.......x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bell: '......x.........' },
      cruise: { kick: 'x......x..x.....', rim: '....x.......x...', shaker: 'x.xxx.xxx.xxx.xx' },
    },
    parts: {
      I: { chords: 'Em7 Em7 Am7 Bm7', bass: '1..1..8.1.7.8.5.', comp: '....x-......x-..', drums: 'cruise' },
      A: {
        chords: 'Em7 Em7 Am7 Bm7', bass: '1..1..8.1.7.8.5.', comp: '....x-......x-..', drums: 'roll',
        second: '. e4 g4 a4 b4:4 g4 a4 | . e4 g4 a4 b4:3 d5:3 b4 | . a4 c5 d5 e5:4 c5 d5 | . b4 d5 b4 a4:3 f#4:3 d4',
      },
      B: {
        chords: 'Em7 Em7 Am7 Bm7 Em7 Em7 Am7 Bm7', bass: '1..1..8.1.7.8.5.', comp: '....x-......x-..', drums: 'roll',
        lead: 'b5:6 a5 g5 a5 b5:4 | e5:10 g5 a5 b5 | c6:6 b5 a5 g5 a5:4 | f#5:10 .:6 | b5:6 a5 g5 a5 b5:4 | d6:6 b5 g5:4 a5 b5 | c6:3 b5:3 a5 g5:3 e5:3 g5 | b5~e5:12 .:4',
      },
      C: {
        chords: 'Cmaj7 Bm7 Am7 Bm7', bass: '1.....1.8.5.1...', comp: 'x-------x---x---', drums: 'cruise',
        lead: 'e5:4 g5:4 b5:8 | a5:4 f#5:4 d5:8 | c5:4 e5:4 g5:6 a5 | f#5:12 .:4',
      },
    },
    form: 'IABACBAB',
  },
  {
    title: 'HARBOR CYPHER', bpm: 88, swing: 0.28, key: 63,
    band: { lead: ['bell', 0.05], second: ['brass', 0.03], bass: ['upright', 0.17, 33], comp: ['piano', 0.026, 55] },
    beats: {
      crew: { kick: 'x.x.......x..x..x.x....x..x.....', snare: '....X.......X..o', hat: 'x.xxx.x.x.xxx.x.', rim: '.......x.........x..............' },
      hush: { kick: 'x.x.......x..x..', rim: '....x.......x...', hat: 'x...x...x...x...' },
    },
    parts: {
      I: { chords: 'Cm7 Abmaj7 Fm7 G7', comp: 'x.x...x...x.x...', drums: 'hush' },
      A: {
        chords: 'Cm7 Abmaj7 Fm7 G7', comp: 'x.x...x...x.x...', bass: '1.1...5...8.5.3.', drums: 'crew',
        lead: 'g5 . eb5 . c5 d5 eb5:4 | g5 . eb5 . c5 bb4 c5:4 | ab5 . f5 . c5 d5 f5:4 | g5 f5 d5 b4 g4:4 .:4',
      },
      B: {
        chords: 'Cm7 Abmaj7 Fm7 G7', comp: 'X.x...x...X.x...', bass: '1.1...5...8.5.3.', drums: 'crew',
        lead: 'g5 . eb5 . c5 d5 eb5:4 | g5 . eb5 . c5 bb4 c5:4 | ab5 . f5 . c5 d5 f5:4 | g5 f5 d5 b4 g4:4 .:4',
        second: 'c5!:2 . eb5!:3 c5!:3 . . . | c5!:2 . eb5!:3 g5!:3 . . . | f5!:2 . eb5!:3 c5!:3 . . . | d5!:2 . b4!:3 g4!:7 .',
      },
      C: {
        chords: 'Abmaj7 Bb Cm7 Cm7', comp: 'x-----x-----x---', bass: '1-----1-----5---', drums: 'hush',
        lead: 'c5 eb5 g5:4 ab5:4 g5:4 | f5 d5 bb4:4 f5:4 d5:4 | eb5:6 d5 c5:8 | g4 c5 eb5 g5 c6:8',
      },
    },
    form: 'IAABCABBCB',
  },
  {
    // the slow, heavy kind, from further south
    title: 'BIG WAKE', bpm: 76, key: 64,
    band: { lead: ['brass', 0.05], second: ['bell', 0.034], bass: ['deep', 0.12, 32], comp: ['strings', 0.018, 56] },
    beats: {
      boom: { kick: 'x.....x..x......x.....x..x..x...', snare: '....X.......X...', clap: '....x.......x...', hat: 'xxxx2xxxxx3xxx2x', open: '..............x.' },
      wait: { rim: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
    },
    parts: {
      I: { chords: 'C#m A F#m G#', comp: 'x-------x-------', drums: 'wait', second: 'g#5 e5 c#5 e5 g#5 e5 c#5 e5 | a5 e5 c#5 e5 a5 e5 c#5 e5 | a5 f#5 c#5 f#5 a5 f#5 c#5 f#5 | g#5 d#5 c5 d#5 g#5 f#5 d#5 c5' },
      A: {
        chords: 'C#m A F#m G#', drums: 'boom', bass: 'c#2:6 c#2:3 c#2~e2:5 . | a1:6 a1:3 a1~e2:5 . | f#1:6 f#1:3 f#1~c#2:5 . | g#1:6 g#1:3 g#1~g#2:5 .',
        second: 'g#5 e5 c#5 e5 g#5 e5 c#5 e5 | a5 e5 c#5 e5 a5 e5 c#5 e5 | a5 f#5 c#5 f#5 a5 f#5 c#5 f#5 | g#5 d#5 c5 d#5 g#5 f#5 d#5 c5',
      },
      B: {
        chords: 'C#m A F#m G#', drums: 'boom', comp: 'x-------x-------', bass: 'c#2:6 c#2:3 c#2~e2:5 . | a1:6 a1:3 a1~e2:5 . | f#1:6 f#1:3 f#1~c#2:5 . | g#1:6 g#1:3 g#1~g#2:5 .',
        lead: 'c#5!:3 c#5:1 e5!:4 c#5!:3 g#4:1 c#5!:4 | c#5!:3 c#5:1 e5!:4 a5!:4 g#5!:4 | f#5!:3 f#5:1 e5!:4 c#5!:3 e5:1 f#5!:4 | g#5!:6 f#5 d#5!:4 c5!:4',
      },
    },
    form: 'IAABABIBB',
  },
];
