import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameAudio } from '../src/audio/engine';
import type { Mix } from '../src/audio/engine';
import { SFX } from '../src/audio/sfx';
import { SONGS } from '../src/audio/songs';
import { MAX_VOICES } from '../src/audio/voices';
import type { Cue, SfxId } from '../src/sim/types';

/* ---------- a Web Audio that writes down what it is asked to play ---------- */

/** Four digits. The nudge keeps a value that sits right between two from rounding both ways. */
const num = (v: number): string => String(+(v * (1 + 1e-9)).toPrecision(4));

/** Like the real one, it refuses numbers and times that make no sense. */
class FakeParam {
  events: { how: string; v: number; t: number | null }[] = [];
  constructor(private v: number) {}
  get value(): number { return this.v; }
  set value(v: number) { this.v = v; this.note('', v, null); }
  setValueAtTime(v: number, t: number): void { this.note('', v, t); }
  linearRampToValueAtTime(v: number, t: number): void { this.note('/', v, t); }
  exponentialRampToValueAtTime(v: number, t: number): void {
    if (v <= 0) throw new RangeError('exponential ramp to ' + v);
    this.note('~', v, t);
  }
  setTargetAtTime(v: number, t: number, tau: number): void {
    if (!(tau >= 0)) throw new RangeError('tau ' + tau);
    this.note('>', v, t);
  }
  cancelScheduledValues(t: number): void { this.events = this.events.filter(e => e.t === null || e.t < t); }
  get last(): number { return this.events.at(-1)?.v ?? this.v; }
  curve(t0: number): string {
    const at = (t: number | null): string => (t === null || Math.abs(t - t0) < 1e-9 ? '' : '@' + num(t - t0));
    return this.events.map(e => e.how + num(e.v) + at(e.t)).join(' ');
  }
  private note(how: string, v: number, t: number | null): void {
    if (!Number.isFinite(v) || (t !== null && !(t >= 0))) throw new TypeError(`bad automation ${v} at ${t}`);
    this.events.push({ how, v, t });
  }
}
class FakeNode {
  to: FakeNode[] = [];
  /** What it was once connected to, for looking back at sounds that are over. */
  wired: FakeNode[] = [];
  type = '';
  readonly gain = new FakeParam(1);
  readonly frequency = new FakeParam(350);
  readonly Q = new FakeParam(1);
  readonly threshold = new FakeParam(-24);
  readonly knee = new FakeParam(30);
  readonly ratio = new FakeParam(12);
  readonly attack = new FakeParam(0.003);
  readonly release = new FakeParam(0.25);
  constructor(readonly kind: string) {}
  connect(n: FakeNode): FakeNode { this.to.push(n); this.wired.push(n); return n; }
  disconnect(): void { this.to = []; }
}
class FakeSource extends FakeNode {
  buffer: object | null = null;
  begins = Infinity;
  ends = Infinity;
  onended: (() => void) | null = null;
  constructor(kind: string, private readonly ctx: FakeContext) {
    super(kind);
    if (kind === 'osc') Reflect.deleteProperty(this, 'buffer');
  }
  start(t = this.ctx.currentTime, from = 0): void {
    if (!(t >= 0) || !(from >= 0)) throw new RangeError(`start(${t}, ${from})`);
    this.begins = t;
    this.ctx.started.push(this);
  }
  stop(t = this.ctx.currentTime): void {
    if (this.begins === Infinity) throw new Error('stopped before it was started');
    this.ends = t;
  }
}
class FakeContext {
  static last: FakeContext;
  currentTime = 0;
  sampleRate = 8000;
  state = 'suspended';
  resumes = 0;
  buffers = 0;
  started: FakeSource[] = [];
  gains: FakeNode[] = [];
  onstatechange: (() => void) | null = null;
  readonly destination = new FakeNode('out');
  constructor() { FakeContext.last = this; }
  createOscillator(): FakeSource { return new FakeSource('osc', this); }
  createBufferSource(): FakeSource { return new FakeSource('noise', this); }
  createGain(): FakeNode { const g = new FakeNode('gain'); this.gains.push(g); return g; }
  createWaveShaper(): FakeNode { return new FakeNode('drive'); }
  createBiquadFilter(): FakeNode { return new FakeNode('filter'); }
  createDynamicsCompressor(): FakeNode { return new FakeNode('squash'); }
  createBuffer(_channels: number, len: number): object {
    this.buffers++;
    const d = new Float32Array(len);
    return { getChannelData: () => d };
  }
  async resume(): Promise<void> {
    this.resumes++;
    if (this.state === 'interrupted') throw new Error('InvalidStateError');
    this.become('running');
  }
  async suspend(): Promise<void> { this.become('suspended'); }
  async close(): Promise<void> { this.become('closed'); }
  become(state: string): void {
    if (state === this.state) return;
    this.state = state;
    this.onstatechange?.();
  }
  /** Lets time pass; sources that are over say so. */
  pass(dt: number): void {
    this.currentTime += dt;
    for (const s of this.started) if (s.ends <= this.currentTime && s.onended) { const f = s.onended; s.onended = null; f(); }
  }
  get sounding(): FakeSource[] { return this.started.filter(s => s.to.length && s.ends > this.currentTime); }
}

/* ---------- the same words for what was heard as in the fixture, which was dumped from the running original ---------- */

type Parts = Record<string, string>;
interface Classic {
  songs: { title: string; bpm: number; parts: Parts }[];
  tricky: Parts; over: Parts; hunt: string[];
  sfx: { id: SfxId | 'noise' | 'tone'; args: (number | boolean)[]; song: number; heard: string[] }[];
}
const classic: Classic = JSON.parse(readFileSync(new URL('./fixtures/classic-audio.json', import.meta.url), 'utf8'));

function path(n: FakeNode, t0: number, buses: Set<FakeNode>): string {
  if (buses.has(n)) return '';
  const q = n.Q.events.length ? ' q' + num(n.Q.value) : '';
  const me = n.kind === 'filter' ? ` | ${n.type} ${n.frequency.curve(t0)}${q}` : ` | ${n.gain.curve(t0)}`;
  return n.wired.map(o => me + path(o, t0, buses)).sort().join(' +');
}
const wave = (s: FakeSource): string => (s.kind === 'osc' ? s.type : 'noise');
const tail = (s: FakeSource, buses: Set<FakeNode>): string => s.wired.map(o => path(o, s.begins, buses)).sort().join(' +');
function describeSound(s: FakeSource, buses: Set<FakeNode>): string {
  return wave(s) + (s.kind === 'osc' ? ' ' + s.frequency.curve(s.begins) : '') + tail(s, buses);
}

/** One line per instrument: a character per 16th ('.' rests, a drum is 'x'), bars split by '/', blank if like the last. */
function score(heard: FakeSource[], buses: Set<FakeNode>, sixteenth: number, steps: number): Parts {
  const rows: Record<string, string[]> = {}, t0 = heard[0]!.begins;
  for (const s of heard) {
    const pos = (s.begins - t0) / sixteenth, step = Math.floor(pos + 1e-4), late = pos - step;
    if (step >= steps) continue;
    const pitched = s.kind === 'osc' && s.frequency.events.length === 1;
    const how = pitched ? wave(s) + tail(s, buses) : describeSound(s, buses);
    const row = (rows[(late > 1e-3 ? '+' + num(late) + ' ' : '') + how] ??= Array<string>(steps).fill('.'));
    expect(row[step], 'one note at a time').toBe('.');
    row[step] = pitched ? String.fromCharCode(Math.round(69 + 12 * Math.log2(s.frequency.last / 440)) + 16) : 'x';
  }
  return Object.fromEntries(Object.entries(rows).map(([how, row]) => {
    const bars: string[] = [];
    for (let i = 0; i < steps; i += 16) bars.push(row.slice(i, i + 16).join(''));
    return [how, bars.map((b, i) => (b === bars[i - 1] ? '' : b)).join('/')];
  }));
}

/* ---------- helpers ---------- */

const IDLE = { hz: 55, cutoff: 420, gain: 0 };
const mixOf = (m: Partial<Mix> = {}): Mix =>
  ({ song: 0, tempo: 1, tricky: false, over: false, running: true, waiting: false, music: 0.5, danger: 0, pressure: 0, engine: IDLE, ...m });
const sixteenthOf = (song: number, tempo = 1): number => 60 / (SONGS[song]!.bpm * tempo) / 4;

interface Rigged { audio: GameAudio; ctx: FakeContext; buses: Set<FakeNode>; master: FakeNode }
async function rig(on = true): Promise<Rigged> {
  const audio = new GameAudio(on);
  audio.unlock();
  await Promise.resolve();
  const ctx = FakeContext.last;
  ctx.started = [];
  ctx.currentTime = 1;
  const buses = new Set(ctx.gains), master = ctx.gains.find(g => g.to.some(o => o.kind === 'squash'))!;
  return { audio, ctx, buses, master };
}
function frames(r: Rigged, secs: number, m: Mix, dt = 1 / 60): void {
  for (let t = 0; t < secs - 1e-9; t += dt) { r.audio.mix(m); r.audio.tick(); r.ctx.pass(dt); }
}
const sfx = (id: SfxId, ...a: (number | boolean)[]): Cue =>
  ({ k: 'sfx', id, a: a[0] as number, b: a[1] as number, c: a[2] as number, d: a[3] as boolean });
const kicks = (ctx: FakeContext): number[] => ctx.started.filter(s => s.frequency.events[0]?.v === 150).map(s => s.begins);

beforeEach(() => { vi.stubGlobal('AudioContext', FakeContext); });
afterEach(() => { vi.unstubAllGlobals(); });

/* ---------- tests ---------- */

describe('the music', () => {
  it.each(classic.songs.map((s, i) => [s.title, i] as const))('plays %s note for note like the classic', async (title, i) => {
    const r = await rig(), beat = sixteenthOf(i);
    expect(SONGS[i]).toMatchObject({ title, bpm: classic.songs[i]!.bpm });
    frames(r, beat * 128 + 0.1, mixOf({ song: i }));
    expect(score(r.ctx.started, r.buses, beat, 128)).toEqual(classic.songs[i]!.parts);
  });
  it('steps forward in TRICKY MODE and drops the tune after a death', async () => {
    const hot = await rig(), beat = sixteenthOf(3, 1.14);
    frames(hot, beat * 128 + 0.1, mixOf({ song: 3, tempo: 1.14, tricky: true }));
    expect(score(hot.ctx.started, hot.buses, beat, 128)).toEqual(classic.tricky);
    const dead = await rig();
    frames(dead, sixteenthOf(3) * 128 + 0.1, mixOf({ song: 3, music: 0.35, over: true }));
    expect(score(dead.ctx.started, dead.buses, sixteenthOf(3), 128)).toEqual(classic.over);
  });
  it('sinks before feeding time without missing a note', async () => {
    const r = await rig(), beat = sixteenthOf(3);
    let u = 0;
    for (let t = 0; t < beat * 128 + 0.1; t += 1 / 60) {
      u = Math.min(1, t / 8);
      frames(r, 1 / 60, mixOf({ song: 3, music: 0.5 - 0.3 * u }));
    }
    expect(u).toBe(1);
    expect(score(r.ctx.started, r.buses, beat, 128)).toEqual(classic.songs[3]!.parts);
  });
  it('gives way to the hunt, which gets faster and fuller as the shark comes closer', async () => {
    const hunt = async (pressure: number): Promise<{ gap: number; voices: Set<string> }> => {
      const r = await rig();
      frames(r, 6, mixOf({ song: 3, music: 0.06, danger: 0.9, pressure }));
      const low = r.ctx.started.filter((s) => s.kind === 'osc' && s.frequency.events[0]?.v === 55 && s.type === 'sine').map((s) => s.begins);
      expect(low.length).toBeGreaterThan(5);
      return { gap: low[1]! - low[0]!, voices: new Set(r.ctx.started.filter((s) => s.kind === 'osc').map((s) => s.type)) };
    };
    const far = await hunt(0.32), near = await hunt(0.6), bite = await hunt(1);
    expect(far.gap).toBeCloseTo((60 / (88 + 66 * 0.32)) * 2, 3);
    expect(bite.gap).toBeLessThan(near.gap);
    expect(near.gap).toBeLessThan(far.gap);
    expect([...far.voices].sort()).toEqual(['sine', 'triangle']);
    expect(near.voices.has('sawtooth')).toBe(true);
    expect(near.voices.has('square')).toBe(false);
    expect(bite.voices.has('square')).toBe(true);
  });
  it('picks the song up where it was once the hunt is over', async () => {
    const plain = await rig(), cut = await rig(), beat = sixteenthOf(0);
    frames(plain, beat * 32, mixOf());
    frames(cut, beat * 16, mixOf());
    const at = cut.ctx.started.length;
    frames(cut, 3, mixOf({ danger: 0.9, pressure: 0.5 }));
    const back = cut.ctx.started.length;
    frames(cut, beat * 16, mixOf());
    expect(back).toBeGreaterThan(at);
    const tune = (ss: FakeNode[]): string[] => ss.filter((s) => s.kind === 'osc').map((s) => `${s.type} ${Math.round(s.frequency.events[0]?.v ?? 0)}`);
    const all = tune(plain.ctx.started), rest = tune(cut.ctx.started.slice(back));
    expect(rest.length).toBeGreaterThan(20);
    expect(all.join().includes(rest.slice(0, 20).join())).toBe(true);
  });

  it('keeps time through uneven frames, always ahead of the clock', async () => {
    const r = await rig();
    const dts = [1 / 60, 1 / 120, 0.09, 1 / 60, 0.05, 1 / 120, 0.11];
    for (let i = 0; i < 200; i++) {
      const before = r.ctx.started.length;
      r.audio.mix(mixOf());
      r.audio.tick();
      for (const s of r.ctx.started.slice(before)) expect(s.begins).toBeGreaterThanOrEqual(r.ctx.currentTime);
      r.ctx.pass(dts[i % dts.length]!);
    }
    const beats = kicks(r.ctx), gap = sixteenthOf(0) * 4;
    expect(beats.length).toBeGreaterThan(15);
    // four on the floor, plus the odd extra kick on a 16th in the second phrase
    for (let i = 0; i < beats.length; i++) {
      const at = (beats[i]! - beats[0]!) / (gap / 4);
      expect(at).toBeCloseTo(Math.round(at), 5);
      if (!i) continue;
      expect(beats[i]! - beats[i - 1]!, 'no doubles').toBeGreaterThan(gap / 4 - 1e-6);
      expect(beats[i]! - beats[i - 1]!, 'no gaps').toBeLessThan(gap + 1e-6);
    }
  });
  it('skips what it missed in a stall and falls back in on the beat', async () => {
    const r = await rig(), beat = sixteenthOf(0);
    frames(r, 1, mixOf());
    const t0 = r.ctx.started[0]!.begins, before = r.ctx.started.length;
    r.ctx.pass(0.6);
    frames(r, 2, mixOf());
    const after = r.ctx.started.slice(before);
    expect(Math.min(...after.map(s => s.begins))).toBeGreaterThanOrEqual(1.6);
    expect(after.filter(s => s.begins < r.ctx.currentTime - 1.8).length, 'no burst of late notes').toBeLessThan(16);
    for (const t of kicks(r.ctx)) expect((((t - t0) / beat) % 4 + 1e-6) % 4).toBeCloseTo(0, 4);
  });
  it('holds its place in a pause', async () => {
    const notes = async (pause: number): Promise<string[]> => {
      const r = await rig(), beat = sixteenthOf(0);
      frames(r, beat * 6, mixOf());
      frames(r, pause, mixOf({ running: false }));
      frames(r, beat * 40, mixOf());
      return r.ctx.started.map(s => describeSound(s, r.buses)).slice(0, 100);
    };
    expect(await notes(5)).toEqual(await notes(0));
  });
  it('starts a new level at bar one, on the beat that is going', async () => {
    const r = await rig(), beat = sixteenthOf(0);
    frames(r, beat * 21, mixOf());
    const before = r.ctx.started.length, t0 = r.ctx.started[0]!.begins, now = r.ctx.currentTime;
    r.audio.play({ k: 'song' }, 0);
    frames(r, beat * 16, mixOf());
    const first = r.ctx.started[before]!;
    expect(first.begins - now).toBeLessThan(0.12 + beat);
    expect((first.begins - t0) / beat).toBeCloseTo(Math.round((first.begins - t0) / beat), 5);
    expect(first.frequency.last).toBeCloseTo(r.ctx.started[0]!.frequency.last, 5);
    expect(first.type).toBe(SONGS[0]!.pad.wave);
  });
});

describe('the effects', () => {
  const named = classic.sfx.map(s => [`${s.id}(${s.args.join(', ')})`, s] as const);
  it.each(named)('%s sounds like the classic', async (_name, was) => {
    const r = await rig();
    r.audio.play(sfx(was.id as SfxId, ...was.args), was.song);
    expect(r.ctx.started.map(s => num(s.begins - 1) + ' ' + describeSound(s, r.buses)).sort()).toEqual(was.heard);
  });
  it('plays every one of them, with or without arguments, and cleans up', async () => {
    const r = await rig();
    for (const id of Object.keys(SFX) as SfxId[]) {
      const before = r.ctx.started.length;
      expect(() => r.audio.play(sfx(id), 0), id).not.toThrow();
      expect(r.ctx.started.length, id).toBeGreaterThan(before);
      r.ctx.pass(3);
    }
    expect(r.ctx.sounding.length).toBe(0);
    expect(r.ctx.started.every(s => s.to.length === 0), 'finished nodes are let go').toBe(true);
    expect(r.ctx.buffers).toBe(1);
  });
  it('plays one-off whooshes and beeps', async () => {
    const r = await rig();
    r.audio.play({ k: 'noise', dur: 0.4, vol: 0.24, f0: 700, f1: 160 }, 0);
    r.audio.play({ k: 'tone', f: 440, dur: 0.1, wave: 'square', vol: 0.1 }, 0);
    r.audio.play({ k: 'buzz', ms: 20 }, 0);
    expect(r.ctx.started.map(s => describeSound(s, r.buses)))
      .toEqual(['noise | lowpass 700 ~160@0.4 | 0.24 ~0.001@0.4', 'square 440 | 0.1 ~0.001@0.1']);
  });
  it('raises the grind the longer it lasts and beats the heart as hard as it is told', async () => {
    const r = await rig();
    r.audio.play(sfx('grind', 0), 0);
    r.audio.play(sfx('grind', 4), 0);
    const f = r.ctx.started.map(s => s.frequency.events[0]?.v ?? 0).filter(v => v > 0), half = f.length / 2;
    expect(f[half]).toBeGreaterThan(f[0]! * 1.1);
    r.ctx.started = [];
    r.audio.play(sfx('heartbeat', 0), 0);
    expect(r.ctx.started.length).toBe(0);
    r.audio.play(sfx('heartbeat', 0.5), 0);
    r.audio.play(sfx('heartbeat', 1), 0);
    const loud = r.ctx.started.map(s => s.to[0]!.gain.events[0]!.v);
    expect(loud[loud.length / 2]).toBeCloseTo(loud[0]! * 2);
  });
  it('never sounds more than so many voices, and keeps the loud ones', async () => {
    const r = await rig();
    for (let i = 0; i < 40; i++) r.audio.play(sfx('ringAir'), 0);
    expect(r.ctx.sounding.length).toBeLessThanOrEqual(MAX_VOICES);
    r.audio.play(sfx('boom'), 0);
    expect(r.ctx.sounding.length).toBeLessThanOrEqual(MAX_VOICES);
    const loud = r.ctx.sounding.map(s => s.to[0]!.gain.events[0]?.v);
    expect(loud).toContain(0.3);
    expect(r.ctx.sounding.filter(s => s.kind === 'noise').length).toBeGreaterThanOrEqual(2);
  });
});

describe('the mixer', () => {
  it('silences everything when muted, and comes back', async () => {
    const r = await rig();
    frames(r, 0.5, mixOf());
    r.audio.setOn(false);
    expect(r.audio.on).toBe(false);
    expect(r.master.gain.last).toBe(0);
    const heard = r.ctx.started.length;
    r.audio.play(sfx('boom'), 0);
    frames(r, 1, mixOf());
    expect(r.ctx.started.length).toBe(heard);
    r.audio.setOn(true);
    expect(r.master.gain.last).toBeGreaterThan(0.5);
    frames(r, 1, mixOf());
    expect(r.ctx.started.length).toBeGreaterThan(heard);
    expect((await rig(false)).master.gain.value).toBe(0);
  });
  it('sends every sound through the one master', async () => {
    const r = await rig();
    r.audio.play(sfx('boom'), 0);
    frames(r, 0.3, mixOf({ danger: 0.9, music: 0.06 }));
    const reaches = (n: FakeNode): boolean => n === r.master || (n.to.length > 0 && n.to.every(reaches));
    expect(r.ctx.sounding.every(reaches)).toBe(true);
  });
  it('leaves the audio thread alone unless something changed', async () => {
    const r = await rig(), events = (): number => [...r.buses].reduce((n, b) => n + b.gain.events.length, 0);
    frames(r, 0.2, mixOf({ running: false }));
    const still = events();
    frames(r, 2, mixOf({ running: false }));
    expect(events()).toBe(still);
    for (let i = 0; i < 240; i++) {
      r.audio.mix(mixOf({ running: false, engine: { hz: 100, cutoff: 480, gain: 0.03 + 0.02 * Math.sin(i) } }));
      r.ctx.pass(1 / 120);
    }
    expect(events() - still).toBeGreaterThan(20);
    expect(events() - still).toBeLessThanOrEqual(41);
  });
  it('makes room for the biggest hits', async () => {
    const r = await rig(), before = new Map([...r.buses].map(b => [b, b.gain.events.length]));
    r.audio.play(sfx('ring', 1), 0);
    const touched = (): FakeNode[] => [...r.buses].filter(b => b.gain.events.length !== before.get(b));
    expect(touched()).toEqual([]);
    r.audio.play(sfx('boom'), 0);
    const [duck] = touched();
    expect(duck!.gain.events.at(-2)!.v).toBeLessThan(0.5);
    expect(duck!.gain.events.at(-1)!.v).toBe(1);
  });
});

/** Made before the phone's sound was up: it has no sample rate, and Safari refuses a stretch of noise that is no time long. */
class Early extends FakeContext {
  constructor(ready: boolean) { super(); if (!ready) this.sampleRate = 0; }
  override createBuffer(channels: number, len: number): object {
    if (len < 1) throw new Error('NotSupportedError: Length must be at least 1.');
    return super.createBuffer(channels, len);
  }
}
describe('on a phone', () => {
  it('comes back after a call', async () => {
    const r = await rig();
    r.ctx.become('interrupted');
    r.audio.play(sfx('boom'), 0);
    r.audio.unlock();
    r.audio.play(sfx('boom'), 0);
    await Promise.resolve();
    expect(r.ctx.started.length, 'nothing piles up during the call').toBe(0);
    r.ctx.become('suspended');
    await Promise.resolve();
    expect(r.ctx.state).toBe('running');
    r.audio.play(sfx('boom'), 0);
    expect(r.ctx.started.length).toBeGreaterThan(0);
  });
  it('stays quiet in the background until it is called back', async () => {
    const r = await rig();
    r.audio.suspend();
    await Promise.resolve();
    expect(r.ctx.state).toBe('suspended');
    r.audio.resume();
    await Promise.resolve();
    expect(r.ctx.state).toBe('running');
  });
  it('restarts a clock that came back dead', async () => {
    const r = await rig(), before = r.ctx.resumes;
    for (let i = 0; i < 90; i++) r.audio.tick();
    r.audio.unlock();
    await Promise.resolve();
    expect(r.ctx.resumes).toBe(before + 1);
    expect(r.ctx.state).toBe('running');
  });
  it('takes a new context when iOS never gives the old one back, but not over and over', async () => {
    const r = await rig(), wait = (n: number): void => { for (let i = 0; i < n; i++) r.audio.tick(); };
    let made = 0;
    class Stuck extends FakeContext {
      constructor() { super(); made++; }
      override resume(): Promise<void> { return new Promise(() => {}); }
    }
    vi.stubGlobal('AudioContext', Stuck);
    r.ctx.resume = () => new Promise(() => {});
    r.ctx.become('interrupted');
    wait(30); r.audio.unlock();
    expect(FakeContext.last, 'it gets a moment to come back by itself').toBe(r.ctx);
    for (let i = 0; i < 60; i++) { wait(60); r.audio.unlock(); }
    expect(r.ctx.state).toBe('closed');
    expect(made, 'a long call').toBeGreaterThan(1);
    expect(made).toBeLessThan(7);
    vi.stubGlobal('AudioContext', FakeContext);
    wait(60 * 60); r.audio.unlock();
    await Promise.resolve();
    frames({ ...r, ctx: FakeContext.last }, 1, mixOf());
    expect(FakeContext.last.started.length, 'music again').toBeGreaterThan(10);
  });
  it('does not save up the sounds of a ride for when the first finger is lifted', async () => {
    vi.stubGlobal('AudioContext', class extends FakeContext { override resume(): Promise<void> { return new Promise(() => {}); } });
    const audio = new GameAudio(true);
    audio.unlock();
    audio.play(sfx('cp'), 0);
    const first = FakeContext.last.started.length;
    expect(first, 'the very first one may wait for the sound to come on').toBeGreaterThan(0);
    for (let i = 0; i < 600; i++) { audio.tick(); if (i % 60 === 40) audio.play(sfx('hop'), 0); }
    expect(FakeContext.last.started.length).toBe(first);
  });
  it('starts the game without sound when the phone has none to give yet, and brings the sound in later', async () => {
    let made = 0, ready = false;
    vi.stubGlobal('AudioContext', class extends Early { constructor() { super(ready); made++; } });
    const audio = new GameAudio(true);
    expect(() => audio.unlock()).not.toThrow();
    expect(FakeContext.last.state, 'nothing is left lying about').toBe('closed');
    expect(() => { for (let i = 0; i < 60 * 60; i++) { audio.play(sfx('hop'), 0); audio.mix(mixOf()); audio.tick(); } }).not.toThrow();
    expect(made, 'it asks again').toBeGreaterThan(2);
    expect(made, 'but less and less often').toBeLessThan(9);
    ready = true;
    audio.unlock();
    await Promise.resolve();
    expect(audio.awake, 'a touch brings it in at once').toBe(true);
  });
  it('comes on by itself on the title, with nobody touching anything', async () => {
    let made = 0;
    vi.stubGlobal('AudioContext', class extends Early { constructor() { super(++made >= 3); } });
    const audio = new GameAudio(true);
    audio.unlock();
    for (let i = 0; i < 60 * 8; i++) { audio.mix(mixOf()); audio.tick(); await Promise.resolve(); }
    expect(audio.awake).toBe(true);
  });
  it('works on an old Safari, and without any Web Audio at all', async () => {
    vi.stubGlobal('AudioContext', undefined);
    const mute = new GameAudio(true);
    expect(() => {
      mute.unlock(); mute.play(sfx('hop'), 0); mute.mix(mixOf()); mute.tick(); mute.setOn(false); mute.suspend();
    }).not.toThrow();
    vi.stubGlobal('webkitAudioContext', FakeContext);
    const r = await rig();
    r.audio.play(sfx('hop'), 0);
    expect(r.ctx.started.length).toBe(2);
  });
});
