import type { Px } from '../gfx/px';
import { DOLPHIN_BOX, GATOR_BOX, dolphin, gator } from './beasts3d';
import { still, type Model } from './carve';
import { NPC_BOX, RAIDER_BOX } from './crew';
import { CHOPPER, GUNBOAT, GUN_AT, GUN_BOX, PATROL, SPEEDBOAT, turret } from './fleet3d';
import { BATHERS, SKIER, WADING, calling, figure, skisOf, towed } from './folk3d';
import { KIT } from './kit3d';
import { SHARK_BOX, shark } from './shark3d';
import { SEATED } from './poses';
import { SKI, gearCubes, riderCubes } from './ski3d';

/* Still pictures of the cast, bow or head up, for the scenes in which something else has hold of them. Taken when first needed. */

const once = (take: () => Px): (() => Px) => { let px: Px | undefined; return () => (px ??= take()); };
const LEVEL = { spin: 0, pitch: 0, roll: 0 };
const vessel = (m: Model): (() => Px) => once(() => still(128, 1, LEVEL, (k) => k.add(m.cubes, m.box)));
const onSki = (box: Uint32Array, kit: keyof typeof KIT): (() => Px) => once(() => still(96, 1, LEVEL, (k) => {
  k.add(SKI, box); k.add(gearCubes(0), box); k.add(riderCubes(SEATED), box); k.add(KIT[kit](SEATED, 0), box);
}));

export const STILLS = {
  /** What got you, as the last thing you saw of it. */
  shark: once(() => still(200, 1, { spin: Math.PI - 0.42, pitch: -0.3, roll: 0.06 }, (k) => k.add(shark({ sway: 1, gape: 0.95, k: 1.9, upTo: 46, fed: true }), SHARK_BOX, 0, 30, 0), 1.22)),
  speedboat: vessel(SPEEDBOAT), patrol: vessel(PATROL), chopper: vessel(CHOPPER),
  gunboat: once(() => still(96, 1, LEVEL, (k) => { k.add(GUNBOAT.cubes, GUNBOAT.box); k.add(turret(0, 0), GUN_BOX, ...GUN_AT); })),
  raider: onSki(RAIDER_BOX, 'raider'),
  rivals: (['mohawk', 'spikes', 'scarf', 'cape'] as const).map((kit, i) => onSki(NPC_BOX[i]!, kit)),
  gator: once(() => still(72, 1, LEVEL, (k) => k.add(gator(0.6, 0, 1), GATOR_BOX))),
  dolphin: once(() => still(72, 1.35, { spin: Math.PI / 2, pitch: 0, roll: 0 }, (k) => k.add(dolphin(0.6, 0), DOLPHIN_BOX, 0, 0, 0, undefined, 0.67))),
  skier: once(() => still(72, 1, LEVEL, (k) => { const b = towed(0, 0, 0); k.add(skisOf(b), SKIER.box); k.add(figure(b, SKIER), SKIER.box); })),
  /** Head and shoulders above the water, calling for help. */
  swimmers: BATHERS.map((d) => once(() => still(72, 1, { spin: Math.PI, pitch: 0, roll: 0 }, (k) => k.add(figure(calling(0.2), d), d.box, 0, 0, -WADING, 0)))),
};
