import { AG, CY, FW, INK } from '../../core/palette';
import { clamp, lerp } from '../../core/math';
import { CHOPPER, GUNBOAT, PATROL } from '../../art/fleet3d';
import { RAIDER_BOX } from '../../art';
import type { Model } from '../../art/carve';
import { SKI } from '../../art/ski3d';
import { STILLS } from '../../art/stills';
import type { Painter } from '../../gfx/painter';
import type { Debris, Feast, FeastKind, Game, Sacrifice } from '../../sim/types';
import type { View } from '../view';
import { HEADS, LOW, WHOLE, animal, bow, collar, sideways } from './body';
import { alarm, circleOf, grown, settle, shadow, sinkBelow } from './common';

/* Two scenes that have the shark to themselves: it takes a chaser apart, and your friend takes the bite for you. */

/** A helmet with nobody in it, or a pair of trunks. */
function keepsake(p: Painter, d: Debris, x: number, y: number): void {
  if (d.what === 'lid') { p.rect(x - 3, y - 4, 7, 5, INK); p.rect(x - 2, y - 4, 5, 3, d.col); p.rect(x - 2, y - 2, 3, 1, CY); return; }
  p.rect(x - 4, y - 3, 9, 6, INK); p.rect(x - 3, y - 2, 7, 2, d.col); p.rect(x - 3, y, 3, 2, d.col); p.rect(x + 1, y, 3, 2, d.col); p.rect(x - 1, y - 2, 1, 1, FW);
}
/** What is left of a feast, drifting. */
export function debris(p: Painter, v: View, g: Game): void {
  for (const d of g.debris) {
    if (!v.sees(d.wx, d.wy, 20)) continue;
    const x = Math.round(v.sx(d.wx, d.wy)), y = v.sy(d.wx, d.wy);
    p.alpha = clamp(1 - d.t / 22, 0, 1) * 0.9;
    if (d.what) keepsake(p, d, x, Math.round(y + Math.sin(g.t * 2 + d.wx)));
    else p.rect(x, Math.round(y + Math.sin(g.t * 2 + d.wx)), 3, 2, d.col);
    p.rect(x - 2, Math.round(y) + 2, 7, 1, FW, 0.35);
  }
  p.alpha = 1;
}

const HELD: Record<FeastKind, Model> = { police: PATROL, military: GUNBOAT, heli: CHOPPER, raider: { cubes: SKI, box: RAIDER_BOX } };
export function drawFeast(p: Painter, v: View, g: Game, F: Feast): void {
  const q = clamp(F.t / F.dur, 0, 1), x = Math.round(v.sx(F.wx, F.wy)), y = Math.round(v.sy(F.wx, F.wy)), up = clamp(F.rise / 46, 0, 1);
  const a = F.ang - v.head, side = Math.cos(a) < 0 ? -1 : 1, held = HELD[F.kind];
  shadow(p, x, y + 8, 44, 9, 0.45);
  sinkBelow(p, v, y + 16, 0);
  animal(p, g, F, F.t, x, y + 40 - F.rise * 1.35, {
    k: grown(g, HEADS), sway: F.t * 9, gape: F.chomp ? 0.42 : 0.62, fed: true, tilt: 0.95, about: [0, 2, 0],
    turn: { spin: side * 1.9, pitch: -0.75 + q * 0.5, roll: side * (F.roll * 1.3 - 0.75) },
    holds: q > 0.8 ? undefined : (k, to) => k.add(sideways(held.cubes), held.box, to[0], to[1] - 4, to[2] - 9),
  });
  settle(p, v);
  collar(p, v, g, x, y + 16, up, 0, 62);
}

/** Where they meet, how long the flash lasts, and where it starts to fade: shares of the scene. */
const MEET = 0.42, FLASH = 0.12, FADE = 0.62;
export function drawSacrifice(p: Painter, v: View, g: Game, A: Sacrifice): void {
  const q = clamp(A.t / A.dur, 0, 1), before = q < MEET;
  /** Share of the way in, then of the way back out. */
  const s = before ? q / MEET : (q - MEET) / (1 - MEET);

  const go = before ? s * s : 1 - s * s * 0.9, wx = lerp(A.sx0, A.mx, go), wy = lerp(A.sy0, A.my, go);
  const rise = 22 * (before ? Math.sin(s * Math.PI * 0.6) : 1 - clamp((q - MEET) / 0.3, 0, 1));
  const line = Math.atan2(v.sy(A.mx, A.my) - v.sy(A.sx0, A.sy0), v.sx(A.mx, A.my) - v.sx(A.sx0, A.sy0));
  // it goes back down into the sea with nothing in its mouth
  const x0 = Math.round(v.sx(wx, wy)), y0 = Math.round(v.sy(wx, wy)), down = clamp((q - 0.66) / 0.3, 0, 1);
  sinkBelow(p, v, y0 + 18, 0);
  animal(p, g, A, A.t, x0, y0 - rise + down * down * 90, {
    k: grown(g, WHOLE), sway: A.t * 9, gape: q > MEET ? 0.15 : 0.95, tilt: LOW, about: [0, -14, 0], upTo: 70,
    turn: { spin: bow(line), pitch: -0.35, roll: (Math.cos(line) < 0 ? 1 : -1) * 0.8 },
  });
  settle(p, v);
  if (down > 0) collar(p, v, g, x0, y0 + 18, 1 - down * 0.9, 0, 44);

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
  p.pop();
  p.alpha = 1;

  if (before || q >= MEET + FLASH) return;
  const left = 1 - (q - MEET) / FLASH, x = v.sx(A.mx, A.my), y = v.sy(A.mx, A.my);
  circleOf(p, x, y, 12 + (1 - left) * 46, 1, 16, 3, 3, FW, left * 0.9);
  alarm(p, x, y - 34, 3, AG);
}
