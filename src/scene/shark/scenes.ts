import { AG, FW } from '../../core/palette';
import { clamp, lerp } from '../../core/math';
import { sprJaw, sprJawShut } from '../../art';
import { STILLS } from '../../art/stills';
import type { Painter } from '../../gfx/painter';
import type { Px } from '../../gfx/px';
import type { Feast, FeastKind, Game, Sacrifice } from '../../sim/types';
import type { View } from '../view';
import { GUM, alarm, beast, circleOf, leaping, rear, settle } from './common';

/* Two scenes that have the shark to themselves: it takes a chaser apart, and your friend takes the bite for you. */

/** What is left of a feast, drifting. */
export function debris(p: Painter, v: View, g: Game): void {
  for (const d of g.debris) {
    if (!v.sees(d.wx, d.wy, 20)) continue;
    const x = Math.round(v.sx(d.wx, d.wy)), y = v.sy(d.wx, d.wy);
    p.alpha = clamp(1 - d.t / 22, 0, 1) * 0.9;
    p.rect(x, Math.round(y + Math.sin(g.t * 2 + d.wx)), 3, 2, d.col);
    p.rect(x - 2, Math.round(y) + 2, 7, 1, FW, 0.35);
  }
  p.alpha = 1;
}

const HELD: Record<FeastKind, () => Px> = { police: STILLS.patrol, military: STILLS.gunboat, heli: STILLS.chopper, raider: STILLS.raider };
/** How long it is in there, in pixels before the scene's own scale. */
const HELD_LONG = 30;
export function drawFeast(p: Painter, v: View, g: Game, F: Feast): void {
  const q = clamp(F.t / F.dur, 0, 1), y = Math.round(v.sy(F.wx, F.wy));
  rear(p, v, y);
  p.push();
  p.translate(Math.round(v.sx(F.wx, F.wy)), Math.round(y - F.rise));
  p.rotate(F.ang - v.head + F.roll);
  p.scale(F.scale, F.scale);
  // the prey first, so the head covers its middle: that is what puts it in the mouth and not on the cheek
  p.push();
  p.translate(F.chomp ? 22 : 24, -7);
  p.rotate(1.45 + Math.sin(q * 40) * 0.12);
  const held = HELD[F.kind](), wide = (held.w * HELD_LONG) / held.h;
  p.img(held, -wide / 2, -HELD_LONG / 2, wide, HELD_LONG, clamp(1 - (q - 0.66) / 0.28, 0, 1));
  p.pop();
  beast(p, leaping(g), -38, -25);
  if (F.chomp) {
    for (let i = 0; i < 7; i++) p.rect(20 + i * 2, -12 + (i % 2), 2, 2, '#ffffff');
    p.rect(20, -8, 13, 3, GUM);
  }
  p.pop();
  settle(p, v);
}

/** Where they meet, how long the teeth hold, how long the flash lasts, and where it starts to fade: shares of the scene. */
const MEET = 0.42, HELD_FOR = 0.22, FLASH = 0.12, FADE = 0.62;
export function drawSacrifice(p: Painter, v: View, _g: Game, A: Sacrifice): void {
  const q = clamp(A.t / A.dur, 0, 1), before = q < MEET;
  /** Share of the way in, then of the way back out. */
  const s = before ? q / MEET : (q - MEET) / (1 - MEET);

  const go = before ? s * s : 1 - s * s * 0.9, wx = lerp(A.sx0, A.mx, go), wy = lerp(A.sy0, A.my, go);
  const rise = 22 * (before ? Math.sin(s * Math.PI * 0.6) : 1 - clamp((q - MEET) / 0.3, 0, 1));
  p.push();
  p.translate(Math.round(v.sx(wx, wy)), Math.round(v.sy(wx, wy) - rise));
  p.scale(1.7 - q * 0.35, 1.7 - q * 0.35);
  beast(p, q > MEET ? sprJawShut : sprJaw, -20, -32);
  p.pop();

  // the dolphin launches into the jaws, then tumbles away and comes apart into light
  const dx = before ? lerp(A.dx0, A.mx, s) : A.mx + (A.mx - A.sx0) * 0.25 * s;
  const dy = before ? lerp(A.dy0, A.my, s) : A.my + (A.my - A.sy0) * 0.25 * s;
  const up = before ? Math.sin(s * Math.PI * 0.75) * 34 : 34 + Math.sin(s * Math.PI) * 22;
  p.alpha = clamp((1 - q) / (1 - FADE), 0, 1);
  p.push();
  p.translate(Math.round(v.sx(dx, dy)), Math.round(v.sy(dx, dy) - up));
  p.rotate(before ? -0.9 + s * 0.5 : -0.4 - s * 7);
  p.scale(1.35, 1.35);
  const friend = STILLS.dolphin();
  p.img(friend, -friend.w / 2, -friend.h / 2);
  if (q > MEET && q < MEET + HELD_FOR) {
    for (let i = 0; i < 6; i++) p.rect(i * 3 - 2, (i % 2) * 2 - 9, 2, 3, '#ffffff');
    p.rect(-3, -4, 20, 3, GUM);
  }
  p.pop();
  p.alpha = 1;

  if (before || q >= MEET + FLASH) return;
  const left = 1 - (q - MEET) / FLASH, x = v.sx(A.mx, A.my), y = v.sy(A.mx, A.my);
  circleOf(p, x, y, 12 + (1 - left) * 46, 1, 16, 3, 3, FW, left * 0.9);
  alarm(p, x, y - 34, 3, AG);
}
