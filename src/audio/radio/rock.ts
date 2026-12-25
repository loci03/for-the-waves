import type { Track } from './score';

/* Everything here goes through the amplifier. One is for the longboarders. */

export const ROCK: readonly Track[] = [
  {
    title: 'FULL THROTTLE', bpm: 148, level: 0.8, key: 67,
    band: { lead: ['guitar', 0.16], second: ['power', 0.2], bass: ['bass', 0.13, 28], comp: ['power', 0.2, 40] },
    beats: {
      riff: { kick: 'x.x...x.x.....x.', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' },
      open: { kick: 'x.x...x.x.x...x.', snare: '....X.......X..x', ride: 'x.x.x.x.x.x.x.x.', open: 'x...x...x...x...', crash: 'x' },
      count: { hat: 'x...x...x...x...', kick: 'x.......x.......' },
    },
    parts: {
      I: { chords: 'E5 E5 E5 E5', drums: 'count', second: 'e2 e2 g2 e2 a2 e2 bb2 a2 | e2 e2 g2 e2 d3 b2 a2 g2 | e2 e2 g2 e2 a2 e2 bb2 a2 | e2 e2 g2 a2 b2:8' },
      A: {
        chords: 'E5 E5 E5 E5', drums: 'riff', bass: 'e1 e1 g1 e1 a1 e1 bb1 a1 | e1 e1 g1 e1 d2 b1 a1 g1 | e1 e1 g1 e1 a1 e1 bb1 a1 | e1 e1 g1 a1 b1:8',
        second: 'e2 e2 g2 e2 a2 e2 bb2 a2 | e2 e2 g2 e2 d3 b2 a2 g2 | e2 e2 g2 e2 a2 e2 bb2 a2 | e2 e2 g2 a2 b2:8',
      },
      B: {
        chords: 'C5 D5 E5 E5 C5 D5 E5 E5', drums: 'open', comp: 'X-----x---x-x---', bass: '1.1.1.1.1.1.1.1.',
        lead: 'g4:3 g4:3 a4 b4:8 | a4:3 a4:3 b4 d5:8 | b4~e5:6 d5 b4:8 | g4 a4 b4 d5 e5:8 | g5:3 g5:3 f#5 e5:8 | f#5:3 f#5:3 e5 d5:8 | e5~g5:4 e5 d5 b4:8 | e5:12 .:4',
      },
      S: {
        chords: 'A5 C5 E5 E5 A5 C5 B5 B5', drums: 'open', comp: 'X-----x---x-x---', bass: '1.1.1.1.1.1.1.1.',
        lead: 'a4:1 c5:1 d5:1 e5:1 g5 e5 d5~e5:4 c5 a4 | g5:1 e5:1 g5:1 e5:1 g5 a5 g5~a5:4 g5 e5 | b5:1 g5:1 e5:1 g5:1 b5:1 g5:1 e5:1 g5:1 b5:4 a5 g5 | e5 d5 b4 d5 e5:8 | a5:1 g5:1 e5:1 g5:1 a5 c6 a5:4 g5 e5 | g5 e5 d5 c5 d5~e5:8 | f#5:1 d#5:1 b4:1 d#5:1 f#5:1 d#5:1 b4:1 d#5:1 f#5:4 a5:4 | b5:12 .:4',
      },
    },
    form: 'IAABASBAB',
  },
  {
    // three chords, and none of them for long
    title: 'RIPTIDE RIOT', bpm: 184, level: 0.72, key: 69,
    band: { lead: ['guitar', 0.17], second: ['chug', 0.24], bass: ['bass', 0.13, 33], comp: ['power', 0.2, 40] },
    beats: {
      punk: { kick: 'x...x.x.x...x.x.', snare: '..x...x...x...x.', hat: 'x.x.x.x.x.x.x.x.', crash: 'x' },
      hold: { kick: 'x.......x.......', tom: 'x...x...x.x.x.x.' },
      half: { kick: 'x.......x.x.....', snare: '........X.......', open: 'x...x...x...x...' },
    },
    parts: {
      I: { chords: 'A5 A5 D5 E5', drums: 'hold', comp: 'x-x-x-x-x-x-x-x-' },
      A: {
        chords: 'A5 E5 F#5 D5 A5 E5 D5 D5', drums: 'punk', comp: 'x-x-x-x-x-x-x-x-', bass: '1.1.1.1.1.1.1.1.',
        lead: 'c#5:4 c#5 b4 a4:4 . e4 | b4:4 b4 a4 g#4:4 .:4 | a4:4 a4 b4 c#5:4 . a4 | f#4:4 a4:4 d5:4 .:4 | c#5:4 c#5 d5 e5:4 . c#5 | b4:4 e5:4 b4:4 g#4:4 | a4:4 f#4:4 d5:8 | c#5:4 b4:4 a4:4 .:4',
      },
      B: {
        chords: 'D5 A5 E5 F#5 D5 A5 E5 E5', drums: 'punk', comp: 'x-x-x-x-x-x-x-x-', bass: '1.1.1.1.1.1.1.1.',
        lead: 'f#5:8 e5 d5:6 | e5:4 c#5:4 a4:8 | b4:4 c#5:4 d5:4 b4:4 | c#5:12 .:4 | f#5:8 g#5 a5:6 | e5:4 c#5:4 e5:8 | g#5:4 f#5:4 e5:4 d5:4 | e5:12 .:4',
      },
      C: { chords: 'F#5 D5 A5 E5', drums: 'half', comp: 'x-------x-----x-', bass: '1-------1-----1-', lead: 'a4:8 c#5:8 | f#5:8 e5:4 d5:4 | c#5:8 e5:8 | d5:4 c#5:4 b4:8' },
    },
    form: 'IABACBCBB',
  },
  {
    // reverb by the bucket
    title: 'BOARDWALK TWANG', bpm: 164, key: 60,
    band: { lead: ['twang', 0.075], second: ['organ', 0.02], bass: ['bass', 0.13, 33], comp: ['twang', 0.016, 52] },
    beats: {
      surf: { kick: 'x.....x.x.......', snare: '....X..x....X...', ride: 'x.x.x.x.x.x.x.x.', hat: '....x.......x...' },
      wipe: { tom: 'xxxxxxxxxxxxxxxx', kick: 'x...x...x...x...', snare: '............xxxx' },
    },
    parts: {
      I: { chords: 'Am Am', drums: 'wipe', lead: 'e6:1 e6:1 d6:1 d6:1 c6:1 c6:1 b5:1 b5:1 a5:1 a5:1 g#5:1 g#5:1 f5:1 f5:1 e5:1 e5:1 | d5:1 d5:1 c5:1 c5:1 b4:1 b4:1 a4:1 a4:1 g#4:1 g#4:1 b4:1 b4:1 e4:4' },
      A: {
        chords: 'Am Am G G F F E E', drums: 'surf', bass: '1.1.5.1.1.1.5.1.', comp: '..x...x...x...x.',
        lead: 'a4:1 a4:1 a4:1 a4:1 c5:1 c5:1 c5:1 c5:1 e5:1 e5:1 e5:1 e5:1 c5:1 c5:1 c5:1 c5:1 | a4:4 e5:4 d5:4 c5:4 | g4:1 g4:1 g4:1 g4:1 b4:1 b4:1 b4:1 b4:1 d5:1 d5:1 d5:1 d5:1 b4:1 b4:1 b4:1 b4:1 | g4:4 d5:4 c5:4 b4:4'
          + ' | f4:1 f4:1 f4:1 f4:1 a4:1 a4:1 a4:1 a4:1 c5:1 c5:1 c5:1 c5:1 a4:1 a4:1 a4:1 a4:1 | f4:4 c5:4 b4:4 a4:4 | e4:1 e4:1 e4:1 e4:1 g#4:1 g#4:1 g#4:1 g#4:1 b4:1 b4:1 b4:1 b4:1 d5:1 d5:1 d5:1 d5:1 | e5:4 d5:4 b4:4 g#4:4',
      },
      B: {
        chords: 'C G Am Em F C Dm E7', drums: 'surf', bass: '1.1.5.1.1.1.5.1.', comp: '..x...x...x...x.',
        lead: 'e5:6 g5 e5:4 c5:4 | d5:6 g5 d5:4 b4:4 | c5:6 e5 c5:4 a4:4 | b4:6 e5 b4:4 g4:4 | a4:4 c5:4 f5:4 a5:4 | g5:4 e5:4 c5:4 e5:4 | f5:4 d5:4 a4:4 d5:4 | e5:4 g#5:4 b5:4 d6:4',
        second: 'c5:16 | b4:16 | a4:16 | g4:16 | a4:16 | g4:16 | a4:16 | g#4:16',
      },
    },
    form: 'IAABAIABA',
  },
  {
    title: 'SANDPAPER', bpm: 112, level: 0.75, swing: 0.1, key: 65,
    band: { lead: ['guitar', 0.16], second: ['power', 0.2], bass: ['bass', 0.14, 28], comp: ['power', 0.19, 38] },
    beats: {
      stomp: { kick: 'x..x....x.x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bell: 'x...x...x...x...' },
      wide: { kick: 'x..x..x.x.x...x.', snare: '....X.......X...', open: 'x...x...x...x...', crash: 'x' },
    },
    parts: {
      A: {
        chords: 'D5 D5 D5 D5', drums: 'stomp', bass: 'd2:3 d2:1 f2 d2 g2 f2 d2 c2 | d2:3 d2:1 f2 g2 ab2 g2 f2 d2 | d2:3 d2:1 f2 d2 g2 f2 d2 c2 | d2:3 d2:1 c2 a1 c2 d2:6',
        second: 'd3:3 d3:1 f3 d3 g3 f3 d3 c3 | d3:3 d3:1 f3 g3 ab3 g3 f3 d3 | d3:3 d3:1 f3 d3 g3 f3 d3 c3 | d3:3 d3:1 c3 a2 c3 d3:6',
      },
      V: {
        chords: 'D5 D5 D5 D5', drums: 'stomp', bass: 'd2:3 d2:1 f2 d2 g2 f2 d2 c2 | d2:3 d2:1 f2 g2 ab2 g2 f2 d2 | d2:3 d2:1 f2 d2 g2 f2 d2 c2 | d2:3 d2:1 c2 a1 c2 d2:6',
        lead: 'a4:3 c5:3 a4 d5:8 | f5:3 d5:3 c5 a4:8 | a4:3 c5:3 a4 d5:4 f5:4 | g5~f5:6 d5 c5 d5:6',
      },
      B: {
        chords: 'Bb5 C5 D5 D5 Bb5 C5 D5 D5', drums: 'wide', comp: 'X--x--x-X--x--x-', bass: '1..1..1.1..1..1.',
        lead: 'd5:6 f5 g5~f5:8 | e5:6 g5 a5~g5:8 | a5:4 f5:4 d5:8 | .:4 c5 d5 f5 g5 a5:4 | bb5:6 a5 f5:8 | g5:6 e5 c5:8 | d5~f5:6 d5 c5 a4 c5:4 | d5:12 .:4',
      },
    },
    form: 'AVABAVBBA',
  },
];
