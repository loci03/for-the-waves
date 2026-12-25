import { TAU, bearingOf, clamp, hypot2 } from '../core/math';
import { WORLD_R } from './bay';
import { coastR } from './land';
import type { Bay, Game, Isle, Pt, Rail, Ring } from './types';

/* Where the grind rails go: different every run, but always somewhere a rail would make sense. */

type Path = Rail['pts'];
type Layout = (g: Game) => Path | null;

const STEP = 14;
/** Elbow room for a rail: how far its pipe stays from everything already in the bay. */
const ROOM = {
  start: 215, shore: 34, flag: 80, ramp: 46, wreck: 95, plane: 90, ring: 22, float: 26, kelp: 20, swimmer: 34, pod: 60,
  sail: 90, rail: 130,
} as const;

/** Scatters 7 to 12 rails around the bay, with a few rings to lead you on and off them. */
export function seedRails(g: Game): void {
  const styles: Layout[] = [alongShore, bendy, towardFun];
  const count = g.rng.int(7, 12), first = g.rng.int(0, 2);
  for (let i = 0; i < count; i++) {
    const path = findSpot(g, styles[(first + i) % 3]!, 80) ?? findSpot(g, openWater, 300);
    if (!path) continue;
    g.bay.rails.push(build(path, g.bay.rails.length));
    addRings(g, path);
  }
}
function findSpot(g: Game, layout: Layout, tries: number): Path | null {
  for (let i = 0; i < tries; i++) {
    const path = layout(g);
    if (path && fits(g.bay, path)) return path;
  }
  return null;
}
function build(pts: Path, id: number): Rail {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y));
  const len = cum[cum.length - 1]!, mid = middle(pts);
  return { k: 'rail', id, wx: mid.wx, wy: mid.wy, pts, cum, len, cd: 0 };
}

/* ---------- shapes ---------- */

/** Walks `len` from (0, 0), pointing wherever `heading` says at each share (0..1) of the way. */
function trace(len: number, heading: (u: number) => number): Path {
  const n = Math.round(len / STEP), step = len / n;
  const pts: Path = [{ x: 0, y: 0 }];
  for (let i = 0; i < n; i++) {
    const p = pts[i]!, h = heading((i + 0.5) / n);
    pts.push({ x: p.x + Math.sin(h) * step, y: p.y - Math.cos(h) * step });
  }
  return pts;
}
/** Slides a path so that its middle, or its last point, lands on (wx, wy). */
function moveTo(path: Path, wx: number, wy: number, by: 'middle' | 'end'): Path {
  const at = by === 'middle' ? middle(path) : { wx: path[path.length - 1]!.x, wy: path[path.length - 1]!.y };
  return path.map((p) => ({ x: p.x + wx - at.wx, y: p.y + wy - at.wy }));
}
function middle(path: Path): Pt {
  const a = path[Math.floor((path.length - 1) / 2)]!, b = path[Math.ceil((path.length - 1) / 2)]!;
  return { wx: (a.x + b.x) / 2, wy: (a.y + b.y) / 2 };
}
/** An S or one long sweep, gentle enough that the world can turn with the rider all the way round. */
function curve(g: Game, h: number): Path {
  const r = g.rng, side = r.sign();
  if (r.chance(0.6)) {
    const len = r.rnd(210, 300), swing = side * len * r.rnd(0.0014, 0.0018);
    return trace(len, (u) => h + swing * Math.sin(u * TAU));
  }
  const len = r.rnd(150, 290), turn = side * (len / r.rnd(125, 220));
  return trace(len, (u) => h + turn * (u - 0.5));
}

/* ---------- places ---------- */

/** Off an island's beach like a pier, bending with the shore. */
function alongShore(g: Game): Path | null {
  const r = g.rng, isle = r.pick(g.bay.isles), gap = r.rnd(42, 54), way = r.sign();
  const n = r.int(9, 18);
  const pts: Path = [];
  let a = r.angle();
  for (let i = 0; i <= n; i++) {
    const rad = smoothCoast(isle, a) + gap;
    pts.push({ x: isle.wx + Math.cos(a) * rad, y: isle.wy + Math.sin(a) * rad });
    a += (way * STEP) / rad;
  }
  return pts.every((p) => offShore(isle, p.x, p.y) <= 60) ? pts : null;
}
/** The coast with its small coves ironed out, so that a rail does not wriggle in and out of each one. */
function smoothCoast(isle: Isle, a: number): number {
  let sum = 0;
  for (let k = -3; k <= 3; k++) sum += coastR(isle, Math.cos(a + k * 0.22), Math.sin(a + k * 0.22));
  return sum / 7;
}
const offShore = (isle: Isle, x: number, y: number): number =>
  Math.hypot(x - isle.wx, y - isle.wy) - coastR(isle, x - isle.wx, y - isle.wy);

/** Bends in open water, beside a line of buoys or a ramp park when there is room. */
function bendy(g: Game): Path | null {
  const r = g.rng, { buoys, ramps } = g.bay;
  if (r.chance(0.5)) {
    // slaloms are laid four buoys at a time
    const i = r.int(0, buoys.length / 4 - 1) * 4, a = buoys[i]!, b = buoys[i + 3]!;
    const h = bearingOf(b.wx - a.wx, b.wy - a.wy), out = r.sign() * r.rnd(55, 105);
    const wx = (a.wx + b.wx) / 2 + Math.cos(h) * out, wy = (a.wy + b.wy) / 2 + Math.sin(h) * out;
    return moveTo(curve(g, h + r.rnd(-0.12, 0.12)), wx, wy, 'middle');
  }
  const park = r.pick(ramps);
  if (!park.mega || park.onWing) return null;
  const h = park.face, out = r.sign() * r.rnd(130, 230), on = r.rnd(-80, 180);
  const wx = park.wx + Math.sin(h) * on + Math.cos(h) * out, wy = park.wy - Math.cos(h) * on + Math.sin(h) * out;
  return moveTo(curve(g, h + r.rnd(-0.4, 0.4)), wx, wy, 'middle');
}
function openWater(g: Game): Path {
  const r = g.rng, a = r.angle(), d = r.rnd(320, 2000);
  return moveTo(curve(g, r.angle()), Math.sin(a) * d, -Math.cos(a) * d, 'middle');
}

/** A straight one, aimed so that the jump off its end sets you up for a ramp or a line of rings. */
function towardFun(g: Game): Path | null {
  const r = g.rng, len = r.rnd(112, 200);
  const at = r.chance(0.65) ? r.pick(g.bay.ramps) : ringLine(g.bay.rings, r.int(0, g.bay.rings.length - 2));
  if (!at || ('onWing' in at && at.onWing)) return null;
  const h = 'face' in at ? at.face : at.h, back = 'face' in at ? r.rnd(155, 200) : r.rnd(105, 135);
  return moveTo(trace(len, () => h), at.wx - Math.sin(h) * back, at.wy + Math.cos(h) * back, 'end');
}
/** The ring at `i`, and where its line heads, if a line on the water starts there. */
function ringLine(rings: Ring[], i: number): (Pt & { h: number }) | null {
  const a = rings[i]!, b = rings[i + 1]!, before = rings[i - 1];
  const apart = Math.hypot(b.wx - a.wx, b.wy - a.wy);
  if (a.air || b.air || apart < 20 || apart > 34) return null;
  if (before && Math.hypot(before.wx - a.wx, before.wy - a.wy) < 60) return null;
  return { wx: a.wx, wy: a.wy, h: bearingOf(b.wx - a.wx, b.wy - a.wy) };
}

/* ---------- does it belong there? ---------- */

function fits(bay: Bay, path: Path): boolean {
  if (!path.every((p) => inOpen(bay, p.x, p.y, ROOM.shore) && Math.hypot(p.x, p.y) > ROOM.start)) return false;
  const n = path.length - 1;
  if (!runOff(bay, path[n]!, path[n - 1]!) || !runOff(bay, path[0]!, path[1]!)) return false;
  return clearOf(path, bay.cps, ROOM.flag) && clearOf(path, bay.ramps, ROOM.ramp)
    && clearOf(path, bay.wrecks, ROOM.wreck) && clearOf(path, bay.planes, ROOM.plane)
    && clearOf(path, bay.rings, ROOM.ring) && clearOf(path, bay.buoys, ROOM.float) && clearOf(path, bay.logs, ROOM.float)
    && clearOf(path, bay.kelp, ROOM.kelp) && clearOf(path, bay.swimmers, ROOM.swimmer)
    && clearOf(path, bay.pods, ROOM.pod) && clearOf(path, bay.sails, ROOM.sail)
    && bay.rails.every((o) => o.pts.every((q) => distTo(path, q.x, q.y) > ROOM.rail));
}
function inOpen(bay: Bay, x: number, y: number, room: number): boolean {
  if (Math.hypot(x, y) > WORLD_R - 150) return false;
  return bay.isles.every((isle) => {
    const far = isle.r * 1.05 + room;
    return hypot2(x - isle.wx, y - isle.wy) > far * far || offShore(isle, x, y) > room;
  });
}
/** The jump off either end has to come down on water. */
function runOff(bay: Bay, end: Path[number], prev: Path[number]): boolean {
  const len = Math.hypot(end.x - prev.x, end.y - prev.y), ux = (end.x - prev.x) / len, uy = (end.y - prev.y) / len;
  for (let d = 40; d <= 200; d += 40) if (!inOpen(bay, end.x + ux * d, end.y + uy * d, 20)) return false;
  return true;
}
function clearOf(path: Path, things: readonly Pt[], room: number): boolean {
  const mid = middle(path), reach = (path.length * STEP) / 2 + STEP + room;
  return things.every((o) => hypot2(o.wx - mid.wx, o.wy - mid.wy) > reach * reach || distTo(path, o.wx, o.wy) > room);
}
function distTo(path: Path, x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const p = path[i]!, q = path[i + 1]!, dx = q.x - p.x, dy = q.y - p.y;
    const t = clamp(((x - p.x) * dx + (y - p.y) * dy) / hypot2(dx, dy), 0, 1);
    best = Math.min(best, hypot2(p.x + dx * t - x, p.y + dy * t - y));
  }
  return Math.sqrt(best);
}

/* ---------- the rings that show the way ---------- */

/** Three on the water up to the start, three in the air over the jump off the end, where there is room. */
function addRings(g: Game, path: Path): void {
  const n = path.length - 1;
  if (g.rng.chance(0.6)) trio(g.bay, path[0]!, path[1]!, 64, false);
  if (g.rng.chance(0.8)) trio(g.bay, path[n]!, path[n - 1]!, 44, true);
}
function trio(bay: Bay, end: Path[number], prev: Path[number], from: number, air: boolean): void {
  const h = bearingOf(end.x - prev.x, end.y - prev.y);
  const rings: Ring[] = [0, 1, 2].map((j) => ({
    k: 'ring', wx: end.x + Math.sin(h) * (from + j * 26), wy: end.y - Math.cos(h) * (from + j * 26),
    air, taken: false, rT: 0, bloom: false, temp: false,
  }));
  const free = (o: Pt, things: readonly Pt[], room: number): boolean =>
    things.every((t) => hypot2(t.wx - o.wx, t.wy - o.wy) > room * room);
  const ok = rings.every((o) => inOpen(bay, o.wx, o.wy, 20) && free(o, bay.rings, 24) && free(o, bay.ramps, 42)
    && free(o, bay.buoys, 24) && free(o, bay.logs, 24) && free(o, bay.wrecks, 70) && free(o, bay.planes, 70)
    && bay.rails.every((rail) => rail.pts.includes(end) || distTo(rail.pts, o.wx, o.wy) > 30));
  if (ok) bay.rings.push(...rings);
}
