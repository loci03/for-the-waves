import { afterEach, describe, expect, it, vi } from 'vitest';
import { STATIONS } from '../src/audio/radio';
import { PLAYERS, type Desk } from '../src/audio/radio/instruments';
import { Radio } from '../src/audio/radio/radio';
import { readChord, readTune, write, type Track } from '../src/audio/radio/score';
import { BEAT, JUMP, ROUND, THEME } from '../src/audio/radio/theme';

/* The songs are written by hand, a letter for a note: a slip of the pen should be found here and not by ear. */

const songs = STATIONS.flatMap((s) => (s.songs ?? []).map((t) => [s.id, t.title, t] as const));
const seconds = (t: Track): number => write(t).reduce((all, s) => all + 60 / (t.bpm * s.pace) / 4, 0);

describe('the stations', () => {
  it('are the ones that were asked for, with three or four songs each', () => {
    expect(STATIONS.map((s) => s.id)).toEqual(['waves', 'jetski', 'hiphop', 'drill', 'pop', 'rock', 'electric', 'classical', 'off']);
    for (const s of STATIONS.slice(1, -1)) expect(s.songs!.length, s.name).toBeGreaterThanOrEqual(3);
    expect(new Set(songs.map((s) => s[1])).size).toBe(songs.length);
  });
  it.each([...songs, ['title', THEME.title, THEME] as const])('%s: %s can be played from start to end', (_, _title, t) => {
    const steps = write(t);
    expect(steps.length % 16).toBe(0);
    expect(steps.flatMap((s) => s.notes).every((n) => n.vol > 0 && n.vol < (n.role === 'drum' ? 2 : 0.6) && n.len > 0 && Number.isFinite(n.hz))).toBe(true);
    // low enough to hum, high enough to hear
    for (const n of steps.flatMap((s) => s.notes)) if (n.role !== 'drum') expect(n.hz > 27 && n.hz < 2800, `${n.role} at ${n.hz}`).toBe(true);
    expect(Math.max(...steps.map((s) => s.notes.length))).toBeLessThan(16);
    if (t !== THEME) { expect(seconds(t)).toBeGreaterThan(60); expect(seconds(t)).toBeLessThan(140); }
  });
  it('sings in tune: long notes belong to the chord under them, or sit a whole step from it', () => {
    for (const [, title, t] of songs) {
      let off = 0, all = 0;
      for (const { chords, lead } of Object.values(t.parts)) {
        if (!lead) continue;
        const bars = chords.split(' ').map((b) => b.split(',').map(readChord));
        for (const n of readTune(lead).notes) {
          if (n.len < 4) continue;
          const bar = bars[Math.floor(n.at / 16) % bars.length]!, { root, tones } = bar[Math.floor(((n.at % 16) * bar.length) / 16)]!;
          all++;
          const above = tones.map((q) => (((n.midi - root - q) % 12) + 12) % 12);
          if (tones.length > 2 && !above.includes(0) && above.includes(1)) off++;
        }
      }
      expect(off / Math.max(1, all), title).toBeLessThan(0.12);
    }
  });
  it('will not play a bar that does not add up', () => {
    expect(() => readTune('a4 b4 c5')).toThrow(/6 sixteenths/);
    expect(() => readTune('h4:16')).toThrow(/cannot read/);
    expect(() => readChord('Xm')).toThrow(/no such chord/);
  });
});

describe('the dial', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it('goes on to the next song at the end of one, round and round', () => {
    const r = new Radio();
    r.tune('pop');
    const heard: string[] = [], pop = STATIONS.find((s) => s.id === 'pop')!.songs!;
    for (let i = 0; i <= pop.length; i++) { heard.push(r.playing!.title); r.pass(write(r.playing!).length); }
    expect(heard).toEqual([...pop.map((t) => t.title), pop[0]!.title]);
  });
  it('remembers where each station was, and leaves the dial alone for a name it does not know', () => {
    const r = new Radio();
    r.tune('rock'); r.skip();
    const { playing } = r;
    r.tune('drill'); r.tune('nothing like it');
    expect(r.station.id).toBe('drill');
    r.tune('rock');
    expect(r.playing).toBe(playing);
  });
  it('has the theme on the title, until you turn it or ride off, and never when music is off', () => {
    const r = new Radio();
    r.tune('jetski'); r.overture(true);
    expect(r.playing).toBe(THEME);
    r.overture(false);
    expect(r.station.songs).toContain(r.playing);
    r.overture(true); r.tune('waves');
    expect(r.playing).toBeNull();
    r.tune('off'); r.overture(true);
    expect([r.off, r.playing]).toEqual([true, null]);
  });
  it('holds the theme on a beat for as long as the shark keeps it waiting', () => {
    const r = new Radio(), voices = {} as Desk['voices'], seen: number[] = [];
    r.overture(true); r.waiting = true;
    const steps = write(THEME), kick = vi.spyOn(PLAYERS, 'kick').mockImplementation(() => {});
    for (const id of Object.keys(PLAYERS) as (keyof typeof PLAYERS)[]) if (id !== 'kick') vi.spyOn(PLAYERS, id).mockImplementation(() => {});
    const go = (n: number): void => { for (let i = 0; i < n; i++) { r.play({ voices, dry: {} as AudioNode, amp: {} as AudioNode }, 0, 0.1, { tricky: false, over: false }); r.pass(1); } };
    go(JUMP + 5 * BEAT);
    const before = kick.mock.calls.length;
    // still in the bar of the fin: one kick to a beat
    go(BEAT);
    seen.push(kick.mock.calls.length - before);
    r.waiting = false;
    go(BEAT);
    expect(seen).toEqual([1]);
    expect(steps.length % ROUND).toBe(0);
    expect(r.bpm).toBe(THEME.bpm);
  });
});
