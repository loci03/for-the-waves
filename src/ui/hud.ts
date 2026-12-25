import { AG, BB, CY, FW, INK, MG, YL } from '../core/palette';
import { bearingOf, clamp, fmt, wrapPi } from '../core/math';
import { FLAG_F } from '../art';
import { near } from '../scene/ski';
import { hunting } from '../sim/shark/hunt';
import type { Checkpoint, Game, Ring } from '../sim/types';
import { drawBanner, stage, type Under } from './banner';
import { roundChart } from './chart';
import {
  alarm, alarmW, boostButton, demand, heatOfSpeed, knots, levelLine, meter, perk, perks, ringBar, ringIcon, stars, strikes,
  wanted,
} from './gauges';
import { rideHint, type HowTo } from './hints';
import { arrow, blink, bottom, finger, pauseIcon, right, speaker, tap, type Kit } from './kit';
import { news, note } from './radio';
import { text, textW, wrap } from './text';

/** The gauges on top of the ride. */
export function drawHud(k: Kit): void {
  const { L, g, p } = k;
  // it opens out from the ski as a run starts
  const open = clamp(g.run.t * 2, 0, 1);
  if (open < 1) p.clip(Math.round(k.mid - (L.ride.w * open) / 2), L.ride.y, Math.round(L.ride.w * open), L.ride.h);
  const under = L.deck ? bareTop(k) : L.shape === 'wide' ? wideTop(k) : tallTop(k);
  const pile = L.deck ? combo(k, L.clear.x + 10 * k.u, bottom(L.clear) - 14 * k.u, 'l') : corners(k, under);
  const next = g.bay.cps.find((c) => c.idx === g.run.cpIdx);
  if (next && k.opts.guide) flagMarker(k, next, under, pile);
  ringRadar(k, under, pile);
  underSki(k);
  if (g.rider.air && g.rider.hgt > 30) airReadout(k, under.mid);
  if (g.mode === 'play') drawBanner(k, stage(k, under));
  if (open < 1) p.unclip();
}

/* ---------- the top of the screen ---------- */

/** Each arrangement returns the first free row under its gauges, so that the words of the ride stay clear of them. */

/** The alarm colour drowns in a crimson sky, so the ride's gauges use a paler one. */
const onSky = (col: string): string => (col === MG ? '#ff7ab4' : col);

/** Like the classic: everything in one column, with the chart and your troubles beside it, or below on a narrow screen. */
function tallTop(k: Kit): Under {
  const { p, g, L, u, mid } = k, c = L.clear, top = c.y + 5 * u, m = meter(g);
  score(k, top);
  const line = levelLine(g);
  if (!tricky(k, mid, top + 17 * u)) text(p, line.s, mid, top + 17 * u, { sc: u, col: line.col, align: 'c', out: INK });
  const bw = 116 * u, bx = mid - bw / 2, by = top + 31 * u, ask = demand(g);
  if (ask) alarm(k, ask, Math.round(mid - alarmW(ask, u) / 2), by - 3 * u);
  else if (g.shark.st === 'deep') {
    ringBar(k, m, { x: bx, y: by, w: bw, h: 6 * u });
    ringIcon(k, bx - 18 * u, by - 3 * u, u);
    text(p, m.count, bx - 18 * u, by + 10 * u, { sc: u, col: onSky(m.col), out: INK });
    text(p, m.left, bx + bw, by + 10 * u, { sc: u, col: onSky(m.clock), align: 'r', out: INK });
  }
  flagLine(k, by + 21 * u);
  icons(k, c.x, top);
  const R = chartR(k), cx = right(c) - 8 * u - R, low = cx - R < mid + 60 * u, cy = top + (low ? 58 : 29) * u + R;
  roundChart(k, cx, cy, R);
  trouble(k, c.x + 10 * u, top + (low ? 66 : 19) * u);
  return { left: 0, mid: by + 31 * u, right: cy + R + 3 };
}

/** Sideways the gauges sit in the corners, and only the score and the way to go are in the middle. */
function wideTop(k: Kit): Under {
  const { p, g, L, u, mid } = k, c = L.clear, top = c.y + 6 * u, m = meter(g), btn = finger(L);
  score(k, top);
  flagLine(k, top + 22 * u);
  icons(k, c.x, top);
  // beside the pause button if that leaves the middle alone, under it if not
  const beside = c.x + Math.max(btn, 24 * u) + 20 * u, end = mid - 82 * u, room = end - beside, row = room >= 84 * u;
  const bw = Math.round(Math.min(row ? room : c.w * 0.3, 130 * u));
  const bx = row ? beside : c.x + 28 * u, by = row ? top + 4 * u : top + 38 * u;
  // the alarm is wider than the narrowest bar: it moves over rather than cover a long score, or the magic word moves down
  const ask = demand(g), low = top + (ask && !row ? 52 : 34) * u, magic = tricky(k, mid, low);
  if (ask) alarm(k, ask, row ? clamp(end - alarmW(ask, u), c.x + 24 * u, bx) : bx, by - 4 * u);
  else if (g.shark.st === 'deep') {
    ringBar(k, m, { x: bx, y: by, w: bw, h: 6 * u });
    ringIcon(k, bx - 17 * u, by - 3 * u, u);
    text(p, m.count, bx, by + 10 * u, { sc: u, col: onSky(m.col), out: INK });
    text(p, m.left, bx + bw, by + 10 * u, { sc: u, col: onSky(m.clock), align: 'r', out: INK });
  }
  const left = trouble(k, bx, by + 23 * u);
  const R = chartR(k), cy = top + 6 * u + R, cx = right(c) - 8 * u - R, line = levelLine(g);
  roundChart(k, cx, cy, R);
  tapSound(k, cx - R - 4 * u - btn / 2, top);
  text(p, line.s, right(c) - 8 * u, cy + R + 7 * u, { sc: u, col: line.col, align: 'r', out: INK });
  return { left, mid: magic ? low + 10 * u : top + 37 * u, right: cy + R + 14 * u };
}

/** Above a deck the ride keeps only what you steer by. */
function bareTop(k: Kit): Under {
  const top = k.L.clear.y + 6 * k.u;
  score(k, top);
  flagLine(k, top + 22 * k.u);
  return { left: 0, mid: top + 37 * k.u, right: 0 };
}

const chartR = (k: Kit): number => Math.round(clamp(Math.min(k.L.ride.w, k.L.ride.h) * 0.088, 25, 60));

/** The score counts up instead of snapping, and kicks on a big payout. */
function score(k: Kit, y: number): void {
  const { p, g: { run }, u } = k, s = fmt(Math.round(run.scoreShown)), big = run.scorePop > 0;
  // a long one on a narrow screen would kick the buttons beside it
  const grow = big && textW(s, 3 * u) < k.L.clear.w - 44 * u;
  text(p, s, k.mid, y - (grow ? 4 * u : 0), { sc: (grow ? 3 : 2) * u, col: big ? YL : FW, align: 'c', out: INK });
}
function tricky(k: Kit, cx: number, y: number): boolean {
  if (k.g.run.trickyT <= 0) return false;
  text(k.p, 'TRICKY X3', cx, y, { sc: k.u, col: AG, align: 'c', out: INK, wave: 1, t: k.t });
  return true;
}
/** Pause on the left; on a tall screen, sound on the right. */
function icons(k: Kit, x: number, top: number): void {
  const { p, L, u } = k, c = L.clear, btn = finger(L);
  pauseIcon(p, x + 15 * u, top + 6 * u, u);
  if (k.g.mode === 'play') tap(k, 'pause', { x: x + 15 * u - btn / 2, y: c.y, w: btn, h: btn }, c);
  if (L.shape !== 'wide') tapSound(k, right(c) - 15 * u, top);
}
function tapSound(k: Kit, cx: number, top: number): void {
  const btn = finger(k.L);
  speaker(k.p, cx, top + 6 * k.u, k.u, k.opts.sound);
  if (k.g.mode === 'play') tap(k, 'sound', { x: cx - btn / 2, y: k.L.clear.y, w: btn, h: btn }, k.L.clear);
}
/** Strikes, with the stars of this run under them. Returns the row under it all. */
function trouble(k: Kit, x: number, y: number): number {
  if (strikes(k, x, y, k.u, false)) y += 11 * k.u;
  stars(k, x, y, k.u);
  return k.g.run.stars ? y + 8 * k.u : y;
}

function flagLine(k: Kit, y: number): void {
  const { p, g, u, mid } = k, r = g.rider, next = g.bay.cps.find((c) => c.idx === g.run.cpIdx);
  if (!next) return;
  const dx = next.wx - r.wx, dy = next.wy - r.wy;
  text(p, `FLAG ${g.run.cpIdx + 1}/8`, mid - 14 * u, y, { sc: u, col: YL, align: 'r', out: INK });
  arrow(p, mid, y + 3 * u, wrapPi(bearingOf(dx, dy) - r.h), BB, u);
  text(p, Math.round(Math.hypot(dx, dy) / 10) + 'M', mid + 14 * u, y, { sc: u, col: '#e8c840', out: INK });
}

/* ---------- the bottom corners ---------- */

/** What is piled up over the speed: the row it starts at, and how far it comes in from the edge. */
interface Pile { top: number; wide: number }
/** One column of loot, and the speed with everything it can say. */
const LOOT = 52, SPEED = 76;
/** Speed and loot in one corner and boost in the other, for whichever hand you ride with. */
function corners(k: Kit, under: Under): Pile {
  const { p, g, L, u } = k, { left } = k.opts, c = L.clear, base = bottom(c), edge = 10 * u, side = left ? -1 : 1;
  const x = left ? right(c) - edge : c.x + edge, align = left ? 'r' : 'l';
  const { frac, col } = heatOfSpeed(g), flat = frac > 0.8 && blink(k.t, 6), sc = flat ? 2 * u : u;
  text(p, knots(g) + ' KN', x, base - 7 * u - 7 * sc, { sc, col, align, out: INK });
  let from = base - 38 * u;
  if (g.run.combo > 1) { combo(k, x, base - 32 * u, align); from -= 12 * u; }
  // up to the gauges above it, and from there on in a second column
  const roof = (left ? under.right : under.left) + 4 * u;
  let y = from, top = from, cols = 0;
  for (const it of perks(k)) {
    if (y < roof && y < from) { y = from; cols++; }
    perk(k, it, x + side * (5 + cols * LOOT) * u, y, u, left);
    top = Math.min(top, y);
    y -= 15 * u;
  }
  const size = 38 * u, at = { x: left ? c.x + edge : right(c) - edge - size, y: base - edge - size, w: size, h: size };
  boostButton(k, at, u);
  if (g.mode === 'play') tap(k, 'boost', { x: at.x - 4 * u, y: at.y - 4 * u, w: size + 8 * u, h: size + 8 * u }, c);
  return { top: top - 6 * u, wide: Math.max(SPEED, cols * LOOT + SPEED) * u };
}

/** On a deck this is all there is in the corner. */
function combo(k: Kit, x: number, y: number, align: 'l' | 'r'): Pile {
  const { L, g, u } = k;
  if (g.run.combo < 2) return { top: L.h, wide: SPEED * u };
  text(k.p, 'COMBO X' + g.run.combo, x, y, { sc: u, col: MG, align, out: INK });
  return { top: y - 4 * u, wide: SPEED * u };
}

/* ---------- around the ski ---------- */

/**
 * A point along the edge of the ride towards something `turn` radians off the bow, for a mark that reaches `above` and
 * `below` it. It stays `under` the gauges in the upper corners, climbs over what is in the lower ones (the `pile` of
 * loot and the boost button), and goes under the words behind the ski. Where there is no room it goes beside all that.
 */
function rim(
  k: Kit, turn: number, back: number, inset: number, above: number, below: number, under: Under, pile: Pile,
): [number, number] {
  if (!k.opts.left || k.L.deck) return rimRight(k, turn, back, inset, above, below, under, pile);
  // for the left hand all of it is the other way round
  const [x, y] = rimRight(k, -turn, back, inset, above, below, { ...under, left: under.right, right: under.left }, pile);
  return [Math.round(2 * k.mid - x), y];
}
function rimRight(
  k: Kit, turn: number, back: number, inset: number, above: number, below: number, under: Under, pile: Pile,
): [number, number] {
  const { L, u, mid } = k, c = L.clear, { ride } = L, words = saying(k);
  let x = clamp(mid + Math.sin(turn) * (ride.w / 2 - inset), c.x + inset, right(c) - inset), low = bottom(c) - 4 * u;
  const half = Math.max(0, ...words.lines.map((ln) => textW(ln.s, u))) / 2 + inset;
  if (Math.abs(x - mid) < half && words.end + above + below > low) x = mid + (x < mid ? -half : half);
  const free = Math.abs(x - mid) < 40 * u ? 0 : x < mid ? under.left : under.right;
  const high = Math.max(ride.y + ride.hor + 14 * u, free + above), beside = c.x + pile.wide, over = pile.top - 4 * u;
  if (x - inset < beside) {
    // with your hands full on a low screen there is no room left between the two
    if (over - below < high) { x = beside + inset; low = Math.min(low, words.y); } else low = Math.min(low, over);
  }
  if (!L.deck && x + inset > right(c) - 52 * u) {
    if (bottom(c) - 54 * u - below < high) { x = right(c) - 52 * u - inset; low = Math.min(low, words.y); } else low = Math.min(low, bottom(c) - 54 * u);
  }
  const far = ride.y + ride.py - back - Math.cos(turn) * (ride.h / 2 - back);
  return [Math.round(x), Math.round(clamp(far, high, low - below))];
}
const onScreen = (k: Kit, wx: number, wy: number, side: number, below: number): boolean => {
  const { eye } = k, x = eye.sx(wx, wy), y = eye.sy(wx, wy);
  return x > side && x < eye.w - side && y > eye.hor + 10 && y < eye.h - below;
};

/** The optional marker at the edge of the screen, pointing at the next flag. */
function flagMarker(k: Kit, next: Checkpoint, under: Under, pile: Pile): void {
  const { p, g, u } = k, r = g.rider, dx = next.wx - r.wx, dy = next.wy - r.wy, d = Math.hypot(dx, dy);
  if (onScreen(k, next.wx, next.wy, 16, 30) && d < 620) return;
  const turn = wrapPi(bearingOf(dx, dy) - r.h), [x, y] = rim(k, turn, 40, 18 * u, 10 * u, 30 * u, under, pile);
  p.rect(x - 12 * u, y - 10 * u, 24 * u, 30 * u, INK, 0.65 + Math.sin(k.t * 5) * 0.25);
  const f = FLAG_F[Math.floor(k.t * 6) % 2]!;
  p.img(f, x - 5 * u, y - 8 * u, f.w * u, f.h * u);
  arrow(p, x, y + 10 * u, turn, BB, u);
  text(p, Math.round(d / 10) + 'M', x, y + 22 * u, { sc: u, col: BB, align: 'c', out: INK });
}
/** When no ring is in sight and you need some, one at the edge shows the way to the nearest. */
function ringRadar(k: Kit, under: Under, pile: Pile): void {
  const { g, u } = k, { run } = g;
  if (!hunting(g.shark) && run.rings >= run.quota) return;
  const near = nearestUnseen(k, g);
  if (!near) return;
  const turn = wrapPi(bearingOf(near.wx - g.rider.wx, near.wy - g.rider.wy) - g.rider.h);
  const [x, y] = rim(k, turn, 60, 14 * u, 5 * u, 7 * u, under, pile);
  const { alpha } = k.p;
  k.p.alpha = alpha * (0.6 + Math.sin(k.t * 5) * 0.3);
  ringIcon(k, x - 6 * u, y - 5 * u, u);
  k.p.alpha = alpha;
}
function nearestUnseen(k: Kit, g: Game): Ring | null {
  const { wx, wy } = g.rider;
  let near: Ring | null = null, best = 1600 * 1600;
  for (const e of g.bay.rings) {
    if (e.taken) continue;
    const d = (e.wx - wx) ** 2 + (e.wy - wy) ** 2;
    if (d >= best) continue;
    if (onScreen(k, e.wx, e.wy, 10, 10)) return null;
    best = d; near = e;
  }
  return near;
}

/** Whatever has to be said right where you are looking: lines stacked under the ski from `y` to `end`. */
function saying(k: Kit): { lines: HowTo[]; y: number; end: number } {
  // the pause menu needs the room
  const { g, L, u } = k, menu = g.mode === 'pause' && !g.pause.resume, lines: HowTo[] = L.deck || menu ? [] : wanted(k), hint = g.mode === 'play' ? rideHint(g) : null;
  // a long tip is broken so that it stays clear of the boost button
  const span = L.deck ? L.clear.w - 8 : 2 * (right(L.clear) - 56 * u - k.mid);
  if (hint) lines.unshift(...wrap(hint.s, u, span).map((s) => ({ s, col: hint.col })));
  const song = g.mode === 'play' ? news(k) : null;
  if (song) lines.push(song);
  const high = lines.length * 10 * u, y = Math.min(L.ride.y + L.ride.py + 40, bottom(L.clear) - high);
  return { lines, y, end: y + high };
}
function underSki(k: Kit): void {
  const { u } = k, { lines, y } = saying(k);
  lines.forEach((it, i) => {
    const at = y + i * 10 * u, cx = k.mid + (it.note ? 5 * u : 0);
    text(k.p, it.s, cx, at, { sc: u, col: it.col, align: 'c', out: INK });
    if (it.note) note(k.p, Math.round(cx - textW(it.s, u) / 2) - 10 * u, at, u, it.col);
  });
}
/** How high you are and what the jump is worth so far, from the row `top` down. */
function airReadout(k: Kit, top: number): void {
  const { p, g, L, u } = k, r = g.rider;
  const y = Math.max(L.ride.y + L.ride.py - r.hgt - 42 * near(r.hgt), top + 11 * u);
  text(p, Math.round(r.hgt / 4) + 'FT', k.mid, y, { sc: u, col: CY, align: 'c', out: INK });
  if (r.airTricks > 0) {
    const worth = fmt(r.trickPts * r.airTricks * (g.run.trickyT > 0 ? 3 : 1));
    text(p, `X${r.airTricks}  ${worth}`, k.mid, y - 11 * u, { sc: u, col: YL, align: 'c', out: INK, wave: 1, t: k.t });
  }
}
