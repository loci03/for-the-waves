import { OR } from '../core/palette';
import { TAU, bearingOf, clamp, wrapPi } from '../core/math';
import { noise, plume, pop, sfx, shake, splashCrown } from './fx';
import type { Game, Heading, Isle, Pt } from './types';

/** The drawn sand edge, as a share of the island's nominal radius. */
export const COAST = 0.9;

/** Shoreline wobble in direction `a` (radians, 0 = east, clockwise with +y south). */
export function wobble(isle: Isle, a: number): number {
  const f = ((((a % TAU) + TAU) % TAU) / TAU) * 12;
  const i = Math.floor(f) % 12, fr = f - Math.floor(f);
  const w0 = isle.wob[i]!, w1 = isle.wob[(i + 1) % 12]!;
  return w0 + (w1 - w0) * fr * fr * (3 - 2 * fr);
}
/** Distance from the island's middle to the waterline, towards the offset (dx, dy). */
export function coastR(isle: Isle, dx: number, dy: number): number {
  return isle.r * COAST * wobble(isle, Math.atan2(dy, dx));
}

/** The island whose sheltering circle (radius + margin) covers this point, if any. */
export function landAhead(g: Game, wx: number, wy: number, margin: number): Isle | null {
  for (const isle of g.bay.isles) {
    const dx = wx - isle.wx, dy = wy - isle.wy, r = isle.r + margin;
    if (dx * dx + dy * dy < r * r) return isle;
  }
  return null;
}
/** Is there water here, and for `room` around it? By the sand as it is drawn, not by the circle round it. */
export function afloat(g: Game, wx: number, wy: number, room: number): boolean {
  return g.bay.isles.every((isle) => {
    const dx = wx - isle.wx, dy = wy - isle.wy, d = Math.hypot(dx, dy);
    return d > isle.r * 1.1 + room || d > coastR(isle, dx, dy) + room;
  });
}
/** The same for everything between two places. */
export function clearWay(g: Game, a: Pt, b: Pt, room: number): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b.wx - a.wx, b.wy - a.wy) / 30));
  for (let i = 0; i <= n; i++) if (!afloat(g, a.wx + ((b.wx - a.wx) * i) / n, a.wy + ((b.wy - a.wy) * i) / n, room)) return false;
  return true;
}
/** The nearest place to (wx, wy) with `room` between it and the sand: what swims goes round an island, not over it. */
export function offshore(g: Game, wx: number, wy: number, room: number): Pt {
  for (const isle of g.bay.isles) {
    const dx = wx - isle.wx, dy = wy - isle.wy, d = Math.hypot(dx, dy) || 1, least = coastR(isle, dx, dy) + room;
    if (d < least) return { wx: isle.wx + (dx / d) * least, wy: isle.wy + (dy / d) * least };
  }
  return { wx, wy };
}
/** Turns `o` away from a beach it is heading for. True once it is already on the sand. */
export function avoidLand(g: Game, o: Heading, dt: number, turnRate: number, lookahead: number): boolean {
  const ahead = landAhead(g, o.wx + Math.sin(o.h) * lookahead, o.wy - Math.cos(o.h) * lookahead, 30);
  if (ahead) {
    const away = bearingOf(o.wx - ahead.wx, o.wy - ahead.wy);
    o.h += clamp(wrapPi(away - o.h), -turnRate * dt, turnRate * dt);
  }
  return landAhead(g, o.wx, o.wy, -6) !== null;
}
/** A chaser piles into the sand and is out of the fight. The caller removes it. */
export function runAground(g: Game, o: Pt, label: string): void {
  splashCrown(g, o.wx, o.wy, 26, 120);
  plume(g, o.wx, o.wy, 16);
  shake(g, 3);
  sfx(g, 'bump');
  noise(g, 0.4, 0.24, 700, 160);
  pop(g, label, o.wx, o.wy, OR, 2);
}
