import type { Mix } from '../audio/engine';
import { curLevel } from '../sim/progress';
import { engineLevel } from '../sim/rider';
import { dread, pressure } from '../sim/shark';
import { LEAP } from '../sim/show';
import type { Game } from '../sim/types';

const QUIET = { hz: 60, cutoff: 480, gain: 0 };
/** The hunt and its music, against the calm of the bay. */
const PLAY = 0.5, TITLE = 0.5, HUNTED = 0.06, AFTER = 0.35, DANGER = 0.9;

/** What the game should sound like right now. With the dial up you hear what you turn it to, in a pause too. */
export function mood(g: Game, dial = false): Mix {
  const lv = curLevel(g), r = g.rider, tricky = g.run.trickyT > 0, over = g.mode === 'over';
  const base = { song: lv.music, tempo: lv.tempo * (tricky ? 1.14 : 1), tricky, over, danger: 0, pressure: 0, engine: QUIET, waiting: g.mode === 'title' && g.show.t < LEAP };
  if (over) return { ...base, music: AFTER, running: g.over.t > 1.6 };
  if (g.mode === 'title') return { ...base, music: TITLE, running: true };
  if (g.mode !== 'play') return { ...base, music: PLAY, running: dial };
  const hunted = g.shark.st !== 'deep', up = engineLevel(r);
  return {
    ...base, running: true,
    // the band sinks as feeding time comes near, but plays on until the shark is there
    music: hunted ? HUNTED : PLAY - 0.3 * dread(g),
    danger: hunted ? DANGER : 0, pressure: hunted ? pressure(g) : 0,
    engine: {
      hz: (50 + r.spd * 0.34 + (r.air ? 70 : 0) + (r.boostT > 0 ? 40 : 0)) * (1 + up * 0.16),
      cutoff: (r.wipeT > 0 ? 160 : r.air ? 1200 : 480) * (1 + r.engine * 0.35),
      gain: 0.05 + r.engine * 0.012,
    },
  };
}
