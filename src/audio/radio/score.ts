import type { DrumId, ToneId } from './instruments';

/* How the radio's songs are written down, and what becomes of them: a list of notes for every 16th. */

/**
 * A tune is notes between spaces: 'a4' lasts an eighth, 'a4:4' four 16ths, '.' and '.:6' are rests, 'c#5' and 'bb4' are what
 * they look like, 'f1~c2:6' slides from one to the other, and 'a4!:4' is hit harder. Bars are split by '|'.
 */
export type Tune = string;
/** One character per 16th: 'x' plays, '-' holds on, '.' rests. For a bass '1 3 5 7' are the notes of the chord and '8' the octave. */
export type Beat = string;

export interface Drums { kick?: Beat; snare?: Beat; clap?: Beat; rim?: Beat; hat?: Beat; open?: Beat; ride?: Beat; crash?: Beat; tom?: Beat; bell?: Beat; shaker?: Beat }
export interface Part {
  /** One chord a bar, or two with a comma between them: 'Am F,G C'. How many there are is how long the part is. */
  chords: string;
  lead?: Tune; second?: Tune; bass?: Beat | Tune; comp?: Beat;
  /** The notes of the chord one by one, counted from 0 at the bottom and on into the next octave. */
  arp?: Beat;
  /** The name of one of the track's beats. */
  drums?: string;
  /** Times the tempo of the track. */
  pace?: number;
  /** Times the volume of the track. */
  level?: number;
}
export type Role = 'lead' | 'second' | 'bass' | 'comp' | 'arp';
export interface Track {
  title: string; by?: string; bpm: number;
  /** How late the off-beat 16ths fall, as a share of a 16th. */
  swing?: number;
  /** The note the rings are tuned to: home in a major key, and the third above it in a minor one. */
  key: number;
  /** Who plays what, how loud, and for chords, arpeggios and basses the lowest note they use. */
  band: Partial<Record<Role, readonly [who: ToneId, vol: number, low?: number]>>;
  /** All of it but the guitar amplifier, so that no song jumps out at you after the last. */
  level?: number;
  /** Drums, as a share of their usual level. */
  hit?: number;
  beats: Record<string, Drums>;
  parts: Record<string, Part>;
  /** The parts in the order they are played, one letter each. After the last comes the next song. */
  form: string;
}

export interface Note {
  who: ToneId | DrumId; role: Role | 'drum'; hz: number; vol: number;
  /** In 16ths. */
  len: number;
  /** Slides to this pitch, or 0. */
  to: number;
  /** Starts this far into its 16th. */
  at: number;
}
export interface Step { notes: readonly Note[]; pace: number }

const BAR = 16;
export const hzOf = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
const PITCH: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const bend = (sign: string | undefined): number => (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
const pitch = (letter: string, sign: string | undefined): number => PITCH[letter.toLowerCase()]! + bend(sign);

interface Sung { at: number; midi: number; to: number; len: number; hard: boolean }
/** Reads a tune. Throws if a bar does not add up: a slip of the pen would shift all that follows. */
export function readTune(tune: Tune): { notes: Sung[]; bars: number } {
  const notes: Sung[] = [], bars = tune.split('|');
  bars.forEach((bar, i) => {
    let at = 0;
    for (const word of bar.trim().split(/\s+/)) {
      const m = /^(?:\.|([a-g])([#b]?)(\d)(?:~([a-g])([#b]?)(\d))?)(!?)(?::(\d+))?$/.exec(word);
      if (!m) throw new Error(`cannot read '${word}' in '${bar}'`);
      const len = m[8] ? Number(m[8]) : 2, note = (l: string, s: string | undefined, o: string): number => pitch(l, s) + (Number(o) + 1) * 12;
      if (m[1]) notes.push({ at: i * BAR + at, midi: note(m[1], m[2], m[3]!), to: m[4] ? note(m[4], m[5], m[6]!) : 0, len, hard: !!m[7] });
      at += len;
    }
    if (at !== BAR) throw new Error(`${at} sixteenths in the bar '${bar.trim()}'`);
  });
  return { notes, bars: bars.length };
}

const KINDS: Record<string, readonly number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 6: [0, 4, 7, 9], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14], 9: [0, 4, 7, 10, 14], sus4: [0, 5, 7], sus2: [0, 2, 7], add9: [0, 4, 7, 14], m6: [0, 3, 7, 9], dim: [0, 3, 6], m7b5: [0, 3, 6, 10], aug: [0, 4, 8],
};
export interface Chord { root: number; tones: readonly number[] }
export function readChord(name: string): Chord {
  const m = /^([A-G])([#b]?)(.*)$/.exec(name), tones = m && KINDS[m[3]!];
  if (!m || !tones) throw new Error(`no such chord: '${name}'`);
  return { root: (pitch(m[1]!, m[2]) + 12) % 12, tones };
}
/** The chord in force at every 16th of the part. */
function readChords(chords: string): Chord[] {
  return chords.trim().split(/\s+/).flatMap((bar) => {
    const names = bar.split(',').map(readChord);
    return Array.from({ length: BAR }, (_, i) => names[Math.floor((i * names.length) / BAR)]!);
  });
}
/** The lowest note of this name that is not under `low`. */
const above = (low: number, pc: number): number => low + ((((pc - low) % 12) + 12) % 12);

const isTune = (s: string): boolean => /[a-g]/.test(s);
/** How many 16ths a character of a beat goes on for: as long as there are dashes after it. */
function held(beat: Beat, i: number): number {
  let n = 1;
  while (beat[(i + n) % beat.length] === '-' && n < 64) n++;
  return n;
}
const DRUM: Record<keyof Drums, DrumId> = {
  kick: 'kick', snare: 'snare', clap: 'clap', rim: 'rim', hat: 'hat', open: 'open', ride: 'ride', crash: 'crash', tom: 'tom', bell: 'cowbell', shaker: 'shaker',
};
/** When, inside its 16th, a drum is hit: 't' is a triplet over an eighth, '2' and '3' are that many in one 16th. */
const ROLLS: Record<string, readonly number[]> = { x: [0], X: [0], o: [0], 2: [0, 0.5], 3: [0, 1 / 3, 2 / 3], t: [0, 2 / 3, 4 / 3] };

function writePart(tr: Track, name: string): Step[] {
  const part = tr.parts[name];
  if (!part) throw new Error(`${tr.title} has no part ${name}`);
  const chords = readChords(part.chords), size = chords.length, level = (tr.level ?? 1) * (part.level ?? 1);
  const steps = Array.from({ length: size }, () => ({ notes: [] as Note[], pace: part.pace ?? 1 }));
  const add = (role: Role, i: number, midi: number, len: number, loud = 1, to = 0): void => {
    const [who, vol] = tr.band[role]!;
    steps[i]!.notes.push({ who, role, hz: hzOf(midi), vol: vol * loud * level, len, to: to ? hzOf(to) : 0, at: 0 });
  };
  const sing = (role: Role, tune: Tune): void => {
    const { notes, bars } = readTune(tune);
    if (size % (bars * BAR)) throw new Error(`${tr.title} ${name}: ${bars} bars of ${role} in ${size / BAR}`);
    for (let from = 0; from < size; from += bars * BAR) for (const n of notes) add(role, from + n.at, n.midi, n.len, n.hard ? 1.3 : 1, n.to);
  };
  /** A beat goes round until the part is over. */
  const each = (beat: Beat, hit: (i: number, char: string, len: number) => void): void => {
    if (beat.length % BAR && BAR % beat.length) throw new Error(`${tr.title} ${name}: ${beat.length} characters in '${beat}'`);
    for (let i = 0; i < size; i++) { const c = beat[i % beat.length]!; if (c !== '.' && c !== '-') hit(i, c, held(beat, i % beat.length)); }
  };
  if (part.lead) sing('lead', part.lead);
  if (part.second) sing('second', part.second);
  if (part.bass) {
    if (isTune(part.bass)) sing('bass', part.bass);
    else each(part.bass, (i, c, len) => {
      const { root, tones } = chords[i]!, low = above(tr.band.bass![2] ?? 33, root);
      const up = c === '8' ? 12 : c === '3' ? tones[1]! : c === '5' ? (tones.find((q) => q >= 6 && q <= 8) ?? 7) : c === '7' ? 10 : 0;
      add('bass', i, low + up, len);
    });
  }
  if (part.comp) each(part.comp, (i, c, len) => {
    const { root, tones } = chords[i]!, low = tr.band.comp![2] ?? 55, loud = c === 'X' ? 1.3 : c === 'o' ? 0.6 : 1;
    // a power chord stands on its root. Any other lies as close as it can to the one before it
    if (tones.length === 2) for (const q of [0, 7, 12]) add('comp', i, above(low, root) + q, len, loud);
    else for (const q of tones) add('comp', i, above(low, root + q), len, loud);
  });
  if (part.arp) each(part.arp, (i, c, len) => {
    const { root, tones } = chords[i]!, n = Number(c), low = above(tr.band.arp![2] ?? 60, root);
    if (Number.isNaN(n)) throw new Error(`${tr.title} ${name}: '${c}' in an arpeggio`);
    add('arp', i, low + (tones[n % tones.length]! % 12) + 12 * Math.floor(n / tones.length), len);
  });
  const drums = part.drums ? tr.beats[part.drums] : {};
  if (!drums) throw new Error(`${tr.title} has no beat ${part.drums}`);
  for (const [which, beat] of Object.entries(drums) as [keyof Drums, Beat][]) {
    // a crash is for the start of the part
    each(which === 'crash' ? beat.padEnd(size, '.') : beat, (i, c) => {
      const hits = ROLLS[c];
      if (!hits) throw new Error(`${tr.title} ${name}: '${c}' on the ${which}`);
      for (const at of hits) steps[i]!.notes.push({ who: DRUM[which], role: 'drum', hz: 0, len: 1, to: 0, at, vol: level * (tr.hit ?? 1) * (c === 'X' ? 1.3 : c === 'x' ? 1 : 0.6) });
    });
  }
  return steps;
}

/** The whole song, 16th by 16th. */
export function write(tr: Track): Step[] {
  const parts = new Map([...new Set(tr.form)].map((name) => [name, writePart(tr, name)]));
  return [...tr.form].flatMap((name) => parts.get(name)!);
}
