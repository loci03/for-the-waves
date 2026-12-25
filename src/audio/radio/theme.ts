import type { Track } from './score';

/**
 * What the title plays. It is the score to the film behind the name (sim/show.ts): six bars at this tempo are one round of it.
 * Three bars of tune, the first with a hit as the name lands; a bar where the fin is behind him (X), which goes on beat by beat
 * for as long as the shark waits; and two bars that go off as it jumps. The tune says FOR THE WAVES, on two short notes and a long one.
 */
export const THEME: Track = {
  title: 'FOR THE WAVES', bpm: 120, key: 60,
  band: { lead: ['saw', 0.056], second: ['brass', 0.046], bass: ['bass', 0.16, 33], comp: ['super', 0.013, 57], arp: ['pluck', 0.026, 60] },
  beats: {
    land: { crash: '.....x', kick: '.....x..x...x...x...x...x...x...x...x...x...x...', hat: '................x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.', clap: '................................x...x...x.x.xxxx' },
    ride: { kick: 'x...x...x...x...', snare: '....x.......x...', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '..x...x...x...x.', crash: 'x' },
    fin: { kick: 'x...x...', tom: 'x..x', hat: 'xxxx' },
    leap: { kick: 'X...X...X...X...', snare: '....X.......X..x....X...X...X.XX', clap: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', open: '..x...x...x...x.', crash: 'X' },
  },
  parts: {
    I: {
      chords: 'Am F C,G', drums: 'land', comp: '.....X-----x----x-----x-----x---x-----x-x-----x-', bass: '................1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.', arp: '................0123210101232101012321010123210.',
      lead: '.:10 a4 c5 d5 | e5!:8 .:2 c5 d5 e5 | g5!:8 .:2 b5 a5 g5',
      second: '.:16 | a4:16 | g4:8 b4:8',
    },
    A: {
      chords: 'Am F C,G', drums: 'ride', comp: 'X..x..x...x.x...', bass: '1.8.1.8.1.8.1.8.', arp: '0123210101232101',
      lead: 'a5!:10 e5 g5 e5 | f5!:8 .:2 c5 d5 f5 | e5!:6 g5 d5:4 b4:4',
      second: 'e5:16 | a4:16 | g4:8 b4:8',
    },
    B: {
      chords: 'F G Em,Am', drums: 'ride', comp: 'X..x..x...x.x...', bass: '1.8.1.8.1.8.1.8.', arp: '0123210101232101',
      lead: 'a5!:3 g5:3 f5 c5:4 f5 a5 | b5!:3 a5:3 g5 d5:4 g5 b5 | b5!:4 g5:4 c6!:4 a5:4',
      second: 'c5:16 | d5:16 | b4:8 c5:8',
    },
    X: { chords: 'E5', level: 0.72, drums: 'fin', bass: 'e2:1 e2:1 bb2 e2:1 e2:1 b2 e2:1 e2:1 bb2 e2:1 e2:1 d3' },
    D: {
      level: 1.45, chords: 'F,G Am', drums: 'leap', comp: 'X..X..X.X..X..X.', bass: '1.1.8.1.1.1.8.1.', arp: '3456543434565434',
      lead: 'a5!:3 a5:1 c6!:4 b5!:3 b5:1 d6!:4 | e6!:8 c6 b5 a5 g5',
      second: 'f5!:3 f5:1 a5!:4 g5!:3 g5:1 b5!:4 | c6!:8 a5:4 e5:4',
    },
    E: {
      level: 1.45, chords: 'F,G C', drums: 'leap', comp: 'X..X..X.X..X..X.', bass: '1.1.8.1.1.1.8.1.', arp: '3456543434565434',
      lead: 'a5!:3 a5:1 c6!:4 b5!:3 b5:1 d6!:4 | e6!:3 e6:1 g6!:6 e6 c6 d6',
      second: 'f5!:3 f5:1 a5!:4 g5!:3 g5:1 b5!:4 | g5!:8 c6:4 g5:4',
    },
  },
  form: 'IXDAXDBXE',
};
/** The bars before the jump, in 16ths: how far into each round they end, and how long a round is. */
export const JUMP = 64, ROUND = 96, BEAT = 4;
