import { AG, OR, YL } from '../core/palette';
import { bearingOf, clamp, hypot2, wrapPi } from '../core/math';
import { banner, part, pop, sfx, shake, shockwave } from './fx';
import { ahead, aside } from './hull';
import { coastR } from './land';
import { completeLap } from './progress';
import { launch, wipeout } from './rider';
import type { Buoy, Game, Isle, Log, Ramp, Wreck } from './types';

/** Everything fixed that you can ride through, over or into: flags, ramps, buoys, logs, kelp, the wreck, the shore. */
export function stepProps(g: Game, dt: number): void {
  const bay = g.bay;
  passFlag(g);
  for (const isle of bay.isles) meetShore(g, isle, dt);
  for (const e of bay.ramps) rideRamp(g, e);
  for (const e of bay.buoys) dodge(g, e, BUOY);
  for (const e of bay.logs) dodge(g, e, LOG);
  for (const e of bay.wrecks) rideWreck(g, e);
  if (g.rider.hgt < 5) dragThroughKelp(g, dt);
}

const FLAG_REACH = 46;
/** Only the next flag counts. The eighth closes the lap, and a lap is a level. */
function passFlag(g: Game): void {
  const r = g.rider, run = g.run, flag = g.bay.cps[run.cpIdx];
  if (!flag || hypot2(flag.wx - r.wx, flag.wy - r.wy) >= FLAG_REACH * FLAG_REACH) return;
  run.cpIdx++;
  run.score += 500;
  pop(g, 'FLAG ' + run.cpIdx + '/8  +500', flag.wx, flag.wy, YL, 2);
  sfx(g, 'cp');
  shockwave(g, flag.wx, flag.wy, 8, 46, 0.5, YL);
  if (run.cpIdx === 1 && run.laps === 0) banner(g, 'FLAG 1 OF 8!', YL, 1.8, 'SEVEN MORE FOR A LAP');
  if (run.cpIdx >= g.bay.cps.length) { run.cpIdx = 0; completeLap(g); }
}

/* ---------- the shore ---------- */

/** How much water the ski needs between itself and the drawn sand, and where it is thrown back to. */
const DRAUGHT = 6, THROWN = 10, CLEARS_LAND = 30;

function meetShore(g: Game, isle: Isle, dt: number): void {
  const r = g.rider, dx = r.wx - isle.wx, dy = r.wy - isle.wy;
  const near = isle.r * 1.05 + DRAUGHT;
  if (r.hgt >= CLEARS_LAND || hypot2(dx, dy) > near * near) return;
  const d = Math.hypot(dx, dy), coast = coastR(isle, dx, dy);
  if (d >= coast + DRAUGHT) return;
  const nx = d > 0 ? dx / d : 1, ny = d > 0 ? dy / d : 0;
  if (r.invT <= 0) {
    r.wx = isle.wx + nx * (coast + THROWN); r.wy = isle.wy + ny * (coast + THROWN);
    r.velx *= 0.2; r.vely *= 0.2;
    wipeout(g, 'RAN AGROUND!');
    return;
  }
  // still shaken from the last crash: scrape along the beach instead of crashing again or sticking to it
  r.wx = isle.wx + nx * (coast + DRAUGHT); r.wy = isle.wy + ny * (coast + DRAUGHT);
  const inward = r.velx * nx + r.vely * ny;
  if (inward < 0) { r.velx -= inward * nx; r.vely -= inward * ny; }
  const inland = bearingOf(-nx, -ny), off = wrapPi(r.h - inland);
  const alongShore = (off < 0 ? -1 : 1) * (Math.PI / 2 + 0.15);
  if (Math.abs(off) < Math.abs(alongShore)) r.h += clamp((alongShore - off) * 4, -2 * dt, 2 * dt);
}

/* ---------- ramps ---------- */

function rideRamp(g: Game, e: Ramp): void {
  const r = g.rider, reach = e.mega ? 17 : 11;
  if (r.air || r.wipeT > 0 || hypot2(e.wx - r.wx, e.wy - r.wy) >= reach * reach) return;
  // up either end is a launch; into the side of it is a bump
  const off = Math.abs(wrapPi(bearingOf(r.velx, r.vely) - e.face));
  if (off < 1.25 || off > Math.PI - 1.25) launch(g, e.mega);
  else if (r.bumpCd <= 0) {
    r.bumpCd = 1;
    r.spd *= 0.7;
    shake(g, 2);
    sfx(g, 'bump');
    pop(g, 'BUMP!', e.wx, e.wy, OR, 1);
  }
}

/** The SEA WOLF: her sloping deck is the biggest ramp in the bay, and right behind it is the steel. */
function rideWreck(g: Game, e: Wreck): void {
  const r = g.rider, dx = r.wx - e.wx, dy = r.wy - e.wy;
  if (r.wipeT > 0 || hypot2(dx, dy) >= 62 * 62 || Math.abs(aside(e.ang, dx, dy)) >= 19) return;
  const along = ahead(e.ang, dx, dy);
  if (along > -44 && along < 8) {
    if (r.air || Math.abs(wrapPi(bearingOf(r.velx, r.vely) - e.ang)) >= 1.15) return;
    launch(g, true, 'SHIPWRECK AIR!');
    r.vh *= 1.25;
    g.run.score += 400;
  } else if (along >= 8 && along < 50 && r.hgt < 26 && r.invT <= 0) wipeout(g, 'WRECKED!');
}

/* ---------- things that float ---------- */

interface Hazard {
  hit: number; height: number; why: string;
  /** Between these distances, fast and low, it was a near miss. Beyond `reset` it can be one again. */
  near: number; far: number; nearHeight: number; reset: number;
}
const BUOY: Hazard = { hit: 9, height: 15, why: 'WIPEOUT!', near: 10, far: 19, nearHeight: 15, reset: 44 };
const LOG: Hazard = { hit: 12, height: 7, why: 'LOG! OOF!', near: 13, far: 22, nearHeight: 10, reset: 46 };

function dodge(g: Game, e: Buoy | Log, hz: Hazard): void {
  const r = g.rider, d2 = hypot2(e.wx - r.wx, e.wy - r.wy);
  if (d2 > hz.reset * hz.reset) { e.nm = false; return; }
  if (r.wipeT > 0) return;
  if (d2 < hz.hit * hz.hit && r.hgt < hz.height && r.invT <= 0) wipeout(g, hz.why);
  else if (d2 >= hz.near * hz.near && d2 < hz.far * hz.far && !e.nm && r.hgt < hz.nearHeight && r.spd > 140) {
    e.nm = true;
    g.run.score += 150;
    pop(g, 'CLOSE! +150', e.wx, e.wy, AG, 1);
    sfx(g, 'close');
  }
}

function dragThroughKelp(g: Game, dt: number): void {
  const r = g.rider, c = g.crng;
  for (const e of g.bay.kelp) {
    if (hypot2(e.wx - r.wx, e.wy - r.wy) >= 15 * 15) continue;
    r.spd *= 1 - 0.4 * dt;
    if (c.chance(dt * 6)) part(g, r.wx, r.wy, c.rnd(-20, 20), c.rnd(-20, 20), 0, 20, 100, 0.4, '#1d6b48', 1);
  }
}
