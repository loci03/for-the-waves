import { Rng } from '../core/rng';
import { TAU, lerp } from '../core/math';
import type { Bay, Isle, Pt, Ramp, Ring, SkiBoat } from './types';

export const WORLD_R = 2400, DEEP_R = 2600;
export const HOME = { wx: -340, wy: 320, r: 90 } as const;
/** How many different swimsuits there are to draw (see art/people.ts). */
export const BEACH_LOOKS = 10;

/** The map is always the same: this seed is the bay everyone has learned to ride. */
const BAY_SEED = 73;

const ring = (wx: number, wy: number, air = false): Ring =>
  ({ k: 'ring', wx, wy, air, taken: false, rT: 0, bloom: false, temp: false });
const ramp = (wx: number, wy: number, face: number, mega: boolean, onWing = false): Ramp =>
  ({ k: 'ramp', wx, wy, face, mega, onWing, hitT: -99 });

/** Compass offset: `along` ahead and `across` to the right of someone facing `h` at (x, y). */
const off = (x: number, y: number, h: number, along: number, across = 0): Pt => ({
  wx: x + Math.sin(h) * along + Math.cos(h) * across,
  wy: y - Math.cos(h) * along + Math.sin(h) * across,
});

/**
 * Lays out the bay. The order of the random draws IS the map, so anything new is
 * appended after what is here or placed by its own numbers.
 * `towPhase` starts the water-skiers at different points of their swing.
 */
export function buildBay(towPhase: Rng): Bay {
  const r = new Rng(BAY_SEED);
  const bay: Bay = {
    isles: [], cps: [], rings: [], ramps: [], rails: [], buoys: [], logs: [], kelp: [], pods: [], fish: [],
    swimmers: [], wrecks: [], planes: [], sails: [], boats: [], skiboats: [], crates: [],
  };
  const polar = (d: number, a: number): [number, number] => [Math.sin(a) * d, -Math.cos(a) * d];
  /** Somewhere in the bay between `near` and `near + span` from the middle. */
  const spot = (near: number, span: number): [number, number] => {
    const a = r.next() * TAU;
    return polar(near + r.next() * span, a);
  };
  const clear = (wx: number, wy: number, margin: number): boolean =>
    bay.isles.every((o) => Math.hypot(wx - o.wx, wy - o.wy) >= o.r + margin);
  const isle = (wx: number, wy: number, rad: number, name = '', kind: 'light' | 'home' | '' = ''): void => {
    const shape = drawIsle(r, rad);
    bay.isles.push({
      k: 'island', id: bay.isles.length, wx, wy, r: rad, name,
      lighthouse: kind === 'light', home: kind === 'home', ...shape,
    });
  };

  // eight flags on a tilted ellipse
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - 0.4;
    bay.cps.push({ k: 'cp', idx: i, wx: 150 + Math.sin(a) * 1150, wy: -100 - Math.cos(a) * 850 });
  }

  // islands, clear of the start and of the course
  isle(900, -1500, 55, 'THE LIGHT', 'light');
  isle(HOME.wx, HOME.wy, HOME.r, 'HOME CAY', 'home');
  for (let tries = 0; bay.isles.length < 11 && tries < 400; tries++) {
    const [wx, wy] = spot(500, 1800);
    const rad = 40 + r.next() * 80;
    if (Math.hypot(wx, wy) < 420) continue;
    if (bay.cps.some((c) => Math.hypot(wx - c.wx, wy - c.wy) < rad + 220)) continue;
    if (bay.isles.some((o) => Math.hypot(wx - o.wx, wy - o.wy) < rad + o.r + 180)) continue;
    isle(wx, wy, rad);
  }

  // ramp parks: a mega ramp between two kickers, rings leading in and hanging over the jump
  for (const [dist, count] of [[550, 4], [1250, 6], [1950, 6]] as const) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + r.rnd(-0.2, 0.2) + dist;
      const px = Math.sin(a) * dist + r.rnd(-80, 80), py = -Math.cos(a) * dist + r.rnd(-80, 80);
      if (!clear(px, py, 140)) continue;
      const face = r.rnd(0, TAU);
      bay.ramps.push(ramp(px, py, face, true));
      const right = off(px, py, face, 0, 70), left = off(px, py, face, 0, -70);
      bay.ramps.push(ramp(right.wx, right.wy, face + r.rnd(-0.4, 0.4), false));
      bay.ramps.push(ramp(left.wx, left.wy, face + r.rnd(-0.4, 0.4), false));
      for (let j = 0; j < 5; j++) { const p = off(px, py, face, 48 + j * 24); bay.rings.push(ring(p.wx, p.wy, true)); }
      for (let j = 0; j < 4; j++) {
        const back = off(px, py, face, -(60 + j * 26));
        const jx = r.rnd(-14, 14), jy = r.rnd(-14, 14);
        bay.rings.push(ring(back.wx + Math.cos(face) * jx, back.wy + Math.sin(face) * jy));
      }
    }
  }

  // two short ring lines between each pair of flags
  for (let i = 0; i < 8; i++) {
    const a = bay.cps[i]!, b = bay.cps[(i + 1) % 8]!;
    const dx = b.wx - a.wx, dy = b.wy - a.wy, len = Math.hypot(dx, dy);
    for (let third = 1; third <= 2; third++) {
      const mx = lerp(a.wx, b.wx, third / 3), my = lerp(a.wy, b.wy, third / 3);
      for (let j = -2; j <= 2; j++) bay.rings.push(ring(mx + (dx / len) * j * 26, my + (dy / len) * j * 26));
    }
  }
  // loose ring lines, some of them snaking
  for (let i = 0; i < 24; i++) {
    const [wx, wy] = spot(260, 1950);
    if (!clear(wx, wy, 60)) continue;
    const dir = r.next() * TAU, snake = r.next() < 0.4;
    for (let j = 0; j < 5; j++) {
      const p = off(wx, wy, dir, j * 26, snake ? Math.sin(j * 1.1) * 30 : 0);
      bay.rings.push(ring(p.wx, p.wy));
    }
  }
  // ring circles
  for (let i = 0; i < 6; i++) {
    const [wx, wy] = spot(400, 1700);
    if (!clear(wx, wy, 80)) continue;
    for (let j = 0; j < 8; j++) { const p = off(wx, wy, (j / 8) * TAU, 42); bay.rings.push(ring(p.wx, p.wy)); }
  }
  // buoy slaloms
  for (let i = 0; i < 6; i++) {
    const [wx, wy] = spot(350, 1800);
    if (!clear(wx, wy, 90)) continue;
    const dir = r.next() * TAU;
    for (let j = 0; j < 4; j++) bay.buoys.push({ k: 'buoy', nm: false, ...off(wx, wy, dir, j * 70) });
  }
  // log drifts
  for (let i = 0; i < 8; i++) {
    const [wx, wy] = spot(400, 1900);
    if (!clear(wx, wy, 70)) continue;
    for (let j = 0; j < 3; j++) bay.logs.push({ k: 'log', nm: false, wx: wx + r.rnd(-60, 60), wy: wy + r.rnd(-60, 60) });
  }
  for (let i = 0; i < 26; i++) {
    const [wx, wy] = spot(300, 2000);
    if (clear(wx, wy, 50)) bay.kelp.push({ k: 'kelp', wx, wy, v: r.next() < 0.5 ? 0 : 1 });
  }
  // dolphin pods
  for (let i = 0; i < 5; i++) {
    const [wx, wy] = polar(350 + r.next() * 1400, (i / 5) * TAU + 0.7);
    bay.pods.push({ k: 'pod', wx, wy, t: r.next() * 9, active: 0 });
  }
  // swimmers off Home Cay
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    const wx = HOME.wx + Math.sin(a) * (HOME.r + 40), wy = HOME.wy - Math.cos(a) * (HOME.r + 34);
    bay.swimmers.push({
      k: 'swim', wx, wy, hx: wx, hy: wy, ph: r.next() * 6, cd: 0, look: Math.floor(r.next() * BEACH_LOOKS),
      panic: 0, said: false, hide: 0,
    });
  }

  // the wreck of the SEA WOLF, with a ring trail in and more over the jump
  const wreck = { wx: -1180, wy: -980, ang: -0.55 };
  bay.wrecks.push({ k: 'wreck', ...wreck });
  for (let j = 0; j < 6; j++) { const p = off(wreck.wx, wreck.wy, wreck.ang, -(150 + j * 30)); bay.rings.push(ring(p.wx, p.wy)); }
  for (let j = 0; j < 5; j++) { const p = off(wreck.wx, wreck.wy, wreck.ang, 95 + j * 34); bay.rings.push(ring(p.wx, p.wy, true)); }

  // two airliners that came down together: each wing is a ramp, each nose is a rail
  const crash = { wx: 980, wy: 1180 };
  for (const pl of [{ dx: -34, dy: -18, ang: 0.62, variant: 0 }, { dx: 40, dy: 26, ang: 2.55, variant: 1 }] as const) {
    const wx = crash.wx + pl.dx, wy = crash.wy + pl.dy;
    bay.planes.push({ k: 'plane', wx, wy, ang: pl.ang, variant: pl.variant, cd: 0 });
    // the broken one has lost its right wing
    for (const side of pl.variant === 0 ? [-1, 1] : [-1]) {
      const p = off(wx, wy, pl.ang, 2, side * 26);
      bay.ramps.push(ramp(p.wx, p.wy, pl.ang + (side * Math.PI) / 2, pl.variant === 0, true));
    }
    for (let j = 0; j < 5; j++) bay.logs.push({ k: 'log', nm: false, ...off(wx, wy, pl.ang, -(70 + j * 26), ((j % 3) - 1) * 22) });
  }
  for (let j = 0; j < 7; j++) bay.rings.push(ring(crash.wx - 150 + j * 44, crash.wy - 120 + j * 40));
  for (let j = 0; j < 5; j++) bay.rings.push(ring(crash.wx + 30 + j * 30, crash.wy - 190 + j * 12, true));

  // lone kickers with three rings over each
  for (let i = 0; i < 24; i++) {
    const [wx, wy] = spot(320, 1900);
    const face = r.next() * TAU, mega = r.next() < 0.25;
    if (!clear(wx, wy, 70)) continue;
    bay.ramps.push(ramp(wx, wy, face, mega));
    for (let j = 0; j < 3; j++) { const p = off(wx, wy, face, 44 + j * 24); bay.rings.push(ring(p.wx, p.wy, true)); }
  }

  for (const [wx, wy, h] of [[650, 500, 2.2], [-950, -750, 5.4], [1450, -300, 0.7], [-1500, 900, 3.6], [300, -1850, 4.9]] as const) {
    bay.sails.push({ k: 'sail', wx, wy, h, cd: 0 });
  }
  // baitfish
  for (let i = 0; i < 7; i++) {
    const [wx, wy] = spot(420, 1700);
    if (!clear(wx, wy, 130)) continue;
    bay.fish.push({ k: 'fish', wx, wy, h: r.next() * TAU, t: r.next() * 9, n: 5 + Math.floor(r.next() * 4), scatter: 0, seed: r.next() * 999, gone: 0 });
  }
  for (const [wx, wy, h] of [[-400, -900, 1.1], [1200, 650, 4.4]] as const) {
    bay.boats.push({ k: 'boat', wx, wy, h, cd: 0, rampCd: 0, segT: 0, segs: [], passed: false, gone: 0 });
  }
  for (const [wx, wy, h] of [[-1250, 250, 2.6], [820, -1450, 5.1], [-250, 1350, 1.3]] as const) {
    bay.skiboats.push(towBoat(wx, wy, h, towPhase));
  }
  return bay;
}

const ROPE = 78;
function towBoat(wx: number, wy: number, h: number, phase: Rng): SkiBoat {
  return {
    k: 'skiboat', wx, wy, h, cd: 0, rampCd: 0, cut: false, helpT: 0, segT: 0, segs: [], swing: phase.angle(), rope: ROPE,
    air: 0, hop: 0, whoop: phase.rnd(3, 8), down: 0, lean: 0, jumped: false,
    skx: wx - Math.sin(h) * ROPE, sky: wy + Math.cos(h) * ROPE,
  };
}

/**
 * Picks an island's coastline and palms. The classic painted its islands a pixel at a
 * time from the same random stream that places the rest of the bay, one draw per
 * jungle pixel. The bay everyone knows depends on those draws, so they are still made.
 */
function drawIsle(r: Rng, rad: number): Pick<Isle, 'wob' | 'palms'> {
  const wob: number[] = [];
  for (let i = 0; i < 12; i++) wob.push(0.82 + r.next() * 0.3);
  const size = rad * 2 + (Math.round(rad * 1.05) + 8) * 2;
  const hgt = Math.round(size * 0.78);
  const cx = size / 2, cy = hgt / 2, ry = rad * 0.72;
  const edge = (a: number): number => {
    const f = ((((a % TAU) + TAU) % TAU) / TAU) * 12;
    const i = Math.floor(f) % 12, fr = f - Math.floor(f);
    return lerp(wob[i]!, wob[(i + 1) % 12]!, fr * fr * (3 - 2 * fr));
  };
  for (let y = 0; y < hgt; y++) {
    const dy = (y - cy) / ry;
    if (Math.abs(dy) > 0.71) continue;
    for (let x = 0; x < size; x++) {
      const dx = (x - cx) / rad;
      if (Math.sqrt(dx * dx + dy * dy) / edge(Math.atan2(dy, dx)) <= 0.62) r.next();
    }
  }
  const palms = [];
  const count = rad > 60 ? 3 : rad > 40 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const x = -rad * 0.5 + r.next() * rad;
    const y = -ry * 0.6 + r.next() * ry * 0.7;
    palms.push({ x, y, s: rad > 55 ? 2 : 1, lean: i % 2 ? 1 : -1 });
  }
  return { wob, palms };
}
