import { clamp } from '../core/math';
import { SONGS, chordTones, midiHz } from './songs';
import type { Song } from './songs';
import type { Radio } from './radio/radio';
import type { Voices } from './voices';

/** How far ahead notes are handed to the audio clock: a frame can be this late before the music notices. */
const AHEAD = 0.12;
/** Breathing space before the first note after a silence. */
const LEAD_IN = 0.05;
/** Behind by more than this it was a pause, not a late frame: pick the song up where it stopped. */
const PAUSED = 1;

const BASS_OCT = -24, PAD_OCT = -12;

export interface Score {
  song: number;
  /** The level's tempo factor, times 1.14 in TRICKY MODE. */
  tempo: number;
  music: number;
  /** Above 0 the shark hunts, and its own music takes over from the band. */
  danger: number;
  /** How near the teeth are, 0 to 1: that music gets faster and more voices come in. */
  pressure: number;
  /** TRICKY MODE: the tune and the pads come forward. */
  tricky: boolean;
  /** The results screen gets the backing without the tune. */
  over: boolean;
}
export interface Stage {
  voices: Voices; music: AudioNode; danger: AudioNode;
  /** The guitar amplifier, on its way to the music. */
  amp: AudioNode;
}

/** Plays the songs a 16th at a time, always a little ahead of the audio clock. */
export class Sequencer {
  private step = 0;
  /** The same for the hunt, which always starts from its first beat. The band waits where it was. */
  private chase = 0;
  /** When the next step is due. */
  private next = 0;
  private fresh = true;

  /** Bar one, on the next step. */
  restart(): void { this.step = 0; this.fresh = true; }

  run(on: Stage, now: number, sc: Score, radio: Radio): void {
    if (radio.off) { this.fresh = true; return; }
    const song = SONGS[clamp(sc.song, 0, SONGS.length - 1)]!, hunted = sc.danger > 0, tuned = radio.playing !== null;
    const beat = (): number => 60 / (hunted ? 88 + 66 * sc.pressure : tuned ? radio.bpm * (sc.tricky ? 1.14 : 1) : song.bpm * sc.tempo) / 4;
    const pass = (steps: number): void => {
      if (hunted) this.chase += steps; else if (tuned) radio.pass(steps); else this.step += steps;
    };
    if (!hunted) this.chase = 0;
    pass(this.catchUp(now, beat()));
    while (this.next < now + AHEAD) {
      const sixteenth = beat();
      if (hunted) hunt(on, this.chase, this.next, sixteenth, sc.pressure);
      else if (tuned) radio.play({ voices: on.voices, dry: on.music, amp: on.amp }, this.next, sixteenth, sc);
      else band(on, song, this.step, this.next + (this.step % 2 ? sixteenth * song.swing : 0), sixteenth, sc);
      this.next += sixteenth;
      pass(1);
    }
  }

  /** After a stall the missed steps are dropped, so the beat falls where it would have and nothing bunches up. How many? */
  private catchUp(now: number, sixteenth: number): number {
    const late = now - this.next;
    let missed = 0;
    if (this.fresh || Math.abs(late) > PAUSED) {
      // a restart in mid-song keeps the beat that is already going
      if (late >= 0 || late < -PAUSED) this.next = now + LEAD_IN;
    } else if (late > 0) {
      missed = Math.ceil(late / sixteenth);
      this.next += missed * sixteenth;
    }
    this.fresh = false;
    return missed;
  }
}

/** One 16th of a song. The loop is eight bars: the chords go round, and the tune takes its two phrases in turn. */
function band(on: Stage, song: Song, step: number, t: number, sixteenth: number, sc: Score): void {
  const v = on.voices, out = on.music;
  const at = step % 16, second = step % 128 >= 64 ? 1 : 0;
  const [root, kind] = song.chords[Math.floor(step / 16) % song.chords.length]!;
  const chord = chordTones(kind);

  if (at === 0) {
    const vol = song.pad.vol * (sc.tricky ? 1.2 : 1), dur = sixteenth * 15;
    v.tone(out, t, midiHz(root + PAD_OCT), dur, song.pad.wave, vol);
    v.tone(out, t, midiHz(root + chord[1]! + PAD_OCT), dur, song.pad.wave, vol * 0.7);
    v.tone(out, t, midiHz(root + chord[2]! + PAD_OCT), dur, song.pad.wave, vol * 0.55);
  }
  const bass = song.bass.beat[at];
  if (bass !== '.') {
    const up = bass === '2' ? 12 : bass === '5' ? 7 : 0;
    v.tone(out, t, midiHz(root + BASS_OCT + up), sixteenth * (up ? 1.5 : 2.2), song.bass.wave, song.bass.vol);
  }
  if (song.arp.beat[at] === '1') {
    const note = root + chord[song.arp.order[step % song.arp.order.length]!]! + song.arp.oct;
    v.tone(out, t, midiHz(note), sixteenth * 1.5, song.arp.wave, song.arp.vol);
  }
  const lead = (second ? song.lead.b : song.lead.a)[step % 64]!;
  if (lead && !sc.over) {
    v.tone(out, t, midiHz(lead), sixteenth * 2.2, song.lead.wave, song.lead.vol * (sc.tricky ? 1.5 : 1));
    v.tone(out, t, midiHz(lead + 12), sixteenth * 1.1, 'square', song.lead.vol * 0.22);
  }
  const d = song.drums;
  if (d.kick[second][at] === '1') v.tone(out, t, 150, 0.19, 'sine', 0.34, 44, 0.11);
  if (d.snare[second][at] === '1') v.hiss(out, t, { dur: 0.15, vol: 0.13, type: 'bandpass', f0: 1900, q: 0.8 });
  if (d.hat[at] === '1') v.hiss(out, t, { dur: 0.03, vol: d.hatVol, type: 'highpass', f0: 6000 });
  if (d.ride[at] === '1') v.hiss(out, t, { dur: 0.16, vol: d.hatVol * 0.6, type: 'highpass', f0: 4800 });
}

/** Two notes to a bar, going nowhere good, and the answer that joins in as it closes in. */
const HUNT_BASS = [38, 33, 41, 37], HUNT_REPLY = [57, 60, 56, 53, 62, 58, 55, 49];
/**
 * While the shark hunts, the band stops. A low beat, with a voice above it that small speakers can play; then the answer;
 * and right on your tail a ticking on top.
 */
function hunt(on: Stage, step: number, t: number, sixteenth: number, pressure: number): void {
  const v = on.voices, out = on.danger, root = HUNT_BASS[(step >> 3) & 3]!;
  if (step % 8 === 0) {
    v.tone(out, t, 55, sixteenth * 2.8, 'sine', 0.29);
    v.tone(out, t, midiHz(root + 12), sixteenth * 4.5, 'triangle', 0.16);
  }
  if (step % 8 === 2) v.tone(out, t, 73, sixteenth * 1.7, 'triangle', 0.15);
  if (pressure > 0.48 && step % 4 === 3) v.tone(out, t, midiHz(HUNT_REPLY[(step >> 2) & 7]!), sixteenth * 2, 'sawtooth', 0.036);
  if (pressure > 0.78 && step % 2 === 0) v.tone(out, t, midiHz(root + (step % 4 ? 18 : 24)), sixteenth * 0.85, 'square', 0.028);
}
