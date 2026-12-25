import { STATIONS } from '../src/audio/radio';
import type { Tuned } from '../src/ui/radio';
import { describe, expect, it } from 'vitest';
import { cutLogo } from '../src/art';
import { TAU } from '../src/core/math';
import { MAX_LEVEL, level } from '../src/core/levels';
import { buildPal } from '../src/core/palette';
import { glyph } from '../src/gfx/font';
import type { Painter } from '../src/gfx/painter';
import type { Px } from '../src/gfx/px';
import { createGame, pauseGame, startRun } from '../src/sim/game';
import { startPursuit } from '../src/sim/law';
import type { Banner, Game } from '../src/sim/types';
import { HOW_TO } from '../src/ui/hints';
import { smallPrint } from '../src/ui/kit';
import { layout, type Fold, type Layout, type Rect } from '../src/ui/layout';
import { SUN_UP, stage } from '../src/ui/stage';
import { fit, textW, wrap } from '../src/ui/text';
import { Ui, type Action } from '../src/ui/ui';
import { DEVICES } from '../tools/devices.mjs';

/* Every screen, and the iPhone Duo once more with its table option on. */
const screens: [string, Layout][] = Object.entries(DEVICES).map(([name, d]) => [name, screen(d, false)]);
for (const name of ['duoWide', 'duoTall']) screens.push([name + ' on a table', screen(DEVICES[name]!, true)]);
/* Phones that are lower or narrower than those: in a browser, with everything zoomed, an old one, and one with big letters. */
const none = { t: 0, r: 0, b: 0, l: 0 };
screens.push(
  ['pro15 sideways in Safari', screen({ w: 852, h: 340, dpr: 3, safe: { t: 0, r: 59, b: 21, l: 59 } }, false)],
  ['zoomed', screen({ w: 320, h: 693, dpr: 3, safe: { t: 47, r: 0, b: 34, l: 0 } }, false)],
  ['zoomed sideways', screen({ w: 693, h: 320, dpr: 3, safe: { t: 0, r: 47, b: 21, l: 47 } }, false)],
  ['iPhone SE', screen({ w: 375, h: 667, dpr: 2, safe: { ...none, t: 20 } }, false)],
  ['iPhone SE sideways', screen({ w: 667, h: 375, dpr: 2, safe: none }, false)],
  ['Pixel', screen({ w: 412, h: 915, dpr: 2.625, safe: none }, false)],
);
function screen(d: (typeof DEVICES)[string], table: boolean): Layout {
  return layout({ w: d.w, h: d.h, dpr: d.dpr, safe: d.safe, fold: (d.fold ?? null) as Fold | null, table });
}

const NO_TINT = { col: null, amt: 0 }, PAL = buildPal(0, NO_TINT, NO_TINT, 1);

interface Letter extends Rect { ch: string }
const LETTERS = new Map<Px, string>();
for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?.,:-+/=\'%') {
  for (let sc = 1; sc <= 12; sc++) LETTERS.set(glyph(ch, sc).face, ch);
}
interface Seen { letters: Letter[]; crooked: string[]; covered: Set<string> }
/** Writes down where every letter goes, which are painted over later, and what is not on whole pixels. */
function recorder(): Seen & { p: Painter } {
  const letters: Letter[] = [], crooked: string[] = [], covered = new Set<string>(), skip = (): void => {};
  const check = (x: number, y: number, w: number, h: number): void => {
    if (![x, y, w, h].every(Number.isInteger)) crooked.push([x, y, w, h].join());
    for (const a of letters) if (meet(a, { x, y, w, h })) covered.add(`${a.ch} at ${say(a)}`);
  };
  let window: Rect | null = null;
  const p = {
    alpha: 1, push: skip, pop: skip, translate: skip, rotate: skip, scale: skip,
    clip: (x: number, y: number, w: number, h: number) => { window = { x, y, w, h }; }, unclip: () => { window = null; },
    rect: check, img: (_: Px, x: number, y: number, w: number, h: number) => check(x, y, w, h), lit: skip, part: skip, line: skip,
    sil: (px: Px, x: number, y: number) => {
      const ch = LETTERS.get(px);
      // a letter's picture has room for its outline all round
      if (!ch) return;
      const at = { ch, x: x + 1, y: y + 1, w: px.w - 2, h: px.h - 2 };
      if (!window || inside(at, window)) letters.push(at);
    },
  };
  return { p: p as unknown as Painter, letters, crooked, covered };
}

const inside = (r: Rect, a: Rect): boolean => r.x >= a.x && r.y >= a.y && r.x + r.w <= a.x + a.w && r.y + r.h <= a.y + a.h;
const meet = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** Letters that are cut off, and letters that are on top of others. */
function faults(letters: readonly Letter[], rooms: readonly Rect[]): string[] {
  const bad = letters.filter((a) => !rooms.some((r) => inside(a, r)) || letters.some((b) => a !== b && meet(a, b)));
  return bad.map((a) => `${a.ch} at ${say(a)}`);
}
const words = (letters: readonly Letter[]): string => letters.map((a) => a.ch).join('');
const say = (r: Rect): string => `${r.x},${r.y} ${r.w}x${r.h}`;

type Scene = 'title' | 'play' | 'busy' | 'pause' | 'over';
const SCENES: Scene[] = ['title', 'play', 'busy', 'pause', 'over'];
const says = (t: string, sub: string): Banner => ({ t, sub, col: '#ffe600', life: 1, max: 2, urgent: false });
function make(scene: Scene): Game {
  if (scene === 'title') { const g = createGame({ seed: 7, hi: 128450 }); g.t = 5; return g; }
  const g = startRun({ seed: 7, hi: 128450 }), { run, rider } = g;
  g.t = 5; run.t = 5; run.hint.steer = 0; g.fx.banner = null; g.fx.zoneCard = null;
  if (scene !== 'play') {
    Object.assign(run, { score: 1284500, scoreShown: 1284500, stars: 5, heat: 8, combo: 12, rings: 48, trickyT: 14, laps: 12 });
    Object.assign(run, { bestTrickName: '1440 MAELSTROM', ringsTotal: 1310, fedBanks: 27 });
    Object.assign(rider, { mk3: 17, engine: 1, turbo: 8, spd: 320 });
    startPursuit(g);
    g.fx.zoneCard = null;
    g.fx.banner = says('RIDE THROUGH THE FLAGS', 'FOLLOW THE BLUE ARROW - 8 FLAGS = A LAP');
  }
  if (scene === 'pause') { pauseGame(g); g.pause.t = 1; }
  if (scene === 'over') { g.mode = 'over'; g.over.t = 4; g.over.why = 'EATEN'; }
  return g;
}
/** One of each for all the screens: drawing never changes a game. */
const GAMES = Object.fromEntries(SCENES.map((s) => [s, make(s)])) as Record<Scene, Game>;
const RADIO: Tuned = { open: false, at: 1, song: 'LOOP THE COVE', by: '', since: 99, more: true };
function show(L: Layout, g: Game, table = false, guide = false, left = false, tuned: Partial<Tuned> = {}): Seen & { ui: Ui } {
  const ui = new Ui(), { p, ...seen } = recorder();
  ui.opts = { sound: true, guide, table, left, haptics: 1, radio: { ...RADIO, ...tuned }, asleep: false };
  ui.draw(p, g, L, PAL, 1 / 60);
  return { ui, ...seen };
}

/** The longest things the game has to say. */
const BANNERS = [
  ['RIDE THROUGH THE FLAGS', 'FOLLOW THE BLUE ARROW - 8 FLAGS = A LAP'], ['FIND THE CHECKERED FLAG', 'FOLLOW THE ARROW'],
  ['THE WATER FEELS COLD...', 'FEED THE METER OR ELSE'], ['PEOPLE ARE COMPLAINING', 'EASE OFF OR THEY COME'],
  ["IT'S RIGHT BEHIND YOU!", ''], ['THE OPEN DEEP', 'NOTHING OUT HERE BUT TEETH'],
  ['MILITARY RESPONSE', 'BOMBS WILL KILL YOU - RUN'], ['SHE CALLED THE COPS', 'THAT IS JUST PETTY'],
  ['RAIDER INBOUND', 'GREEN SKI - DODGE THE BOMBS'], ['!!!', ''],
] as const;

describe.each(screens)('%s', (name, L) => {
  const table = name.endsWith('table'), rooms = L.deck ? [L.clear, L.deck] : [L.clear];
  it.each(SCENES.flatMap((s) => [[s, 'right'], [s, 'left']] as const))('has buttons a finger can hit: %s, %s hand', (scene, hand) => {
    const { ui } = show(L, GAMES[scene], table, false, hand === 'left'), { buttons } = ui;
    for (const b of buttons) {
      expect(rooms.some((r) => inside(b, r)), `${b.act} at ${say(b)} is in the clear, on one side of the crease`).toBe(true);
      expect(Math.min(b.w, b.h) / L.perPt, `${b.act} in points`).toBeGreaterThanOrEqual(44 - 1e-6);
      expect(ui.hit(b.x + b.w / 2, b.y + b.h / 2)).toBe(b.act);
      for (const o of buttons) if (o !== b) expect(meet(b, o), `${b.act} over ${o.act}`).toBe(false);
    }
    const riding: Action[] = ['pause', 'sound', 'boost'];
    const acts = { title: ['guide', 'sound', 'radio'], play: riding, busy: riding, pause: ['sound', 'radio', 'quit', 'hand', 'haptics', 'privacy'], over: [] }[scene].slice();
    // on a deck the big button is a button, and the results have their options too
    if (L.deck && scene === 'title') acts.push('start');
    if (L.deck && scene === 'pause') acts.push('resume');
    if (L.deck && scene === 'over') acts.push('guide', 'sound', 'radio', 'start');
    const menu = scene === 'title' || scene === 'pause' || (scene === 'over' && L.deck);
    if (menu && L.canTable && (table || !L.deck)) acts.push('table');
    expect(buttons.map((b) => b.act).sort()).toEqual(acts.sort());
  });
  it.each(SCENES.flatMap((s) => [[s, 'right'], [s, 'left']] as const))('has nothing cut off or on top of something else: %s, %s hand', (scene, hand) => {
    const { letters, crooked } = show(L, GAMES[scene], table, false, hand === 'left');
    expect(letters.length).toBeGreaterThan(10);
    expect(faults(letters, rooms)).toEqual([]);
    expect(crooked, 'between two pixels').toEqual([]);
    expect(Math.min(...letters.map((a) => a.h / L.perPt)), 'smallest letter in points').toBeGreaterThanOrEqual(6.9);
  });
  it('has a dial with every station on it, big enough for a finger', () => {
    for (const scene of ['title', 'pause'] as const) for (const at of [0, 1, STATIONS.length - 1]) {
      const more = !!STATIONS[at]!.songs?.length, song = more ? STATIONS[at]!.songs![0]!.title : 'BLACK WATER';
      const { ui: { buttons }, letters } = show(L, GAMES[scene], table, false, false, { open: true, at, more, song });
      expect(buttons.map((b) => b.act).sort()).toEqual([...STATIONS.map((_, i) => `tune ${i}`), 'radio', ...(more ? ['skip'] : [])].sort());
      for (const b of buttons) {
        expect(rooms.some((r) => inside(b, r)), `${b.act} at ${say(b)}`).toBe(true);
        expect(Math.min(b.w, b.h) / L.perPt, `${b.act} in points`).toBeGreaterThanOrEqual(44 - 1e-6);
        for (const o of buttons) if (o !== b) expect(meet(b, o), `${b.act} over ${o.act}`).toBe(false);
      }
      // what is under the dial cannot be read through it
      expect(faults(letters.slice(-(STATIONS.map((s) => s.name).join('') + 'NEXTSONGDONE').replace(/ /g, '').length), rooms)).toEqual([]);
    }
  });
  it('says which song has come on, clear of everything else', () => {
    for (const left of [false, true]) for (const s of STATIONS) for (const { title } of s.songs ?? []) {
      expect(faults(show(L, GAMES.play, table, false, left, { since: 1, song: title }).letters, rooms), title).toEqual([]);
    }
  });
  it('puts turbo under the thumb you ask for, and the other two under the other', () => {
    const at = (left: boolean, act: Action): number => {
      const b = show(L, GAMES.play, table, false, left).ui.buttons.find((it) => it.act === act)!;
      return b.x + b.w / 2 - (L.deck ?? L.clear).x - (L.deck ?? L.clear).w / 2;
    };
    expect(at(false, 'boost')).toBeGreaterThan(0);
    expect(at(true, 'boost')).toBeCloseTo(-at(false, 'boost'), -1);
    for (const act of L.deck ? ['pause', 'sound'] as const : []) expect(at(false, act) < 0 && at(true, act) > 0, act).toBe(true);
  });
  it.each([['right', false], ['left', true]] as const)('shows every banner whole, beside the way ahead or far down it: %s hand', (_, left) => {
    const g = make('busy'), ski = L.ride.x + L.ride.px, sea = L.ride.py - L.ride.hor;
    g.fx.banner = null;
    const bare = new Set(show(L, g, table, false, left).letters.map(say));
    for (const [t, sub] of BANNERS) {
      g.fx.banner = says(t, sub);
      const { letters, ui } = show(L, g, table, false, left), words = letters.filter((a) => !bare.has(say(a)));
      expect(faults(letters, rooms), t).toEqual([]);
      // sideways in Safari there is no room for both: the words are gone in two seconds, and the button still works
      if (L.deck || L.clear.h >= 230 * smallPrint(L)) expect(words.filter((a) => ui.buttons.some((b) => meet(a, b))).map((a) => `${a.ch} at ${say(a)}`), `${t} on a button`).toEqual([]);
      if (L.shape === 'wide') expect(words.filter((a) => a.x < ski + 40 && a.x + a.w > ski - 40), t).toEqual([]);
      else expect(Math.max(...words.map((a) => a.y + a.h)) - L.ride.y - L.ride.hor, t).toBeLessThan(sea * 0.5);
    }
  });
  it('has room for the name of every level', () => {
    const g = make('busy');
    for (let i = 0; i < MAX_LEVEL; i++) {
      const { name, actName } = level(i);
      Object.assign(g.run, { laps: i, trickyT: 0 });
      g.fx.banner = null;
      g.fx.zoneCard = { t: 1, dur: 3, name, sub: `ACT ${actName}  -  LEVEL ${i + 1}/${MAX_LEVEL}` };
      expect(faults(show(L, g, table).letters, rooms), `${name} ${actName}`).toEqual([]);
    }
  });
});

describe('the interface', () => {
  it('points at the next flag without covering anything, whichever way it is', () => {
    const g = make('busy'), bad: string[] = [];
    g.fx.banner = null; g.bay.rings = [];
    for (const [name, L] of screens) for (let i = 0; i < 32; i++) {
      g.rider.h = (i / 16) * TAU;
      const { letters, covered } = show(L, g, false, true, i > 15);
      const lost = [...faults(letters, L.deck ? [L.clear, L.deck] : [L.clear]), ...(L.deck ? [] : covered)];
      if (lost.length) bad.push(`${name}, ${i > 15 ? 'left' : 'right'} hand, ${(i % 16) * 22.5} degrees: ${lost[0]}`);
    }
    expect(bad).toEqual([]);
  });
  it('teaches everything on every screen, a page at a time', () => {
    const all = HOW_TO.flatMap((h) => h.s.split(' ')).filter((w) => w !== '-');
    for (const [name, L] of screens) {
      const g = make('title'), rooms = L.deck ? [L.clear, L.deck] : [L.clear];
      let said = '';
      for (g.t = 2; g.t < 30; g.t += 4.5) {
        const { letters } = show(L, g);
        expect(faults(letters, rooms), name).toEqual([]);
        said += words(letters);
      }
      for (const w of all) expect(said, name).toContain(w);
    }
  });
  it('keeps a long score that kicks clear of the alarm', () => {
    const g = make('busy');
    g.fx.banner = null;
    Object.assign(g.run, { trickyT: 0, scorePop: 0.1 });
    Object.assign(g.shark, { st: 'attack', need: 20 });
    for (const [name, L] of screens) expect(faults(show(L, g).letters, L.deck ? [L.clear, L.deck] : [L.clear]), name).toEqual([]);
  });
  it('can still be read at the top of the highest jump', () => {
    const g = make('busy');
    g.fx.banner = null; g.cops = [];
    Object.assign(g.rider, { air: true, hgt: 122, airTricks: 3, trickPts: 800 });
    for (const [name, L] of screens) {
      const { letters } = show(L, g);
      expect(words(letters), name).toContain('X37,200');
      expect(faults(letters, L.deck ? [L.clear, L.deck] : [L.clear]), name).toEqual([]);
    }
  });
  it('stands its name on the horizon, whole, and clear of everything else', () => {
    for (const [name, L] of screens) {
      const st = stage(L, smallPrint(L)), { ride, clear } = L, { h } = cutLogo(st.logoW);
      const logo = { x: ride.x + st.cx - st.logoW / 2, y: ride.y + st.logoY, w: st.logoW, h };
      // it rolls on the swell
      expect(inside({ ...logo, y: logo.y - 3, h: h + 6 }, clear), name).toBe(true);
      expect(st.logoY + h - st.hor, `${name}: in the water`).toBeGreaterThan(0);
      expect(st.logoY + h - st.hor, `${name}: but not under it`).toBeLessThan(h * 0.25);
      const { letters } = show(L, GAMES.title);
      expect(letters.filter((a) => meet(a, logo)).map((a) => `${a.ch} at ${say(a)}`), name).toEqual([]);
      const says = words(letters);
      const best = letters.slice(says.indexOf('BEST128,450'), says.indexOf('BEST128,450') + 11);
      if (!L.deck) expect(Math.max(...best.map((a) => a.y + a.h)) - ride.y, `${name}: the best score over the sun`).toBeLessThan(st.hor - st.sunR * SUN_UP);
      for (const w of ['TAPTORIDE', 'BEST128,450', 'SOUNDON']) expect(says, name).toContain(w);
      expect(st.skiY, name).toBeGreaterThan(st.logoY + h);
      expect(st.skiY, name).toBeLessThan(st.foot);
    }
  });
  it('has the title in the middle: the name, the ski under it and TAP TO RIDE under that', () => {
    for (const [name, L] of screens) {
      const st = stage(L, smallPrint(L)), mid = L.clear.x - L.ride.x + L.clear.w / 2;
      expect(Math.abs(st.cx - mid), name).toBeLessThanOrEqual(1);
      expect(st.skiX, name).toBe(st.cx);
      expect(st.logoW, name).toBeLessThanOrEqual(L.clear.w);
      if (L.deck) continue;
      const call = show(L, GAMES.title).letters.filter((a) => a.y > L.ride.y + st.hor && a.y + a.h < L.ride.y + st.foot);
      const left = Math.min(...call.map((a) => a.x)), right = Math.max(...call.map((a) => a.x + a.w));
      expect(Math.abs((left + right) / 2 - L.ride.x - mid), name).toBeLessThanOrEqual(4);
      expect(Math.min(...call.map((a) => a.y)) - L.ride.y, `${name}: nothing over the ski`).toBeGreaterThan(st.skiY + 12);
    }
  });
  it('says what the ride is worth and what the shark wants, with a deck or without', () => {
    const g = make('busy');
    g.fx.banner = null;
    Object.assign(g.shark, { st: 'stalk', need: 20 });
    for (const [name, L] of screens) {
      const { letters } = show(L, g), said = words(letters);
      expect(said, name).toContain('COMBOX12');
      expect(said, name).toContain('FEEDIT20RINGS!');
      expect(faults(letters, L.deck ? [L.clear, L.deck] : [L.clear]), name).toEqual([]);
    }
  });
  it('puts the end of a run in the middle of the screen', () => {
    for (const [name, L] of screens) {
      if (L.deck) continue;
      const { letters } = show(L, GAMES.over), left = Math.min(...letters.map((a) => a.x)), mid = L.clear.x + L.clear.w / 2;
      const end = Math.max(...letters.map((a) => a.x + a.w));
      expect(Math.abs((left + end) / 2 - mid), name).toBeLessThan(6);
    }
  });
  it('only looks at the game', () => {
    for (const scene of SCENES) {
      const g = make(scene), before = JSON.stringify(g);
      for (const [, L] of screens) show(L, g);
      expect(JSON.stringify(g)).toBe(before);
    }
  });
  it('teaches the controls that exist', () => {
    const all = HOW_TO.map((h) => h.s).join(' / ');
    for (const it of ['DRAG TO TURN', 'TAP TO HOP', 'SWIPE IN THE AIR', 'THE OTHER FLICKS']) expect(all).toContain(it);
    for (const it of ['SWIPE UP AND HOLD', 'GRIND THE RAILS']) expect(all).toContain(it);
    expect(all).toContain('SKY DIVE - CAN-CAN - HEEL CLICKER - NOTHING');
  });
});

describe('long lines', () => {
  const words = (lines: string[]): string => lines.join(' ').replace(/ - /g, ' ');
  it('break at their dash, or near the middle, and never lose a word', () => {
    expect(wrap('FOLLOW THE BLUE ARROW - 8 FLAGS = A LAP', 1, 150)).toEqual(['FOLLOW THE BLUE ARROW', '8 FLAGS = A LAP']);
    expect(wrap('RIDE THROUGH THE FLAGS', 2, 200)).toEqual(['RIDE THROUGH', 'THE FLAGS']);
    for (const [t, sub] of BANNERS) for (let max = 100; max < 400; max += 20) for (const s of [t, sub]) {
      const lines = wrap(s, 1, max);
      expect(Math.max(...lines.map((ln) => textW(ln)))).toBeLessThanOrEqual(max);
      expect(words(lines)).toBe(words([s]));
    }
  });
  it('are as big as they can be in two rows', () => {
    expect(fit('SWEEP!', 3, 200)).toEqual({ lines: ['SWEEP!'], sc: 3 });
    expect(fit('RIDE THROUGH THE FLAGS', 2, 285)).toEqual({ lines: ['RIDE THROUGH THE FLAGS'], sc: 2 });
    expect(fit('RIDE THROUGH THE FLAGS', 4, 210).sc).toBe(2);
  });
});
