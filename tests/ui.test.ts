import { describe, expect, it } from 'vitest';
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
import { layout, type Fold, type Layout, type Rect } from '../src/ui/layout';
import { fit, textW, wrap } from '../src/ui/text';
import { Ui, type Action } from '../src/ui/ui';
import { DEVICES } from '../tools/devices.mjs';

/* Every screen, and the iPhone Duo once more with its table option on. */
const screens: [string, Layout][] = Object.entries(DEVICES).map(([name, d]) => [name, screen(d, false)]);
for (const name of ['duoWide', 'duoTall']) screens.push([name + ' on a table', screen(DEVICES[name]!, true)]);
function screen(d: (typeof DEVICES)[string], table: boolean): Layout {
  return layout({ w: d.w, h: d.h, dpr: d.dpr, safe: d.safe, fold: (d.fold ?? null) as Fold | null, table });
}

const NO_TINT = { col: null, amt: 0 }, PAL = buildPal(0, NO_TINT, NO_TINT, 1);

interface Letter extends Rect { ch: string }
const LETTERS = new Map<Px, string>();
for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?.,:-+/=\'%') {
  for (let sc = 1; sc <= 12; sc++) LETTERS.set(glyph(ch, sc).face, ch);
}
/** Writes down where every letter goes, and lets the rest pass. */
function recorder(): { p: Painter; letters: Letter[] } {
  const letters: Letter[] = [], skip = (): void => {};
  let window: Rect | null = null;
  const p = {
    alpha: 1, push: skip, pop: skip, translate: skip, rotate: skip, scale: skip,
    clip: (x: number, y: number, w: number, h: number) => { window = { x, y, w, h }; }, unclip: () => { window = null; },
    rect: skip, img: skip, lit: skip, part: skip, line: skip,
    sil: (px: Px, x: number, y: number) => {
      const ch = LETTERS.get(px);
      // a letter's picture has room for its outline all round
      if (!ch) return;
      const at = { ch, x: x + 1, y: y + 1, w: px.w - 2, h: px.h - 2 };
      if (!window || inside(at, window)) letters.push(at);
    },
  };
  return { p: p as unknown as Painter, letters };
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
function show(L: Layout, g: Game, table = false, guide = false): { ui: Ui; letters: Letter[] } {
  const ui = new Ui(), { p, letters } = recorder();
  ui.opts = { sound: true, guide, table };
  ui.draw(p, g, L, PAL, 1 / 60);
  return { ui, letters };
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
  it.each(SCENES)('has buttons a finger can hit: %s', (scene) => {
    const { ui } = show(L, GAMES[scene], table), { buttons } = ui;
    for (const b of buttons) {
      expect(rooms.some((r) => inside(b, r)), `${b.act} at ${say(b)} is in the clear, on one side of the crease`).toBe(true);
      expect(Math.min(b.w, b.h) / L.perPt, `${b.act} in points`).toBeGreaterThanOrEqual(44 - 1e-6);
      expect(ui.hit(b.x + b.w / 2, b.y + b.h / 2)).toBe(b.act);
      for (const o of buttons) if (o !== b) expect(meet(b, o), `${b.act} over ${o.act}`).toBe(false);
    }
    const riding: Action[] = ['pause', 'sound', 'boost'];
    const acts = { title: ['guide', 'sound'], play: riding, busy: riding, pause: ['sound', 'quit'], over: [] }[scene].slice();
    // on a deck the big button is a button, and the results have their options too
    if (L.deck && scene === 'title') acts.push('start');
    if (L.deck && scene === 'pause') acts.push('resume');
    if (L.deck && scene === 'over') acts.push('guide', 'sound', 'start');
    const menu = scene === 'title' || scene === 'pause' || (scene === 'over' && L.deck);
    if (menu && L.canTable && (table || !L.deck)) acts.push('table');
    expect(buttons.map((b) => b.act).sort()).toEqual(acts.sort());
  });
  it.each(SCENES)('has nothing cut off or on top of something else: %s', (scene) => {
    const { letters } = show(L, GAMES[scene], table);
    expect(letters.length).toBeGreaterThan(10);
    expect(faults(letters, rooms)).toEqual([]);
    expect(Math.min(...letters.map((a) => a.h / L.perPt)), 'smallest letter in points').toBeGreaterThanOrEqual(6.9);
  });
  it('shows every banner whole, beside the way ahead or far down it', () => {
    const g = make('busy'), ski = L.ride.x + L.ride.px, sea = L.ride.py - L.ride.hor;
    g.fx.banner = null;
    const bare = new Set(show(L, g, table).letters.map(say));
    for (const [t, sub] of BANNERS) {
      g.fx.banner = says(t, sub);
      const { letters } = show(L, g, table), words = letters.filter((a) => !bare.has(say(a)));
      expect(faults(letters, rooms), t).toEqual([]);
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
    g.fx.banner = null;
    for (const [name, L] of screens) for (let i = 0; i < 16; i++) {
      g.rider.h = (i / 16) * TAU;
      const lost = faults(show(L, g, false, true).letters, L.deck ? [L.clear, L.deck] : [L.clear]);
      if (lost.length) bad.push(`${name}, ${i * 22.5} degrees: ${lost[0]}`);
    }
    expect(bad).toEqual([]);
  });
  it('stands its name on the horizon and in the water', () => {
    for (const [name, L] of screens) {
      const { letters } = show(L, GAMES.title), sea = L.ride.y + L.ride.hor, waves = letters.slice(6, 11);
      expect(words(letters), name).toMatch(/^FORTHEWAVES/);
      expect(Math.min(...waves.map((a) => a.y)), name).toBeGreaterThan(sea - 4);
      expect(Math.min(...waves.map((a) => a.y)), name).toBeLessThan(sea + 24);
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
