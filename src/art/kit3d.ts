import { Cubes } from '../gfx/voxel';
import { INK_OF, MID_Z, type Body } from './ski3d';

/* What the others on skis wear over their suits: each can be told from afar, and it moves with them. */

export type Kit = 'mohawk' | 'spikes' | 'scarf' | 'cape' | 'ponytail' | 'raider';

const kit = new Cubes();
const { R, r, C, M, m, N, W, Y, G, s: STEEL, B } = INK_OF;
const put = (x: number, y: number, z: number, c: number): void => kit.add(x, y, z - MID_Z, c);
/** Points on his head: `f` forward, `a` to the right and `u` up from the middle, whichever way he looks. */
function onHead(b: Body, f: number, a: number, u: number, c: number): void {
  const s = Math.sin(b.look), k = Math.cos(b.look);
  put(Math.round(b.head[0]) + f * s + a * k, Math.round(b.head[1]) - f * k + a * s, Math.round(b.head[2]) + u, c);
}

export const KIT: Record<Kit, (b: Body, t: number) => Cubes> = {
  /** VIPER: a tall fin of yellow bristles, from brow to neck. */
  mohawk(b) {
    kit.clear();
    for (let i = 0; i <= 6; i++) {
      const high = [2, 3, 4, 4, 4, 3, 2][i]!;
      for (let u = 0; u < high; u++) onHead(b, 2 - i, 0, (i < 5 ? 2.4 : 1.4 - (i - 5)) + u, u === high - 1 ? m : M);
    }
    return kit;
  },
  /** ACID: three rows of orange spikes, swept back. */
  spikes(b, t) {
    kit.clear();
    for (const a of [-2, 0, 2]) for (let i = 0; i < 5; i++) onHead(b, -1.4 - i, a * (1 + i * 0.12), 1.8 - i * 0.35 + (a ? 0 : 1) + Math.sin(t * 16 + a) * i * 0.08, i > 2 ? m : M);
    return kit;
  },
  /** SOL: a long scarf in the wind. */
  scarf(b, t) {
    kit.clear();
    for (let a = -2; a <= 2; a++) { onHead(b, 1.6, a, -3, M); onHead(b, -1.6, a, -3, M); }
    for (let i = 0; i < 13; i++) {
      const x = b.chest[0] + 1.5 + Math.sin(t * 11 - i * 0.62) * i * 0.24, z = b.chest[2] + 2.5 + Math.sin(t * 9 - i * 0.5) * i * 0.1 - i * 0.12;
      for (let w = 0; w < 2; w++) put(x + w, b.chest[1] + 2.5 + i, z, i % 4 === 3 ? W : i > 11 ? m : M);
    }
    return kit;
  },
  /** GHOST: a pale cape that never lies still. */
  cape(b, t) {
    kit.clear();
    for (let i = 0; i < 14; i++) {
      const wide = 2.6 + i * 0.24, lift = Math.sin(t * 10 - i * 0.55) * i * 0.13;
      for (let a = -Math.round(wide); a <= wide; a++) {
        if (i > 11 && (a + i) % 2) continue;
        put(b.chest[0] + a + Math.sin(t * 6 - i * 0.4) * i * 0.08, b.chest[1] + 1.8 + i, b.chest[2] + 2 - i * 0.3 + lift - Math.abs(a) * 0.12, Math.abs(a) > wide - 1 ? C : i % 5 === 4 ? r : R);
      }
    }
    return kit;
  },
  /** The pink rider: blonde, tied up high, all over the place. */
  ponytail(b, t) {
    kit.clear();
    for (let a = -1; a <= 1; a++) onHead(b, -2.6, a, 1.4, C);
    for (let i = 0; i < 9; i++) {
      const wide = i < 2 || i > 7 ? 0 : 1;
      for (let a = -wide; a <= wide; a++) onHead(b, -3.2 - i * 0.85, a + Math.sin(t * 9 - i * 0.55) * i * 0.22, 1.6 - i * i * 0.07 + Math.sin(t * 7 - i * 0.5) * 0.5, a === 0 ? r : R);
    }
    return kit;
  },
  /** The raider: spikes on his shoulders, two green horns, and a crate of bombs on his back. */
  raider(b) {
    kit.clear();
    for (const side of [-1, 1]) {
      for (let x = 0; x < 2; x++) for (let y = -1; y <= 1; y++) put(b.chest[0] + side * (3 + x), b.chest[1] + y, b.chest[2] + 2, STEEL);
      for (let i = 0; i < 3; i++) put(b.chest[0] + side * (3.5 + i * 0.5), b.chest[1], b.chest[2] + 3 + i, i === 2 ? r : G);
      for (let i = 0; i < 4; i++) onHead(b, -0.5 - i * 0.3, side * (2.4 + i * 0.7), 1.2 + i, i > 1 ? r : B);
    }
    for (let x = -3; x <= 3; x++) for (let y = 0; y < 4; y++) for (let z = -3; z <= 0; z++) {
      if (Math.abs(x) === 3 || y === 3 || z === -3) put(b.chest[0] + x, b.chest[1] + 2.5 + y, b.chest[2] + z, z === 0 || Math.abs(x) === 3 ? N : G);
    }
    for (const x of [-1.5, 1.5]) {
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) put(b.chest[0] + x + i, b.chest[1] + 4 + j, b.chest[2] + 1, STEEL);
      put(b.chest[0] + x, b.chest[1] + 4, b.chest[2] + 2, STEEL); put(b.chest[0] + x, b.chest[1] + 4, b.chest[2] + 3, Y);
    }
    return kit;
  },
};
