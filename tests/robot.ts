import { Rng } from '../src/core/rng';
import { bearingOf, clamp, hypot2, wrapPi } from '../src/core/math';
import { coastR, landAhead } from '../src/sim/land';
import { boost, hop } from '../src/sim/rider';
import { queueOffSki, queueTrick, trickForSwipe } from '../src/sim/tricks';
import type { Game, Pt } from '../src/sim/types';

/* Robots that play the game through the same few calls a thumb has, and a referee that watches them do it. */

/** Called once a frame, before the clock moves on: it steers, taps, flicks and holds. */
export type Robot = (g: Game) => void;

/* ---------- what a robot can see and do ---------- */

const dist = (a: Pt, b: Pt): number => Math.hypot(a.wx - b.wx, a.wy - b.wy);
const nearest = <T extends Pt>(from: Pt, list: readonly T[]): T | null => {
  let best: T | null = null, d = Infinity;
  for (const o of list) { const e = hypot2(o.wx - from.wx, o.wy - from.wy); if (e < d) { d = e; best = o; } }
  return best;
};
/** Steers for a spot, and round any beach in between. */
function steerTo(g: Game, to: Pt): void {
  const r = g.rider;
  let want = bearingOf(to.wx - r.wx, to.wy - r.wy);
  const isle = landAhead(g, r.wx + Math.sin(r.h) * 90, r.wy - Math.cos(r.h) * 90, 16);
  if (isle) {
    const off = wrapPi(bearingOf(isle.wx - r.wx, isle.wy - r.wy) - r.h);
    want = r.h + (off > 0 ? -1 : 1);
  }
  g.in.steer = clamp(wrapPi(want - r.h) * 2.5, -1, 1);
}
/** Lines up on something with a direction: first a spot `back` behind it, then straight at it. */
function lineUp(g: Game, at: Pt, h: number, back: number): number {
  const r = g.rider, dx = r.wx - at.wx, dy = r.wy - at.wy;
  const along = dx * Math.sin(h) - dy * Math.cos(h), across = dx * Math.cos(h) + dy * Math.sin(h);
  const onLine = along < 0 && Math.abs(across) < Math.max(8, -along * 0.35) && Math.abs(wrapPi(r.h - h)) < 0.7;
  const aim = onLine ? Math.min(0, along + 45) : -back;
  steerTo(g, { wx: at.wx + Math.sin(h) * aim, wy: at.wy - Math.cos(h) * aim });
  return onLine ? -along : Infinity;
}
/** What a good player does about the shark: turbo out of a sweep, hop the rest at the last moment. */
function dodgeShark(g: Game): boolean {
  const K = g.shark, C = K.charge, r = g.rider;
  if (K.st === 'charge' && C) {
    if (C.phase === 'sweep') { boost(g); return true; }
    if (C.phase === 'leap' && C.t < 0.3) hop(g);
    if (C.phase === 'maw' && C.t < 0.3) hop(g);
    if (C.phase === 'dash' && dist(r, K) < 60) hop(g);
    g.in.steer = C.locked ? C.side : g.in.steer;
    return C.locked;
  }
  if (K.st === 'lunge' || K.prowl?.phase === 'rise') { g.in.steer = 1; return true; }
  if (K.st === 'breach' && K.lungeT > 0.35) hop(g);
  return false;
}

/* ---------- who is playing ---------- */

/** Rings when the meter falls behind the clock, flags otherwise, and knows every trick of the shark. */
function racer(): Robot {
  return (g) => {
    const r = g.rider, run = g.run, hunted = g.shark.st !== 'deep';
    if (dodgeShark(g)) return;
    const behind = run.rings < run.quota && run.rings / run.quota < 1.15 - run.cycleT / 120;
    const detour = hunted ? 700 : behind ? 400 : 90;
    const ring = nearest(r, g.bay.rings.filter((o) => !o.taken && !o.air && dist(r, o) < detour && ahead(g, o)));
    steerTo(g, ring ?? g.bay.cps[run.cpIdx]!);
    if (g.shark.st === 'attack' && g.shark.dist < 90) boost(g);
  };
}
/** Is it in front, and not inside the turning circle? */
function ahead(g: Game, o: Pt): boolean {
  const r = g.rider, dx = o.wx - r.wx, dy = o.wy - r.wy, off = Math.abs(wrapPi(bearingOf(dx, dy) - r.h));
  return off < 0.5 || (off < 1.6 && hypot2(dx, dy) > 130 * 130);
}

/** Flags and nothing else. */
function tourist(): Robot {
  return (g) => steerTo(g, g.bay.cps[g.run.cpIdx]!);
}

/** From ramp to rail to ramp, throwing whatever fits, half of it held. */
function showoff(seed: number): Robot {
  const r = new Rng(seed);
  let goal = 0, until = 0, holdTill = 0, next = 0;
  return (g) => {
    const me = g.rider;
    g.in.hold = g.t < holdTill;
    if (me.grind) { if (r.chance(0.008)) hop(g); return; }
    if (me.air) {
      if (g.t < next) return;
      next = g.t + r.rnd(0.05, 0.4);
      if (r.chance(0.4)) { if (queueOffSki(g)) holdTill = g.t + r.rnd(0, 2); }
      else queueTrick(g, trickForSwipe(r.rnd(-1, 1), r.rnd(-1, 1), r.rnd(20, 110), r.chance(0.3)));
      // now and then he gets greedy
      if (r.chance(0.02)) queueTrick(g, 'dcork');
      return;
    }
    if (g.t > until) { until = g.t + 14; goal = r.int(0, 2); }
    if (goal === 0) {
      const rail = nearest(me, g.bay.rails.filter((o) => o.cd <= 0)), n = rail ? rail.pts.length - 1 : 0;
      if (rail) {
        const p = rail.pts, fromStart = hypot2(p[0]!.x - me.wx, p[0]!.y - me.wy) < hypot2(p[n]!.x - me.wx, p[n]!.y - me.wy);
        const a = fromStart ? p[0]! : p[n]!, b = fromStart ? p[1]! : p[n - 1]!;
        if (lineUp(g, { wx: a.x, wy: a.y }, bearingOf(b.x - a.x, b.y - a.y), 130) < 16) hop(g);
      }
    } else if (goal === 1) {
      const ramp = nearest(me, g.bay.ramps.filter((o) => o.mega));
      if (ramp) lineUp(g, ramp, ramp.face, 130);
      if (r.chance(0.02)) boost(g);
    } else {
      steerTo(g, g.bay.cps[g.run.cpIdx]!);
      if (r.chance(0.06)) hop(g);
    }
  };
}

/** Goes for whoever is nearest, on the turbo. */
function rammer(seed: number): Robot {
  const r = new Rng(seed);
  return (g) => {
    const me = g.rider;
    const them: Pt[] = [...g.npcs.filter((n) => !n.td), ...g.cops, ...g.bay.boats, ...g.bay.skiboats, ...g.bay.crates];
    if (g.raider) them.push(g.raider);
    if (g.pink) them.push(g.pink);
    const who = nearest(me, them)!;
    steerTo(g, who);
    if (dist(me, who) < 160) boost(g);
    if (r.chance(0.01)) hop(g);
  };
}

const idle = (): Robot => () => {};

/** A toddler with a phone. */
function masher(seed: number): Robot {
  const r = new Rng(seed);
  let change = 0;
  return (g) => {
    if (g.t > change) {
      change = g.t + r.rnd(0.02, 0.9);
      g.in.steer = r.chance(0.3) ? 0 : r.rnd(-1, 1); g.in.hold = r.chance(0.4);
    }
    if (r.chance(0.1)) hop(g);
    if (r.chance(0.05)) boost(g);
    if (r.chance(0.12)) queueOffSki(g);
    if (r.chance(0.12)) queueTrick(g, trickForSwipe(r.rnd(-9, 9), r.rnd(-9, 9), r.rnd(0, 140), r.chance(0.5)));
  };
}

/** Thirty decisions a second, however fast the screen is: a better phone does not make a better player. */
const REACTION = 1 / 30;
function thumbs(brain: (seed: number) => Robot): (seed: number) => Robot {
  return (seed) => {
    const bot = brain(seed);
    let next = 0;
    return (g) => { if (g.t + 1e-6 >= next) { next = g.t + REACTION; bot(g); } };
  };
}
export const ROBOTS = {
  racer: thumbs(racer), tourist: thumbs(tourist), showoff: thumbs(showoff), rammer: thumbs(rammer), idle: thumbs(idle),
  masher: thumbs(masher),
};
export type RobotName = keyof typeof ROBOTS;

/* ---------- the referee ---------- */

/** Nothing that lives on screen may pile up. Cues are emptied by the app every frame, so they count per frame. */
const LIMITS: [string, number, (g: Game) => number][] = [
  ['parts', 900, (g) => g.fx.parts.length], ['pops', 14, (g) => g.fx.pops.length], ['shocks', 60, (g) => g.fx.shocks.length],
  ['plumes', 20, (g) => g.fx.plumes.length], ['ghosts', 7, (g) => g.fx.ghosts.length], ['wake', 46, (g) => g.fx.wake.length],
  ['npcs', 4, (g) => g.npcs.length], ['cops', 2, (g) => g.cops.length], ['wires', 8, (g) => g.wires.length],
  ['bombs', 6, (g) => g.bombs.length], ['hearts', 45, (g) => g.hearts.length], ['debris', 60, (g) => g.debris.length],
  ['gulls', 4, (g) => g.gulls.length], ['timers', 8, (g) => g.timers.length], ['cues', 80, (g) => g.cues.length],
  ['barras', 42, (g) => g.barras.length], ['gators', 17, (g) => g.gators.length], ['crates', 14, (g) => g.bay.crates.length],
  ['rings', 1500, (g) => g.bay.rings.length], ['tricks', 6, (g) => g.rider.trickQ.length],
  ['boat wakes', 26, (g) => Math.max(...g.bay.boats.map((b) => b.segs.length), ...g.bay.skiboats.map((b) => b.segs.length))],
];

/** The longest each scene may last, in seconds of game time. */
const SCENES: [string, number, (g: Game) => unknown][] = [
  ['charge', 3.9, (g) => g.shark.st === 'charge' && g.shark.charge], ['circle', 1.5, (g) => g.shark.st === 'circle'],
  ['lunge', 1, (g) => g.shark.st === 'lunge'], ['breach', 0.7, (g) => g.shark.st === 'breach'],
  ['eat', 1.5, (g) => g.shark.st === 'eat'], ['rampage', 8.2, (g) => g.shark.rampage],
  ['cameo', 5.2, (g) => g.shark.cameo], ['idle shark', 3.8, (g) => g.shark.amb], ['feast', 2.8, (g) => g.feast],
  ['sacrifice', 2.4, (g) => g.sac], ['police', 180, (g) => g.cops.length], ['one chaser', 130, (g) => g.cops[0]],
  ['raider', 120, (g) => g.raider], ['loot', 2.3, (g) => g.loot], ['companion', 125, (g) => g.comp],
  ['zone card', 14, (g) => g.fx.zoneCard], ['banner', 5, (g) => g.fx.banner], ['wipeout', 1.3, (g) => g.rider.wipeT > 0],
  ['jump', 6, (g) => g.rider.air && !g.rider.grind], ['grind', 4, (g) => g.rider.grind], ['takedown', 2.6, (g) => g.npcs[0]?.td],
];

export interface Death { why: string; at: number; level: number; hunt: number; strike: string; invT: number }

/** Watches a game and writes down everything that should never happen. */
export class Referee {
  readonly faults = new Set<string>();
  death: Death | null = null;
  /** Seconds each hunt lasted, and the longest each scene did. */
  readonly hunts: number[] = [];
  readonly longest: Record<string, number> = {};
  readonly most: Record<string, number> = {};
  private since = new Map<string, { what: unknown; t: number }>();
  private anchors = new Map<object, { wx: number; wy: number; t: number }>();
  private sand = 0;
  private frames = 0;
  private huntAt = -1;
  private before = { invT: 0, score: 0, t: 0 };

  look(g: Game): void {
    const every = this.frames++;
    const bad = findBad(g, every % 60 === 0);
    if (bad) this.faults.add(`not a number: ${bad}`);
    for (const [name, max, count] of LIMITS) {
      const n = count(g);
      if (n > (this.most[name] ?? 0)) this.most[name] = n;
      if (n > max) this.faults.add(`too many ${name}`);
    }
    // the results freeze the bay behind them, scenes and all
    if (g.mode === 'play') for (const [name, max, on] of SCENES) this.time(g, name, max, on(g));
    this.hunt(g);
    if (g.mode === 'play') { this.shore(g); this.beached(g); if (every % 15 === 0) this.stuck(g); }
    if (g.run.score < this.before.score) this.faults.add('the score went down');
    this.before = { invT: g.rider.invT, score: g.run.score, t: g.t };
  }

  private time(g: Game, name: string, max: number, what: unknown): void {
    const was = this.since.get(name);
    if (!what) { if (was) this.since.delete(name); return; }
    if (!was || (was.what !== what && typeof what === 'object')) { this.since.set(name, { what, t: g.t }); return; }
    const secs = g.t - was.t;
    if (secs > (this.longest[name] ?? 0)) this.longest[name] = secs;
    if (secs > max) this.faults.add(`${name} never ends`);
  }
  private hunt(g: Game): void {
    const on = g.shark.st !== 'deep';
    if (on && this.huntAt < 0) this.huntAt = g.run.t;
    if (g.mode === 'over' && !this.death) {
      const C = this.strike;
      this.death = {
        why: g.over.why, at: g.run.t, level: g.run.laps + 1, hunt: this.huntAt < 0 ? -1 : g.run.t - this.huntAt,
        strike: g.over.why === 'EATEN' ? C : g.over.why, invT: g.over.why === 'EATEN' ? this.bitten : this.before.invT,
      };
    }
    if (g.shark.st !== 'eat') { this.strike = g.shark.charge?.mode ?? g.shark.st; this.bitten = g.rider.invT; }
    if (!on && this.huntAt >= 0) { this.hunts.push(g.run.t - this.huntAt); this.huntAt = -1; }
  }
  private strike = '';
  private bitten = 0;

  private shore(g: Game): void {
    const r = g.rider;
    const inside = r.hgt < 30 && g.bay.isles.some((o) => {
      const dx = r.wx - o.wx, dy = r.wy - o.wy;
      return hypot2(dx, dy) < 120 * 120 * 1.4 && Math.hypot(dx, dy) < coastR(o, dx, dy) - 1;
    });
    this.sand = inside ? this.sand + g.t - this.before.t : 0;
    if (this.sand > 0.1) this.faults.add('riding on the sand');
  }

  /** The shark is a fish. Wherever any of it can be seen there has to be water. */
  private beached(g: Game): void {
    const K = g.shark, R = K.rampage, at: [string, number, number][] = [];
    if (g.feast) at.push(['feast', g.feast.wx, g.feast.wy]);
    if (K.st === 'lunge' || K.st === 'breach' || K.st === 'eat') at.push([K.st, K.lwx, K.lwy]);
    else if (K.st !== 'deep') { if (K.sub <= 0) at.push([K.st, K.wx, K.wy]); }
    else {
      if (R) at.push(R.phase === 'breach' ? ['meal', R.bx, R.by] : ['chase', R.wx, R.wy]);
      if (K.prowl) at.push(['prowl', K.prowl.wx, K.prowl.wy]);
      if (K.cameo) at.push(['cameo', K.cwx, K.cwy]);
      if (K.amb) at.push([K.amb.kind, K.amb.wx, K.amb.wy]);
    }
    for (const [what, wx, wy] of at) for (const o of g.bay.isles) {
      const dx = wx - o.wx, dy = wy - o.wy;
      if (Math.hypot(dx, dy) < coastR(o, dx, dy)) this.faults.add(`the shark is on an island (${what})`);
    }
  }

  /** Everybody with an engine has to get somewhere within a few seconds. */
  private stuck(g: Game): void {
    const watch = (who: string, o: Pt, secs: number, still: boolean): void => {
      const a = this.anchors.get(o);
      if (still || !a || hypot2(o.wx - a.wx, o.wy - a.wy) > 14 * 14) this.anchors.set(o, { wx: o.wx, wy: o.wy, t: g.t });
      else if (g.t - a.t > secs) this.faults.add(`${who} is stuck`);
    };
    watch('the rider', g.rider, 4, g.shark.st === 'eat');
    for (const n of g.npcs) watch('a rival', n, 5, n.td !== null);
    for (const b of g.bay.boats) watch('a boat', b, 6, b.gone > 0);
    for (const b of g.bay.skiboats) watch('a tow boat', b, 6, b.down > 0);
    for (const s of g.bay.sails) watch('a sailboat', s, 9, false);
    for (const c of g.cops) watch('the police', c, 5, false);
    if (g.raider) watch('the raider', g.raider, 5, false);
    if (g.pink) watch('the pink rider', g.pink, 5, false);
    for (const a of g.gators) watch('a gator', a, 8, a.st === 'bask');
  }
}

/** Where the first number is that is not one. The bay's furniture (`whole`) only needs a look now and then. */
export function findBad(g: Game, whole: boolean): string | null {
  const walk = (o: object): string | null => {
    for (const k in o) {
      const v = (o as Record<string, unknown>)[k];
      if (typeof v === 'number') {
        // how near a strike has come starts at infinity
        if (!Number.isFinite(v) && k !== 'lastDD' && k !== 'minDD') return '.' + k;
      } else if (typeof v === 'object' && v !== null && k !== 'isl' && (whole || k !== 'bay')) {
        const bad = walk(v);
        if (bad) return '.' + k + bad;
      }
    }
    return null;
  };
  return walk(g);
}

/* ---------- frames ---------- */

/** How long each frame takes, in seconds. */
export type Frames = () => number;
export const steady = (hz: number): Frames => () => 1 / hz;
/** A phone that is having a bad day. */
export function uneven(seed: number): Frames {
  const r = new Rng(seed);
  return () => r.rnd(0.004, 0.07);
}
