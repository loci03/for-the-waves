import { clamp } from '../core/math';
import { GameAudio } from '../audio/engine';
import { Painter } from '../gfx/painter';
import { Scene } from '../scene/scene';
import { advance, createGame, pauseGame, resumeGame, startRun, type GameOptions } from '../sim/game';
import { boost, hop } from '../sim/rider';
import { queueOffSki, queueTrick } from '../sim/tricks';
import type { Game } from '../sim/types';
import { guessFold, layout, type Device, type Layout } from '../ui/layout';
import { Ui, type Action } from '../ui/ui';
import * as dev from './dev';
import { Input } from './input';
import { mood } from './mood';
import { browserFold, tellMode, vibrate } from './native';
import { KEYS, load, loadNumber, save } from './storage';
import { Wash } from './wash';

declare const __DEV__: boolean;

const query = new URLSearchParams(location.search);
const canvas = document.getElementById('g') as HTMLCanvasElement;
const painter = new Painter(canvas);
const scene = new Scene(painter), ui = new Ui(), wash = new Wash();
const audio = new GameAudio(load(KEYS.mute) !== '1');
ui.opts = { sound: audio.on, guide: load(KEYS.guide) === '1', table: load(KEYS.table) === '1' };
scene.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let runs = 0;
let g: Game = createGame(options());
let view: Layout = measure();
let touched = false;
/** The camera rides higher behind the title and sinks back when a run starts. */
let lift = titleLift();

function options(): GameOptions {
  const seed = query.get('seed');
  return { seed: seed ? Number(seed) : (Math.random() * 2 ** 32) >>> 0, hi: loadNumber(KEYS.hi), bestT: loadNumber(KEYS.time), runId: ++runs };
}
function titleLift(): number { return view ? view.ride.py - Math.round(view.ride.h * 0.56) : 0; }

/* ---------- the screen ---------- */

function device(): Device {
  const w = innerWidth, h = innerHeight, native = window.__ftwDeviceState;
  const css = getComputedStyle(document.documentElement), pt = (n: string): number => parseFloat(css.getPropertyValue(n)) || 0;
  const safe = native?.safe ?? { t: pt('--sat'), r: pt('--sar'), b: pt('--sab'), l: pt('--sal') };
  const fold = native ? native.fold : browserFold() ?? guessFold(screen.width, screen.height, w, h);
  return { w, h, dpr: Math.max(1, devicePixelRatio || 1), safe, fold, table: ui.opts.table };
}
function measure(): Layout {
  const d = device(), L = layout(d);
  painter.resize(Math.round(d.w * d.dpr), Math.round(d.h * d.dpr), L.scale, L.k);
  canvas.style.width = d.w + 'px';
  canvas.style.height = d.h + 'px';
  return L;
}
function reshape(): void {
  const was = view;
  view = measure();
  // folding or turning the phone changes everything on screen: give the hands a moment
  if (g.mode === 'play' && (was.deckSide !== view.deckSide || was.shape !== view.shape)) { input.clear(); pauseGame(g); }
}
addEventListener('resize', reshape);
window.visualViewport?.addEventListener('resize', reshape);
(navigator as { devicePosture?: EventTarget }).devicePosture?.addEventListener('change', reshape);
window.__ftwDevice = reshape;

/* ---------- starting, stopping, saving ---------- */

function keepRecords(): void {
  if (g.run.score > loadNumber(KEYS.hi)) save(KEYS.hi, Math.floor(g.run.score));
  if (g.run.t > loadNumber(KEYS.time)) save(KEYS.time, Math.floor(g.run.t));
}
function begin(): void {
  if (wash.busy) return;
  audio.play({ k: 'noise', dur: 0.5, vol: 0.1, f0: 500, f1: 2400 }, 0);
  wash.start(() => { input.clear(); g = startRun(options()); if (document.hidden) pauseGame(g); });
}
function quit(): void {
  keepRecords();
  wash.start(() => { input.clear(); g = createGame(options()); lift = titleLift(); });
}
function act(a: Action): void {
  const click = (): void => audio.play({ k: 'sfx', id: 'cp' }, 0);
  switch (a) {
    case 'start': begin(); break;
    case 'pause': input.clear(); pauseGame(g); break;
    case 'resume': if (g.pause.resume > 0) g.pause.resume = 0; else resumeGame(g); break;
    case 'quit': quit(); break;
    case 'boost': boost(g); break;
    case 'sound': audio.setOn(!audio.on); ui.opts.sound = audio.on; save(KEYS.mute, audio.on ? '0' : '1'); click(); break;
    case 'guide': ui.opts.guide = !ui.opts.guide; save(KEYS.guide, ui.opts.guide ? '1' : '0'); click(); break;
    case 'table': ui.opts.table = !ui.opts.table; save(KEYS.table, ui.opts.table ? '1' : '0'); click(); view = measure(); break;
  }
}

const input = new Input(canvas, {
  press(x, y) {
    touched = true;
    audio.unlock();
    if (wash.busy) return true;
    const a = ui.hit(x * view.perPt, y * view.perPt);
    if (a) { act(a); return true; }
    // away from the buttons, a touch starts the ride, or carries on with it
    if (g.mode === 'title' || (g.mode === 'over' && g.over.t > 0.8)) begin();
    else if (g.mode === 'pause') act('resume');
    return g.mode !== 'play';
  },
  airborne: () => g.mode === 'play' && g.rider.air && !g.rider.grind,
  tap: () => hop(g),
  trick: (wish) => { queueTrick(g, wish); },
  offSki: () => { queueOffSki(g); },
  boost: () => boost(g),
  steered: () => { g.run.hint.steer = Math.min(g.run.hint.steer, 0.01); },
  key(code) {
    touched = true;
    audio.unlock();
    if (code === 'KeyM') { act('sound'); return true; }
    if (wash.busy) return true;
    const go = code === 'Space' || code === 'Enter', stop = code === 'KeyP' || code === 'Escape';
    if (g.mode === 'title' || g.mode === 'over') { if (go && (g.mode === 'title' || g.over.t > 0.8)) begin(); return true; }
    if (stop) { act(g.mode === 'pause' ? 'resume' : 'pause'); return true; }
    if (g.mode === 'pause') { if (go) act('resume'); return true; }
    return false;
  },
});

window.__ftwPause = () => { input.clear(); pauseGame(g); g.pause.resume = 0; };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { window.__ftwPause!(); keepRecords(); audio.suspend(); } else audio.resume();
});

/* ---------- the loop ---------- */

function hearAndFeel(): void {
  for (const c of g.cues) {
    if (c.k === 'buzz') { if (touched) vibrate(c.ms); } else audio.play(c, mood(g).song);
  }
  g.cues.length = 0;
}

/** Screens refresh at a steady beat but the browser's clock wobbles: round to the beat it is clearly keeping. */
const BEATS = [1 / 120, 1 / 90, 1 / 60, 1 / 30];
const steady = (dt: number): number => BEATS.find((b) => Math.abs(dt - b) < b * 0.12) ?? dt;

let last = performance.now(), told = '', still = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const real = clamp((now - last) / 1000, 0, 0.1);
  last = now;
  tick(steady(real));
  // a paused game is a still picture: a third of the frames keeps the phone cool
  if (g.mode === 'pause' && !g.pause.resume && g.pause.t > 0.3 && !wash.busy && still++ % 3) return;
  render();
}
function tick(dt: number): void {
  wash.update(dt);
  input.update(dt);
  g.in.steer = input.steer;
  g.in.hold = input.hold;
  const was = g.mode;
  advance(g, dt);
  if (g.mode === 'over' && was === 'play') { input.clear(); keepRecords(); }
  hearAndFeel();
  audio.mix(mood(g));
  audio.tick();
  const want = g.mode === 'title' ? titleLift() : 0;
  lift = Math.abs(want - lift) < 0.5 ? want : lift + (want - lift) * Math.min(1, dt * 7);
  if (told !== g.mode) tellMode((told = g.mode));
  if (updateReady && g.mode === 'title' && !wash.busy) { updateReady = false; location.reload(); }
}
function render(dt = 1 / 60): void {
  const shake = g.mode === 'pause' ? 0 : g.fx.shake * (scene.calm ? 0.25 : 1);
  const jolt = (): number => (shake > 0 ? Math.round((Math.random() * 2 - 1) * shake) : 0);
  painter.begin();
  scene.draw(g, view, { lift, dx: jolt(), dy: jolt() });
  ui.draw(painter, g, view, scene.pal, dt);
  wash.draw(painter, g.t);
  painter.end();
}

/* ---------- playing offline ---------- */

// a new version swaps in the next time the title is showing, never in the middle of a run
let updateReady = false;
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !__DEV__) {
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { updateReady = had; had = true; });
  addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}

if (query.has('autoplay')) { g = startRun(options()); lift = 0; }
if (__DEV__) {
  // lets tools/shot.mjs set up a moment and look at it
  window.__ftw = {
    get g() { return g; }, set g(v: Game) { g = v; }, get view() { return view; }, painter, ui, scene, tick, render, sim: dev,
    settle() { lift = g.mode === 'title' ? titleLift() : 0; }, reshape,
  };
}
if (!query.has('still')) requestAnimationFrame(frame);
render();
window.__ftwReady = true;
