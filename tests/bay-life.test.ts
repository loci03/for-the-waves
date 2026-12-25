import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { buildBay } from '../src/sim/bay';
import { createGame, startRun, step } from '../src/sim/game';
import { coastR } from '../src/sim/land';
import { hop } from '../src/sim/rider';
import { hopOff } from '../src/sim/grind';
import { queueTrick } from '../src/sim/tricks';
import { seedRails } from '../src/sim/rails';
import type { Bay, Game, Pt, Rail } from '../src/sim/types';

const DT = 1 / 120;
/** A run with nobody else on the water, so that only the bay itself can touch the rider. */
function calm(seed = 1): Game {
  const g = startRun({ seed });
  g.npcs = []; g.gators = []; g.barras = []; g.beach = [];
  g.raiderCd = g.pinkCd = g.crateCd = g.run.cycleT = 9999;
  g.shark.ambCd = g.shark.cameoCd = g.shark.prowlCd = 9999;
  return g;
}
const ride = (g: Game, secs: number, each?: () => boolean | void): void => {
  for (let t = 0; t < secs; t += DT) { step(g, DT); if (each?.()) return; }
};
/** Puts the rider `back` behind and `side` to the right of a point, riding along `h`. */
function place(g: Game, at: Pt, h: number, back = 0, side = 0, spd = 160): void {
  const r = g.rider;
  r.wx = at.wx - Math.sin(h) * back + Math.cos(h) * side;
  r.wy = at.wy + Math.cos(h) * back + Math.sin(h) * side;
  r.h = h; r.spd = spd; r.velx = Math.sin(h) * spd; r.vely = -Math.cos(h) * spd;
}
const said = (g: Game, words: string): boolean => g.fx.pops.some((p) => p.t.includes(words));
const bannerSaid = (g: Game, words: string): boolean => [g.fx.banner, g.fx.bannerNext].some((b) => b?.t.includes(words));
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

describe('ramps', () => {
  it('throws you off the end when you ride up one, and pays', () => {
    const g = calm(), ramp = g.bay.ramps.find((e) => e.mega && !e.onWing)!;
    g.bay.ramps = [ramp];
    place(g, ramp, ramp.face, 40);
    ride(g, 1, () => g.rider.air);
    expect(said(g, 'MEGA AIR!')).toBe(true);
    let top = 0;
    ride(g, 1, () => { top = Math.max(top, g.rider.hgt); });
    expect(top).toBeGreaterThan(60);
  });
  it('bumps you when you come at it from the side', () => {
    const g = calm(), ramp = g.bay.ramps.find((e) => e.mega && !e.onWing)!;
    g.bay.ramps = [ramp];
    place(g, ramp, ramp.face + Math.PI / 2, 30);
    ride(g, 1, () => said(g, 'BUMP!'));
    expect(said(g, 'BUMP!')).toBe(true);
    expect(g.rider.air).toBe(false);
    expect(g.rider.spd).toBeLessThan(130);
  });
  it('makes the wreck a ramp from the bow and a wall from the stern', () => {
    const g = calm(), wreck = g.bay.wrecks[0]!;
    place(g, wreck, wreck.ang, 90);
    ride(g, 1, () => g.rider.air);
    expect(said(g, 'SHIPWRECK AIR!')).toBe(true);
    ride(g, 0.8);
    expect(g.rider.wipeT).toBe(0);

    const b = calm();
    place(b, wreck, wreck.ang + Math.PI, 90);
    ride(b, 1, () => b.rider.wipeT > 0);
    expect(bannerSaid(b, 'WRECKED!')).toBe(true);
  });
});

describe('buoys', () => {
  it('pays for a near miss once, and a hit hurts', () => {
    const g = calm(), buoy = g.bay.buoys[0]!;
    g.bay.buoys = [buoy]; g.bay.logs = [];
    place(g, buoy, 0.4, 60, 14);
    ride(g, 0.8);
    expect(g.fx.pops.filter((p) => p.t === 'CLOSE! +150').length).toBe(1);
    expect(g.rider.wipeT).toBe(0);
    place(g, buoy, 0.4, 60);
    ride(g, 0.8);
    expect(g.rider.wipeT).toBeGreaterThan(0);
  });
});

describe('the flags', () => {
  it('counts them in order, and the eighth is a lap', () => {
    const g = calm();
    place(g, g.bay.cps[3]!, 0, 0);
    step(g, DT);
    expect(g.run.cpIdx, 'only the next flag counts').toBe(0);
    for (let i = 0; i < 8; i++) {
      const before = g.run.score;
      place(g, g.bay.cps[i]!, 0, 20);
      step(g, DT);
      expect(said(g, `FLAG ${i + 1}/8  +500`)).toBe(true);
      expect(g.run.score - before).toBeGreaterThanOrEqual(i === 7 ? 10500 : 500);
      expect(g.run.cpIdx).toBe((i + 1) % 8);
    }
    expect(g.run.laps).toBe(1);
  });
});

describe('running aground', () => {
  it('happens where the sand is drawn, from every side, and never leaves you on land', () => {
    for (let k = 0; k < 16; k++) {
      const g = calm(), isle = g.bay.isles.find((e) => e.home)!;
      g.bay.swimmers = []; g.bay.buoys = []; g.bay.logs = []; g.bay.ramps = []; g.bay.rails = [];
      const h = (k / 16) * Math.PI * 2;
      place(g, isle, h, 190);
      const gap = (): number => {
        const dx = g.rider.wx - isle.wx, dy = g.rider.wy - isle.wy;
        return Math.hypot(dx, dy) - coastR(isle, dx, dy);
      };
      let last = Infinity;
      ride(g, 2, () => { if (g.rider.wipeT > 0) return true; last = gap(); });
      expect(bannerSaid(g, 'RAN AGROUND!'), `from ${k}`).toBe(true);
      expect(last, `from ${k}`).toBeLessThan(8);
      let least = Infinity;
      ride(g, 6, () => { least = Math.min(least, gap()); });
      expect(least, `from ${k}`).toBeGreaterThan(5);
      expect(gap(), 'it slides off along the beach and rides on').toBeGreaterThan(40);
    }
  });
});

describe('boats', () => {
  it('pays for a slide down a sailboat, then throws you off the end', () => {
    const g = calm(), boat = g.bay.sails[0]!;
    place(g, boat, boat.h, 40);
    g.rider.air = true; g.rider.hgt = 16; g.rider.vh = -20;
    step(g, DT);
    expect(g.rider.grind?.on).toBe(boat);
    const before = g.run.score;
    ride(g, 2, () => !g.rider.grind);
    expect(g.run.score - before).toBeGreaterThan(500);
    expect(said(g, 'RAIL GRIND +')).toBe(true);
    expect(g.rider.vh).toBe(120);
  });
  it('makes you wear the hull if you come in on the water', () => {
    const g = calm(), boat = g.bay.sails[0]!;
    place(g, boat, boat.h + Math.PI / 2, 60);
    ride(g, 1);
    expect(g.rider.wipeT).toBeGreaterThan(0);
  });
  it('lets you ride an airliner nose more than once', () => {
    const g = calm(), plane = g.bay.planes[0]!;
    for (let i = 0; i < 2; i++) {
      place(g, plane, plane.ang, -6);
      Object.assign(g.rider, { air: true, hgt: 16, vh: -20 });
      step(g, DT);
      expect(g.rider.grind?.on).toBe(plane);
      ride(g, 2, () => !g.rider.grind);
      expect(said(g, 'NOSE RAIL +')).toBe(true);
      place(g, { wx: 0, wy: 0 }, 0);
      ride(g, 1.5);
    }
  });
  it('launches you off the stern of a speedboat', () => {
    const g = calm(), boat = g.bay.boats[0]!;
    place(g, boat, boat.h, 75, 0, 200);
    ride(g, 1.5, () => g.rider.air);
    expect(said(g, 'BOAT LAUNCH!')).toBe(true);
    ride(g, 1);
    expect(g.rider.wipeT, 'and clear over her hull').toBe(0);
  });
  it('forgets a wake once it has faded, near or far', () => {
    const g = calm(), boat = g.bay.boats[0]!;
    place(g, boat, 0, 300, 200);
    ride(g, 2);
    expect(boat.segs.length).toBeGreaterThan(10);
    place(g, { wx: boat.wx + 1500, wy: boat.wy }, 0);
    ride(g, 3);
    expect(boat.segs.length).toBe(0);
  });
});

describe('traffic', () => {
  it.each(['title', 'play'] as const)('keeps moving, off the beaches and inside the bay (%s)', (mode) => {
    const g = mode === 'play' ? calm() : createGame({ seed: 3 });
    const fleet = [...g.bay.boats, ...g.bay.skiboats];
    const seen = fleet.map((e) => ({ x: e.wx, y: e.wy, far: 0 }));
    ride(g, 60, () => {
      g.rider.wx = 0; g.rider.wy = 0;
      fleet.forEach((e, i) => {
        const s = seen[i]!;
        s.far = Math.max(s.far, Math.hypot(e.wx - s.x, e.wy - s.y));
        if (Math.hypot(e.wx, e.wy) > 2330) throw new Error(`${e.k} left the bay`);
        const ashore = g.bay.isles.some((isle) => Math.hypot(e.wx - isle.wx, e.wy - isle.wy) < isle.r);
        if (ashore) throw new Error(`${e.k} on the beach`);
      });
    });
    for (const s of seen) expect(s.far).toBeGreaterThan(400);
  });
});

describe('the tow rope', () => {
  const across = (hgt: number): Game => {
    const g = calm(), boat = g.bay.skiboats[0]!;
    const mid = { wx: (boat.wx + boat.skx) / 2, wy: (boat.wy + boat.sky) / 2 };
    place(g, mid, boat.h + Math.PI / 2, 14);
    if (hgt) { g.rider.air = true; g.rider.hgt = hgt; g.rider.vh = 40; }
    ride(g, 0.15);
    return g;
  };
  it('can be jumped, once a jump', () => {
    const g = across(20);
    expect(g.fx.pops.filter((p) => p.t === 'ROPE JUMP +300').length).toBe(1);
    expect(g.bay.skiboats[0]!.down).toBe(0);
  });
  it('can be cut: he is left where he fell until the boat has come back for him', () => {
    const g = across(0), boat = g.bay.skiboats[0]!;
    expect(bannerSaid(g, 'LINE CUT!')).toBe(true);
    const { skx, sky } = boat;
    place(g, { wx: boat.wx + 400, wy: boat.wy }, 0);
    ride(g, 5);
    expect([boat.skx, boat.sky]).toEqual([skx, sky]);
    expect(Math.hypot(boat.wx - skx, boat.wy - sky)).toBeLessThan(200);
    ride(g, 5);
    expect(boat.down).toBe(0);
    expect(Math.hypot(boat.wx - boat.skx, boat.wy - boat.sky)).toBeLessThan(100);
  });
  it('is not the man: hit him and you both go down', () => {
    const g = calm(), boat = g.bay.skiboats[0]!;
    place(g, { wx: boat.skx, wy: boat.sky }, boat.h, 0);
    step(g, DT);
    expect(bannerSaid(g, 'YOU HIT THE SKIER!')).toBe(true);
    expect(boat.down).toBeGreaterThan(5);
  });
});

/* ---------- rails ---------- */

const bearing = (rail: Rail, i: number): number =>
  Math.atan2(rail.pts[i + 1]!.x - rail.pts[i]!.x, -(rail.pts[i + 1]!.y - rail.pts[i]!.y));
/** Every couple of units along the pipe. */
function* along(rail: Rail): Generator<{ x: number; y: number }> {
  for (let i = 0; i < rail.pts.length - 1; i++) {
    const a = rail.pts[i]!, b = rail.pts[i + 1]!;
    for (let u = 0; u < 1; u += 0.2) yield { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
  }
}
/** The placement rules, checked against everything within reach of the pipe. */
function whatIsWrong(rail: Rail, bay: Bay): string {
  if (rail.len < 110 || rail.len > 300) return 'length';
  const pipe = [...along(rail)], reach = rail.len / 2 + 70;
  const near = (list: readonly Pt[], room: number): boolean => list.some((o) =>
    Math.hypot(o.wx - rail.wx, o.wy - rail.wy) < reach && pipe.some((p) => Math.hypot(p.x - o.wx, p.y - o.wy) < room));
  if (pipe.some((p) => Math.hypot(p.x, p.y) < 200)) return 'at the start';
  for (const e of bay.isles) {
    if (Math.hypot(e.wx - rail.wx, e.wy - rail.wy) > e.r * 1.1 + reach) continue;
    if (pipe.some((p) => Math.hypot(p.x - e.wx, p.y - e.wy) - coastR(e, p.x - e.wx, p.y - e.wy) < 30)) return 'on land';
  }
  if (bay.rails.some((o) => o !== rail && near(o.pts.map((q) => ({ wx: q.x, wy: q.y })), 30))) return 'across a rail';
  if (near(bay.cps, 70)) return 'at a flag';
  if (near([...bay.wrecks, ...bay.planes, ...bay.ramps], 30)) return 'at a ramp or a wreck';
  if (near([...bay.buoys, ...bay.logs], 20)) return 'at a buoy or a log';
  return near(bay.rings, 15) ? 'across rings' : '';
}
const classicRings = new Set(buildBay(new Rng(1)).rings.map((o) => o.wx + ',' + o.wy));
const swing = (rail: Rail): number => {
  let lo = 0, hi = 0, h = 0;
  for (let i = 1; i < rail.pts.length - 1; i++) {
    h += wrap(bearing(rail, i) - bearing(rail, i - 1));
    lo = Math.min(lo, h); hi = Math.max(hi, h);
  }
  return hi - lo;
};
/** A run whose only rail is the bendiest one of its bay. */
function onABend(): { g: Game; rail: Rail } {
  const g = calm(4);
  const rail = g.bay.rails.reduce((a, b) => (swing(b) > swing(a) ? b : a));
  return { g, rail };
}

describe('grind rails', () => {
  it('are only ever put where they belong', () => {
    // laying out the bay is slow and always the same, so only the rails are put down again for each seed
    const g = createGame({ seed: 1 }), bay = g.bay;
    const rings = bay.rings.slice(0, bay.rings.findIndex((o) => !classicRings.has(o.wx + ',' + o.wy)));
    for (let seed = 1; seed <= 200; seed++) {
      bay.rails = []; bay.rings = rings.slice();
      g.rng.state = seed;
      seedRails(g);
      expect(bay.rails.length).toBeGreaterThanOrEqual(7);
      expect(bay.rails.length).toBeLessThanOrEqual(12);
      for (const rail of bay.rails) expect(whatIsWrong(rail, bay), `seed ${seed}, rail ${rail.id}`).toBe('');
    }
  });
  it('are the same for the same seed and different for another', () => {
    const at = (seed: number): string => JSON.stringify(createGame({ seed }).bay.rails);
    expect(at(9)).toBe(at(9));
    expect(at(9)).not.toBe(at(10));
  });
  it.each([1, -1] as const)('carry you round every bend to the end, and pay (direction %i)', (dir) => {
    const { g, rail } = onABend(), r = g.rider;
    expect(swing(rail)).toBeGreaterThan(0.6);
    const last = rail.pts.length - 1;
    const start = rail.pts[dir > 0 ? 0 : last]!, end = rail.pts[dir > 0 ? last : 0]!;
    const h = bearing(rail, dir > 0 ? 0 : last - 1) + (dir > 0 ? 0 : Math.PI);
    place(g, { wx: start.x, wy: start.y }, h + 0.5, -8, 5);
    Object.assign(r, { air: true, hgt: 15, vh: -10 });
    step(g, DT);
    expect(r.grind?.on).toBe(rail);
    const before = g.run.score;
    let turned = 0, prev = r.h, secs = 0;
    ride(g, 6, () => {
      turned = Math.max(turned, Math.abs(r.h - prev));
      prev = r.h; secs += DT;
      return !r.grind;
    });
    expect(turned).toBeLessThan(0.03);
    expect(Math.hypot(r.wx - end.x, r.wy - end.y)).toBeLessThan(4);
    expect(g.run.score - before).toBeGreaterThan(250 + 650 * secs);
    expect(said(g, 'RAIL SLIDE +')).toBe(true);
    expect(g.cues.some((c) => c.k === 'buzz' && c.ms === 20), 'and you feel the end of it').toBe(true);
    expect(r.vh).toBeGreaterThan(125);
    const out = bearing(rail, dir > 0 ? last - 1 : 0) + (dir > 0 ? 0 : Math.PI);
    expect(Math.abs(wrap(r.h - out)), 'and point the way you leave').toBeLessThan(0.45);
    ride(g, 1.2);
    expect(r.wipeT).toBe(0);
  });
  it('can be reached with a plain hop, and ridden under without one', () => {
    const { g, rail } = onABend(), r = g.rider;
    const start = rail.pts[0]!, h = bearing(rail, 0);
    place(g, { wx: start.x, wy: start.y }, h, 40, 4);
    ride(g, 0.6, () => { expect(r.grind).toBeNull(); });
    expect(r.wipeT).toBe(0);
    place(g, { wx: start.x, wy: start.y }, h, 10, 4);
    hop(g);
    ride(g, 0.6, () => r.grind !== null);
    expect(r.grind?.on).toBe(rail);
  });
  it('let you do tricks on the way, as many as fit before the end', () => {
    for (const rail of onABend().g.bay.rails) for (const wait of [0, 0.3, 0.7, 1.2]) {
      const g = calm(4), r = g.rider, on = g.bay.rails.find((o) => o.id === rail.id)!;
      place(g, { wx: on.pts[0]!.x, wy: on.pts[0]!.y }, bearing(on, 0), -8, 0, 300);
      Object.assign(r, { air: true, hgt: 15, vh: -10 });
      step(g, DT);
      expect(r.grind?.on).toBe(on);
      ride(g, wait);
      let asked = 0;
      // the turbo all the way is the shortest that a ride can be
      ride(g, 5, () => {
        r.boostT = 1; r.engine = 1; r.mk3 = 9;
        if (r.grind) for (const id of ['rodeo', 'back', 'spinR'] as const) if (queueTrick(g, id)) asked++;
        return !r.air;
      });
      expect(r.wipeT, `rail ${on.id} after ${wait} s, ${asked} tricks`).toBe(0);
      if (!wait) expect(asked).toBeGreaterThan(0);
    }
  });
  it('let you jump off anywhere and keep what you have', () => {
    const { g, rail } = onABend(), r = g.rider;
    expect(hopOff(g)).toBe(false);
    place(g, { wx: rail.pts[1]!.x, wy: rail.pts[1]!.y }, bearing(rail, 1));
    Object.assign(r, { air: true, hgt: 15, vh: -10 });
    ride(g, 0.5);
    const score = g.run.score;
    expect(hopOff(g)).toBe(true);
    expect(r.grind).toBeNull();
    expect(r.vh).toBe(112);
    expect(g.run.score - score).toBeGreaterThan(550);
    ride(g, 1.2, () => { expect(r.grind).toBeNull(); });
    expect(r.air).toBe(false);
    expect(r.wipeT).toBe(0);
  });
});
