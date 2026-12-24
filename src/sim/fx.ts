import { AG, CY, FW, MG, YL } from '../core/palette';
import { TAU, clamp, follow } from '../core/math';
import type { Banner, Game, SfxId } from './types';

/* Everything here is looks and sound. It draws from `crng`, never `rng`. */

/* ---------- sound and touch ---------- */

export function sfx(g: Game, id: SfxId, a?: number, b?: number, c?: number, d?: boolean): void {
  g.cues.push({ k: 'sfx', id, a, b, c, d });
}
export function noise(g: Game, dur: number, vol: number, f0: number, f1: number): void {
  g.cues.push({ k: 'noise', dur, vol, f0, f1 });
}
export function tone(g: Game, f: number, dur: number, wave: 'square' | 'sine' | 'triangle' | 'sawtooth', vol: number): void {
  g.cues.push({ k: 'tone', f, dur, wave, vol });
}
export function buzz(g: Game, ms: number | number[]): void {
  g.cues.push({ k: 'buzz', ms });
}

/* ---------- time ---------- */

/** Run `fn` after `secs` of game time. Pausing the game pauses it too. */
export function later(g: Game, secs: number, fn: (g: Game) => void): void {
  g.timers.push({ t: secs, fn });
}
export function tickTimers(g: Game, dt: number): void {
  for (let i = g.timers.length - 1; i >= 0; i--) {
    const it = g.timers[i]!;
    it.t -= dt;
    if (it.t <= 0) { g.timers.splice(i, 1); it.fn(g); }
  }
}
export function slowmo(g: Game, secs: number): void { g.fx.slow = Math.max(g.fx.slow, secs); }
export function shake(g: Game, amt: number): void { g.fx.shake = Math.max(g.fx.shake, amt); }
export function flash(g: Game, amt: number, col: string = FW): void {
  g.fx.flash = Math.max(g.fx.flash, amt);
  g.fx.flashCol = col;
}

/* ---------- words ---------- */

const MAX_POPS = 14;
export function pop(g: Game, t: string, wx: number, wy: number, col: string = FW, sc = 1): void {
  const pops = g.fx.pops;
  if (pops.length >= MAX_POPS) pops.shift();
  pops.push({ t, wx, wy, col, sc, life: 1.1, rise: 0 });
}

const WARNING = '#ff2436';
/** A banner holds its place long enough to be read. Only warnings cut in line. */
const READ_TIME = 0.55;
export function banner(g: Game, t: string, col: string = CY, dur = 1.6, sub = ''): void {
  const fx = g.fx;
  const b: Banner = { t, col, life: dur, max: dur, sub, urgent: col === MG || col === WARNING || dur <= 1.1 };
  const cur = fx.banner;
  const busy = fx.zoneCard !== null || (cur !== null && (cur.urgent || cur.max - cur.life < READ_TIME));
  if (!b.urgent && busy) { fx.bannerNext = b; return; }
  fx.banner = b;
  fx.bannerNext = null;
}
function tickBanner(g: Game, dt: number): void {
  const fx = g.fx;
  if (fx.banner) {
    fx.banner.life -= dt;
    if (fx.banner.life <= 0) fx.banner = null;
  }
  const cur = fx.banner;
  if (fx.bannerNext && !fx.zoneCard && (!cur || (!cur.urgent && cur.max - cur.life >= READ_TIME))) {
    fx.banner = fx.bannerNext;
    fx.bannerNext = null;
  }
}

/* ---------- particles ---------- */

const MAX_PARTS = 900;
export function part(g: Game, wx: number, wy: number, vx: number, vy: number, z: number, vz: number, grav: number,
  life: number, col: string, sz: number): void {
  const parts = g.fx.parts;
  if (parts.length < MAX_PARTS) parts.push({ wx, wy, vx, vy, z, vz, g: grav, life, col, sz });
}
export function tickParts(g: Game, dt: number): void {
  const parts = g.fx.parts;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]!;
    p.life -= dt;
    if (p.life <= 0) { parts[i] = parts[parts.length - 1]!; parts.pop(); continue; }
    p.wx += p.vx * dt; p.wy += p.vy * dt;
    p.z += p.vz * dt; p.vz -= p.g * dt;
    if (p.z < 0) p.z = 0;
  }
}

/** A puff of droplets in every direction. */
export function spray(g: Game, wx: number, wy: number, n: number, col: string, pow: number, up: boolean): void {
  const r = g.crng;
  for (let i = 0; i < n; i++) {
    const a = r.angle();
    part(g, wx + r.rnd(-3, 3), wy + r.rnd(-3, 3), Math.cos(a) * pow * 0.4, Math.sin(a) * pow * 0.4,
      0, up ? r.rnd(20, 70) : r.rnd(0, 20), 180, r.rnd(0.25, 0.6), col, r.chance(0.3) ? 2 : 1);
  }
}
/** The ring of water a hull throws up when it lands. */
export function splashCrown(g: Game, wx: number, wy: number, n: number, pow: number): void {
  const r = g.crng;
  for (let i = 0; i < n; i++) {
    const a = r.angle();
    part(g, wx + Math.cos(a) * 4, wy + Math.sin(a) * 4, Math.cos(a) * pow * r.rnd(0.3, 0.8), Math.sin(a) * pow * r.rnd(0.3, 0.8),
      0, r.rnd(30, 90), 300, r.rnd(0.3, 0.7), r.chance(0.75) ? FW : CY, r.chance(0.4) ? 2 : 1);
  }
}
export function shockwave(g: Game, wx: number, wy: number, r: number, r1: number, life: number, col: string = FW): void {
  g.fx.shocks.push({ wx, wy, r, r1, t: 0, life, col });
}
/** A column of water where something big breaks the surface. */
export function plume(g: Game, wx: number, wy: number, size: number): void {
  const r = g.crng;
  g.fx.plumes.push({ wx, wy, t: 0, life: 0.7, size });
  shockwave(g, wx, wy, size * 0.2, size * 1.5, 0.6);
  for (let i = 0; i < Math.round(size * 0.7); i++) {
    const a = r.angle();
    part(g, wx + Math.cos(a) * r.rnd(2, size * 0.35), wy + Math.sin(a) * r.rnd(2, size * 0.25),
      Math.cos(a) * r.rnd(20, 90), Math.sin(a) * r.rnd(20, 90), r.rnd(0, size * 0.4), r.rnd(60, 150), 260,
      r.rnd(0.35, 0.75), r.chance(0.8) ? FW : CY, r.chance(0.45) ? 2 : 1);
  }
}
/** Two tonnes of shark coming through the surface: a flat sheet, a tall crown and two rings. */
export function sharkSplash(g: Game, wx: number, wy: number, pow = 1): void {
  const r = g.crng;
  shockwave(g, wx, wy, 6 * pow, 46 * pow, 0.55);
  shockwave(g, wx, wy, 3 * pow, 30 * pow, 0.4, CY);
  g.fx.plumes.push({ wx, wy, t: 0, life: 0.8, size: 22 * pow });
  for (let i = 0; i < Math.round(30 * pow); i++) {
    const a = r.angle(), sp = r.rnd(90, 240) * pow;
    part(g, wx + Math.cos(a) * r.rnd(2, 10), wy + Math.sin(a) * r.rnd(2, 8), Math.cos(a) * sp, Math.sin(a) * sp,
      r.rnd(0, 8), r.rnd(20, 70), 260, r.rnd(0.35, 0.8), r.chance(0.72) ? FW : CY, r.chance(0.5) ? 2 : 1);
  }
  for (let i = 0; i < Math.round(18 * pow); i++) {
    const a = r.angle();
    part(g, wx + Math.cos(a) * r.rnd(1, 12), wy + Math.sin(a) * r.rnd(1, 9), Math.cos(a) * r.rnd(10, 60), Math.sin(a) * r.rnd(10, 60),
      r.rnd(10, 46) * pow, r.rnd(120, 230), 300, r.rnd(0.45, 0.95), r.chance(0.8) ? FW : CY, r.chance(0.4) ? 2 : 1);
  }
  shake(g, 3 * pow);
}
const CONFETTI = [YL, CY, MG, AG, FW];
export function lapBurst(g: Game): void {
  const r = g.crng, { wx, wy } = g.rider;
  for (let i = 0; i < 46; i++) {
    const a = r.next() * TAU;
    part(g, wx, wy, Math.cos(a) * r.rnd(40, 170), Math.sin(a) * r.rnd(40, 170), r.rnd(0, 18), r.rnd(50, 160), 190,
      r.rnd(0.6, 1.2), CONFETTI[i % CONFETTI.length]!, r.chance(0.5) ? 2 : 1);
  }
  shockwave(g, wx, wy, 8, 80, 0.8, YL);
  shockwave(g, wx, wy, 4, 50, 0.6);
  slowmo(g, 0.3);
  flash(g, 0.16, YL);
  buzz(g, [20, 40, 60]);
}

/** Ages every short-lived effect. Shared by the ride, the title and the results screen. */
export function tickFx(g: Game, dt: number): void {
  const fx = g.fx;
  for (let i = fx.shocks.length - 1; i >= 0; i--) {
    const s = fx.shocks[i]!;
    s.t += dt;
    s.r = follow(s.r, s.r1, 5, dt);
    if (s.t >= s.life) fx.shocks.splice(i, 1);
  }
  for (let i = fx.plumes.length - 1; i >= 0; i--) {
    const p = fx.plumes[i]!;
    p.t += dt;
    if (p.t >= p.life) fx.plumes.splice(i, 1);
  }
  for (let i = fx.pops.length - 1; i >= 0; i--) {
    const p = fx.pops[i]!;
    p.life -= dt;
    p.rise += 44 * dt * clamp(p.life / 1.1, 0.15, 1);
    if (p.life <= 0) fx.pops.splice(i, 1);
  }
  tickBanner(g, dt);
  // the zone card shares its spot with the banner, so it waits for whatever is up
  if (fx.zoneCard && !fx.banner) {
    fx.zoneCard.t += dt;
    if (fx.zoneCard.t >= fx.zoneCard.dur) fx.zoneCard = null;
  }
  if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - dt * 14);
  if (fx.flash > 0) fx.flash = Math.max(0, fx.flash - dt * 1.6);
}
