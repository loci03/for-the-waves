import type { Cue, SfxId } from '../sim/types';
import { buildAmp } from './radio/instruments';
import { Radio } from './radio/radio';
import { Sequencer } from './sequencer';
import type { Score, Stage } from './sequencer';
import { Kit, SFX } from './sfx';
import { homeOf } from './songs';
import { Voices } from './voices';

export interface Mix extends Score {
  /** False on the title, in a pause and for the first moments of the results screen: the band holds its place. */
  running: boolean;
  /** On the title the shark has yet to jump, and its music waits for that. */
  waiting: boolean;
  engine: { hz: number; cutoff: number; gain: number };
}

/** Through the two compressors this comes out as loud as the classic did. */
const MASTER = 0.6;
/** Music level in calm water. */
const FULL_MUSIC = 0.5;
/** The hits that push the music down for a moment, and how far. */
const DUCK: Partial<Record<SfxId, number>> = { boom: 0.35, roar: 0.45, chomp: 0.5 };
/** Every change is an event on the audio thread, so a dial moves 20 times a second at most. */
const DIAL_GAP = 0.05;
/** Frames in a row that the clock may stand still, or the sound may refuse to start, before we call it stuck. */
const STUCK = 60;
/** Sounds wait this many frames for the audio to wake up. Any later they are old news, and would all go off at once. */
const FRESH = 30;

/** An audio parameter steered from the frame loop: it only hears about changes worth hearing. */
class Dial {
  private sent: number;
  private at = -1;
  constructor(private readonly param: AudioParam, private readonly least: number) { this.sent = param.value; }
  turn(v: number, now: number, glide: number): void {
    const by = Math.abs(v - this.sent);
    if (by === 0 || (by < this.least && v !== 0) || now - this.at < DIAL_GAP) return;
    this.param.setTargetAtTime(v, now, glide);
    this.sent = v;
    this.at = now;
  }
}

/** Everything that lives and dies with one AudioContext. */
interface Rig extends Stage {
  ctx: AudioContext;
  master: GainNode; duck: GainNode; sfx: GainNode;
  seq: Sequencer;
  dials: { music: Dial; danger: Dial; hz: Dial; cutoff: Dial; gain: Dial };
}

/**
 *   amp -> music, danger -> duck \
 *                           sfx  -> master -> glue -> limiter -> out
 *                        engine /
 */
function buildRig(ctx: AudioContext, on: boolean): Rig {
  const bus = (level: number, to: AudioNode): GainNode => {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(to);
    return g;
  };
  const squash = (threshold: number, knee: number, ratio: number, attack: number, release: number, to: AudioNode): AudioNode => {
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = threshold; c.knee.value = knee; c.ratio.value = ratio;
    c.attack.value = attack; c.release.value = release;
    c.connect(to);
    return c;
  };
  const limiter = squash(-6, 0, 20, 0.001, 0.12, ctx.destination);
  const glue = squash(-24, 30, 6, 0.003, 0.25, limiter);
  const master = bus(on ? MASTER : 0, glue);
  const duck = bus(1, master), sfx = bus(1, master);
  const music = bus(FULL_MUSIC, duck), danger = bus(0, duck);

  const hum = ctx.createOscillator(), muffler = ctx.createBiquadFilter(), throttle = bus(0, master);
  hum.type = 'sawtooth';
  hum.frequency.value = 55;
  muffler.type = 'lowpass';
  muffler.frequency.value = 420;
  hum.connect(muffler);
  muffler.connect(throttle);
  hum.start();

  return {
    ctx, master, duck, sfx, music, danger, amp: buildAmp(ctx, music), voices: new Voices(ctx), seq: new Sequencer(),
    dials: {
      music: new Dial(music.gain, 0.005), danger: new Dial(danger.gain, 0.005),
      hz: new Dial(hum.frequency, 0.5), cutoff: new Dial(muffler.frequency, 5), gain: new Dial(throttle.gain, 0.001),
    },
  };
}

function newContext(): AudioContext | null {
  const w = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctx = w.AudioContext ?? w.webkitAudioContext;
  try {
    return Ctx ? new Ctx() : null;
  } catch {
    return null;
  }
}

/** All sound. The app feeds it the game's cues and, once a frame, the mix. Silent until the first touch unlocks it. */
export class GameAudio {
  private rig: Rig | null = null;
  readonly radio = new Radio();
  private sound: boolean;
  private mixNow: Mix = {
    song: 0, tempo: 1, tricky: false, over: false, running: false, waiting: false, music: FULL_MUSIC, danger: 0, pressure: 0,
    engine: { hz: 55, cutoff: 420, gain: 0 },
  };
  /** The app is in the background. */
  private away = false;
  /** We asked the context to run and have not heard back: sounds may queue for the moment it does. */
  private waking = false;
  private clock = -1;
  private still = 0;
  /** Frames for which the context has not been running, and how many of them we put up with before we take a new one. */
  private silent = 0;
  private patience = STUCK;
  /** How often in a row the phone had no sound to give, and the frames since. */
  private refused = 0;
  private since = 0;

  constructor(storageOn: boolean) { this.sound = storageOn; }

  /** Call from every touch and key press: only a user gesture may start sound, or bring it back after a phone call. */
  unlock(): void {
    this.away = false;
    if (!this.rig || this.rig.ctx.state === 'closed' || this.silent > this.patience) this.open();
    this.wake();
  }

  suspend(): void {
    this.away = true;
    this.waking = false;
    this.rig?.ctx.suspend().catch(() => {});
  }
  resume(): void {
    this.away = false;
    this.wake();
  }

  /** Sound can be heard, if there is any. */
  get awake(): boolean { return this.rig?.ctx.state === 'running'; }
  get on(): boolean { return this.sound; }
  setOn(v: boolean): void {
    this.sound = v;
    if (!this.rig) return;
    this.rig.master.gain.setTargetAtTime(v ? MASTER : 0, this.rig.ctx.currentTime, 0.03);
    if (v) this.wake();
  }

  /** @param song index of the level's track: ring sounds are tuned to it */
  play(cue: Cue, song: number): void {
    const rig = this.rig;
    if (!rig) return;
    if (cue.k === 'song') {
      rig.seq.restart();
      this.mixNow.song = song;
      return;
    }
    if (cue.k === 'buzz' || !this.sound || (rig.ctx.state !== 'running' && !(this.waking && this.silent < FRESH))) return;
    const now = rig.ctx.currentTime, kit = new Kit(rig.voices, rig.sfx, now, this.radio.playing?.key ?? homeOf(song));
    if (cue.k === 'noise') kit.noise(0, cue.dur, cue.vol, cue.f0, cue.f1);
    else if (cue.k === 'tone') kit.tone(0, cue.f, cue.dur, cue.wave, cue.vol);
    else {
      SFX[cue.id](kit, cue.a, cue.b, cue.c, cue.d);
      const depth = DUCK[cue.id];
      if (depth !== undefined) this.duckMusic(rig, depth, now);
    }
  }

  /** Call every frame. The levels glide; how fast depends on what just happened. */
  mix(m: Mix): void {
    const again = this.mixNow.over && !m.over;
    Object.assign(this.mixNow, m);
    this.radio.waiting = m.waiting;
    if (!this.rig) return;
    const { ctx, dials } = this.rig, now = ctx.currentTime;
    dials.music.turn(m.music, now, m.danger > 0 ? 0.5 : m.over ? 1.2 : again ? 0.2 : 0.8);
    dials.danger.turn(m.danger, now, m.danger > 0 ? 0.5 : m.over ? 0.4 : 0.8);
    dials.hz.turn(m.engine.hz, now, 0.08);
    dials.cutoff.turn(m.engine.cutoff, now, 0.1);
    dials.gain.turn(m.engine.gain, now, 0.1);
  }

  /** Call every frame, after mix(): keeps the music scheduled a little ahead. */
  tick(): void {
    const rig = this.rig;
    if (!rig) {
      // no sound when we first asked: ask again by ourselves, less and less often
      if (this.refused && ++this.since > STUCK * 2 ** (this.refused - 1)) this.unlock();
      return;
    }
    if (rig.ctx.state !== 'running') { this.silent++; return; }
    this.silent = 0;
    this.patience = STUCK;
    const now = rig.ctx.currentTime;
    this.still = now === this.clock ? this.still + 1 : 0;
    this.clock = now;
    if (this.sound && this.mixNow.running) rig.seq.run(rig, now, this.mixNow, this.radio);
  }

  /**
   * Starts afresh. After a call or a visit to another app iOS can leave a context 'interrupted' for good, with resume()
   * never answering (WebKit bugs 273511, 276016 and 281566): only a new one brings the sound back. A call may also just
   * be going on, so every try waits twice as long as the last.
   */
  private open(): void {
    const ctx = newContext(), old = this.rig?.ctx;
    if (!ctx) return;
    // An app that has only just started can be given a context without a sample rate, and nothing can be built on that
    // (it ended the start of the game once). The game goes on without sound until there is one.
    if (!(ctx.sampleRate > 0)) {
      ctx.close().catch(() => {});
      this.refused++;
      this.since = 0;
      return;
    }
    this.refused = 0;
    if (old && old.state !== 'closed') {
      old.onstatechange = null;
      old.close().catch(() => {});
      this.patience *= 2;
    }
    this.silent = 0;
    this.rig = buildRig(ctx, this.sound);
    // iOS takes the sound away for a call or Siri ('interrupted') and often hands it back merely 'suspended'
    ctx.onstatechange = () => {
      this.waking = false;
      if (ctx.state === 'suspended' && !this.away) this.wake();
    };
  }

  private wake(): void {
    const ctx = this.rig?.ctx;
    if (!ctx || ctx.state === 'closed') return;
    if (ctx.state === 'running') {
      // iOS can also come back 'running' with a dead clock: turn it off, and onstatechange turns it on again
      if (this.still < STUCK) return;
      this.still = 0;
      ctx.suspend().catch(() => {});
      return;
    }
    this.waking = ctx.state === 'suspended';
    const done = (): void => { this.waking = false; };
    ctx.resume().then(done, done);
  }

  private duckMusic(rig: Rig, depth: number, now: number): void {
    const g = rig.duck.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(depth, now, 0.015);
    g.setTargetAtTime(1, now + 0.22, 0.25);
  }
}
