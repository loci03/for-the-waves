import { CY, FW } from '../core/palette';
import { bearingOf, clamp, hypot2, lerp } from '../core/math';
import { flash, part, pop, sfx, splashCrown } from './fx';
import { landAhead } from './land';
import { curLevel } from './progress';
import type { Game } from './types';

/* What passes over your head. None of it can touch you, so it all draws from `crng`. */

export function stepSkyLife(g: Game, dt: number): void {
  stepStorm(g, dt);
  stepLeap(g, dt);
  stepFlock(g, dt);
  stepGulls(g, dt);
}

function stepStorm(g: Game, dt: number): void {
  if (curLevel(g).fx !== 'rain') return;
  g.boltT -= dt;
  if (g.boltT > 0) return;
  g.boltT = g.crng.rnd(6, 14);
  flash(g, 0.3, '#cfe4ff');
  sfx(g, 'thunder');
}

/** Two dolphins jump clean over you, now and then, in open water and with nothing on your tail. */
function stepLeap(g: Game, dt: number): void {
  const r = g.rider, c = g.crng;
  g.leapCd -= dt;
  if (g.leapCd <= 0 && !g.leap) {
    g.leapCd = c.rnd(22, 40);
    if (r.spd > 90 && g.shark.st === 'deep' && !landAhead(g, r.wx, r.wy, 150)) {
      const side = 95 * c.sign(), rx = Math.cos(r.h) * side, ry = Math.sin(r.h) * side;
      g.leap = {
        t: 0, dur: 1.15, showered: false, ax: r.wx - rx, ay: r.wy - ry,
        bx: r.wx + rx + Math.sin(r.h) * 40, by: r.wy + ry - Math.cos(r.h) * 40,
      };
      splashCrown(g, g.leap.ax, g.leap.ay, 10, 80);
      sfx(g, 'dolphin');
    }
  }
  const l = g.leap;
  if (!l) return;
  l.t += dt;
  if (l.t >= l.dur * 0.45 && !l.showered) {
    l.showered = true;
    for (let i = 0; i < 14; i++) {
      part(g, r.wx + c.rnd(-10, 10), r.wy + c.rnd(-10, 10), c.rnd(-25, 25), c.rnd(-25, 25), c.rnd(26, 42), 0, 200,
        c.rnd(0.4, 0.7), c.chance(0.6) ? FW : CY, 1);
    }
    pop(g, 'SPLASH!', r.wx, r.wy, CY, 1);
  }
  if (l.t >= l.dur) {
    splashCrown(g, l.bx, l.by, 10, 80);
    g.leap = null;
    sfx(g, 'dolphin');
  }
}

/** A flock crosses overhead, always heading for your next flag: look up and follow the birds. */
function stepFlock(g: Game, dt: number): void {
  const r = g.rider, c = g.crng;
  g.flockCd -= dt;
  if (g.flockCd <= 0 && !g.flock) {
    g.flockCd = c.rnd(14, 26);
    const flag = g.bay.cps[g.run.cpIdx];
    const a = flag ? bearingOf(flag.wx - r.wx, flag.wy - r.wy) : c.angle();
    const dx = Math.sin(a) * 430, dy = -Math.cos(a) * 430;
    const along = c.rnd(-30, 120), across = c.rnd(-60, 60);
    const mx = r.wx + Math.sin(r.h) * along + Math.cos(r.h) * across;
    const my = r.wy - Math.cos(r.h) * along + Math.sin(r.h) * across;
    g.flock = { t: 0, dur: 7, ax: mx - dx, ay: my - dy, bx: mx + dx, by: my + dy };
  }
  const f = g.flock;
  if (!f) return;
  f.t += dt;
  const p = f.t / f.dur;
  const near = hypot2(lerp(f.ax, f.bx, p) - r.wx, lerp(f.ay, f.by, p) - r.wy) < 160 * 160;
  if (c.chance(dt * (near ? 2.6 : 0.5))) sfx(g, 'gull');
  if (f.t >= f.dur) g.flock = null;
}

function stepGulls(g: Game, dt: number): void {
  const r = g.rider, c = g.crng;
  g.gullCd -= dt;
  if (g.gullCd <= 0) {
    g.gullCd = c.rnd(9, 20);
    const a = c.angle();
    g.gulls.push({ wx: r.wx + Math.sin(a) * 320, wy: r.wy - Math.cos(a) * 320, dir: c.angle(), t: 0, spook: 0 });
  }
  for (let i = g.gulls.length - 1; i >= 0; i--) {
    const b = g.gulls[i]!;
    b.t += dt;
    if (b.spook > 0) b.spook -= dt;
    const spd = 26 + 95 * clamp(b.spook / 1.8, 0, 1);
    b.wx += Math.sin(b.dir) * spd * dt;
    b.wy -= Math.cos(b.dir) * spd * dt;
    if (b.t > 26) g.gulls.splice(i, 1);
  }
}
