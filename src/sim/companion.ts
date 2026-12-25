import { AG, FW } from '../core/palette';
import { clamp, follow, hypot2, lerp } from '../core/math';
import { banner, flash, part, pop, sfx, shake, slowmo, splashCrown } from './fx';
import { offshore } from './land';
import type { Companion, Game } from './types';

const STAYS = 120;
/** One porpoising cycle, and the share of it spent in the air. */
const CYCLE = 1.7, AIRBORNE = 0.55;
/** The sacrifice scene: how long it is, and the moments they meet and it starts to fade. */
const SCENE = 2.2, MEET = 0.42, FADE = 0.62;

export function befriend(g: Game): void {
  const { wx, wy } = g.rider;
  g.comp = { t: STAYS, wx, wy, ph: 0, side: 1, arc: 0, wasUp: false, dead: 0, sx: wx, sy: wy };
  sfx(g, 'compJoin');
}

export function stepCompanion(g: Game, dt: number): void {
  stepSacrifice(g, dt);
  const d = g.comp;
  if (!d) return;
  if (d.dead > 0) {
    d.dead -= dt;
    if (d.dead <= 0) g.comp = null;
    return;
  }
  d.t -= dt;
  d.ph += dt;
  keepPace(g, d, dt);
  porpoise(g, d, dt);
  // no barracuda gets near you while it is around
  for (const b of g.barras) {
    if (b.st !== 'follow' || hypot2(b.wx - d.wx, b.wy - d.wy) >= 60 * 60) continue;
    b.st = 'patrol'; b.cd = 4;
    pop(g, 'SHOO!', d.wx, d.wy, AG, 1);
  }
  if (d.t <= 0) { g.comp = null; banner(g, 'YOUR FRIEND SWIMS OFF', AG, 1.6); }
}
/** It swims just behind your shoulder. */
function keepPace(g: Game, d: Companion, dt: number): void {
  const r = g.rider, across = 30 * d.side;
  d.wx = follow(d.wx, r.wx + Math.cos(r.h) * across - Math.sin(r.h) * 4, 5, dt);
  d.wy = follow(d.wy, r.wy + Math.sin(r.h) * across + Math.cos(r.h) * 4, 5, dt);
}
function porpoise(g: Game, d: Companion, dt: number): void {
  const c = g.crng, p = (d.ph % CYCLE) / CYCLE;
  d.arc = p < AIRBORNE ? Math.sin((p / AIRBORNE) * Math.PI) * 26 : 0;
  const up = d.arc > 1;
  if (up && !d.wasUp) { splashCrown(g, d.wx, d.wy, 6, 45); sfx(g, 'barraSplash'); }
  if (!up && d.wasUp) { splashCrown(g, d.wx, d.wy, 8, 55); if (c.chance(0.35)) sfx(g, 'dolphin'); }
  d.wasUp = up;
  if (up && c.chance(dt * 14)) {
    part(g, d.wx + c.rnd(-5, 5), d.wy + c.rnd(-5, 5), c.rnd(-14, 14), c.rnd(-14, 14), d.arc * 0.7, -12, 130, 0.35, FW, 1);
  }
  if (!up && c.chance(dt * 10)) part(g, d.wx, d.wy, c.rnd(-10, 10), c.rnd(-10, 10), 0, 10, 60, 0.3, FW, 1);
}

/** The dolphin friend takes the bite for you, once. True if it did. */
export function companionSaves(g: Game): boolean {
  const d = g.comp, r = g.rider, k = g.shark;
  if (!d || d.dead > 0) return false;
  const fx = Math.sin(r.h), fy = -Math.cos(r.h);
  d.dead = SCENE; d.sx = d.wx; d.sy = d.wy;
  const from = offshore(g, (k.charge ? k.wx : k.lwx) || r.wx + fx * 96, (k.charge ? k.wy : k.lwy) || r.wy + fy * 96, 30);
  g.sac = { t: 0, dur: SCENE, dx0: d.wx, dy0: d.wy, mx: r.wx + fx * 34, my: r.wy + fy * 34, sx0: from.wx, sy0: from.wy };
  k.stun = SCENE;
  slowmo(g, 1.5);
  flash(g, 0.3, AG);
  shake(g, 6);
  banner(g, 'IT TOOK THE HIT', AG, 2.6, 'YOUR FRIEND SAVED YOU');
  sfx(g, 'sacrifice');
  return true;
}
/** Thrown clear of the jaws, it comes apart into light. */
function stepSacrifice(g: Game, dt: number): void {
  const s = g.sac, c = g.crng;
  if (!s) return;
  s.t += dt;
  const p = s.t / s.dur;
  if (p >= 1) { g.sac = null; return; }
  if (p <= FADE || !c.chance(dt * 42)) return;
  const q = clamp((p - MEET) / (1 - MEET), 0, 1);
  const wx = lerp(s.mx, s.mx + (s.mx - s.sx0) * 0.25, q), wy = lerp(s.my, s.my + (s.my - s.sy0) * 0.25, q);
  part(g, wx + c.rnd(-10, 10), wy + c.rnd(-10, 10), c.rnd(-24, 24), c.rnd(-24, 24), (34 + Math.sin(q * Math.PI) * 22) * 0.7,
    20, 60, 0.7, c.chance(0.6) ? AG : FW, 2);
}
