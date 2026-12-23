import type { Mix } from '../audio/engine';
import { curLevel } from '../sim/progress';
import { engineLevel } from '../sim/rider';
import { dread } from '../sim/shark';
import type { Game } from '../sim/types';

const QUIET = { hz: 60, cutoff: 480, gain: 0 };
/** The hunt and its music, against the calm of the bay. */
const PLAY = 0.5, HUNTED = 0.06, AFTER = 0.35, DANGER = 0.9;

/** What the game should sound like right now. */
export function mood(g: Game): Mix {
  const lv = curLevel(g), base = { song: lv.music, tempo: lv.tempo, danger: 0, engine: QUIET };
  if (g.mode === 'over') return { ...base, music: AFTER, running: g.over.t > 1.6 };
  if (g.mode !== 'play') return { ...base, music: PLAY, running: false };
  const r = g.rider, u = dread(g), hunted = g.shark.st !== 'deep', tricky = g.run.trickyT > 0;
  const up = engineLevel(r);
  return {
    song: lv.music, running: true, tricky,
    tempo: lv.tempo * (tricky ? 1.14 : 1),
    music: hunted ? HUNTED : PLAY - 0.3 * u,
    danger: hunted ? DANGER : 0.45 * u,
    engine: {
      hz: (50 + r.spd * 0.34 + (r.air ? 70 : 0) + (r.boostT > 0 ? 40 : 0)) * (1 + up * 0.16),
      cutoff: (r.wipeT > 0 ? 160 : r.air ? 1200 : 480) * (1 + r.engine * 0.35),
      gain: 0.05 + r.engine * 0.012,
    },
  };
}
