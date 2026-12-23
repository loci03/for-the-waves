import { AG, FW, YL } from '../core/palette';
import { clamp, fmt, lerp } from '../core/math';
import { hexLerp } from '../core/color';
import { MAX_LEVEL, level, type Level } from '../core/levels';
import { banner, buzz, flash, lapBurst, later, sfx, shake } from './fx';
import { seedRingBloom } from './rings';
import { seedBarras, seedGators } from './wild';
import type { Game, Run } from './types';

export const curLevel = (g: Game): Level => level(g.run.laps);

/** Points for lap number `n` (1 = the first). */
export const lapBonus = (n: number): number => 10000 + (n - 1) * 2500;

/** The eighth flag: a lap is a level. */
export function completeLap(g: Game): void {
  g.run.laps++;
  g.run.score += lapBonus(g.run.laps);
  if (g.run.laps >= MAX_LEVEL) {
    banner(g, 'ALL 21 CLEARED', YL, 3.2, 'THE ABYSS KEEPS YOU NOW');
    sfx(g, 'lap');
    later(g, 0.4, (gg) => sfx(gg, 'levelUp'));
  } else enterLevel(g);
  lapBurst(g);
}

function enterLevel(g: Game): void {
  const run = g.run, lv = curLevel(g);
  const newZone = lv.zone !== level(run.laps - 1).zone;
  run.quota = Math.max(run.quota, lv.quota);
  if (run.rings < run.quota) run.meterFull = false;
  // the feeding clock keeps running: every two minutes means every two minutes
  if (run.cycleT > 30) g.shark.warned = false;
  seedGators(g, lv.gators);
  seedBarras(g, lv.barras);
  seedRingBloom(g, lv.bloom);
  g.raiderCd = Math.min(g.raiderCd, lv.raiderGap);
  g.cues.push({ k: 'song' });
  sfx(g, 'lap');
  banner(g, 'LAP ' + run.laps + ' COMPLETE', YL, 2.2, '+' + fmt(lapBonus(run.laps)));
  later(g, 2.3, (gg) => {
    sfx(gg, 'levelUp');
    const sub = 'ACT ' + lv.actName + '  -  LEVEL ' + (lv.idx + 1) + '/' + MAX_LEVEL;
    if (newZone) {
      gg.fx.zoneCard = { t: 0, dur: 3, name: lv.name, sub };
      flash(gg, 0.22, FW);
      shake(gg, 3);
    } else banner(gg, lv.name, AG, 2.6, sub);
  });
}

/** A new zone's colour and weather roll in over a few seconds. */
export function stepZoneLook(g: Game, dt: number): void {
  const fx = g.fx, lv = curLevel(g);
  if (fx.tintLevel !== lv.idx) {
    const { tintFrom: f, tintTo: t, tintP: p } = fx;
    fx.tintFrom = { col: f.col && t.col ? hexLerp(f.col, t.col, p) : t.col ?? f.col, amt: lerp(f.amt, t.amt, p) };
    fx.tintTo = { col: lv.tint, amt: lv.tint ? lv.amt : 0 };
    fx.tintP = 0;
    fx.tintLevel = lv.idx;
  }
  if (fx.tintP < 1) fx.tintP = Math.min(1, fx.tintP + dt / 3.2);
  if (fx.weather !== lv.fx) {
    fx.weatherMix -= dt / 1.4;
    if (fx.weatherMix <= 0) { fx.weatherMix = 0; fx.weather = lv.fx; }
  } else if (fx.weatherMix < 1) fx.weatherMix = Math.min(1, fx.weatherMix + dt / 2.2);
}

/** The run is over. The app saves the records when it sees `mode` change. */
export function endRun(g: Game, why: string): void {
  if (g.mode !== 'play') return;
  g.mode = 'over';
  g.over = { why, t: 0 };
  const run = g.run;
  run.newHi = run.score > run.hi;
  if (run.newHi) run.hi = Math.floor(run.score);
  if (run.t > run.bestT) run.bestT = Math.floor(run.t);
  sfx(g, 'over');
  buzz(g, [40, 60, 120]);
}

/** The results come up one line at a time, a beat apart. */
export const ROWS_AT = 0.55, ROW_STEP = 0.11;
/** How many lines the results have: some are only there if you earned them. */
export const resultCount = (run: Run): number => 7 + (run.bestTrickName ? 1 : 0) + (run.stars ? 1 : 0);
export const resultsIn = (g: Game): number => clamp(Math.floor((g.over.t - ROWS_AT) / ROW_STEP) + 1, 0, resultCount(g.run));
