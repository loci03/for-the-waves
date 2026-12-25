import type { Curve, Voices } from '../voices';

/* The bands of the radio stations. All of it is made on the spot out of plain waves and noise, like the rest of the music. */

/** Where a sound goes: straight to the mix, or through the guitar amplifier first. */
export interface Desk { voices: Voices; dry: AudioNode; amp: AudioNode }
type Play = (d: Desk, t: number, hz: number, secs: number, vol: number, to: number) => void;

const HUSH = 0.001;
/** Held for as long as the note lasts, then let go. */
const held = (vol: number, secs: number, attack: number, release: number): Curve =>
  [[0, HUSH], [attack, vol, 'lin'], [Math.max(attack, secs * 0.85), vol * 0.75, 'lin'], [secs + release, HUSH, 'exp']];
const struck = (vol: number, secs: number): Curve => [[0, vol], [secs, HUSH, 'exp']];
/** Straight there, or a slide that starts a little after the note does. */
const glide = (hz: number, to: number, secs: number): Curve => (to ? [[0, hz], [secs * 0.35, hz], [secs * 0.7, to, 'exp']] : [[0, hz]]);
/** The wobble a player puts on a long note. */
function vibrato(hz: number, secs: number, deep: number, scoop = 1): Curve {
  const line: [number, number, ('lin' | 'exp')?][] = [[0, hz * scoop], [0.06, hz, 'exp']];
  for (let at = 0.22, up = 1; at < secs; at += 0.085, up = -up) line.push([at, hz * (1 + deep * up), 'lin']);
  return line;
}
/** One wave through a low-pass that closes from `f0` to `f1`. */
const filtered = (d: Desk, t: number, wave: OscillatorType, pitch: Curve, vol: Curve, dur: number, f0: number, f1: number, over: number, q = 0.7, out = d.dry): void =>
  d.voices.shape(out, t, { wave, dur, pitch, vol, bands: [{ type: 'lowpass', q, sweep: [[0, f0], [over, f1, 'exp']] }] });

const TONES = {
  /* ---------- tunes ---------- */
  /** The voice of the game's own songs: a note with a breath of its octave. */
  saw(d, t, hz, secs, vol) { d.voices.tone(d.dry, t, hz, secs * 1.15, 'sawtooth', vol); d.voices.tone(d.dry, t, hz * 2, secs * 0.6, 'square', vol * 0.22); },
  square(d, t, hz, secs, vol, to) { d.voices.shape(d.dry, t, { wave: 'square', dur: secs + 0.06, pitch: to ? glide(hz, to, secs) : vibrato(hz, secs, 0.006), vol: held(vol, secs, 0.006, 0.05), bands: [{ type: 'lowpass', sweep: [[0, 5200]] }] }); },
  /** The slow whistle that sails over west coast records. */
  whine(d, t, hz, secs, vol, to) {
    d.voices.shape(d.dry, t, { wave: 'sawtooth', dur: secs + 0.1, pitch: to ? glide(hz, to, secs) : vibrato(hz, secs, 0.008, 0.94), vol: held(vol, secs, 0.02, 0.09), bands: [{ type: 'lowpass', q: 2, sweep: [[0, Math.min(6000, hz * 3)]] }] });
  },
  flute(d, t, hz, secs, vol) { d.voices.shape(d.dry, t, { wave: 'triangle', dur: secs + 0.08, pitch: vibrato(hz, secs, 0.005), vol: held(vol, secs, 0.03, 0.07), bands: [{ type: 'lowpass', sweep: [[0, 4200]] }] }); },
  strings(d, t, hz, secs, vol) {
    for (const off of [0.997, 1.004]) filtered(d, t, 'sawtooth', vibrato(hz * off, secs, 0.003), held(vol * 0.6, secs, 0.035, 0.12), secs + 0.13, 3200, 2200, secs + 0.1);
  },
  /** Plucked, bright and gone. */
  harpsichord(d, t, hz, secs, vol) {
    const last = Math.min(0.5, secs + 0.18);
    d.voices.shape(d.dry, t, { wave: 'sawtooth', dur: last, pitch: [[0, hz]], vol: struck(vol, last), bands: [{ type: 'highpass', sweep: [[0, 380]] }] });
    d.voices.tone(d.dry, t, hz * 2, last * 0.6, 'square', vol * 0.25);
  },
  pizzicato(d, t, hz, _secs, vol) { filtered(d, t, 'triangle', [[0, hz]], struck(vol, 0.2), 0.2, 2600, 700, 0.12); },
  piano(d, t, hz, secs, vol) {
    const last = secs + 0.35;
    filtered(d, t, 'sawtooth', [[0, hz]], struck(vol * 0.7, last), last, 3400, 600, 0.3);
    d.voices.tone(d.dry, t, hz, last, 'triangle', vol * 0.8);
  },
  /** An electric piano: soft, with a small bell in every stroke. */
  keys(d, t, hz, secs, vol) {
    d.voices.tone(d.dry, t, hz, secs + 0.3, 'triangle', vol);
    d.voices.tone(d.dry, t, hz * 4, 0.12, 'sine', vol * 0.3);
  },
  bell(d, t, hz, secs, vol) {
    d.voices.tone(d.dry, t, hz, secs + 0.5, 'sine', vol);
    d.voices.tone(d.dry, t, hz * 2.76, 0.22, 'sine', vol * 0.35);
    d.voices.tone(d.dry, t, hz * 2, secs + 0.15, 'triangle', vol * 0.2);
  },
  brass(d, t, hz, secs, vol) {
    d.voices.shape(d.dry, t, {
      wave: 'sawtooth', dur: secs + 0.07, pitch: [[0, hz * 0.98], [0.04, hz, 'exp']], vol: held(vol, secs, 0.018, 0.06),
      bands: [{ type: 'lowpass', q: 1.2, sweep: [[0, 700], [0.05, 3600, 'exp'], [Math.max(0.06, secs), 1800, 'exp']] }],
    });
  },
  choir(d, t, hz, secs, vol) {
    for (const off of [0.995, 1.006]) d.voices.shape(d.dry, t, {
      wave: 'sawtooth', dur: secs + 0.3, pitch: [[0, hz * off]], vol: held(vol, secs, 0.12, 0.28),
      bands: [{ type: 'bandpass', q: 2.2, sweep: [[0, 720]] }, { type: 'bandpass', q: 4, sweep: [[0, 1180]], amp: 0.6 }],
    });
  },
  /** Short and glassy, the filter snapping shut. */
  pluck(d, t, hz, secs, vol) { const last = Math.max(0.16, secs * 1.1); filtered(d, t, 'square', [[0, hz]], struck(vol, last), last, 5200, 500, 0.12, 2); },
  /** Two a little out of tune with each other: that is what makes it wide. */
  super(d, t, hz, secs, vol) {
    for (const off of [0.993, 1.007]) filtered(d, t, 'sawtooth', [[0, hz * off]], held(vol * 0.7, secs, 0.006, 0.05), secs + 0.06, 6500, 3800, Math.max(0.05, secs));
  },
  pad(d, t, hz, secs, vol) { filtered(d, t, 'sawtooth', [[0, hz]], held(vol, secs, Math.min(0.12, secs * 0.4), 0.2), secs + 0.21, 1500, 1000, secs + 0.1); },
  organ(d, t, hz, secs, vol) { for (const [n, a] of [[1, 1], [2, 0.5], [3, 0.3]] as const) d.voices.shape(d.dry, t, { wave: 'sine', dur: secs + 0.05, pitch: [[0, hz * n]], vol: held(vol * a, secs, 0.008, 0.04), bands: [{ type: 'lowpass', sweep: [[0, 6000]] }] }); },

  /* ---------- guitars ---------- */
  /** One string through the amplifier. Two or three at once growl against each other in there, as they should. */
  guitar(d, t, hz, secs, vol, to) {
    d.voices.shape(d.amp, t, { wave: 'sawtooth', dur: secs + 0.05, pitch: to ? glide(hz, to, secs) : vibrato(hz, secs, 0.004), vol: held(vol, secs, 0.004, 0.045), bands: [{ type: 'lowpass', sweep: [[0, 4200]] }] });
  },
  /** The two notes that rock is made of, and the octave on top. */
  power(d, t, hz, secs, vol) { for (const n of [1, 1.4983, 2]) TONES.guitar(d, t, hz * n, secs, vol * (n === 1 ? 1 : 0.8), 0); },
  /** The side of the hand on the strings. */
  chug(d, t, hz, _secs, vol) { for (const n of [1, 1.4983]) filtered(d, t, 'sawtooth', [[0, hz * n]], struck(vol, 0.11), 0.11, 1500, 300, 0.09, 1, d.amp); },
  /** Clean, wet and fast: every note comes back once from the far wall. */
  twang(d, t, hz, secs, vol) {
    const last = Math.max(0.14, secs + 0.08);
    for (const [late, a] of [[0, 1], [0.11, 0.3]] as const) filtered(d, t + late, 'sawtooth', [[0, hz * 1.012], [0.03, hz, 'exp']], struck(vol * a, last), last, 4800, 900, last * 0.8, 1.4);
  },

  /* ---------- basses. A phone has no low notes to give, so each has something higher to be heard by ---------- */
  bass(d, t, hz, secs, vol) { filtered(d, t, 'sawtooth', [[0, hz]], held(vol, secs, 0.005, 0.04), secs + 0.05, 1400, 420, 0.16); },
  slap(d, t, hz, secs, vol) {
    filtered(d, t, 'square', [[0, hz]], struck(vol, Math.max(0.14, secs)), Math.max(0.14, secs), 3400, 260, 0.09, 3);
    d.voices.tone(d.dry, t, hz, Math.max(0.16, secs), 'triangle', vol * 0.8);
  },
  upright(d, t, hz, secs, vol) { d.voices.tone(d.dry, t, hz, secs + 0.12, 'triangle', vol); filtered(d, t, 'sawtooth', [[0, hz]], struck(vol * 0.4, 0.16), 0.16, 1800, 300, 0.08); },
  /** The long low one that slides. */
  deep(d, t, hz, secs, vol, to) {
    const last = secs + 0.12, pitch = glide(hz, to, secs), vols: Curve = [[0, vol], [secs * 0.8, vol * 0.62, 'lin'], [last, HUSH, 'exp']];
    d.voices.shape(d.dry, t, { wave: 'sine', dur: last, pitch, vol: vols, bands: [{ type: 'lowpass', sweep: [[0, 900]] }] });
    d.voices.shape(d.dry, t, { wave: 'square', dur: last, pitch, vol: vols.map(([at, v, how]) => [at, Math.max(HUSH, v * 0.7), how] as const), bands: [{ type: 'lowpass', sweep: [[0, 1300], [secs * 0.5 + 0.01, 520, 'exp']] }] });
  },
  acid(d, t, hz, secs, vol, to) { d.voices.shape(d.dry, t, { wave: 'sawtooth', dur: secs + 0.05, pitch: glide(hz, to, secs), vol: held(vol, secs, 0.004, 0.04), bands: [{ type: 'lowpass', q: 9, sweep: [[0, 2600], [Math.max(0.05, secs * 0.9), 260, 'exp']] }] }); },
  /** Two that beat against each other, for the fast breaks. */
  reese(d, t, hz, secs, vol) { for (const off of [0.988, 1.012]) filtered(d, t, 'sawtooth', [[0, hz * off]], held(vol * 0.7, secs, 0.01, 0.05), secs + 0.06, 900, 480, secs + 0.04, 1.5); },
} satisfies Record<string, Play>;

const DRUMS = {
  kick(d, t, _hz, _secs, vol) { d.voices.tone(d.dry, t, 150, 0.19, 'sine', 0.34 * vol, 44, 0.11); d.voices.hiss(d.dry, t, { dur: 0.012, vol: 0.05 * vol, type: 'highpass', f0: 2500 }); },
  snare(d, t, _hz, _secs, vol) { d.voices.hiss(d.dry, t, { dur: 0.16, vol: 0.13 * vol, type: 'bandpass', f0: 1900, q: 0.8 }); d.voices.tone(d.dry, t, 210, 0.09, 'triangle', 0.1 * vol, 150); },
  clap(d, t, _hz, _secs, vol) { for (const [late, dur] of [[0, 0.02], [0.012, 0.02], [0.025, 0.14]] as const) d.voices.hiss(d.dry, t + late, { dur, vol: 0.12 * vol, type: 'bandpass', f0: 1400, q: 1.6 }); },
  rim(d, t, _hz, _secs, vol) { d.voices.tone(d.dry, t, 1720, 0.03, 'square', 0.03 * vol); d.voices.hiss(d.dry, t, { dur: 0.025, vol: 0.05 * vol, type: 'bandpass', f0: 2600, q: 2 }); },
  hat(d, t, _hz, _secs, vol) { d.voices.hiss(d.dry, t, { dur: 0.035, vol: 0.026 * vol, type: 'highpass', f0: 7000 }); },
  open(d, t, _hz, _secs, vol) { d.voices.hiss(d.dry, t, { dur: 0.17, vol: 0.026 * vol, type: 'highpass', f0: 6200 }); },
  ride(d, t, _hz, _secs, vol) { d.voices.hiss(d.dry, t, { dur: 0.16, vol: 0.016 * vol, type: 'highpass', f0: 4800 }); },
  crash(d, t, _hz, _secs, vol) { d.voices.hiss(d.dry, t, { dur: 1.1, vol: 0.05 * vol, type: 'highpass', f0: 3800 }); },
  tom(d, t, _hz, _secs, vol) { d.voices.tone(d.dry, t, 190, 0.2, 'sine', 0.24 * vol, 85); },
  cowbell(d, t, _hz, _secs, vol) { d.voices.tone(d.dry, t, 562, 0.09, 'square', 0.022 * vol); d.voices.tone(d.dry, t, 845, 0.09, 'square', 0.022 * vol); },
  shaker(d, t, _hz, _secs, vol) { d.voices.hiss(d.dry, t, { dur: 0.05, vol: 0.02 * vol, type: 'bandpass', f0: 5200, q: 0.8 }); },
} satisfies Record<string, Play>;

export type ToneId = keyof typeof TONES;
export type DrumId = keyof typeof DRUMS;
export const PLAYERS: Record<ToneId | DrumId, Play> = { ...TONES, ...DRUMS };

/** What a string meets in the amplifier: it is squeezed flat at the top, and the speaker loses the fizz. Into `to`. */
export function buildAmp(ctx: BaseAudioContext, to: AudioNode): AudioNode {
  const drive = ctx.createWaveShaper(), box = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), level = ctx.createGain(), curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 512 - 1) * 9);
  drive.curve = curve;
  box.type = 'lowpass'; box.frequency.value = 3300;
  body.type = 'highpass'; body.frequency.value = 85;
  level.gain.value = 0.045;
  drive.connect(box); box.connect(body); body.connect(level); level.connect(to);
  return drive;
}
