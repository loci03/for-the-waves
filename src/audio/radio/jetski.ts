import type { Track } from './score';

/* The fun one: slapped bass, bright brass and a tune that never sits down, like the fast console games of the nineties. */

export const JETSKI: readonly Track[] = [
  {
    title: 'LOOP THE COVE', bpm: 150, level: 0.7, key: 60,
    band: { lead: ['square', 0.034], second: ['brass', 0.04], bass: ['slap', 0.13, 36], comp: ['brass', 0.016, 57], arp: ['pluck', 0.02, 60] },
    beats: {
      go: { kick: 'x..x..x...x.x...', snare: '....X.......X..x', hat: 'x.xxx.xxx.xxx.xx', open: '......x.........' },
      break: { kick: 'x..x..x...x.x...', snare: '....X..x.x..X.xx', tom: 'x..x............', bell: 'x...x...x...x...' },
    },
    parts: {
      I: { chords: 'C Bb F G', bass: '1.81..8.1.81.58.', comp: 'X..X..X.........', drums: 'break' },
      A: {
        chords: 'C Bb F C C Bb F G', bass: '1.81..8.1.81.58.', arp: '..2...3...2...3.', drums: 'go',
        lead: 'g5!:3 e5:3 c5 . e5 f5 g5 | f5!:3 d5:3 bb4 . d5 f5 d5 | c5!:3 a4:3 c5 f5:4 a5 f5 | g5!:6 e5 c5:4 .:4 | g5!:3 e5:3 c5 . e5 g5 c6 | bb5!:3 f5:3 d5 . f5 bb5 f5 | a5!:3 f5:3 c5 a5:4 c6 a5 | b5!:4 g5:4 d5:4 g5:4',
      },
      B: {
        chords: 'F G Em Am F G C C', bass: '1.1.8.1.1.1.8.5.', comp: 'X..x..X...x.X...', drums: 'go',
        lead: 'a5!:3 a5:3 g5 f5 g5 a5 c6 | b5!:3 b5:3 a5 g5 a5 b5 d6 | b5!:3 g5:3 e5 g5:4 b5:4 | c6!:6 b5 a5:4 e5:4 | a5!:3 a5:3 g5 f5 a5 c6 f6 | d6!:3 b5:3 g5 d6:4 f6:4 | e6!:6 d6 c6:4 g5:4 | c6!:4 . g5 e5 g5 c6 .',
        second: 'c5 . . c5 . . a4 c5 | d5 . . d5 . . b4 d5 | b4 . . b4 . . g4 b4 | c5 . . c5 . . a4 c5 | c5 . . c5 . . a4 c5 | d5 . . d5 . . b4 d5 | e5 . . e5 . . c5 e5 | g5! . g5! . e5! . c5! .',
      },
      C: {
        chords: 'Ab Bb C C Ab Bb G G', bass: '1..1..8.1..1..5.', comp: 'x-----x-----x---', drums: 'break',
        lead: 'eb5:4 c5:4 ab4:4 c5:4 | f5:4 d5:4 bb4:4 d5:4 | g5:8 e5:4 c5:4 | e5 f5 g5 a5 bb5 c6 d6 e6 | c6:4 ab5:4 eb5:4 ab5:4 | d6:4 bb5:4 f5:4 bb5:4 | b5:4 d6:4 g6:8 | g5 a5 b5 c6 d6 e6 f6 g6',
      },
    },
    form: 'IABACBABCB',
  },
  {
    title: 'SPLASH ZONE', bpm: 140, swing: 0.12, key: 65,
    band: { lead: ['saw', 0.046], second: ['bell', 0.034], bass: ['slap', 0.13, 34], comp: ['organ', 0.017, 57] },
    beats: {
      funk: { kick: 'x.....x..x.x....', snare: '....X..o.o..X..o', hat: 'x.x.x.x.x.x.x.x.', open: '..............x.', bell: '..x.....x.......' },
      party: { kick: 'x...x...x...x...', snare: '....X.......X..x', clap: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', open: '..x...x...x...x.', crash: 'x' },
    },
    parts: {
      I: { chords: 'F7 Bb7 F7 C7', bass: '1..18..7.5.3.1.5', drums: 'funk' },
      A: {
        chords: 'F7 Bb7 F7 C7', bass: '1..18..7.5.3.1.5', comp: '....x..x....x..x', drums: 'funk',
        lead: 'a4 c5 . f5:1 f5:3 eb5 c5 a4 | d5 f5 . bb5:1 bb5:3 ab5 f5 d5 | c5 f5 . a5:1 a5:3 g5 f5 c5 | e5:3 g5:3 bb5 g5:3 e5:3 c5',
      },
      B: {
        chords: 'Bb C Am Dm Bb C F F', bass: '1.8.1.8.1.8.1.8.', comp: 'X..x..x...X.x...', drums: 'party',
        lead: 'f5!:4 d5 f5 bb5:4 a5 bb5 | g5!:4 e5 g5 c6:4 bb5 c6 | a5!:4 e5 a5 c6:4 e6:4 | d6!:6 c6 a5:4 f5:4 | f5!:4 d5 f5 bb5:4 d6 bb5 | c6!:4 g5 c6 e6:4 d6 c6 | f6!:6 d6 c6:4 a5:4 | f5! . a5! . c6! . f6! .',
        second: 'bb5:1 d6:1 f6 .:12 | c6:1 e6:1 g6 .:12 | a5:1 c6:1 e6 .:12 | d6:1 f6:1 a6 .:12 | bb5:1 d6:1 f6 .:12 | c6:1 e6:1 g6 .:12 | f6:1 a6:1 c7 .:12 | .:16',
      },
    },
    form: 'IAABAABB',
  },
  {
    title: 'RING CHASER', bpm: 166, level: 0.8, key: 62,
    band: { lead: ['square', 0.034], second: ['strings', 0.024], bass: ['slap', 0.13, 33], comp: ['super', 0.011, 57], arp: ['bell', 0.022, 69] },
    beats: {
      dash: { kick: 'x...x.x.x...x...', snare: '..x...x...x...x.', hat: 'xxxxxxxxxxxxxxxx' },
      boost: { kick: 'x...x.x.x...x.x.', snare: '....X..x....X.xx', hat: 'x.x.x.x.x.x.x.x.', open: '..x...x...x...x.', crash: 'x' },
    },
    parts: {
      I: { chords: 'D A Bm G', arp: '0123012301230123', drums: 'dash', bass: '1-..............' },
      A: {
        chords: 'D A Bm G D A G A', bass: '1.8.1.8.1.8.1.8.', comp: '..x...x...x...x.', drums: 'boost',
        lead: 'f#5 a5 d6:4 c#6 a5 f#5 a5 | e5 a5 c#6:4 b5 a5 e5 a5 | d5 f#5 b5:4 a5 f#5 d5 f#5 | b4 d5 g5:4 b5:4 a5 g5 | f#5 a5 d6:4 e6 f#6 e6 d6 | c#6 a5 e5:4 a5 c#6 e6 c#6 | b5:4 d6:4 g6:4 f#6 d6 | e6:8 c#6:4 a5:4',
      },
      B: {
        chords: 'G A F#m Bm G A D D', bass: '1.1.8.1.1.1.8.5.', comp: 'X..x..x...x.x...', arp: '..2...3...4...3.', drums: 'boost',
        lead: 'd6!:6 b5 g5:4 b5 d6 | c#6!:6 a5 e5:4 a5 c#6 | c#6!:4 a5:4 f#5:4 a5:4 | b5!:12 a5 b5 | d6!:6 b5 g5:4 d6 e6 | e6!:6 c#6 a5:4 c#6 e6 | f#6!:6 e6 d6:4 a5:4 | d6!:8 .:8',
        second: 'b5:16 | a5:16 | a5:16 | f#5:16 | b5:16 | c#6:16 | a5:16 | f#5:16',
      },
      C: {
        chords: 'Bb C D D Bb C A A', bass: '1.1.1.1.1.1.1.1.', comp: 'x---x---x---x---', drums: 'dash',
        lead: 'd5 f5 bb5:4 d6:4 bb5:4 | e5 g5 c6:4 e6:4 c6:4 | f#5 a5 d6:4 f#6:8 | f#6 e6 d6 a5 f#5 a5 d6 e6 | f6:6 d6 bb5:4 f5:4 | g6:6 e6 c6:4 g5:4 | e6:8 c#6:8 | a5 b5 c#6 d6 e6 f#6 g6 a6',
      },
    },
    form: 'IABACBABCB',
  },
  {
    // the last lap of the day
    title: 'TURBO LAGOON', bpm: 158, level: 0.8, key: 67,
    band: { lead: ['brass', 0.05], second: ['square', 0.026], bass: ['slap', 0.13, 31], comp: ['keys', 0.03, 57], arp: ['pluck', 0.024, 60] },
    beats: {
      latin: { kick: 'x..x..x.x..x..x.', snare: '......x.......x.', rim: 'x..x..x...x.x...', hat: 'x.xxx.xxx.xxx.xx', bell: 'x.x..x.xx.x.x.x.' },
      race: { kick: 'x...x...x...x...', snare: '....X.......X.x.', hat: 'x.xxx.xxx.xxx.xx', open: '..x...x...x...x.', crash: 'x' },
    },
    parts: {
      I: { chords: 'Em C D Em', bass: '1..8..1.5..8..5.', drums: 'latin', comp: '..x..x.x..x..x.x' },
      A: {
        chords: 'Em C D Em Em C D B', bass: '1..8..1.5..8..5.', comp: '..x..x.x..x..x.x', drums: 'latin',
        lead: 'b4!:3 e5:3 g5 f#5:3 e5:3 b4 | c5!:3 e5:3 g5 a5:3 g5:3 e5 | d5!:3 f#5:3 a5 g5:3 f#5:3 d5 | e5!:6 . b4:4 .:4 | b4!:3 e5:3 g5 b5:3 a5:3 g5 | c6!:3 b5:3 g5 e5:3 g5:3 c6 | d6!:3 c6:3 a5 f#5:3 a5:3 d6 | d#6!:6 b5 f#5:4 .:4',
      },
      B: {
        chords: 'G D Em C G D C D', bass: '1.8.1.8.1.8.1.8.', comp: 'X..x..x...x.x...', arp: '0.2.1.2.3.2.1.2.', drums: 'race',
        lead: 'd6!:4 b5:4 g5:4 b5 d6 | a5!:4 f#5:4 d5:4 f#5 a5 | g5!:4 b5:4 e6:4 d6 b5 | c6!:6 b5 g5:4 e5:4 | d6!:4 b5:4 g6:4 f#6 d6 | f#6!:4 d6:4 a5:4 d6 f#6 | e6!:4 c6:4 g5:4 c6 e6 | d6!:12 .:4',
        second: 'b5:8 g5:8 | f#5:8 a5:8 | g5:8 b5:8 | e5:8 g5:8 | b5:8 d6:8 | a5:8 d6:8 | g5:8 c6:8 | a5 b5 c6 d6 a5 b5 c6 d6',
      },
    },
    form: 'IABAABBIAB',
  },
];
