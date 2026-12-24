import { Rng } from '../core/rng';

/** What one person on the beach looks like. The same look follows them from the towel into the water. */
export interface BeachLook {
  skin: string; hair: string; top: string; bottom: string; towel: string; towel2: string;
  twoPiece: boolean; longHair: boolean; shades: boolean;
}
const SKIN = ['#f0c49a', '#e8a878', '#c98a5a', '#9c6238', '#6b4224'];
const HAIR = ['#e8c04a', '#f2e2a0', '#2a1a12', '#6a4a2a', '#a8341c', '#d8dce4', '#3a2416'];
const SWIM = ['#ff2f6e', '#00c2a8', '#2a6df0', '#ffd23a', '#ff5a1f', '#8a2be2', '#f2f7fa', '#12b04a'];
const TOWEL = ['#ff5a7a', '#39b6ff', '#ffd23a', '#8a2be2', '#12b04a', '#ff8a1f'];

function rollLook(r: Rng): BeachLook {
  const twoPiece = r.chance(0.5);
  return {
    skin: r.pick(SKIN), hair: r.pick(HAIR), top: r.pick(SWIM), bottom: r.pick(SWIM), towel: r.pick(TOWEL), towel2: '#ffffff',
    twoPiece, longHair: r.chance(0.45), shades: r.chance(0.5),
  };
}
export const BEACH_LOOKS: readonly BeachLook[] = (() => {
  const r = new Rng(4242), looks = Array.from({ length: 10 }, () => rollLook(r));
  // one of them is unmistakably the guy with gold hair and sunglasses
  looks[0] = {
    ...looks[0]!, skin: '#e8a878', hair: '#e8c04a', top: '#2a6df0', bottom: '#2a6df0',
    twoPiece: false, longHair: false, shades: true,
  };
  return looks;
})();
