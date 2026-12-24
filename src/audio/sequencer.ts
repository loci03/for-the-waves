import { clamp } from '../core/math';
import { SONGS, chordTones, midiHz } from './songs';
import type { Song } from './songs';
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
  /** Above 0 the shark hunts, and the heartbeat takes over from the band. */
  danger: number;
  /** TRICKY MODE: the tune and the pads come forward. */
  tricky: boolean;
  /** The results screen gets the backing without the tune. */
  over: boolean;
}
export interface Stage { voices: Voices; music: AudioNode; danger: AudioNode }

/** Plays the songs a 16th at a time, always a little ahead of the audio clock. */
export class Sequencer {
  private step = 0;
  /** When the next step is due. */
  private next = 0;
  private fresh = true;

  /** Bar one, on the next step. */
  restart(): void { this.step = 0; this.fresh = true; }

  run(on: Stage, now: number, sc: Score): void {
    const song = SONGS[clamp(sc.song, 0, SONGS.length - 1)]!;
    const sixteenth = 60 / (song.bpm * sc.tempo) / 4;
    this.catchUp(now, sixteenth);
    while (this.next < now + AHEAD) {
      const t = this.next + (this.step % 2 ? sixteenth * song.swing : 0);
      if (sc.danger > 0) hunt(on, this.step, t, sixteenth);
      else band(on, song, this.step, t, sixteenth, sc);
      this.next += sixteenth;
      this.step++;
    }
  }

  /** After a stall the missed steps are dropped, so the beat falls where it would have and nothing bunches up. */
  private catchUp(now: number, sixteenth: number): void {
    const late = now - this.next;
    if (this.fresh || Math.abs(late) > PAUSED) {
      // a restart in mid-song keeps the beat that is already going
      if (late >= 0 || late < -PAUSED) this.next = now + LEAD_IN;
    } else if (late > 0) {
      const missed = Math.ceil(late / sixteenth);
      this.next += missed * sixteenth;
      this.step += missed;
    }
    this.fresh = false;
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

/** While the shark hunts, the band stops: a heartbeat and a low drone. */
function hunt(on: Stage, step: number, t: number, sixteenth: number): void {
  const v = on.voices, out = on.danger, at = step % 8;
  if (at === 0) {
    v.tone(out, t, 58, sixteenth * 3.6, 'sine', 0.3);
    v.tone(out, t + sixteenth * 1.8, 58, sixteenth * 2.8, 'sine', 0.22);
  } else if (at === 4) v.tone(out, t, midiHz(38), sixteenth * 3, 'sawtooth', 0.07);
}
