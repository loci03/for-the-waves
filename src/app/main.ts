import { clamp } from '../core/math';
import { GameAudio } from '../audio/engine';
import { STATIONS } from '../audio/radio';
import { SONGS } from '../audio/songs';
import { Painter } from '../gfx/painter';
import { Scene } from '../scene/scene';
import { advance, createGame, pauseGame, resumeGame, startRun, type GameOptions } from '../sim/game';
import { boost, hop } from '../sim/rider';
import { queueOffSki, queueTrick } from '../sim/tricks';
import type { Game } from '../sim/types';
import { guessFold, layout, type Device, type Insets, type Layout } from '../ui/layout';
import { smallPrint } from '../ui/kit';
import { stage, type Stage } from '../ui/stage';
import { Ui, type Action } from '../ui/ui';
import * as dev from './dev';
import { Input } from './input';
import { mood } from './mood';
import { browserFold, canVibrate, inApp, nativeState, tellMode, showPrivacy, vibrate } from './native';
import { KEYS, load, loadNumber, save } from './storage';
import { keepOffline, swapIn, updateReady } from './updates';
import { Wash } from './wash';

declare const __DEV__: boolean;

const query = new URLSearchParams(location.search);
const canvas = document.getElementById('g') as HTMLCanvasElement;
const painter = new Painter(canvas);
const scene = new Scene(painter), ui = new Ui(), wash = new Wash();
const audio = new GameAudio(load(KEYS.mute) !== '1');
const { radio } = audio;
radio.tune(load(KEYS.radio));
radio.shuffle(Math.random);
radio.overture(true);
const shakes = load(KEYS.haptics);
ui.opts = {
  sound: audio.on, guide: load(KEYS.guide) === '1', table: load(KEYS.table) === '1', left: load(KEYS.hand) === 'left',
  haptics: !canVibrate() ? null : shakes === '0' ? 0 : shakes === '1' ? 1 : 2,
  radio: { open: false, at: 0, song: '', by: '', since: 0, more: false },
  // the app may play from the start, a browser not before the first touch
  asleep: !inApp() && audio.on && !query.has('still'),
};
const calm = matchMedia('(prefers-reduced-motion: reduce)');
scene.calm = calm.matches;
calm.addEventListener('change', () => { scene.calm = calm.matches; });

let runs = 0;
let g: Game = createGame(options());
/** The screen that `view` was made for. */
let shown = device();
let view: Layout = measure();
let touched = false;
/** On the title the ski is somewhere else in the picture: how much higher, and how far to the right. The camera eases back. */
let lift = 0, side = 0;
aside();

function options(): GameOptions {
  const seed = query.get('seed');
  return {
    seed: seed ? Number(seed) : (Math.random() * 2 ** 32) >>> 0,
    hi: loadNumber(KEYS.hi), bestT: loadNumber(KEYS.time), runId: ++runs,
  };
}
/** Where everything on the title goes, while it is up. */
function title(): Stage | null { return g.mode === 'title' ? stage(view, smallPrint(view)) : null; }
/** Puts the camera where it belongs without a move. */
function aside(): void {
  const st = title();
  lift = st ? view.ride.py - st.skiY : 0;
  side = st ? st.skiX - view.ride.px : 0;
}

/* ---------- the screen ---------- */

function device(): Device {
  const w = innerWidth, h = innerHeight, native = nativeState(w, h);
  return {
    w, h, dpr: Math.max(1, devicePixelRatio || 1), safe: native?.safe ?? cssInsets(), table: ui.opts.table,
    fold: native ? native.fold : browserFold() ?? guessFold(screen.width, screen.height, w, h),
  };
}
function cssInsets(): Insets {
  const css = getComputedStyle(document.documentElement), pt = (n: string): number => parseFloat(css.getPropertyValue(n)) || 0;
  return { t: pt('--sat'), r: pt('--sar'), b: pt('--sab'), l: pt('--sal') };
}
function measure(): Layout {
  const { w, h, dpr } = shown, L = layout(shown);
  painter.resize(Math.round(w * dpr), Math.round(h * dpr), L.scale, L.k);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  return L;
}
/** Lays everything out again if the screen is not what it was, and draws it before anyone can see or touch the old one. */
function reshape(): void {
  const now = device();
  if (JSON.stringify(now) === JSON.stringify(shown)) return;
  const was = view;
  shown = now;
  view = measure();
  aside();
  if (moved(was, view)) wait();
  render();
}
/** Folding or turning the phone, but not a browser bar that comes or goes. */
function moved(a: Layout, b: Layout): boolean {
  const far = (p: number, q: number): boolean => Math.abs(p / a.perPt - q / b.perPt) > 40;
  return a.deckSide !== b.deckSide || a.shape !== b.shape || far(a.clear.x, b.clear.x) || far(a.ride.w, b.ride.w);
}
addEventListener('resize', reshape);
window.visualViewport?.addEventListener('resize', reshape);
(navigator as { devicePosture?: EventTarget }).devicePosture?.addEventListener('change', reshape);
window.__ftwDevice = reshape;
/** WebKit can change the size or the safe area without a word (its bugs 267545 and 191872), so the loop looks too. */
let looks = 0;
function lookAtScreen(): void {
  if (innerWidth !== shown.w || innerHeight !== shown.h || ++looks % 10 === 0) reshape();
}

/* ---------- starting, stopping, saving ---------- */

/** What is on, for the dial and for the line about a new song. */
let heard = -1;
function look(dt: number): void {
  const at = STATIONS.indexOf(radio.station), on = radio.playing, was = ui.opts.radio;
  ui.opts.radio = {
    open: was.open, at, song: on?.title ?? SONGS[Math.min(mood(g).song, SONGS.length - 1)]!.title, by: on?.by ?? '',
    since: heard === radio.turns ? was.since + dt : 0, more: !!radio.station.songs?.length,
  };
  heard = radio.turns;
}
/** The first tap of a visit: now there can be sound, so the title starts again with it. */
function wakeUp(): boolean {
  if (!ui.opts.asleep) return false;
  ui.opts.asleep = false;
  if (g.mode !== 'title' || audio.awake) return false;
  overture();
  return true;
}
function overture(): void { input.clear(); g = createGame(options()); radio.overture(true); aside(); }

function keepRecords(): void {
  if (g.run.score > loadNumber(KEYS.hi)) save(KEYS.hi, Math.floor(g.run.score));
  if (g.run.t > loadNumber(KEYS.time)) save(KEYS.time, Math.floor(g.run.t));
}
/** Something came between the player and the ride while the water was still rolling over the title. */
let waitThen = false;
/** The phone folds, a call comes in, the player looks at something else: the ride waits until he taps. */
function wait(): void {
  input.clear();
  pauseGame(g);
  g.pause.resume = 0;
  waitThen = wash.busy;
  keepRecords();
}
window.__ftwPause = wait;

function begin(): void {
  if (wash.busy) return;
  waitThen = false;
  ui.opts.radio.open = false;
  // off he goes, and the name with him
  if (g.mode === 'title') { audio.play({ k: 'sfx', id: 'introGo' }, 0); g.rider.boostT = 1.6; }
  else audio.play({ k: 'noise', dur: 0.5, vol: 0.1, f0: 500, f1: 2400 }, 0);
  wash.start(() => { input.clear(); g = startRun(options()); radio.overture(false); if (waitThen) pauseGame(g); });
}
function quit(): void {
  keepRecords();
  wash.start(overture);
}
function act(a: Action): void {
  const click = (): void => audio.play({ k: 'sfx', id: 'cp' }, 0);
  if (a.startsWith('tune ')) {
    radio.tune(STATIONS[Number(a.slice(5))]!.id);
    save(KEYS.radio, radio.station.id);
    audio.play({ k: 'sfx', id: 'dial' }, 0);
    return;
  }
  switch (a) {
    case 'radio': ui.opts.radio.open = !ui.opts.radio.open; click(); break;
    case 'skip': radio.skip(); audio.play({ k: 'sfx', id: 'dial' }, 0); break;
    case 'start': begin(); break;
    case 'pause': input.clear(); pauseGame(g); break;
    case 'resume': if (g.pause.resume > 0) g.pause.resume = 0; else resumeGame(g); break;
    case 'quit': quit(); break;
    case 'boost': boost(g); break;
    case 'sound': audio.setOn(!audio.on); ui.opts.sound = audio.on; save(KEYS.mute, audio.on ? '0' : '1'); if (g.mode !== 'play') click(); break;
    case 'guide': ui.opts.guide = !ui.opts.guide; save(KEYS.guide, ui.opts.guide ? '1' : '0'); click(); break;
    case 'table': ui.opts.table = !ui.opts.table; save(KEYS.table, ui.opts.table ? '1' : '0'); click(); reshape(); break;
    case 'hand': ui.opts.left = !ui.opts.left; save(KEYS.hand, ui.opts.left ? 'left' : 'right'); click(); break;
    case 'privacy': click(); showPrivacy(); break;
    case 'haptics': {
      const h = ui.opts.haptics;
      click();
      if (h === null) break;
      ui.opts.haptics = h === 0 ? 1 : h === 1 ? 2 : 0;
      save(KEYS.haptics, ui.opts.haptics);
      vibrate(26, ui.opts.haptics);
      break;
    }
  }
}

// iOS lets the end of a touch, a click or a key start the sound, but not a finger going down
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const) {
  addEventListener(ev, () => { touched = true; audio.unlock(); }, { capture: true, passive: true });
}

/** For this long the results take no touch: it was still meant for the ride. */
const STUNNED = 0.8;
const input = new Input(canvas, {
  press(x, y) {
    if (wash.busy || (g.mode === 'over' && g.over.t <= STUNNED)) return true;
    if (wakeUp()) return true;
    const a = ui.hit(x * view.perPt, y * view.perPt);
    if (a) { act(a); return true; }
    if (ui.opts.radio.open) { act('radio'); return true; }
    // away from the buttons, a touch starts the ride, or carries on with it
    if (g.mode === 'title' || g.mode === 'over') begin();
    else if (g.mode === 'pause') act('resume');
    return g.mode !== 'play';
  },
  airborne: () => g.mode === 'play' && g.rider.air,
  tap: () => hop(g),
  trick: (wish) => { queueTrick(g, wish); },
  offSki: () => { queueOffSki(g); },
  boost: () => boost(g),
  steered: () => { g.run.hint.steer = Math.min(g.run.hint.steer, 0.01); },
  key(code) {
    if (code === 'KeyM') { act('sound'); return true; }
    if (wash.busy || wakeUp()) return true;
    if (code === 'KeyR' && g.mode !== 'play') { act('radio'); return true; }
    if (ui.opts.radio.open) { act('radio'); return true; }
    const go = code === 'Space' || code === 'Enter', stop = code === 'KeyP' || code === 'Escape';
    if (g.mode === 'title' || g.mode === 'over') { if (go && (g.mode === 'title' || g.over.t > STUNNED)) begin(); return true; }
    if (stop) { act(g.mode === 'pause' ? 'resume' : 'pause'); return true; }
    if (g.mode === 'pause') { if (go) act('resume'); return true; }
    return false;
  },
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { wait(); audio.suspend(); } else audio.resume();
});
addEventListener('pagehide', keepRecords);

/* ---------- the loop ---------- */

function hearAndFeel(): void {
  for (const c of g.cues) {
    if (c.k === 'buzz') { if (touched) vibrate(c.ms, ui.opts.haptics ?? 0); } else audio.play(c, mood(g).song);
  }
  g.cues.length = 0;
}

/** Screens refresh at a steady beat but the browser's clock wobbles: round to the beat it is clearly keeping. */
const BEATS = [1 / 120, 1 / 90, 1 / 60, 1 / 30];
const steady = (dt: number): number => BEATS.find((b) => Math.abs(dt - b) < b * 0.12) ?? dt;

/** `?fps=4` draws no more often than that: simulators in the cloud have no graphics chip. */
const rest = 1000 / (Number(query.get('fps')) || Infinity);
let last = performance.now(), told = '', still = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  if (now - last < rest) return;
  const real = clamp((now - last) / 1000, 0, 0.1);
  last = now;
  lookAtScreen();
  tick(steady(real));
  // a paused game is a still picture: a third of the frames keeps the phone cool
  if (g.mode === 'pause' && !g.pause.resume && g.pause.t > 0.3 && !wash.busy && still++ % 3) return;
  render();
}
/** The app may play at once, but the phone takes a moment to bring the sound up. The name waits for it, though not for long. */
let breath = inApp() && audio.on ? 0.6 : 0;
function holdBreath(): boolean {
  breath = audio.awake || g.mode !== 'title' ? 0 : breath - 1 / 60;
  return breath > 0;
}
function tick(dt: number): void {
  wash.update(dt);
  input.update(dt);
  g.in.steer = input.steer;
  g.in.hold = input.hold;
  const was = g.mode;
  if (!holdBreath()) advance(g, dt);
  if (g.mode === 'over' && was === 'play') { input.clear(); keepRecords(); }
  hearAndFeel();
  audio.mix(mood(g, ui.opts.radio.open));
  look(dt);
  audio.tick();
  if (g.mode === 'title') aside();
  else { lift = settle(lift, dt); side = settle(side, dt); }
  if (told !== g.mode) tellMode((told = g.mode));
  if (updateReady() && g.mode === 'title' && !wash.busy) swapIn();
}
const settle = (v: number, dt: number): number => (Math.abs(v) < 0.5 ? 0 : v - v * Math.min(1, dt * 7));
function render(dt = 1 / 60): void {
  const shake = g.mode === 'pause' ? 0 : g.fx.shake * (scene.calm ? 0.25 : 1);
  const jolt = (): number => (shake > 0 ? Math.round((Math.random() * 2 - 1) * shake) : 0);
  painter.begin();
  scene.leaving = g.mode === 'title' ? wash.rising : 0;
  scene.draw(g, view, { lift, side, dx: jolt(), dy: jolt() }, title());
  ui.draw(painter, g, view, scene.pal, dt);
  wash.draw(painter, g.t);
  painter.end();
}

/* ---------- off we go ---------- */

if (!__DEV__) keepOffline();
if (query.has('autoplay')) { g = startRun(options()); radio.overture(false); aside(); }
if (__DEV__) {
  // lets tools/shot.mjs set up a moment and look at it
  window.__ftw = {
    get g() { return g; }, set g(v: Game) { g = v; }, get view() { return view; }, painter, ui, scene, tick, render, sim: dev,
    settle: aside, reshape,
  };
}
if (!query.has('still')) requestAnimationFrame(frame);
render();
window.__ftwReady = true;
// Last of all: whatever the phone makes of it, the game is running by then.
if (inApp()) audio.unlock();
