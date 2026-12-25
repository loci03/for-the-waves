import type { Drums, Track } from './score';

/* Dark and half as fast as it sounds: the low bass slides, the snare comes late, and the hats trip over themselves. */

const HATS = 'x..x..t.x..x..x.x..x..x.x..t..x.';
const BEATS: Record<string, Drums> = {
  drill: { kick: 'x.....x....x....x..x......x.....', snare: '........X...................X...', clap: '........x...................x...', hat: HATS, rim: '...x..........x....x............' },
  hard: { kick: 'x..x..x....x....x..x..x...x..x..', snare: '........X...................X..o', clap: '........x...................x...', hat: 'x..xx.t.x..x..xxx..x..x.x..t..2x', open: '..............x.........x.......', crash: 'x' },
  creep: { hat: 'x..x..x.x..x..x.', rim: '........x...................x...' },
};
const band = (lead: Track['band']['lead'], second: Track['band']['second'], comp: Track['band']['comp']): Track['band'] =>
  ({ lead, second, comp, bass: ['deep', 0.12, 29] });

export const DRILL: readonly Track[] = [
  {
    title: 'COLD TIDE', bpm: 142, key: 69, beats: BEATS, band: band(['pizzicato', 0.1], ['strings', 0.032], ['choir', 0.02, 54]),
    parts: {
      I: { chords: 'F#m D Bm C#', comp: 'x---------------', drums: 'creep', lead: 'f#5:3 c#5:3 a4 c#5:3 f#5:3 g#5 | a5:3 f#5:3 d5 f#5:8 | f#5:3 d5:3 b4 d5:3 f#5:3 b5 | g#5:3 f5:3 c#5 f5:8' },
      A: {
        chords: 'F#m D Bm C#', drums: 'drill', bass: 'f#1:6 f#1:5 f#1~a1:5 | d2:6 d2:5 d2~a1:5 | b1:6 b1:5 b1~d2:5 | c#2:6 c#2~g#1:5 c#2~c#1:5',
        lead: 'f#5:3 c#5:3 a4 c#5:3 f#5:3 g#5 | a5:3 f#5:3 d5 f#5:8 | f#5:3 d5:3 b4 d5:3 f#5:3 b5 | g#5:3 f5:3 c#5 f5:8',
      },
      B: {
        chords: 'F#m D Bm C#', drums: 'hard', comp: 'x---------------', bass: 'f#1:3 f#1:3 f#1:5 f#1~f#2:5 | d2:3 d2:3 d2:5 d2~a1:5 | b1:3 b1:3 b1:5 b1~f#2:5 | c#2:3 c#2:3 c#2~g#2:5 c#2~c#1:5',
        lead: 'f#5:3 c#5:3 a4 c#5:3 f#5:3 g#5 | a5:3 f#5:3 d5 f#5:8 | f#5:3 d5:3 b4 d5:3 f#5:3 b5 | g#5:3 f5:3 c#5 f5:8',
        second: 'c#6:8 a5:8 | f#5:8 a5:8 | b5:8 d6:8 | c#6:12 g#5:4',
      },
    },
    form: 'IAABAABBIABB',
  },
  {
    title: 'NO LIFEGUARD', bpm: 144, key: 63, beats: BEATS, band: band(['piano', 0.056], ['bell', 0.036], ['strings', 0.016, 55]),
    parts: {
      I: { chords: 'Cm Cm Ab G', drums: 'creep', lead: 'c5:3 g4:3 eb5 d5:3 c5:3 g4 | c5:3 g4:3 eb5 g5:8 | ab5:3 eb5:3 c5 eb5:3 ab5:3 g5 | f5:3 d5:3 b4 g4:8' },
      A: {
        chords: 'Cm Cm Ab G', drums: 'drill', bass: 'c2:6 c2:5 c2~g1:5 | c2:3 c2:8 eb2~c2:5 | g#1:6 g#1:5 g#1~c2:5 | g1:6 g1:5 g1~g2:5',
        lead: 'c5:3 g4:3 eb5 d5:3 c5:3 g4 | c5:3 g4:3 eb5 g5:8 | ab5:3 eb5:3 c5 eb5:3 ab5:3 g5 | f5:3 d5:3 b4 g4:8',
      },
      B: {
        chords: 'Cm Cm Ab G', drums: 'hard', comp: 'x-------x-------', bass: 'c2:3 c2:3 c2:5 c2~c3:5 | c2:3 c2:8 eb2~c2:5 | g#1:3 g#1:3 g#1:5 g#1~eb2:5 | g1:3 g1:3 g1:5 g1~g2:5',
        lead: 'c5:3 g4:3 eb5 d5:3 c5:3 g4 | c5:3 g4:3 eb5 g5:8 | ab5:3 eb5:3 c5 eb5:3 ab5:3 g5 | f5:3 d5:3 b4 g4:8',
        second: 'g5:6 eb5:10 | g5:6 c6:10 | c6:6 ab5:10 | b5:6 g5:10',
      },
      C: { chords: 'Ab Bb Cm Cm', drums: 'creep', comp: 'x---------------', second: 'c6:3 ab5:3 eb5 c5:8 | d6:3 bb5:3 f5 d5:8 | eb6:3 c6:3 g5 eb5:8 | c5 d5 eb5 g5 c6:8' },
    },
    form: 'IAABCABBCABB',
  },
  {
    title: 'FEEDING FRENZY', bpm: 140, key: 67, beats: BEATS, band: band(['brass', 0.046], ['pizzicato', 0.07], ['choir', 0.022, 52]),
    parts: {
      I: { chords: 'Em Em C B', drums: 'creep', comp: 'x---------------', second: 'e5 . b4:1 e5:3 g5:3 f#5:3 e5 | b4 . e5:1 b4:3 d5:3 b4:3 a4 | c5 . g4:1 c5:3 e5:3 g5:3 e5 | d#5 . b4:1 d#5:3 f#5:3 a5:3 f#5' },
      A: {
        chords: 'Em Em C B', drums: 'drill', bass: 'e1:6 e1:5 e1~g1:5 | e1:6 e1:5 e1~e2:5 | c2:6 c2:5 c2~g1:5 | b1:6 b1:5 b1~f#1:5',
        second: 'e5 . b4:1 e5:3 g5:3 f#5:3 e5 | b4 . e5:1 b4:3 d5:3 b4:3 a4 | c5 . g4:1 c5:3 e5:3 g5:3 e5 | d#5 . b4:1 d#5:3 f#5:3 a5:3 f#5',
      },
      B: {
        chords: 'Em Em C B', drums: 'hard', bass: 'e1:3 e1:3 e1:5 e1~e2:5 | e1:3 e1:3 e1:5 g1~e1:5 | c2:3 c2:3 c2:5 c2~g1:5 | b1:3 b1:3 b1~b2:5 b1~f#1:5',
        lead: 'e4!:3 e4:3 g4! e4!:8 | e4!:3 e4:3 b4! a4!:3 g4!:5 | c5!:3 c5:3 b4! g4!:8 | b4!:3 b4:3 a4! f#4!:3 d#4!:5',
        second: 'e5 . b4:1 e5:3 g5:3 f#5:3 e5 | b4 . e5:1 b4:3 d5:3 b4:3 a4 | c5 . g4:1 c5:3 e5:3 g5:3 e5 | d#5 . b4:1 d#5:3 f#5:3 a5:3 f#5',
      },
    },
    form: 'IABAABIBABAB',
  },
  {
    title: 'NIGHT PIER', bpm: 141, key: 68, beats: BEATS, band: band(['flute', 0.075], ['keys', 0.05], ['pad', 0.018, 53]),
    parts: {
      I: { chords: 'Fm Db Bbm C', drums: 'creep', comp: 'x-----x---------', second: 'f4:3 ab4:3 c5 ab4:3 c5:3 f5 | f4:3 ab4:3 db5 ab4:3 db5:3 f5 | f4:3 bb4:3 db5 bb4:3 db5:3 f5 | e4:3 g4:3 c5 g4:3 c5:3 e5' },
      A: {
        chords: 'Fm Db Bbm C', drums: 'drill', comp: 'x-----x---------', bass: 'f1:6 f1:5 f1~g#1:5 | c#2:6 c#2:5 c#2~g#1:5 | bb1:6 bb1:5 bb1~f2:5 | c2:6 c2:5 c2~g1:5',
        second: 'f4:3 ab4:3 c5 ab4:3 c5:3 f5 | f4:3 ab4:3 db5 ab4:3 db5:3 f5 | f4:3 bb4:3 db5 bb4:3 db5:3 f5 | e4:3 g4:3 c5 g4:3 c5:3 e5',
      },
      B: {
        chords: 'Fm Db Bbm C', drums: 'hard', comp: 'x-----x---------', bass: 'f1:3 f1:3 f1:5 f1~f2:5 | c#2:3 c#2:3 c#2:5 c#2~g#1:5 | bb1:3 bb1:3 bb1:5 bb1~f2:5 | c2:3 c2:3 c2~g1:5 c2~c3:5',
        lead: 'c6:6 ab5 f5:4 g5 ab5 | f5:10 . ab5 c6 | db6:6 bb5 f5:4 g5 bb5 | g5:6 e5 c5:6 .',
      },
    },
    form: 'IAABABBIAABB',
  },
];
