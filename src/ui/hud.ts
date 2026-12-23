import { AG, BB, CY, FW, INK, MG, YL } from '../core/palette';
import { bearingOf, clamp, fmt, wrapPi } from '../core/math';
import { FLAG_F } from '../art';
import { hunting } from '../sim/shark/hunt';
import type { Checkpoint, Game, Ring } from '../sim/types';
import { drawBanner, stage, type Under } from './banner';
import { roundChart } from './chart';
import {
  alarm, boostButton, demand, heatOfSpeed, knots, levelLine, meter, perk, perks, ringBar, ringIcon, stars, strikes, wanted,
} from './gauges';
import { rideHint, type HowTo } from './hints';
import { arrow, blink, bottom, finger, pauseIcon, right, speaker, tap, type Kit } from './kit';
import { text, textW, wrap } from './text';

/** The gauges on top of the ride. */
export function drawHud(k: Kit): void {
  const { L, g, p } = k;
  // it opens out from the ski as a run starts
  const open = clamp(g.run.t * 2, 0, 1);
  if (open < 1) p.clip(Math.round(k.mid - (L.ride.w * open) / 2), L.ride.y, Math.round(L.ride.w * open), L.ride.h);
  const under = L.deck ? bareTop(k) : L.shape === 'wide' ? wideTop(k) : tallTop(k);
  const pile = L.deck ? combo(k, bottom(L.clear) - 14 * k.u) : corners(k);
  const next = g.bay.cps.find((c) => c.idx === g.run.cpIdx);
  if (next && k.opts.guide) flagMarker(k, next, pile);
  ringRadar(k, pile);
  underSki(k);
  if (g.rider.air && g.rider.hgt > 30) airReadout(k);
  if (g.mode === 'play') drawBanner(k, stage(k, under));
  if (open < 1) p.unclip();
}

/* ---------- the top of the screen ---------- */

/** Each arrangement returns the first free row under its gauges, so that the banners stay clear of them. */

/** The alarm colour drowns in a crimson sky, so the ride's gauges use a paler one. */
const onSky = (col: string): string => (col === MG ? '#ff7ab4' : col);

/** Like the classic: everything in one column, with the chart beside it. */
function tallTop(k: Kit): Under {
  const { p, g, L, u, mid } = k, c = L.clear, top = c.y + 5 * u, m = meter(g);
  score(k, top);
  const line = levelLine(g);
  if (!tricky(k, mid, top + 17 * u)) text(p, line.s, mid, top + 17 * u, { sc: u, col: line.col, align: 'c', out: INK });
  const bw = 116 * u, bx = mid - bw / 2, by = top + 31 * u, ask = demand(g);
  if (ask) alarm(k, ask, mid, by - 3 * u, 'c');
  else if (g.shark.st === 'deep') {
    ringBar(k, m, { x: bx, y: by, w: bw, h: 6 * u });
    ringIcon(k, bx - 18 * u, by - 3 * u, u);
    text(p, m.count, bx - 18 * u, by + 10 * u, { sc: u, col: onSky(m.col), out: INK });
    text(p, m.left, bx + bw, by + 10 * u, { sc: u, col: onSky(m.clock), align: 'r', out: INK });
  }
  flagLine(k, by + 21 * u);
  icons(k, c.x, top);
  const R = chartR(k), cy = top + 29 * u + R;
  roundChart(k, right(c) - 8 * u - R, cy, R);
  trouble(k, c.x + 10 * u, top + 19 * u);
  return { left: 0, right: cy + R + 3 };
}

/** Sideways the gauges sit in the corners, and only the score and the way to go are in the middle. */
function wideTop(k: Kit): Under {
  const { p, g, L, u, mid } = k, c = L.clear, top = c.y + 6 * u, m = meter(g), btn = finger(L);
  score(k, top);
  flagLine(k, top + 22 * u);
  tricky(k, mid, top + 34 * u);
  icons(k, c.x, top);
  // beside the pause button if that leaves the middle alone, under it if not
  const beside = c.x + Math.max(btn, 24 * u) + 20 * u, room = mid - 82 * u - beside, row = room >= 84 * u;
  const bw = Math.min(row ? room : c.w * 0.3, 130 * u), bx = row ? beside : c.x + 28 * u, by = row ? top + 4 * u : top + 38 * u;
  const ask = demand(g);
  if (ask) alarm(k, ask, bx, by - 4 * u, 'l');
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
  return { left, right: cy + R + 14 * u };
}

/** Above a deck the ride keeps only what you steer by. */
function bareTop(k: Kit): Under {
  const top = k.L.clear.y + 6 * k.u;
  score(k, top);
  flagLine(k, top + 22 * k.u);
  return { left: 0, right: 0 };
}

const chartR = (k: Kit): number => Math.round(clamp(Math.min(k.L.ride.w, k.L.ride.h) * 0.088, 25, 60));

/** The score counts up instead of snapping, and kicks on a big payout. */
function score(k: Kit, y: number): void {
  const { p, g: { run }, u } = k, big = run.scorePop > 0, sc = (big ? 3 : 2) * u;
  text(p, fmt(Math.round(run.scoreShown)), k.mid, y - (big ? 4 * u : 0), { sc, col: big ? YL : FW, align: 'c', out: INK });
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

/** Returns the top row of what is piled up on the left. */
function corners(k: Kit): number {
  const { p, g, L, u } = k, c = L.clear, base = bottom(c), x = c.x + 10 * u;
  const { frac, col } = heatOfSpeed(g), flat = frac > 0.8 && blink(k.t, 6), sc = flat ? 2 * u : u;
  text(p, knots(g) + ' KN', x, base - 7 * u - 7 * sc, { sc, col, out: INK });
  let y = base - 38 * u;
  if (g.run.combo > 1) { combo(k, base - 32 * u); y -= 12 * u; }
  for (const it of perks(k)) { perk(k, it, x + 5 * u, y, u); y -= 15 * u; }
  const size = 38 * u, edge = 10 * u, at = { x: right(c) - edge - size, y: base - edge - size, w: size, h: size };
  boostButton(k, at, u);
  if (g.mode === 'play') tap(k, 'boost', { x: at.x - 4 * u, y: at.y - 4 * u, w: size + 8 * u, h: size + 8 * u }, c);
  return y + 9 * u;
}

/** On a deck this is all there is in the corner. Returns the row it starts at. */
function combo(k: Kit, y: number): number {
  const { L, g, u } = k;
  if (g.run.combo < 2) return L.h;
  text(k.p, 'COMBO X' + g.run.combo, L.clear.x + 10 * u, y, { sc: u, col: MG, out: INK });
  return y - 4 * u;
}

/* ---------- around the ski ---------- */

/**
 * A point along the edge of the ride towards something `turn` radians off the bow, for a mark that reaches `above` and
 * `below` it. It climbs over what is in the lower corners (`pile` is the top row of the left one), and goes under the
 * words behind the ski, or beside them where there is no room.
 */
function rim(k: Kit, turn: number, back: number, inset: number, above: number, below: number, pile: number): [number, number] {
  const { L, u, mid } = k, c = L.clear, { ride } = L, words = saying(k);
  let x = clamp(mid + Math.sin(turn) * (ride.w / 2 - inset), c.x + inset, right(c) - inset), low = bottom(c) - 4 * u;
  const half = Math.max(0, ...words.lines.map((ln) => textW(ln.s, u))) / 2 + inset;
  if (Math.abs(x - mid) < half && words.end + above + below > low) x = mid + (x < mid ? -half : half);
  if (x - inset < c.x + 76 * u) low = Math.min(low, pile - 4 * u);
  if (!L.deck && x + inset > right(c) - 52 * u) low = Math.min(low, bottom(c) - 54 * u);
  const far = ride.y + ride.py - back - Math.cos(turn) * (ride.h / 2 - back);
  return [Math.round(x), Math.round(clamp(far, ride.y + ride.hor + 14 * u, low - below))];
}
const onScreen = (k: Kit, wx: number, wy: number, side: number, below: number): boolean => {
  const { eye } = k, x = eye.sx(wx, wy), y = eye.sy(wx, wy);
  return x > side && x < eye.w - side && y > eye.hor + 10 && y < eye.h - below;
};

/** The optional marker at the edge of the screen, pointing at the next flag. */
function flagMarker(k: Kit, next: Checkpoint, pile: number): void {
  const { p, g, u } = k, r = g.rider, dx = next.wx - r.wx, dy = next.wy - r.wy, d = Math.hypot(dx, dy);
  if (onScreen(k, next.wx, next.wy, 16, 30) && d < 620) return;
  const turn = wrapPi(bearingOf(dx, dy) - r.h), [x, y] = rim(k, turn, 40, 18 * u, 10 * u, 30 * u, pile);
  p.rect(x - 12 * u, y - 10 * u, 24 * u, 30 * u, INK, 0.65 + Math.sin(k.t * 5) * 0.25);
  const f = FLAG_F[Math.floor(k.t * 6) % 2]!;
  p.img(f, x - 5 * u, y - 8 * u, f.w * u, f.h * u);
  arrow(p, x, y + 10 * u, turn, BB, u);
  text(p, Math.round(d / 10) + 'M', x, y + 22 * u, { sc: u, col: BB, align: 'c', out: INK });
}
/** When no ring is in sight and you need some, one at the edge shows the way to the nearest. */
function ringRadar(k: Kit, pile: number): void {
  const { g, u } = k, { run } = g;
  if (!hunting(g.shark) && run.rings >= run.quota) return;
  const near = nearestUnseen(k, g);
  if (!near) return;
  const turn = wrapPi(bearingOf(near.wx - g.rider.wx, near.wy - g.rider.wy) - g.rider.h);
  const [x, y] = rim(k, turn, 60, 14 * u, 5 * u, 7 * u, pile);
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
  const { g, L, u } = k, lines: HowTo[] = L.deck ? [] : wanted(k), hint = g.mode === 'play' ? rideHint(g) : null;
  // a long tip is broken so that it stays clear of the boost button
  const span = L.deck ? L.clear.w - 8 : 2 * (right(L.clear) - 56 * u - k.mid);
  if (hint) lines.unshift(...wrap(hint.s, u, span).map((s) => ({ s, col: hint.col })));
  const high = lines.length * 10 * u, y = Math.min(L.ride.y + L.ride.py + 40, bottom(L.clear) - high);
  return { lines, y, end: y + high };
}
function underSki(k: Kit): void {
  const { u } = k, { lines, y } = saying(k);
  lines.forEach((it, i) => text(k.p, it.s, k.mid, y + i * 10 * u, { sc: u, col: it.col, align: 'c', out: INK }));
}
/** How high you are and what the jump is worth so far. */
function airReadout(k: Kit): void {
  const { p, g, L, u } = k, r = g.rider;
  const y = Math.max(L.ride.y + L.ride.py - r.hgt - 46, L.clear.y + 54 * u);
  text(p, Math.round(r.hgt / 4) + 'FT', k.mid, y, { sc: u, col: CY, align: 'c', out: INK });
  if (r.airTricks > 0) {
    const worth = fmt(r.trickPts * r.airTricks * (g.run.trickyT > 0 ? 3 : 1));
    text(p, `X${r.airTricks}  ${worth}`, k.mid, y - 11 * u, { sc: u, col: YL, align: 'c', out: INK, wave: 1, t: k.t });
  }
}
