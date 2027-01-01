import { CY, FW, INK, MG, YL } from '../../core/palette';
import { bearingOf, clamp, lerp, wrapPi } from '../../core/math';
import type { Painter } from '../../gfx/painter';
import type { Game, SharkCharge } from '../../sim/types';
import { text } from '../../ui/text';
import type { View } from '../view';
import { DEEP, DIM, LOW, WHOLE, animal, swimmer } from './body';
import { alarm, bigFin, blink, churn, flicker, grown, helm, rowOf, shadow, tailTip } from './common';

/* A fin across your bow, then the whole animal rolling through the bite. */

const laneAngle = (C: SharkCharge): number => bearingOf(C.ex - C.sx0, C.ey - C.sy0);

/** Dashes along the lane it runs, leaving out one in every `gap`. */
function lane(p: Painter, v: View, C: SharkCharge, gap: number, w: number, col: string, a: number): void {
  for (let i = 0; i <= 30; i++) {
    if (i % gap === 0) continue;
    const wx = lerp(C.sx0, C.ex, i / 30), wy = lerp(C.sy0, C.ey, i / 30);
    p.rect(Math.round(v.sx(wx, wy)), rowOf(v, wx, wy), w, 2, col, a);
  }
}
export const laneWarning = (p: Painter, v: View, g: Game, C: SharkCharge): void =>
  lane(p, v, C, 2, 3, blink(g, 10) ? MG : YL, 0.55);
export function laneName(p: Painter, v: View, g: Game, C: SharkCharge): void {
  if (!blink(g, 10)) return;
  const wx = (C.sx0 + C.ex) / 2, wy = (C.sy0 + C.ey) / 2, y = rowOf(v, wx, wy);
  if (y >= v.hor) text(p, 'SWEEP', Math.round(v.sx(wx, wy)), y - 18, { sc: 2, col: MG, align: 'c', out: INK });
}

/* ---------- running the lane ---------- */

export function underSweep(p: Painter, v: View, g: Game, C: SharkCharge, x: number, y: number): void {
  const ang = laneAngle(C), a = ang - v.head, fx = Math.sin(a), fy = -Math.cos(a);
  lane(p, v, C, 3, 2, MG, 0.22);
  // the wake it tears open behind itself
  for (let i = 1; i < 26; i++) {
    const wide = 2 + i * 1.5;
    for (let m = -1; m <= 1; m += 2) {
      p.rect(Math.round(x - fx * i * 5 - fy * wide * m), Math.round(y - fy * i * 5 + fx * wide * m), 2, 2,
        FW, (1 - i / 26) * 0.85);
    }
  }
  churn(p, g, x, y, fx * 7, fy * 7, 8, 0.4);
  // a bow wave and the swell it shoulders ahead of itself: they are how you read its speed
  for (let i = 0; i < 12; i++) {
    const t = i / 12, wide = 4 + t * 15, ahead = 10 + t * 26;
    for (let m = -1; m <= 1; m += 2) {
      p.rect(Math.round(x + fx * ahead - fy * wide * m), Math.round(y + fy * ahead + fx * wide * m * 0.55), 2, 1,
        FW, (1 - t) * 0.27);
    }
  }
  for (let i = -7; i <= 7; i++) {
    const ahead = 17 - Math.abs(i) * 1.1, wide = i * 2.4;
    p.rect(Math.round(x + fx * ahead - fy * wide), Math.round(y + fy * ahead + fx * wide), 2, 1, FW, 0.33 - Math.abs(i) * 0.03);
  }
  // the mass of it under the surface, lying along the lane
  helm(g, g.shark, ang);
  swimmer(p, g, C, x, y + 4, a, DEEP, DIM, 0, 1);
}
/** Only the dorsal and the tip of the tail show. */
export function drawSweep(p: Painter, v: View, g: Game, C: SharkCharge): void {
  const K = g.shark, x = Math.round(v.sx(K.wx, K.wy)), y = rowOf(v, K.wx, K.wy), a = laneAngle(C) - v.head;
  tailTip(p, g, C, x, y, a);
  bigFin(p, g, C, x, y + Math.round(Math.sin(g.t * 12) * 1.5), a);
  for (let i = 0; i < 5; i++) p.rect(x + Math.round(flicker(g, i) * 18 - 9), y - Math.round(flicker(g, i + 9) * 7), 2, 1, FW);
  if (blink(g, 10)) alarm(p, x, y - 48, 2);
}

/* ---------- out of the water ---------- */

export function underRise(p: Painter, v: View, g: Game, C: SharkCharge, x: number, y: number): void {
  lane(p, v, C, 3, 2, MG, 0.22);
  // the surface tears open under it while it is still coming out, with a broken crest along the tear
  const tear = 1 - C.p / 0.62, a = C.rise - v.head, fx = Math.sin(a) * 2.6, fy = -Math.cos(a) * 2.6;
  if (tear > 0) {
    for (let i = -18; i <= 18; i++) {
      const h = Math.max(1, Math.round((9 - Math.abs(i) * 0.4) * tear));
      p.rect(Math.round(x + fx * i), Math.round(y + fy * i) + 4 - h, 2, h + 2, FW, (0.8 - Math.abs(i) * 0.032) * tear);
    }
    for (let i = -20; i <= 20; i++) {
      const j = Math.round(Math.sin(i * 1.1 + g.t * 11) * 2);
      p.rect(Math.round(x + fx * i), Math.round(y + fy * i) + 4 + j, 2, 2, (i + j) % 3 === 0 ? CY : FW, 0.85 * tear);
    }
  }
  shadow(p, x, y + 4, Math.round(12 + 16 * (C.arc / 46)), 6, 0.35);
}
export function drawRise(p: Painter, v: View, g: Game, C: SharkCharge): void {
  const K = g.shark, x = Math.round(v.sx(K.wx, K.wy)), y = rowOf(v, K.wx, K.wy), t = C.p * C.dur, side = Math.sin(C.rise - v.head) < 0 ? -1 : 1;
  // It turns right over in the air, jaws parting all the way; and the closer it comes to you the more it turns its open
  // mouth on you, until there is only that. One movement: its size is its distance
  const ease = (from: number, to: number): number => { const q = clamp((C.p - from) / (to - from), 0, 1); return q * q * (3 - 2 * q); };
  const near = C.face * ease(0.14, 0.34) * (1 - ease(0.66, 0.82)), k = Math.round(grown(g, lerp(WHOLE + Math.sin(C.p * Math.PI) * 0.2, 3.3, near)) * 8) / 8;
  const spin = C.rise - v.head, over = -side * (0.3 + C.p * 2.4), at = lerp(1, 0.6, near);
  helm(g, g.shark, C.rise);
  animal(p, g, C, t, x, y - C.arc * at, {
    k, upTo: Math.min(104, 165 / k), sway: C.p * 8, gape: lerp(clamp(C.p * 3, 0.2, 1) * (C.p > 0.85 ? 0.3 : 1), 1, near), tilt: lerp(0.85, LOW + 0.15, near), about: [0, lerp(18, -20, near), lerp(0, -4, near)],
    turn: { spin: spin + wrapPi(Math.PI - side * 0.5 - spin) * near, pitch: lerp(lerp(-0.45, 0.6, C.p), -0.42, near), roll: lerp(over, side * (0.5 - C.p), near) },
  });
}
