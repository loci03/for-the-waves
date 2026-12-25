import type { SfxId } from '../sim/types';
import { midiHz } from './songs';
import type { Shape, Voices } from './voices';

/** Everything a recipe needs: when `at` is 0 the sound starts the moment it was asked for. */
export class Kit {
  constructor(
    private readonly v: Voices, private readonly out: AudioNode,
    /** When the effect starts, on the audio clock. */
    private readonly t: number,
    /** The home note of what is playing, for the effects that are tuned to it. */
    private readonly home: number,
  ) {}

  /** The song's home note, two octaves up, plus some semitones. */
  key(semis: number): number { return midiHz(this.home + 24 + semis); }
  tone(at: number, f: number, dur: number, wave: OscillatorType, vol: number, to = 0): void {
    this.v.tone(this.out, this.t + at, f, dur, wave, vol, to);
  }
  noise(at: number, dur: number, vol: number, f0: number, f1: number): void {
    this.v.hiss(this.out, this.t + at, { dur, vol, type: 'lowpass', f0, f1 });
  }
  /** Metal rather than water: only a band of the noise gets through. */
  scrape(at: number, dur: number, vol: number, f0: number, f1: number, q: number): void {
    this.v.hiss(this.out, this.t + at, { dur, vol, type: 'bandpass', f0, f1, q });
  }
  /** Water that swells up over `rise` seconds and runs out again. */
  wash(at: number, rise: number, dur: number, vol: number, f0: number, f1: number): void {
    this.v.hiss(this.out, this.t + at, { dur, vol, type: 'lowpass', f0, f1, swell: rise });
  }
  shape(s: Shape): void { this.v.shape(this.out, this.t, s); }
  /** A run of notes, `gap` seconds apart. */
  run(notes: readonly number[], gap: number, dur: number, wave: OscillatorType, vol: number): void {
    notes.forEach((f, i) => this.tone(i * gap, f, dur, wave, vol));
  }
}

type Recipe = (k: Kit, a: number | undefined, b: number | undefined, c: number | undefined, d: boolean | undefined) => void;

const PENTATONIC = [0, 2, 4, 7, 9];

export const SFX: Record<SfxId, Recipe> = {
  // Rings are heard more than anything else, so a streak climbs a pentatonic scale in the key of the song
  // and lands in harmony with it: the note, an octave of shimmer, a bell partial and a tick to cut through.
  ring(k, streak = 0) {
    const deg = Math.min(streak, 9), f = k.key(PENTATONIC[deg % 5]! + Math.floor(deg / 5) * 12);
    k.tone(0, f, 0.1, 'square', 0.085);
    k.tone(0, f * 2, 0.13, 'square', 0.045);
    k.tone(0, f * 3.02, 0.07, 'sine', 0.03);
    k.noise(0, 0.035, 0.03, 5200, 9000);
  },
  ringAir(k) {
    [0, 4, 7, 12].forEach((semis, i) => {
      const f = k.key(semis);
      k.tone(i * 0.045, f, 0.1, 'square', 0.085);
      k.tone(i * 0.045, f * 2, 0.09, 'sine', 0.035);
    });
    k.noise(0, 0.05, 0.04, 5000, 9000);
  },
  hop(k) { k.noise(0, 0.12, 0.1, 700, 2200); k.tone(0, 150, 0.14, 'sine', 0.1, 90); },
  launch(k) {
    k.noise(0, 0.3, 0.18, 500, 3400);
    k.tone(0, 200, 0.34, 'sawtooth', 0.075, 720);
    k.tone(0, 70, 0.2, 'sine', 0.16, 40);
  },
  land(k, big = 0) {
    if (!big) { k.noise(0, 0.24, 0.19, 1500, 220); k.tone(0, 120, 0.14, 'sine', 0.13, 70); return; }
    k.noise(0, 0.42, 0.32, 1500, 220);
    k.tone(0, 80, 0.26, 'sine', 0.26, 40);
    k.noise(0.06, 0.22, 0.16, 2600, 900);
  },
  trick(k) { k.tone(0, 520, 0.1, 'square', 0.09, 1040); k.noise(0, 0.12, 0.07, 900, 4200); },
  trickDone(k) { k.tone(0, 660, 0.07, 'square', 0.1); k.tone(0, 990, 0.1, 'square', 0.09); },
  combo(k) { k.run([523, 659, 784, 1046], 0.055, 0.12, 'square', 0.11); },
  wipe(k) { k.tone(0, 300, 0.5, 'sawtooth', 0.14, 60); k.noise(0, 0.5, 0.3, 1200, 150); },
  // the spool, the kick in the back, and turbo hiss on top
  boost(k) {
    k.tone(0, 180, 0.55, 'sawtooth', 0.12, 760);
    k.tone(0, 90, 0.18, 'sine', 0.2, 46);
    k.noise(0, 0.34, 0.11, 600, 2600);
    k.noise(0.09, 0.26, 0.07, 3000, 7000);
  },
  warn(k) { k.tone(0, 880, 0.14, 'square', 0.13); k.tone(0.16, 660, 0.2, 'square', 0.13); },
  fed(k) { k.run([392, 523, 659, 784], 0.09, 0.16, 'triangle', 0.14); },
  lunge(k) { k.run([1100, 1100], 0.13, 0.1, 'square', 0.14); },
  chomp(k) {
    k.noise(0, 0.5, 0.4, 2000, 100);
    k.tone(0, 110, 0.6, 'sine', 0.3, 28);
    k.noise(0, 0.1, 0.07, 3400, 900);
    k.noise(0.07, 0.16, 0.1, 700, 160);
    k.tone(0.07, 64, 0.3, 'square', 0.16, 34);
  },
  hurdle(k) { k.run([523, 659, 784, 1046, 1318], 0.07, 0.18, 'square', 0.12); },
  over(k) { k.run([440, 349, 293, 220], 0.19, 0.3, 'triangle', 0.14); },
  cp(k) { k.tone(0, 990, 0.08, 'square', 0.12); k.tone(0, 1480, 0.12, 'square', 0.1); },
  lap(k) { k.run([523, 659, 784, 1046, 784, 1046, 1318], 0.08, 0.14, 'square', 0.11); },
  bump(k) { k.noise(0, 0.14, 0.16, 520, 170); k.tone(0, 96, 0.16, 'square', 0.16, 52); },
  dolphin(k) { k.tone(0, 1200, 0.12, 'sine', 0.09, 1900); k.tone(0.11, 1500, 0.1, 'sine', 0.07, 2200); },
  gull(k) { k.tone(0, 1450, 0.08, 'square', 0.045, 1100); k.tone(0.09, 1300, 0.07, 'square', 0.04, 1000); },
  close(k) { k.tone(0, 1500, 0.07, 'square', 0.08); },
  loseRing(k) { k.tone(0, 560, 0.16, 'square', 0.12, 190); k.tone(0.13, 300, 0.22, 'square', 0.11, 110); },
  crate(k) { k.run([700, 900, 1200], 0.06, 0.09, 'square', 0.11); k.noise(0, 0.25, 0.12, 2200, 700); },
  reward(k) { k.run([523, 659, 784, 1046, 1318, 1568], 0.075, 0.16, 'square', 0.12); },
  sacrifice(k) {
    k.tone(0, 880, 0.3, 'triangle', 0.16, 220);
    k.tone(0.22, 587, 0.5, 'triangle', 0.14, 180);
    k.noise(0.22, 0.5, 0.2, 900, 200);
  },
  compJoin(k) { k.run([784, 988, 1175], 0.09, 0.14, 'sine', 0.11); },
  barraLeap(k) { k.noise(0, 0.22, 0.16, 1400, 3800); k.tone(0, 680, 0.16, 'square', 0.06, 1500); },
  barraSplash(k) { k.noise(0, 0.2, 0.14, 1800, 500); },
  siren(k) { k.run([880, 660], 0.34, 0.34, 'square', 0.075); },
  hail(k) { k.tone(0, 420, 0.1, 'square', 0.09, 300); k.tone(0.11, 300, 0.16, 'square', 0.08, 220); },
  wireDrop(k) { k.noise(0, 0.3, 0.14, 1600, 400); k.tone(0, 240, 0.2, 'square', 0.07, 120); },
  ticket(k) { k.run([660, 550, 440, 330], 0.13, 0.18, 'square', 0.13); },
  lob(k) { k.noise(0, 0.3, 0.12, 900, 2600); k.tone(0, 300, 0.3, 'square', 0.06, 700); },
  fuse(k) { k.tone(0, 2100, 0.05, 'square', 0.07); },
  boom(k) {
    k.noise(0, 0.9, 0.5, 2600, 90);
    k.tone(0, 90, 0.7, 'sawtooth', 0.3, 30);
    k.noise(0.09, 0.6, 0.2, 700, 60);
  },
  taunt(k) { k.tone(0, 420, 0.09, 'square', 0.1); k.tone(0.1, 330, 0.12, 'square', 0.1); },
  hiss(k) { k.noise(0, 0.45, 0.14, 3200, 900); },
  gatorBite(k) { k.noise(0, 0.22, 0.3, 1200, 180); k.tone(0, 140, 0.25, 'sawtooth', 0.16, 60); },
  thunder(k) { k.noise(0, 1.1, 0.3, 380, 60); k.tone(0, 60, 0.9, 'sine', 0.16, 32); },
  levelUp(k) { k.run([523, 659, 784, 1046, 1318], 0.11, 0.2, 'square', 0.13); },
  // an engine going by: the pitch drops, the volume peaks at the closest point, and spray rides along
  passBy(k, vol = 0.1, base = 150, dur = 1, buzzy = false) {
    k.shape({
      wave: buzzy ? 'sawtooth' : 'square', dur,
      pitch: [[0, base * 1.35], [dur, base * 0.62, 'exp']],
      bands: [{ type: 'lowpass', sweep: [[0, 700], [dur * 0.4, 1900, 'lin'], [dur, 500, 'lin']] }],
      vol: [[0, 1e-4], [dur * 0.4, Math.max(0.005, vol), 'exp'], [dur, 1e-4, 'exp']],
    });
    k.noise(0, dur * 0.8, vol * 0.5, 2200, 800);
  },
  // "hey!": the first formant falls while the second climbs, "eh" to "ay". `high` may come as a number or a flag.
  shout(k, vol = 0.12, high = 0, _c?: number, isHigh = false) {
    const p = high || isHigh ? 300 : 190, dur = 0.34;
    k.shape({
      wave: 'sawtooth', dur,
      pitch: [[0, p], [0.1, p * 1.22, 'lin'], [dur, p * 0.82, 'lin']],
      bands: [
        { type: 'bandpass', q: 7, amp: 1, sweep: [[0, 620], [dur, 400, 'lin']] },
        { type: 'bandpass', q: 9, amp: 0.7, sweep: [[0, 1750], [dur, 2300, 'lin']] },
      ],
      vol: [[0, 1e-4], [0.05, vol, 'exp'], [0.16, vol], [dur, 1e-4, 'exp']],
    });
  },
  // "ya-HOO!": two syllables, the second whooping upwards as "ah" closes to "oo"
  whoop(k, vol = 0.16) {
    const dur = 0.62;
    k.shape({
      wave: 'sawtooth', dur,
      pitch: [[0, 210], [0.13, 240, 'lin'], [0.18, 300], [0.44, 470, 'lin'], [dur, 400, 'lin']],
      bands: [
        { type: 'bandpass', q: 6, amp: 1, sweep: [[0, 760], [dur, 340, 'lin']] },
        { type: 'bandpass', q: 8, amp: 0.65, sweep: [[0, 1250], [dur, 780, 'lin']] },
      ],
      vol: [[0, 1e-4], [0.05, vol, 'exp'], [0.16, vol * 0.75], [0.26, vol, 'exp'], [dur, 1e-4, 'exp']],
    });
  },
  // jaws slamming shut
  snap(k) {
    k.noise(0, 0.09, 0.34, 5200, 900);
    k.noise(0.055, 0.13, 0.28, 1500, 260);
    k.tone(0.055, 120, 0.16, 'square', 0.14, 55);
  },
  growl(k) { k.noise(0, 0.7, 0.22, 260, 70); k.tone(0, 72, 0.7, 'sawtooth', 0.16, 40); },
  tele(k) { k.tone(0, 160, 0.25, 'sawtooth', 0.16, 120); k.tone(0.2, 130, 0.3, 'sawtooth', 0.16, 90); },
  roar(k) { k.noise(0, 0.6, 0.35, 500, 70); k.tone(0, 90, 0.55, 'sawtooth', 0.2, 45); },
  horn(k) { k.tone(0, 220, 0.25, 'square', 0.12); k.tone(0.32, 220, 0.35, 'square', 0.12); },
  // One stroke of steel on steel. Each outlasts the 0.12 s to the next, so retriggered strokes run together;
  // the wobble keeps them from sounding like a machine, and the pitch climbs the longer you stay on.
  grind(k, secs = 0) {
    const f = (1 + Math.min(secs, 5) * 0.07) * (1 + 0.03 * Math.sin(secs * 41));
    k.scrape(0, 0.19, 0.17, 3300 * f, 2700 * f, 3);
    k.tone(0, 1240 * f, 0.15, 'square', 0.012, 1190 * f);
    k.tone(0, 1823 * f, 0.13, 'square', 0.009, 1760 * f);
    k.tone(0, 310 * f, 0.14, 'triangle', 0.035, 290 * f);
  },
  // Lub-dub. The octave above is for phone speakers, which cannot move enough air for the thump itself.
  heartbeat(k, vol = 1) {
    k.tone(0, 62, 0.2, 'sine', 0.34 * vol, 40);
    k.tone(0, 124, 0.12, 'triangle', 0.13 * vol, 80);
    k.tone(0.19, 54, 0.26, 'sine', 0.26 * vol, 34);
    k.tone(0.19, 108, 0.14, 'triangle', 0.09 * vol, 68);
  },

  /* ---------- the title: every one of them sits on something you see happen there, and `vol` turns them down later on ---------- */

  // the name rolls in like a wave, letter by letter, and the scale runs along with it
  introRoll(k, vol = 1) {
    k.wash(0, 0.42, 0.95, 0.3 * vol, 380, 3800);
    k.run([0, 2, 4, 7, 9, 12, 14].map((n) => k.key(n - 12)), 0.065, 0.14, 'square', 0.03 * vol);
  },
  // and lands: a thump, a crown of spray, and a chord that rings on
  introLand(k, vol = 1) {
    k.tone(0, 130, 0.55, 'sine', 0.36 * vol, 34);
    k.tone(0, 98, 0.2, 'square', 0.12 * vol, 46);
    k.noise(0, 0.9, 0.26 * vol, 5200, 300);
    [-3, 4, 9, 16].forEach((n, i) => k.tone(0.02 + i * 0.03, k.key(n), 0.9 - i * 0.1, 'triangle', 0.05 * vol));
  },
  introWave(k, vol = 1) { k.wash(0, 0.8, 1.7, 0.4 * vol, 320, 2400); },
  // up he goes, with a whistle of air
  introJump(k, vol = 1) {
    k.noise(0, 0.34, 0.32 * vol, 600, 3600);
    k.tone(0, 190, 0.4, 'sawtooth', 0.12 * vol, 760);
    k.wash(0.12, 0.25, 0.6, 0.12 * vol, 1800, 5200);
  },
  introSplash(k, vol = 1) {
    k.noise(0, 0.5, 0.26 * vol, 2600, 240);
    k.tone(0, 92, 0.26, 'sine', 0.24 * vol, 42);
    k.noise(0.08, 0.3, 0.12 * vol, 3600, 1100);
  },
  // the fin: something large turns over down there, and two low notes ask you to look round
  introFin(k, vol = 1) {
    k.wash(0, 0.5, 1.3, 0.12 * vol, 180, 420);
    k.tone(0, 55, 1.1, 'sawtooth', 0.1 * vol, 41);
    for (const [at, f] of [[0.1, 82], [0.55, 116]] as const) { k.tone(at, f, 0.4, 'triangle', 0.2 * vol); k.tone(at, f * 2, 0.34, 'square', 0.035 * vol); }
  },
  introTurbo(k, vol = 1) {
    k.tone(0, 150, 0.8, 'sawtooth', 0.13 * vol, 640);
    k.noise(0, 0.5, 0.18 * vol, 700, 3200);
    k.tone(0, 88, 0.16, 'sine', 0.16 * vol, 46);
  },
  // it leaves the water, all of it, and it is not quiet about that
  introLeap(k, vol = 1) {
    k.noise(0, 0.8, 0.34 * vol, 3400, 160);
    k.tone(0, 70, 0.5, 'sine', 0.3 * vol, 150);
    k.shape({
      wave: 'sawtooth', dur: 0.95, pitch: [[0, 66], [0.25, 118, 'lin'], [0.95, 48, 'exp']],
      bands: [{ type: 'bandpass', q: 3, amp: 1, sweep: [[0, 260], [0.3, 820, 'lin'], [0.95, 240, 'lin']] }, { type: 'bandpass', q: 5, amp: 0.7, sweep: [[0, 700], [0.3, 1700, 'lin'], [0.95, 600, 'lin']] }],
      vol: [[0, 1e-4], [0.12, 0.34 * vol, 'exp'], [0.5, 0.22 * vol, 'lin'], [0.95, 1e-4, 'exp']],
    });
  },
  // right under him, and it closes on nothing
  introJaws(k, vol = 1) {
    k.noise(0, 0.08, 0.32 * vol, 5600, 1200);
    k.noise(0.04, 0.14, 0.2 * vol, 1500, 260);
    k.tone(0.04, 130, 0.2, 'square', 0.14 * vol, 52);
  },
  // tap to ride: the engine catches, and the chord opens up
  introGo(k) {
    k.tone(0, 90, 0.7, 'sawtooth', 0.13, 520);
    k.noise(0, 0.6, 0.18, 500, 3600);
    [0, 4, 7, 12, 16].forEach((n, i) => k.tone(0.03 + i * 0.045, k.key(n), 0.5, 'square', 0.05));
    k.tone(0, 100, 0.4, 'sine', 0.28, 40);
  },
  // between two stations there is nothing but the sea
  dial(k) { k.scrape(0, 0.16, 0.09, 1500, 3800, 2.5); k.tone(0, 900, 0.09, 'sine', 0.03, 1900); k.tone(0.1, 1320, 0.05, 'square', 0.03); },
};
