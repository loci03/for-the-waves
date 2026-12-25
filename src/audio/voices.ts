import { Rng } from '../core/rng';

/** Near enough to silence: an exponential fade can never reach zero. */
const HUSH = 0.001;
/** Slack after the fade, so a source is never cut while it can still be heard. */
const TAIL = 0.02;
const NOISE_SECS = 2;
/** More than this at once is mush to the ear and work for the phone. */
export const MAX_VOICES = 40;

/** A line of points in time: jump to the first, then `lin` or `exp` glides (or another jump). */
export type Curve = readonly (readonly [at: number, value: number, how?: 'lin' | 'exp'])[];
/** A sound with a contour: one oscillator through parallel filters under one volume curve. */
export interface Shape {
  wave: OscillatorType; dur: number; pitch: Curve; vol: Curve;
  bands: readonly { type: BiquadFilterType; sweep: Curve; q?: number; amp?: number }[];
}
export interface Hiss { dur: number; vol: number; type: BiquadFilterType; f0: number; f1?: number; q?: number;
  /** Seconds it takes to swell up before it fades. */
  swell?: number;
}

interface Voice { src: AudioScheduledSourceNode; nodes: AudioNode[]; start: number; dur: number; peak: number }

function draw(p: AudioParam, t: number, curve: Curve): void {
  for (const [at, v, how] of curve) {
    if (how === 'lin') p.linearRampToValueAtTime(v, t + at);
    else if (how === 'exp') p.exponentialRampToValueAtTime(Math.max(1e-4, v), t + at);
    else p.setValueAtTime(v, t + at);
  }
}

/** Roughly how loud a voice is at `now`: every sound here fades out exponentially. */
function loudness(v: Voice, now: number): number {
  const p = (now - v.start) / v.dur;
  if (p >= 1) return 0;
  return p <= 0 ? v.peak : v.peak * Math.pow(HUSH / Math.max(HUSH, v.peak), p);
}

/** Makes every sound in the game, and sees to it that there are never too many at once. */
export class Voices {
  private readonly live: Voice[] = [];
  private readonly rng = new Rng(0x5ea);
  /** One long loop of noise, entered at a random point: a fresh buffer per splash kept the garbage collector busy. */
  private readonly noise: AudioBuffer;

  constructor(private readonly ctx: BaseAudioContext) {
    const len = Math.ceil(ctx.sampleRate * NOISE_SECS);
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = this.rng.next() * 2 - 1;
  }

  /** A struck note: loudest at once, then fading over `dur`. With `to` it bends to that pitch over `bend` seconds. */
  tone(out: AudioNode, t: number, f: number, dur: number, wave: OscillatorType, vol: number, to = 0, bend = dur): void {
    if (!this.makeRoom(vol)) return;
    const osc = this.ctx.createOscillator(), amp = this.fade(t, dur, vol);
    osc.type = wave;
    osc.frequency.setValueAtTime(f, t);
    if (to > 0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + bend);
    osc.connect(amp);
    amp.connect(out);
    osc.start(t);
    this.watch(osc, [amp], t, dur, vol);
  }

  /** Filtered noise, fading over `dur` while the filter sweeps from f0 to f1. */
  hiss(out: AudioNode, t: number, h: Hiss): void {
    if (!this.makeRoom(h.vol)) return;
    const src = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), amp = this.fade(t, h.dur, h.vol, h.swell);
    src.buffer = this.noise;
    filter.type = h.type;
    filter.frequency.setValueAtTime(h.f0, t);
    if (h.f1) filter.frequency.exponentialRampToValueAtTime(h.f1, t + h.dur);
    if (h.q) filter.Q.value = h.q;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(out);
    src.start(t, this.rng.rnd(Math.max(0, NOISE_SECS - h.dur - 2 * TAIL)));
    this.watch(src, [filter, amp], t, h.dur, h.vol);
  }

  shape(out: AudioNode, t: number, s: Shape): void {
    const peak = Math.max(...s.vol.map(p => p[1]));
    if (!this.makeRoom(peak)) return;
    const osc = this.ctx.createOscillator(), amp = this.ctx.createGain(), nodes: AudioNode[] = [amp];
    osc.type = s.wave;
    draw(osc.frequency, t, s.pitch);
    draw(amp.gain, t, s.vol);
    for (const b of s.bands) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = b.type;
      if (b.q) filter.Q.value = b.q;
      draw(filter.frequency, t, b.sweep);
      osc.connect(filter);
      nodes.push(filter);
      if (b.amp === undefined) { filter.connect(amp); continue; }
      const level = this.ctx.createGain();
      level.gain.value = b.amp;
      filter.connect(level);
      level.connect(amp);
      nodes.push(level);
    }
    amp.connect(out);
    osc.start(t);
    this.watch(osc, nodes, t, s.dur, peak);
  }

  private fade(t: number, dur: number, vol: number, swell = 0): GainNode {
    const amp = this.ctx.createGain();
    if (swell) {
      amp.gain.setValueAtTime(HUSH, t);
      amp.gain.exponentialRampToValueAtTime(vol, t + swell);
    } else amp.gain.setValueAtTime(vol, t);
    amp.gain.exponentialRampToValueAtTime(HUSH, t + dur);
    return amp;
  }

  /** Ends a started source when its sound is over, and lets go of its nodes. */
  private watch(src: AudioScheduledSourceNode, nodes: AudioNode[], start: number, dur: number, peak: number): void {
    const v: Voice = { src, nodes, start, dur, peak };
    src.stop(start + dur + TAIL);
    src.onended = () => this.release(v);
    this.live.push(v);
  }

  private release(v: Voice): void {
    const i = this.live.indexOf(v);
    if (i < 0) return;
    this.live.splice(i, 1);
    v.src.disconnect();
    for (const n of v.nodes) n.disconnect();
  }

  /** At the limit the faintest voice gives way, the oldest first among equals. False if the newcomer is the faintest. */
  private makeRoom(vol: number): boolean {
    if (!(vol > 0)) return false;
    if (this.live.length < MAX_VOICES) return true;
    const now = this.ctx.currentTime;
    let faintest = this.live[0]!, least = Infinity;
    for (const v of this.live) {
      const l = loudness(v, now);
      if (l < least) { least = l; faintest = v; }
    }
    if (least >= vol) return false;
    faintest.src.stop();
    this.release(faintest);
    return true;
  }
}
