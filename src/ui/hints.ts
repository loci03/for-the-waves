import { CY, FW, MG, YL } from '../core/palette';
import type { Game } from '../sim/types';
import type { Kit } from './kit';
import { wrap } from './text';

/* Teaching the controls: what app/input.ts really does, in as few words as the classic used. */

const PLAIN = '#9fd0e8';
export interface HowTo { s: string; col: string; /** A song's name, with a note in front. */ note?: boolean }
/** The first half is all you need, the second half is what makes it good. */
export const HOW_TO: readonly HowTo[] = [
  { s: 'DRAG TO TURN - TAP TO HOP', col: PLAIN },
  { s: 'SWIPE IN THE AIR FOR TRICKS', col: PLAIN },
  { s: 'RIDE THE 8 FLAGS - FEED THE METER', col: PLAIN },
  { s: 'BITES COST 5 RINGS', col: MG },
  { s: 'ONE THUMB STEERS - THE OTHER FLICKS', col: PLAIN },
  { s: 'SWIPE UP AND HOLD TO LEAVE THE SKI', col: CY },
  { s: 'SKY DIVE - CAN-CAN - HEEL CLICKER - NOTHING', col: CY },
  { s: 'GRIND THE RAILS - TAP TO HOP OFF', col: YL },
];
const PAGE_SECS = 4.5;
/** The lines that are up right now where there is room for `rows` of them, and which page that is. */
export function page(k: Kit, rows: number): { lines: readonly HowTo[]; at: number; of: number } {
  const pages: HowTo[][] = [[]];
  for (const { s, col } of HOW_TO) {
    // on a narrow phone the longest ones take two lines, which stay together
    const lines = wrap(s, k.u, k.L.clear.w - 8).map((ln) => ({ s: ln, col }));
    if (pages[pages.length - 1]!.length + lines.length > rows) pages.push([]);
    pages[pages.length - 1]!.push(...lines);
  }
  const at = Math.floor(k.t / PAGE_SECS) % pages.length;
  return { lines: pages[at]!, at, of: pages.length };
}
/** One mark per page, so that nobody misses that there is another. */
export function pips(k: Kit, cx: number, y: number, at: number, of: number): void {
  const w = 5 * k.u, x = Math.round(cx - (of * 2 - 1) * w / 2);
  for (let i = 0; i < of; i++) k.p.rect(x + i * 2 * w, y, w, k.u, i === at ? CY : '#2b4a60');
}

/** Four kinds of flick are nothing anyone finds by accident, so the tips in the air take turns. */
const TIPS = [
  'SWIPE FOR TRICKS!', 'SWIPE DIAGONAL FOR OFF-AXIS!', 'FLICK HARDER FOR THE BIG ONE!', 'SWIPE UP AND HOLD TO LET GO!',
];

/** The one line under the ski that explains what is going on. */
export function rideHint(g: Game): HowTo | null {
  const h = g.run.hint, r = g.rider;
  if (h.trick > 0 && r.grind) return { s: 'TAP TO HOP OFF', col: YL };
  if (h.trick > 0 && r.air) return { s: TIPS[Math.floor(g.t * 0.7) % TIPS.length]!, col: CY };
  if (h.steer > 0) return { s: 'DRAG TO TURN - TAP TO HOP', col: FW };
  return h.ring > 0 ? { s: 'RINGS KEEP THE SHARK AWAY', col: YL } : null;
}
