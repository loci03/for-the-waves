#!/usr/bin/env node
/**
 * Plays the game with real fingers in a real browser, on five screens at once, and checks everything around the ride:
 * touches, buttons, pausing, folding, leaving and coming back, saving, sound and playing offline. Takes about a minute.
 *
 *   node tools/e2e.mjs                      everything; the exit code is 1 when something is wrong
 *   node tools/e2e.mjs --only pro15,fold    some of it: a screen from tools/devices.mjs, or fold, keep or offline
 *   node tools/e2e.mjs --verbose            also lists what went well
 *
 * It needs Playwright with Chromium, like tools/shot.mjs. Nothing is written into the repository.
 */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildId, bundle } from './build.mjs';
import { DEVICES } from './devices.mjs';

const { values: opt } = parseArgs({ options: { only: { type: 'string' }, verbose: { type: 'boolean', default: false } } });
let playwright;
try { playwright = createRequire(import.meta.url)('playwright');
  } catch { playwright = createRequire('/opt/node22/lib/node_modules/')('playwright'); }

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HANDS = ['pro15', 'duoClosed', 'duoWide', 'duoLaptop', 'duoBook'];
const GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const near = (a, b, by) => Math.abs(a - b) <= by;
const show = (v) => (typeof v === 'string' ? v : JSON.stringify(v));

/* ---------- keeping score ---------- */

const wrong = [];
let right = 0;
/** One thing that has to be true. The tests go on after a failure, so that one run shows them all. */
function checker(suite) {
  return (what, ok, saw = '') => {
    if (ok) { right++; if (opt.verbose) console.log(`  ok  ${suite}: ${what}`); return true; }
    wrong.push(`${suite}: ${what}${saw === '' ? '' : ` (saw ${show(saw)})`}`);
    return false;
  };
}

/* ---------- a phone ---------- */

const stateOf = (d) => ({
  v: 1, w: d.w, h: d.h, safe: d.safe, fold: d.fold ?? null, blocked: [], angle: d.fold ? (d.fold.active ? 110 : 180) : null,
});

/** Runs in the page before the game: plays the part of the iPhone app and notes what should never happen. */
function pretendToBeTheApp(state) {
  if (state) window.__ftwDeviceState = state;
  window.oops = []; window.modes = [];
  window.webkit = { messageHandlers: { game: { postMessage: (m) => window.modes.push(m.mode) }, haptic: { postMessage() {} } } };
  addEventListener('contextmenu', (e) => { if (!e.defaultPrevented) window.oops.push('a long press opened a menu'); });
  addEventListener('selectstart', () => window.oops.push('something was selected'));
}
/** Runs in the page once the game is up: short names for the tests. Everything that needs a frame waits for one. */
function giveTools() {
  const f = window.__ftw, T = (window.T = {
    f,
    frame: () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))),
    /** Touches need a steady 60 frames a second, which software drawing cannot give: the buttons stay, the picture goes. */
    blind() { f.scene.draw = () => {}; f.painter.end = () => {}; f.painter.flush = function () { this.n = 0; }; },
    /** Puts the ride on open water with nothing around that could end it. */
    calm() {
      const { g } = f, { bay, rider: r } = g;
      for (const k of ['ramps', 'buoys', 'logs', 'kelp', 'pods', 'fish', 'swimmers', 'wrecks', 'planes', 'sails', 'boats',
        'skiboats', 'crates',
        'rings']) bay[k].length = 0;
      g.npcs.length = g.gators.length = g.barras.length = g.beach.length = 0;
      g.raiderCd = g.pinkCd = g.crateCd = g.leapCd = g.flockCd = 1e6; g.run.cycleT = 1e6;
      const far = (x, y) => Math.min(...bay.isles.map((i) => Math.hypot(i.wx - x, i.wy - y) - i.r),
        ...bay.rails.map((i) => Math.hypot(i.wx - x, i.wy - y) - i.len));
      let best = -1;
      for (let x = -1800; x <= 1800; x += 200) for (let y = -1800; y <= 1800; y += 200) {
        const d = Math.min(far(x, y), 2200 - Math.hypot(x, y));
        if (d > best) { best = d; r.wx = x; r.wy = y; }
      }
      T.land(); r.h = 0; r.spd = 150; r.boostT = r.boostCd = 0;
    },
    land() {
      const { g } = f, r = g.rider;
      f.sim.tricks.clearTricks(g);
      Object.assign(r, { air: false, hgt: 0, vh: 0, grind: null, airTricks: 0, trickPts: 0, wipeT: 0, invT: 0 });
      g.fx.slow = 0;
    },
    jump(vh = 260) { T.land(); Object.assign(f.g.rider, { air: true, airT: 0, hgt: 1, vh, hangDone: true }); },
    /** Ends the run from inside the game's own clock, the way the shark does. */
    async die(why = 'EATEN') { f.sim.fx.later(f.g, 0, (g) => f.sim.progress.endRun(g, why));
      while (f.g.mode === 'play') await T.frame(); },
    /** The tricks asked for since the last jump. */
    tricks: () => { const r = f.g.rider; return [...(r.trick ? [r.trick.type] : []), ...r.trickQ]; },
    /** A button, in points. */
    button(act) {
      const b = f.ui.buttons.find((it) => it.act === act), k = f.view.perPt;
      return b ? { x: b.x / k, y: b.y / k, w: b.w / k, h: b.h / k } : null;
    },
    
    /** The iPhone app has something to say about the phone. */
    tell(s) { window.__ftwDeviceState = s; window.__ftwDevice?.(s); },
    /** Another app comes to the front, or this one comes back. */
    leave(away) {
      Object.defineProperty(document, 'hidden', { value: away, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    },
    /** Follows the steering frame by frame until it is asked for. */
    follow() { T.steers = []; T.following = true;
      const go = () => { if (T.following) { T.steers.push(f.g.in.steer); requestAnimationFrame(go); } }; go(); },
    followed() { T.following = false; return T.steers; },
    /** What is wrong with the picture. Its colours (`look`) can only be read before the browser has shown it. */
    picture(look = true) {
      const { view: L, ui, painter } = f, c = painter.canvas, dpr = devicePixelRatio, bad = [];
      const w = innerWidth, h = innerHeight, sized = (a, b) => Math.abs(a - b) < 1.01;
      if (!sized(c.clientWidth, w) || !sized(c.clientHeight,
        h)) bad.push(`the canvas is ${c.clientWidth}x${c.clientHeight} on a ${w}x${h} screen`);
      if (!sized(c.width, w * dpr) || !sized(c.height, h * dpr)) bad.push(`the buffer is ${c.width}x${c.height}`);
      if (!sized(L.w, (w * dpr) / L.scale) || !sized(L.h, (h * dpr) / L.scale)) bad.push(`laid out for ${L.w}x${L.h}`);
      for (const [name, r] of [['ride', L.ride], ['deck', L.deck], ...ui.buttons.map((b) => [b.act, b])]) {
        if (r && !(r.w > 0 && r.h > 0 && r.x >= 0 && r.y >= 0 && r.x + r.w <= L.w
          && r.y + r.h <= L.h)) bad.push(`${name} is off the screen: ${JSON.stringify(r)}`);
      }
      if (look) {
        const { gl } = painter, px = new Uint8Array(4 * 16), seen = new Set();
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        for (let i = 1; i < 16; i++) { gl.readPixels((c.width * i) >> 4, (c.height * i) >> 4, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE,
          px); seen.add(px.slice(0, 3).join()); }
        if ([...seen].join() === '0,0,0') bad.push('the screen is blank');
      }
      return bad;
    },
  });
}

class Phone {
  /** Fingers that are down, by our own number. */
  down = new Map();
  errors = [];
  constructor(page, touch, d) { this.page = page; this.touch = touch; this.d = d; }

  static async open(browser, d, { query = '', html, state = stateOf(d), before, ready = true, context = {} } = {}) {
    const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: d.dpr, hasTouch: true,
      isMobile: true, ...context });
    const page = await ctx.newPage(), ph = new Phone(page, await ctx.newCDPSession(page), d);
    page.on('pageerror', (e) => ph.errors.push(String(e.stack ?? e).split('\n').slice(0, 3).join(' ')));
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) ph.errors.push(m.text()); });
    await page.addInitScript(pretendToBeTheApp, state);
    if (before) await page.addInitScript(before);
    await page.route('**/*', (r) => (r.request().url().includes('/play') ? r.fulfill({ contentType: 'text/html', body: html })
      : r.abort()));
    await page.goto(`http://ftw.test/play?seed=7${query}`);
    if (ready) await ph.ready();
    return ph;
  }
  async ready() {
    await this.page.waitForFunction('window.__ftwReady', null, { timeout: 20000 });
    await this.page.evaluate(giveTools);
  }
  close() { return this.page.context().close(); }
  /** Runs `code` in the page: `f` is the game's hooks, `g` the game, `T` the tools above. */
  look(code) {
    const body = /\breturn\b/.test(code) ? code : `return (${code});`;
    return this.page.evaluate(`(async () => { const { f } = T, { g } = f, r = g.rider; ${body} })()`);
  }
  mode() { return this.look('g.mode'); }
  /** Waits until `code` is true, and says whether it ever was. */
  async until(code, ms = 2500) {
    const end = Date.now() + ms;
    do { if (await this.look(`!!(${code})`)) return true; await sleep(12); } while (Date.now() < end);
    return false;
  }

  /* fingers */
  points() { return [...this.down].map(([id, [x, y]]) => ({ id, x, y })); }
  send(type, touchPoints) { return this.touch.send('Input.dispatchTouchEvent', { type, touchPoints }); }
  press(id, x, y) { this.down.set(id, [x, y]); return this.send('touchStart', this.points()); }
  move(id, x, y) { this.down.set(id, [x, y]); return this.send('touchMove', this.points()); }
  lift(id) { const [x, y] = this.down.get(id); this.down.delete(id);
    return this.send('touchEnd', this.down.size ? [{ id, x, y }] : []); }
  cancel() { this.down.clear(); return this.send('touchCancel', []); }
  /** With a finger that is not on the glass already. */
  async tap(x, y, id = this.down.has(1) ? 2 : 1, ms = 40) { await this.press(id, x, y); await sleep(ms); await this.lift(id); }
  /** Four quick moves, as a thumb does it. */
  async flick(id, x, y, dx, dy, { steps = 4, lift = true } = {}) {
    await this.press(id, x, y);
    for (let i = 1; i <= steps; i++) await this.move(id, x + (dx * i) / steps, y + (dy * i) / steps);
    if (lift) await this.lift(id);
  }
  /** Taps a button in the middle, or two points inside its edges: `ox` and `oy` go from -1 to 1. */
  async hit(act, ox = 0, oy = 0) {
    const b = await this.look(`T.button('${act}')`);
    if (!b) throw new Error(`there is no ${act} button`);
    await this.tap(b.x + b.w / 2 + ox * (b.w / 2 - 2), b.y + b.h / 2 + oy * (b.h / 2 - 2));
  }
  /** Rides on: past the title, on open water, at a steady frame rate. */
  async ride() {
    await this.tap(...this.spots.free);
    await this.until(`g.mode === 'play' && g.run.t > 0.35`);
    await this.look('T.calm()');
  }
  /** Turns, folds or unfolds the phone. The app and the browser do not promise which of them is first to say so. */
  async pose(d, first = 'size') {
    const size = () => this.page.setViewportSize({ width: d.w, height: d.h });
    const tell = () => this.page.evaluate((s) => T.tell(s), stateOf(d));
    this.d = d;
    if (first === 'size') { await size(); await tell(); } else { await tell(); await size(); }
    await this.look('T.frame()');
  }
  /** Good places for two thumbs and for a tap that means nothing in particular, clear of every button. */
  get spots() {
    const { w, h, fold } = this.d, rw = fold?.active && fold.axis === 'v' ? fold.x : w,
      rh = fold?.active && fold.axis === 'h' ? fold.y : h;
    return { left: [rw * 0.36, rh * 0.62], right: [rw * 0.64, rh * 0.5], free: [rw * 0.5, rh * 0.45] };
  }
}

/* ---------- hands: every touch, on every screen ---------- */

/* The classic measured in its own pixels, 1.456 points each on an iPhone 15 Pro: lock 42, tap 9, flick 26, hard flick 74. */
const LOCK = 61, TAP_MOVE = 13;
const FLICKS = [
  ['up', 0, -1, ['back']], ['down', 0, 1, ['front']], ['left', -1, 0, ['spinL']], ['right', 1, 0, ['spinR']],
  ['up and right', 1, -1, ['misty', 'back']], ['up and left', -1, -1, ['cork', 'rollL']],
  ['down and right', 1, 1, ['table', 'rollR']], ['down and left', -1, 1, ['nac', 'oneH']],
];
const OFF_SKI = ['skydive', 'cancan', 'heel', 'nothing'];

async function hands(name, html) {
  const check = checker(name), browser = await playwright.chromium.launch({ args: GL_ARGS }), d = DEVICES[name];
  try {
    const ph = await Phone.open(browser, d, { html }), { left, right: other, free } = ph.spots;
    check('the first picture is right', !(await ph.look('T.picture(false)')).length, await ph.look('T.picture(false)'));
    await ph.look('T.blind()');

    /* the title and its options */
    for (const [act, key] of [['guide', 'ftw_guide'], ['sound', 'ftw_mute'],
      ...(d.fold && !d.fold.active ? [['table', 'ftw_table']] : [])]) {
      const read = () => ph.look(`[f.ui.opts.${act}, localStorage.${key}, g.mode]`), was = (await read())[0];
      await ph.hit(act); await ph.look('T.frame()');
      const [on, saved, mode] = await read();
      const kept = on === (act !== 'sound') ? '1' : '0'; // the classic kept "mute", not "sound"
      check(`${act} on the title switches and is kept`, on === !was && saved === kept && mode === 'title', [on, saved, mode]);
      await fringe(ph, check, act, `f.ui.opts.${act}`);
      if (await ph.look(`f.ui.opts.${act}`) !== was) { await ph.look('T.frame()'); await ph.hit(act); }
    }

    /* the radio, over the title */
    const dial = () => ph.look('[f.ui.opts.radio.open, f.ui.opts.radio.at, localStorage.ftw_radio, f.ui.opts.radio.song, g.mode]');
    await ph.hit('radio'); await ph.look('T.frame()');
    check('the radio opens over the title', (await dial())[0] && !(await ph.look(`T.button('guide')`)), await dial());
    await ph.hit('tune 5'); await ph.look('T.frame()');
    const tuned = await dial();
    check('a station can be picked and is kept', tuned[0] && tuned[1] === 5 && tuned[2] === 'rock' && tuned[4] === 'title', tuned);
    await ph.hit('skip'); await ph.look('T.frame()');
    check('the next song is another one', (await dial())[3] !== tuned[3], await dial());
    await ph.hit('tune 8'); await ph.look('T.frame()');
    check('music off has no next song', !(await ph.look(`T.button('skip')`)) && (await dial())[2] === 'off', await dial());
    await ph.hit('tune 0'); await ph.look('T.frame()'); await ph.hit('radio'); await ph.look('T.frame()');
    check('and it goes away again', !(await dial())[0] && (await dial())[4] === 'title', await dial());

    /* tap to ride, twice: the second lands while the water is still rolling over the title */
    const id = await ph.look('g.runId');
    await ph.tap(...free); await sleep(60); await ph.tap(...free);
    check('a tap starts the ride', await ph.until(`g.mode === 'play'`));
    await sleep(450); await ph.tap(...free);
    check('a second tap during the change does not start it twice', await ph.look('g.runId') === id + 1,
      await ph.look('g.runId'));
    await ph.look('T.calm()');

    /* steering: the same thumb, the same turn, on every screen */
    for (const [by, side] of [[20, 1], [40, -1], [LOCK, 1], [100, -1]]) {
      await ph.press(1, ...left);
      await ph.look('T.follow()');
      await ph.move(1, left[0] + by * side, left[1]);
      await sleep(70);
      const peak = Math.max(...(await ph.look('T.followed()')).map((s) => s * side)), want = Math.min(1, by / LOCK);
      check(`${by} points of thumb turn the bars ${Math.round(want * 100)}%`, near(peak, want, 0.03), peak);
      await ph.lift(1); await ph.look('T.frame()');
      check('letting go lets go', await ph.look('g.in.steer') === 0);
    }
    await ph.look('T.calm()');
    await ph.press(1, ...left); await ph.move(1, left[0] + 60, left[1]);
    const h0 = await ph.look('r.h'); await sleep(250);
    check('dragging right turns right', await ph.look('r.h') > h0 + 0.2);
    await sleep(900);
    check('a thumb that stays put straightens out', Math.abs(await ph.look('g.in.steer')) < 0.12, await ph.look('g.in.steer'));
    await ph.lift(1);

    /* tapping */
    const hops = async (what, want, touch) => {
      await ph.look('T.land()'); await touch();
      check(what, await ph.until('r.air', want ? 400 : 120) === want);
    };
    await ph.look('T.calm()');
    await hops('a tap hops', true, () => ph.tap(...left));
    await hops('a tap that rolls a little still hops', true,
      async () => { await ph.press(1, ...left); await ph.move(1, left[0] + TAP_MOVE - 3, left[1] - 3); await ph.lift(1); });
    await hops('a short drag does not hop', false,
      async () => { await ph.press(1, ...left); await ph.move(1, left[0] + TAP_MOVE + 4, left[1]); await ph.lift(1); });
    await hops('a long press does not hop', false, () => ph.tap(...left, 1, 300));
    await hops('the other thumb hops while the first one steers', true, async () => {
      await ph.press(1, ...left); await ph.move(1, left[0] + 50, left[1]); await ph.tap(...other, 2);
    });
    check('and the steering holds', await ph.look('g.in.steer') > 0.3, await ph.look('g.in.steer'));
    await ph.lift(1);
    // a stutter of the phone must not turn a tap into a long press
    await hops('a tap during a stutter still hops', true, async () => {
      await ph.press(1, ...left);
      const busy = ph.look('const end = performance.now() + 320; while (performance.now() < end); return 1');
      await sleep(40); await Promise.all([ph.lift(1), busy]);
    });

    await tricks(ph, check, left, other);
    await grinding(ph, check, left);

    /* the buttons of the ride, in the middle and at the very edge */
    await ph.look('T.calm()');
    await ph.hit('boost');
    check('the boost button boosts', await ph.until('r.boostT > 0', 300));
    await ph.look('r.boostT = r.boostCd = 0; return 1');
    await fringe(ph, check, 'boost', 'r.boostT > 0', 'r.boostT = r.boostCd = 0;');
    check('a boost is not a hop', !(await ph.look('r.air')));
    const b = await ph.look(`T.button('boost')`);
    await hops('beside the button is not on the button', true, () => ph.tap(b.x - 14, b.y - 8));
    check('so no boost', await ph.look('r.boostT') === 0);
    const sound = await ph.look('f.ui.opts.sound');
    await ph.hit('sound'); await ph.look('T.frame()');
    check('the sound button works on the ride', await ph.look('f.ui.opts.sound') === !sound && await ph.mode() === 'play');
    await fringe(ph, check, 'sound', 'f.ui.opts.sound');

    await pausing(ph, check, left, free);
    await oddTouches(ph, check, left, other, free);
    await ending(ph, check, free);

    check('the page never moved, zoomed or opened a menu', !(await ph.look('window.oops')).length, await ph.look('window.oops'));
    check('no errors', !ph.errors.length, ph.errors.slice(0, 3));
  } finally { await browser.close(); }
}

/** Taps just inside each corner of a button's reach. `code` has to change (or be true, when `reset` clears it) every time. */
async function fringe(ph, check, act, code, reset = '') {
  const b = await ph.look(`T.button('${act}')`);
  if (!check(`there is a ${act} button`, !!b)) return;
  check(`the ${act} button is big enough for a finger`, b.w >= 43.4 && b.h >= 43.4, b);
  const missed = [];
  for (const [ox, oy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    if (reset) await ph.look(`${reset} return 1`);
    const was = reset ? false : await ph.look(code);
    await ph.hit(act, ox, oy); await ph.look('T.frame()');
    if (await ph.look(code) === was) missed.push([ox, oy]);
  }
  if (reset) await ph.look(`${reset} return 1`);
  check(`the ${act} button works to its edges`, !missed.length, missed);
}

async function tricks(ph, check, left, other) {
  await ph.look('T.calm()');
  for (const [thumb, id, from] of [['the steering thumb', 1, left], ['the other thumb', 2, other]]) {
    for (const [way, dx, dy, want] of FLICKS) {
      if (id === 2 && !ph.down.has(1)) { await ph.press(1, ...left); await ph.move(1, left[0] + 34, left[1]); }
      await ph.look('T.jump()');
      if (id === 2) await ph.move(1, left[0] + (ph.down.get(1)[0] > left[0] + 60 ? 34 : 68), left[1]);
      await sleep(230); // two flicks have to be this far apart
      if (id === 2) await ph.look('T.follow()');
      await ph.flick(id, ...from, dx * 58, dy * 58);
      const got = (await ph.until('T.tricks().length', 200)) ? await ph.look('T.tricks()') : [];
      check(`flicking ${way} with ${thumb}`, got.length === 1 && want.includes(got[0]), got);
      if (id === 2) {
        const seen = await ph.look('T.followed()');
        check(`steering goes on during a flick ${way}`, new Set(seen.map(Math.sign)).size === 1, seen.slice(-3));
      }
    }
  }
  /* a harder flick is a bigger trick */
  if (ph.down.has(1)) await ph.lift(1);
  for (const [way, dx, dy, want] of [['up', 0, -1, 'superB'], ['right', 1, 0, 'rollR'], ['down', 0, 1, 'superF']]) {
    await ph.look('T.jump(300)'); await sleep(230);
    await ph.flick(1, ...ph.spots.free, dx * 116, dy * 116, { steps: 1 });
    await ph.until('T.tricks().length', 200);
    check(`a hard flick ${way}`, (await ph.look('T.tricks()'))[0] === want, await ph.look('T.tricks()'));
  }
  await ph.look('T.jump()'); await sleep(230);
  await ph.press(1, ...left);
  for (let i = 1; i <= 8; i++) { await ph.move(1, left[0] + i * 5, left[1]); await sleep(25); }
  check('steering gently in the air is no trick', !(await ph.look('T.tricks()')).length, await ph.look('T.tricks()'));
  await ph.lift(1);

  /* swipe up and hold: off the ski for as long as the finger is down, also while the other thumb steers */
  for (const [thumb, id] of [['one thumb', 1], ['the other thumb', 2]]) {
    await ph.look('T.calm()');
    if (id === 2) { await ph.press(1, ...left); await ph.move(1, left[0] + 20, left[1]); }
    await ph.look('T.jump(280)');
    await ph.flick(id, ...other, 0, -60, { lift: false });
    check(`swipe up and hold with ${thumb} leaves the ski`,
      await ph.until('r.trick?.held > 0.15', 900), await ph.look('T.tricks()'));
    const type = (await ph.look('T.tricks()'))[0];
    check('with an off-the-ski trick', OFF_SKI.includes(type), type);
    await ph.lift(id); await ph.look('T.frame()');
    check(`and letting go with ${thumb} brings him back`,
      await ph.look('r.air && (!r.trick || r.trick.back)'), await ph.look('r.trick'));
    check('in time to land it', await ph.until('!r.air && g.run.combo === 1 && r.wipeT <= 0', 2500),
      await ph.look('[r.air, g.run.combo, r.wipeT]'));
    if (ph.down.size) await ph.lift(1);
  }
  await ph.look('T.calm(); T.jump(280); return 1');
  await ph.flick(1, ...other, 0, -60, { lift: false });
  await ph.until('r.trick?.held > 0.1', 900);
  check('never letting go still lands, at the last moment', await ph.until('!r.air', 2500) && await ph.look('r.wipeT <= 0'),
    await ph.look('r.wipeT'));
  await ph.lift(1);
}

async function grinding(ph, check, left) {
  const got = await ph.look(`T.calm();
    const rail = g.bay.rails.reduce((a, b) => (a.len > b.len ? a : b)), [p, q] = rail.pts, d = Math.hypot(q.x - p.x, q.y - p.y);
    for (const it of g.bay.rails) it.cd = 0;
    Object.assign(r, { wx: p.x + ((q.x - p.x) / d) * 8, wy: p.y + ((q.y - p.y) / d) * 8, h: Math.atan2(q.x - p.x, p.y - q.y),
      air: true, hgt: 14, vh: -10, spd: 150 });
    return rail.len`);
  if (!check('coming down on a rail grinds it', await ph.until('r.grind', 400), got)) return;
  await ph.flick(1, ...left, 60, 0);
  check('a flick on a rail is a trick, and you stay on it', await ph.until(`r.grind && T.tricks().includes('spinR')`, 200),
    await ph.look('[!!r.grind, T.tricks()]'));
  const score = await ph.look('g.run.score');
  await ph.tap(...left);
  check('a tap hops off the rail and keeps the points',
    await ph.until('!r.grind && r.air && r.vh > 0', 300) && await ph.look('g.run.score') > score + 200,
    await ph.look('[!!r.grind, r.vh, g.run.score]'));
}

async function pausing(ph, check, left, free) {
  await ph.look('T.calm()');
  await ph.press(1, ...left); await ph.move(1, left[0] + 50, left[1]);
  const b = await ph.look(`T.button('pause')`);
  await ph.tap(b.x + 3, b.y + b.h - 3, 2);
  check('the pause button pauses, also at its edge', await ph.until(`g.mode === 'pause'`, 300));
  const at = await ph.look('[g.run.t, r.wx, g.runId]');
  await sleep(120);
  check('a pause stands still', show(await ph.look('[g.run.t, r.wx, g.runId]')) === show(at));
  const sound = await ph.look('f.ui.opts.sound');
  await ph.hit('sound');
  check('sound works in the pause',
    await ph.look('f.ui.opts.sound') === !sound && await ph.look(`g.mode === 'pause' && !g.pause.resume`));
  await ph.hit('sound');
  for (const want of ['0', '1', '2']) {
    await ph.hit('haptics'); await ph.look('T.frame()');
    const now = await ph.look('[String(f.ui.opts.haptics), localStorage.ftw_duo_haptics, g.mode]');
    check(`vibration goes to ${['off', 'light', 'full'][want]} in the pause and is kept`, show(now) === show([want, want, 'pause']), now);
  }
  await ph.hit('hand'); await ph.look('T.frame()');
  check('the left hand is chosen in the pause and kept',
    show(await ph.look('[f.ui.opts.left, localStorage.ftw_duo_hand, g.mode]')) === show([true, 'left', 'pause']));
  await ph.tap(...free);
  check('a tap counts down', await ph.until('g.pause.resume > 0', 200));
  await ph.tap(...free); await sleep(400);
  check('a tap in the countdown pauses again', await ph.look(`g.mode === 'pause' && g.pause.resume === 0`));
  await ph.tap(...free);
  const t0 = Date.now();
  check('and the ride goes on after three beats', await ph.until(`g.mode === 'play'`, 1600) && near(Date.now() - t0, 900, 180),
    Date.now() - t0);
  const offMid = () => ph.look(`const b = f.ui.buttons.find((it) => it.act === 'boost'), a = f.view.deck ?? f.view.clear;
    return b.x + b.w / 2 - a.x - a.w / 2`), lefty = await offMid();
  await ph.look('r.boostCd = r.boostT = 0; return 1'); await ph.hit('boost');
  check('turbo is under the left thumb now, and works there', lefty < 0 && await ph.until('r.boostT > 0', 300), lefty);
  await ph.look(`f.ui.opts.left = false; localStorage.ftw_duo_hand = 'right'; r.boostT = r.boostCd = 0; return T.frame()`);
  check('and back under the right one', await offMid() > 0);
  await ph.move(1, left[0] - 50, left[1]); await ph.look('T.frame()');
  check('a thumb left over from before the pause does not steer', await ph.look('g.in.steer') === 0);
  await ph.lift(1);
  await ph.press(1, ...left); await ph.move(1, left[0] - 50, left[1]); await ph.look('T.frame()');
  check('a new one does', await ph.look('g.in.steer') < -0.5);
  await ph.lift(1);
}

async function oddTouches(ph, check, left, other, free) {
  const works = async (after) => {
    await ph.look('T.calm()');
    await ph.press(1, ...left); await ph.move(1, left[0] + 50, left[1]); await ph.look('T.frame()');
    check(`steering works after ${after}`, await ph.look('g.in.steer') > 0.5, await ph.look('g.in.steer'));
    await ph.lift(1); await ph.look('T.frame()');
    check(`and stops after ${after}`, await ph.look('g.in.steer') === 0);
  };
  await ph.look('T.calm()');
  await ph.press(1, ...left); await sleep(40); await ph.cancel();
  check('a cancelled touch is not a tap', !(await ph.until('r.air', 120)));
  await ph.press(1, ...left); await ph.move(1, left[0] + 50, left[1]); await ph.cancel(); await ph.look('T.frame()');
  check('a cancelled drag lets go', await ph.look('g.in.steer') === 0);
  // the swipe that leaves the app comes up from the bottom edge
  await ph.look('T.jump()'); await sleep(230);
  await ph.flick(1, ...left, 0, -50, { lift: false }); await ph.cancel(); await sleep(60);
  check('a cancelled flick is no trick', !(await ph.look('T.tricks()')).length, await ph.look('T.tricks()'));
  await works('cancelled touches');

  await ph.press(1, ...left);
  for (const x of [left[0] - 60, 10, -40]) await ph.move(1, x, left[1]);
  await ph.look('T.frame()');
  check('a finger that slides off the screen goes on steering', await ph.look('g.in.steer') < -0.8, await ph.look('g.in.steer'));
  await ph.lift(1);
  await works('a slide off the screen');

  await ph.look('T.calm()');
  const spread = [0, 1, 2, 3, 4].map((i) => [free[0] - 80 + i * 40, free[1] + (i % 2) * 30]);
  spread.forEach((at, i) => ph.down.set(i + 1, at));
  await ph.send('touchStart', ph.points());
  spread.forEach(([x, y], i) => ph.down.set(i + 1, [x + 30, y + 20]));
  await ph.send('touchMove', ph.points());
  for (const i of [3, 1, 5, 2, 4]) await ph.lift(i);
  await works('five fingers at once');

  // the second finger has wandered: when it is left alone it must not throw the bars over
  await ph.look('T.calm()');
  await ph.press(1, ...left); await ph.press(2, ...other); await ph.move(2, other[0] - 55, other[1]);
  await ph.look('T.follow()'); await ph.lift(1); await sleep(50);
  const jerk = Math.max(...(await ph.look('T.followed()')).map(Math.abs));
  check('lifting the first thumb does not jerk the bars', jerk < 0.1, jerk);
  await ph.move(2, other[0] - 5, other[1]); await ph.look('T.frame()');
  check('and the other one takes over', await ph.look('g.in.steer') > 0.5, await ph.look('g.in.steer'));
  await ph.lift(2);

  // iOS can swallow the end of a touch when a call comes in
  await ph.look(`const lost = { pointerId: 77, pointerType: 'touch', clientX: 90, clientY: 300 };
    f.painter.canvas.dispatchEvent(new PointerEvent('pointerdown', lost)); return 1`);
  await works('a touch that never ended');

  await ph.look('T.calm()');
  await ph.tap(...free); await sleep(60); await ph.tap(...free); await sleep(120);
  check('a double tap does not zoom', await ph.look('visualViewport.scale === 1 && scrollX === 0 && scrollY === 0'));
  await ph.look('T.land()');
  await ph.tap(...free, 1, 750);
  check('a long press selects nothing', await ph.look('getSelection().toString() === "" && !r.air'));
}

async function ending(ph, check, free) {
  await ph.look('g.run.score = 4321.01; g.run.t = 65.1; r.dist = 9000; return 1');
  await ph.press(1, ...ph.spots.left);
  await ph.look('T.die()');
  check('dying shows the results', await ph.mode() === 'over');
  check('and saves the records', show(await ph.look('[localStorage.ftw_hi, localStorage.ftw_time]')) === show(['4321', '65']),
    await ph.look('[localStorage.ftw_hi, localStorage.ftw_time]'));
  await ph.lift(1);
  // how long the song has been on is not a setting
  const chosen = `[g.runId, JSON.stringify({ ...f.ui.opts, radio: [f.ui.opts.radio.open, f.ui.opts.radio.at] })]`, before = await ph.look(chosen);
  // a thumb that was still hammering away must not start, or switch, anything
  for (const act of ['start', 'guide', 'sound', 'radio', 'table']) if (await ph.look(`!!T.button('${act}')`)) await ph.hit(act);
  await ph.tap(...free); await sleep(100);
  check('a tap that was meant for the ride does nothing',
    show(await ph.look(chosen)) === show(before), await ph.look(chosen));
  await ph.until('g.over.t > 0.85');
  await ph.tap(...free);
  check('a tap rides again', await ph.until(`g.mode === 'play' && g.runId === ${before[0] + 1}`, 1500));
  check('against the new best', await ph.look('g.run.hi') === 4321, await ph.look('g.run.hi'));

  await sleep(400); // the water has to clear first
  await ph.hit('pause'); await ph.look('T.frame()');
  await ph.look('g.run.score = 9876.5; return 1');
  await ph.hit('quit');
  check('quitting goes back to the title', await ph.until(`g.mode === 'title'`, 1500));
  check('with the score kept', await ph.look('localStorage.ftw_hi') === '9876' && await ph.look('g.run.hi') === 9876,
    await ph.look('localStorage.ftw_hi'));
  const id = await ph.look('g.runId');
  await ph.tap(...free); await sleep(450);
  check('a tap while the title is still coming up waits its turn',
    await ph.look('g.runId') === id && await ph.mode() === 'title');
  await ph.tap(...free);
  check('and the next one rides', await ph.until(`g.mode === 'play'`, 1500));
  const said = await ph.look('window.modes.join()');
  check('the app heard of every change', /^title,play,pause,play(,\w+)*,over,play,pause,title,play$/.test(said), said);
}

/* ---------- folding and turning ---------- */

async function folding(html) {
  const check = checker('fold'), browser = await playwright.chromium.launch({ args: GL_ARGS });
  const { duoClosed, duoClosedSide, duoWide, duoTall, duoBook, duoLaptop, duoTent, duoSplit } = DEVICES;
  const clean = async (ph, what) => { const bad = await ph.look('T.picture(false)');
    check(`${what}: the picture fits`, !bad.length, bad); };
  /** From here on every resize is looked at the moment the game has dealt with it. */
  const watchful = (ph) => ph.look(`
    addEventListener('resize', () => { for (const b of T.picture()) window.oops.push('right after a resize ' + b); }); return 1`);
  /** The picture matters here, not its sharpness, and drawing in software is slow. */
  const small = (d) => ({ ...d, dpr: 1 });
  try {
    const ph = await Phone.open(browser, small(duoClosed), { html });
    await watchful(ph);
    await ph.ride();

    /* every way of opening, closing and turning it, in the middle of a ride */
    const tour = [['opened', duoWide], ['half folded like a book', duoBook], ['opened flat', duoWide],
      ['turned upright', duoTall], ['half folded like a laptop', duoLaptop],
      ['closed', duoClosed], ['turned on its side', duoClosedSide], ['opened upright', duoTall],
        ['shared with another app', duoSplit], ['closed again', duoClosed]];
    let first = 'size';
    for (const [what, d] of tour) {
      const before = await ph.look('[g.runId, Math.floor(g.run.score), g.mode]');
      await ph.pose(small(d), first);
      first = first === 'size' ? 'state' : 'size';
      const after = await ph.look('[g.runId, Math.floor(g.run.score), g.mode]');
      check(`${what}: the ride waits and is kept`,
        after[2] === 'pause' && before[2] === 'play' && after[0] === before[0] && after[1] - before[1] < 30, [before, after]);
      await clean(ph, what);
      const side = await ph.look('f.view.deckSide'), want = d.fold?.active ? (d.fold.axis === 'v' ? 'right' : 'below') : null;
      check(`${what}: laid out for this pose`, side === want, side);
      if (side) await ph.hit('resume'); else await ph.tap(...ph.spots.free);
      check(`${what}: a tap goes on`, await ph.until(`g.mode === 'play'`, 2500), await ph.look('[g.mode, g.pause.resume]'));
      await ph.look('T.calm()');
      const { left } = ph.spots;
      await ph.press(1, ...left); await ph.move(1, left[0] + 50, left[1]);
      check(`${what}: the thumb steers`, await ph.until('g.in.steer > 0.3', 500));
      await ph.lift(1);
    }

    /* a thumb on the glass while it folds */
    const { left } = ph.spots;
    await ph.press(1, ...left); await ph.move(1, left[0] + 50, left[1]);
    await ph.pose(small(duoWide));
    await ph.tap(...ph.spots.free, 2);
    await ph.until(`g.mode === 'play'`, 2500);
    await ph.move(1, left[0] - 50, left[1]); await ph.look('T.frame()');
    check('the thumb that was down during the fold does not steer afterwards', await ph.look('g.in.steer') === 0,
      await ph.look('g.in.steer'));
    await ph.lift(1);

    /* opening and closing it over and over, without waiting for anything */
    const id = await ph.look('g.runId'),
      poses = [duoBook, duoWide, duoClosed, duoWide, duoBook, duoLaptop, duoTall, duoClosed, duoTent, duoClosedSide, duoWide,
      duoBook];
    for (const [i, d] of [...poses, ...poses].entries()) {
      const size = ph.page.setViewportSize({ width: d.w, height: d.h });
      if (i % 2) await size;
      await ph.page.evaluate((s) => T.tell(s), stateOf(d));
      await size;
    }
    ph.d = small(duoBook);
    await ph.look('T.frame()');
    await clean(ph, 'folded over and over');
    check('folded over and over: still the same ride, waiting',
      await ph.look(`g.mode === 'pause' && g.runId === ${id} && f.view.deckSide === 'right'`),
      await ph.look('[g.mode, g.runId, f.view.deckSide]'));

    /* folding in the countdown */
    await ph.hit('resume'); await ph.until('g.pause.resume > 0', 800);
    await ph.pose(small(duoWide), 'state');
    await sleep(1100);
    check('folding stops the countdown', await ph.mode() === 'pause', await ph.mode());

    /* the hinge reports its angle many times a second: nothing to draw again for that */
    const count = await ph.look(`let n = 0; const { painter } = f, was = painter.resize;
      painter.resize = function (...a) { n++; return was.apply(this, a); };
      for (let i = 0; i < 30; i++) T.tell({ ...window.__ftwDeviceState, angle: 180 - i });
      painter.resize = was; return n`);
    check('an angle alone changes nothing', count === 0, count);
    /* half folding keeps the size: the new picture has to be there before the browser shows it */
    const at = await ph.look(`const s = window.__ftwDeviceState; T.tell({ ...s, fold: { ...s.fold, active: true } });
      return [f.view.deckSide, !!T.button('resume'), T.picture()]`);
    check('half folding shows the deck and its buttons at once', at[0] === 'right' && at[1] && !at[2].length, at);

    /* the app talks about a size that the page does not have yet, or no longer */
    for (const [now, said] of [[duoClosed, duoBook], [duoLaptop, duoWide], [duoWide, duoLaptop], [duoClosedSide, duoBook]]) {
      await ph.pose(small(now));
      const bad = await ph.look(`T.tell(${JSON.stringify(stateOf(said))}); await T.frame(); return T.picture(false)`);
      check(`a ${said.w}x${said.h} fold on a ${now.w}x${now.h} page does no harm`, !bad.length, bad);
    }

    /* the results and the title */
    await ph.pose(small(duoWide));
    await ph.look(`g.mode = 'play'; await T.die(); return 1`);
    for (const d of [duoBook, duoClosed, duoLaptop]) { await ph.pose(small(d));
      check('folding the results keeps them', await ph.mode() === 'over'); await clean(ph, 'the results'); }
    await ph.until('g.over.t > 0.9', 3000); await ph.look('T.frame()');
    await ph.hit('start');
    await ph.until(`g.mode === 'play'`, 2500); await sleep(400);
    check('and a tap rides again', await ph.mode() === 'play', await ph.mode());
    await ph.hit('pause'); await ph.look('T.frame()'); await ph.hit('quit'); await ph.until(`g.mode === 'title'`, 2500);
    await sleep(500);
    for (const d of [duoWide, duoBook, duoClosed]) { await ph.pose(small(d));
      check('folding the title keeps it', await ph.mode() === 'title'); await clean(ph, 'the title'); }
    check('the camera is already where the title wants it',
      await ph.look('const a = f.scene.view.py; await T.frame(); await T.frame(); return Math.abs(a - f.scene.view.py)') <= 1);

    /* folding, or a call, while the water rolls over the title: the ride waits for its rider */
    for (const [what, wait, act] of [
      ['folding early in the change', 60, () => ph.pose(small(duoWide))],
        ['folding late in the change', 420, () => ph.pose(small(duoClosed))],
      ['leaving during the change', 60, () => ph.look('window.__ftwPause(); return 1')],
    ]) {
      await ph.until(`g.mode === 'title'`, 1500); await sleep(500);
      await ph.tap(...ph.spots.free); await sleep(wait); await act(); await sleep(900);
      check(`${what}: the ride is there and waits`, await ph.mode() === 'pause', await ph.look('[g.mode, g.run.t]'));
      if (await ph.mode() !== 'pause') await ph.look('f.sim.game.pauseGame(g); await T.frame(); return 1');
      await ph.hit('quit');
    }
    await ph.until(`g.mode === 'title'`, 1500);
    check('nothing went wrong right after a resize', !(await ph.look('window.oops')).length,
      [...new Set(await ph.look('window.oops'))].slice(0, 4));
    check('no errors', !ph.errors.length, ph.errors.slice(0, 3));
    await ph.close();

    /* WebKit does not always say that the size or the safe area has changed: bugs 267545 and 191872 */
    const deaf = await Phone.open(browser, small(DEVICES.pro15), {
      html, state: null, before: () => { for (const t of [window, visualViewport]) t.addEventListener('resize',
        (e) => e.stopImmediatePropagation()); },
    });
    await deaf.page.setViewportSize({ width: 852, height: 393 });
    check('a new size is noticed without an event',
      await deaf.until('f.view.w === Math.ceil((innerWidth * devicePixelRatio) / f.view.scale) && innerWidth === 852', 800),
      await deaf.look('[f.view.w, innerWidth]'));
    await deaf.look(`document.documentElement.style.setProperty('--sal', '59px'); return 1`);
    check('a late safe area is noticed', await deaf.until('Math.abs(f.view.clear.x / f.view.perPt - 59) < 1.5', 1200),
      await deaf.look('f.view.clear.x'));

    /* iOS drops the graphics of apps in the background */
    await deaf.look(`const x = f.painter.gl.getExtension('WEBGL_lose_context'); x.loseContext(); await T.frame();
      x.restoreContext(); return 1`);
    await sleep(200);
    const lost = await deaf.look('f.render(); return T.picture()');
    check('the picture comes back after iOS took the graphics away', !lost.length, lost);
    check('no errors without the app', !deaf.errors.length, deaf.errors.slice(0, 3));
    await deaf.close();
  } finally { await browser.close(); }
}

/* ---------- keeping: records, settings, sound, leaving and coming back ---------- */

async function keeping(html) {
  const check = checker('keep'), browser = await playwright.chromium.launch({ args: GL_ARGS }), d = DEVICES.pro15;
  const open = async (before, more = {}) => { const ph = await Phone.open(browser, d, { html, before, ...more });
    await ph.look('T.blind()'); return ph; };
  const settings = (ph) => ph.look(`[g.run.hi, g.run.bestT, f.ui.opts.sound, f.ui.opts.guide, f.ui.opts.table,
    f.ui.opts.left, f.ui.opts.haptics]`);
  const die = async (ph, score, t) => { await ph.look(`g.run.score = ${score}; g.run.t = ${t}; await T.die(); return 1`); };
  try {
    /* what the classic left behind */
    let ph = await open(() => {
      if (!localStorage.ftw_hi) Object.entries({ ftw_hi: '12345', ftw_time: '99', ftw_mute: '1', ftw_guide: '1',
        ftw_table: '1', ftw_duo_hand: 'left', ftw_duo_haptics: '1' }).forEach(([k, v]) => localStorage.setItem(k, v));
    });
    check('the classic game\'s records and settings are still there',
      show(await settings(ph)) === show([12345, 99, false, true, true, true, 1]), await settings(ph));
    await ph.ride();
    await die(ph, 500, 20);
    check('a poorer run changes nothing',
      show(await ph.look('[localStorage.ftw_hi, localStorage.ftw_time]')) === show(['12345', '99']));
    await ph.until('g.over.t > 0.9'); await ph.ride();
    await ph.look('g.run.score = 20000.9; g.run.t = 101.2; return 1');

    /* leaving in the middle of it: another app, a call, a locked phone */
    await ph.look('T.leave(true)'); await sleep(200);
    check('leaving pauses and saves',
      await ph.mode() === 'pause' && await ph.look('localStorage.ftw_hi >= 20000 && localStorage.ftw_time >= 101'),
      await ph.look('[g.mode, localStorage.ftw_hi, localStorage.ftw_time]'));
    await ph.look('T.leave(false)'); await sleep(1200);
    check('coming back waits for a tap', await ph.look(`g.mode === 'pause' && g.pause.resume === 0`));
    await ph.tap(...ph.spots.free);
    check('and then goes on', await ph.until(`g.mode === 'play'`, 1500) && await ph.look('g.run.t < 102.5 && g.runId === 3'),
      await ph.look('[g.run.t, g.runId]'));
    await ph.hit('pause'); await ph.tap(...ph.spots.free); await ph.until('g.pause.resume > 0', 300);
    await ph.look('window.__ftwPause(); return 1'); await sleep(1100);
    check('a call in the countdown stops it', await ph.mode() === 'pause');
    // from the app switcher the app can be thrown away without ever being told that it was hidden
    await ph.look('g.run.score = 25000; window.__ftwPause(); return 1');
    check('and saves, in case it is the last thing we hear', await ph.look('localStorage.ftw_hi') === '25000',
      await ph.look('localStorage.ftw_hi'));
    await ph.look(`g.run.score = 30000; dispatchEvent(new PageTransitionEvent('pagehide')); return 1`);
    check('closing the page saves too', await ph.look('localStorage.ftw_hi') === '30000', await ph.look('localStorage.ftw_hi'));
    await ph.page.reload(); await ph.ready();
    check('everything is there after a reload',
      show(await settings(ph)) === show([30000, Number(await ph.look('localStorage.ftw_time')), false, true, true, true, 1]),
      await settings(ph));
    check('no errors', !ph.errors.length, ph.errors.slice(0, 3));
    await ph.close();

    /* nonsense in the storage */
    for (const [hi, time, seen] of [['banana', 'NaN', [0, 0]], ['-50', '-1', [0, 0]], ['1e999', '', [0, 0]],
      ['{"a":1}', 'null', [0, 0]], ['1234.9', ' 42 ', [1234, 42]]]) {
      ph = await open(`localStorage.setItem('ftw_hi', ${JSON.stringify(hi)});
        localStorage.setItem('ftw_time', ${JSON.stringify(time)});
        for (const k of ['mute', 'guide', 'table', 'duo_hand', 'duo_haptics']) localStorage.setItem('ftw_' + k, 'maybe');`);
      const got = await settings(ph);
      check(`${show(hi)} as the best score is read as ${seen[0]}`, show(got) === show([...seen, true, false, false, false, 2]), got);
      await ph.ride(); await die(ph, 2000, 50);
      check('and can be beaten', await ph.look('localStorage.ftw_hi') === '2000' && await ph.look('g.run.newHi'),
        await ph.look('localStorage.ftw_hi'));
      check('without errors', !ph.errors.length, ph.errors.slice(0, 3));
      await ph.close();
    }

    /* no storage at all, and a full one */
    for (const [what, before] of [
      ['blocked', () => Object.defineProperty(window, 'localStorage',
        { get() { throw new DOMException('denied', 'SecurityError'); } })],
      ['missing', () => Object.defineProperty(window, 'localStorage', { value: null })],
      ['full', () => { localStorage.setItem('ftw_hi', '10'); localStorage.setItem('ftw_guide', '0');
        Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; }],
    ]) {
      ph = await open(before);
      await ph.hit('guide');
      await ph.ride(); await die(ph, 2000, 50); await ph.until('g.over.t > 0.9'); await ph.ride();
      check(`with ${what} storage the best score lasts for the visit`,
        await ph.look('g.run.hi === 2000 && f.ui.opts.guide && g.runId === 3'), await settings(ph));
      check(`no errors with ${what} storage`, !ph.errors.length, ph.errors.slice(0, 3));
      await ph.close();
    }

    await soundCheck(open, check);

    /* the address */
    ph = await open(undefined, { query: '&autoplay=1' });
    check('?autoplay rides at once', await ph.mode() === 'play' && await ph.look('window.modes.join()') === 'play',
      await ph.look('window.modes'));
    await ph.close();
    ph = await open(undefined, { query: '&still=1' });
    const t = await ph.look('g.t'); await sleep(200);
    check('?still stands still', await ph.look('g.t') === t && await ph.look('T.f.ui.buttons.length') > 0);
    await ph.close();
    ph = await open(undefined, { query: 'x&autoplay' }); // seed=7x
    check('a nonsense seed still rides', await ph.mode() === 'play' && !ph.errors.length, ph.errors);
    await ph.close();

    /* less movement, for those who asked their phone for it */
    ph = await open(undefined, { context: { reducedMotion: 'reduce' } });
    check('reduced motion is respected', await ph.look('f.scene.calm'));
    await ph.page.emulateMedia({ reducedMotion: 'no-preference' });
    check('and followed when it is switched off', await ph.until('!f.scene.calm', 500));
    await ph.page.emulateMedia({ reducedMotion: 'reduce' });
    check('and on', await ph.until('f.scene.calm', 500));
    await ph.close();
  } finally { await browser.close(); }
}

/** iOS starts sound only from the end of a touch, a click or a key, never from a finger going down (WebKit bug 149367). */
async function soundCheck(open, check) {
  const strict = () => {
    const Real = window.AudioContext, { resume } = Real.prototype,
      allowed = ['touchend', 'pointerup', 'click', 'mousedown', 'keydown'];
    window.rigs = []; let blessed = false;
    window.AudioContext = class extends Real {
      constructor() { super(); window.rigs.push(this); if (!blessed) super.suspend(); }
      get state() { return blessed ? super.state : 'suspended'; }
      resume() {
        if (allowed.includes(window.event?.type)) blessed = true;
        return blessed ? resume.call(this) : new Promise(() => {});
      }
    };
  };
  const ph = await open(strict);
  // the app may play from the start. Where it may not after all, the title goes on without
  check('a phone that wants a touch first gets a silent title', await ph.look(`window.rigs.length === 1
    && window.rigs[0].state === 'suspended' && g.mode === 'title' && !f.ui.opts.asleep`), await ph.look('[window.rigs.length, g.mode]'));
  check('which does not wait for it', await ph.until('g.show.t > 0.2 || g.show.round > 0'));
  await ph.tap(...ph.spots.free);
  check('the first touch starts the sound, by iOS\'s rules',
    await ph.until(`window.rigs[0]?.state === 'running' && window.rigs[0].currentTime > 0.05`, 1200),
    await ph.look('window.rigs.map((c) => c.state)'));
  await ph.until(`g.mode === 'play'`);
  await ph.look('window.__ftwPause(); return 1');
  check('one sound engine is enough', await ph.look('window.rigs.length') === 1, await ph.look('window.rigs.length'));
  await ph.look('T.leave(true)');
  check('leaving turns the sound off', await ph.until(`window.rigs[0].state === 'suspended'`, 800),
    await ph.look('window.rigs[0].state'));
  await ph.look('T.leave(false)');
  check('coming back turns it on', await ph.until(`window.rigs[0].state === 'running'`, 800),
    await ph.look('window.rigs[0].state'));
  check('no errors with sound', !ph.errors.length, ph.errors.slice(0, 3));
  await ph.close();

  /* in a browser the first tap can only wake the sound, so it starts the title again, and the second one rides */
  const web = await open(`(${strict})(); delete window.webkit;`);
  check('a browser stays silent until it is touched', await web.look('!window.rigs.length && f.ui.opts.asleep'));
  await sleep(900);
  await web.tap(...web.spots.free);
  check('the first tap brings the sound', await web.until(`window.rigs[0]?.state === 'running'`, 1200));
  check('and the title from the top', await web.look(`g.mode === 'title' && !f.ui.opts.asleep && g.show.t < 0.8 && g.show.round === 0`),
    await web.look('[g.mode, f.ui.opts.asleep, g.show.t]'));
  await sleep(400);
  await web.tap(...web.spots.free);
  check('the second tap rides', await web.until(`g.mode === 'play'`, 1500), await web.mode());
  await web.until('g.run.t > 0.35');
  /* the radio in a pause, kept for the next visit */
  await web.hit('pause'); await web.look('T.frame()'); await web.hit('radio'); await web.look('T.frame()');
  await web.hit('tune 3'); await web.look('T.frame()'); await web.hit('radio'); await web.look('T.frame()');
  check('the radio in a pause goes back to the pause', await web.look(`g.mode === 'pause' && !f.ui.opts.radio.open && !!T.button('quit')`));
  await web.page.reload(); await web.ready(); await web.look('T.frame()');
  check('the station is still on after a reload', await web.look('f.ui.opts.radio.at') === 3, await web.look('f.ui.opts.radio.at'));
  check('no errors in a browser', !web.errors.length, web.errors.slice(0, 3));
  await web.close();
}

/* ---------- offline: the real build with its service worker ---------- */

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json' };
/** A web server that can publish a new version, lose its connection, or not know what it wants. */
async function site(html) {
  const version = (n) => {
    const page = html.replace('<title>', `<meta name="build" content="${n}"><title>`), id = buildId(page);
    return { '/index.html': page,
      '/sw.js': readFileSync(join(root, 'sw.js'), 'utf8').replace(/const CACHE = '[^']*'/, `const CACHE = 'ftw-${id}'`) };
  };
  const s = { now: version(1), up: true, flip: null, asked: 0, publish(n) { s.now = version(n); }, version };
  const server = createServer((req, res) => {
    if (!s.up) { req.socket.destroy(); return; }
    let path = new URL(req.url, 'http://x').pathname;
    if (path === '/') path = '/index.html';
    if (path === '/sw.js' && s.flip) s.now = s.flip[s.asked++ % s.flip.length];
    let body = s.now[path];
    if (body === undefined) try { body = readFileSync(join(root, path.replaceAll('..', ''))); } catch { res.writeHead(404).end();
      return; }
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
      'cache-control': 'max-age=600' }).end(body);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  s.url = `http://localhost:${server.address().port}/`;
  s.close = () => { server.closeAllConnections(); return new Promise((ok) => server.close(ok)); };
  return s;
}

async function offline() {
  const check = checker('offline'), web = await site(await bundle()),
    browser = await playwright.chromium.launch({ args: GL_ARGS });
  try {
    const d = { ...DEVICES.pro15, dpr: 1 };
    const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: 1, hasTouch: true,
      isMobile: true });
    const page = await ctx.newPage(), ph = new Phone(page, await ctx.newCDPSession(page), d);
    page.on('pageerror', (e) => ph.errors.push(String(e)));
    await page.addInitScript(pretendToBeTheApp, stateOf(d));
    await page.addInitScript(() => { sessionStorage.opened = Number(sessionStorage.opened ?? 0) + 1; });
    const now = () => page.evaluate(() => ({ opened: Number(sessionStorage.opened),
      build: document.querySelector('meta[name=build]')?.content, mode: window.modes.at(-1), ready: !!window.__ftwReady }));
    /** The page may be in the middle of reloading itself: ask again. */
    const until = async (ok, ms = 5000) => {
      const end = Date.now() + ms;
      let saw;
      do { try { saw = await now(); if (ok(saw)) return saw; } catch { /* between two pages */ } await sleep(40);
        } while (Date.now() < end);
      check('waited for the page', false, saw);
      return saw;
    };

    await page.goto(web.url);
    await until((s) => s.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 8000 });
    await sleep(500);
    check('the first visit does not reload itself', (await now()).opened === 1, await now());

    web.up = false;
    await page.reload();
    const off = await until((s) => s.ready);
    check('it opens without a connection', off.build === '1', off);
    await ph.tap(...ph.spots.free);
    check('and plays', (await until((s) => s.mode === 'play')).mode === 'play');

    /* a new version comes out during a ride */
    web.up = true; web.publish(2);
    const before = await now();
    await page.evaluate(async () => {
      const changed = new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
      await (await navigator.serviceWorker.getRegistration()).update();
      await changed;
    });
    await sleep(700);
    let s = await now();
    check('a new version does not touch the ride', s.opened === before.opened && s.mode === 'play' && s.build === '1', s);
    await page.evaluate(() => window.__ftwPause());
    await until((it) => it.mode === 'pause'); await sleep(600);
    check('nor the pause', (await now()).opened === before.opened);
    // the shipped build has no hooks: this is where the button is, from the picture
    await quitByHand(ph);
    s = await until((it) => it.build === '2' && it.ready);
    check('it is there as soon as the title is', s.build === '2' && s.opened === before.opened + 1, s);
    await sleep(900);
    check('and only once', (await now()).opened === before.opened + 1, await now());

    /* the other order: opened again after a new version came out */
    web.publish(3);
    await page.goto(web.url);
    s = await until((it) => it.build === '3' && it.ready);
    await sleep(900);
    check('the next visit gets the new version by itself', (await now()).build === '3', s);

    /* right after a release the host can hand out the new sw.js with the old page: that must not be kept as the new one */
    web.now = { ...web.version(3), '/sw.js': web.version(4)['/sw.js'] };
    await page.goto(web.url); await sleep(1500);
    s = await until((it) => it.ready);
    check('a new sw.js with the old page changes nothing yet', s.build === '3', s);
    web.publish(4);
    await page.goto(web.url);
    s = await until((it) => it.build === '4' && it.ready);
    check('and the whole new version still arrives', s.build === '4', s);
    await sleep(900);

    /* right after a release a big host can go back and forth between two versions for some minutes */
    const from = (await now()).opened;
    web.flip = [web.version(5), web.version(6)];
    await page.goto(web.url); await sleep(4500);
    s = await until((it) => it.ready);
    check('while there was something new to be had', web.asked > 1, web.asked);
    check('a host that cannot make up its mind does not reload it for ever', s.opened - from <= 3, s.opened - from);
    web.flip = null;

    web.up = false;
    await page.reload();
    check('and it still opens without a connection', (await until((it) => it.ready)).ready);
    await page.goto(web.url + '?autoplay=1');
    check('also at another address of the same page', (await until((it) => it.mode === 'play')).mode === 'play');
    check('no errors', !ph.errors.length, ph.errors.slice(0, 3));
  } finally { await browser.close(); await web.close(); }
}
/** Shut in somebody else's page the game may not save, play offline or ask why. It has to work anyway. */
async function embedded() {
  const check = checker('embedded'), web = await site(await bundle()),
    browser = await playwright.chromium.launch({ args: GL_ARGS });
  try {
    const { w, h } = DEVICES.pro15, page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/host', (r) => r.fulfill({ contentType: 'text/html',
      body: '<body style="margin:0"><iframe sandbox="allow-scripts" src="/" style="border:0;width:100vw;height:100vh"></iframe>' }));
    await page.goto(web.url + 'host');
    const game = page.frames().find((f) => f.parentFrame());
    const ready = await game.waitForFunction(() => window.__ftwReady, null, { timeout: 8000 }).then(() => true, () => false);
    check('it starts inside a page that allows it nothing', ready && !errors.length, errors.slice(0, 3));
    await page.touchscreen.tap(w / 2, h * 0.45); await sleep(1500);
    check('and takes a touch without a complaint', !errors.length, errors.slice(0, 3));
  } finally { await browser.close(); await web.close(); }
}
/** QUIT RUN is at the left, a little under the middle. Tries the places where the layout can put it, from the bottom up. */
async function quitByHand(ph) {
  const { w, h } = ph.d;
  for (let y = 0.74; y > 0.5; y -= 0.02) {
    await ph.tap(w * 0.25, h * y); await sleep(60);
    const at = await ph.page.evaluate(() => window.modes.at(-1)).catch(() => 'title');
    if (at === 'title') return;
    await ph.page.evaluate(() => window.__ftwPause()).catch(() => {});
    await sleep(500);
    if (await ph.page.evaluate(() => window.modes.at(-1)).catch(() => 'title') === 'title') return;
  }
}

/* ---------- all together ---------- */

const started = Date.now(), html = await bundle({ dev: true });
const suites = {
  ...Object.fromEntries(HANDS.map((name) => [name, () => hands(name, html)])),
  fold: () => folding(html), keep: () => keeping(html), offline, embedded,
};
const names = opt.only ? opt.only.split(',') : Object.keys(suites);
for (const n of names) {
  if (!suites[n]) { console.error(`no test called ${n}: ${Object.keys(suites).join(', ')}`); process.exit(2); }
}
await Promise.all(names.map(async (n) => {
  const t = Date.now();
  try { await suites[n](); } catch (e) {
    wrong.push(`${n}: stopped: ${String(e.stack ?? e).split('\n').slice(0, 4).join('\n    ')}`);
  }
  if (opt.verbose) console.log(`${n} took ${((Date.now() - t) / 1000).toFixed(1)} s`);
}));
for (const line of wrong) console.error('WRONG  ' + line);
console.log(`${right} right, ${wrong.length} wrong, ${((Date.now() - started) / 1000).toFixed(0)} s`);
process.exitCode = wrong.length ? 1 : 0;
