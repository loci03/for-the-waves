import { FISH_BOX, GULL_BOX, baitfish, gull } from '../../art/beasts3d';
import { TAU } from '../../core/math';
import { Flipbook } from '../album';

/* The small things that come in numbers: gulls on the wing and baitfish. */

/** One beat of the wings, with a glide at the top of it. */
export const GULLS = new Flipbook(10, 0.8, (k, at) => k.add(gull(Math.cos(at * TAU) * 0.95 + (at > 0.8 || at < 0.1 ? 0.15 : 0)), GULL_BOX));
export const FISH = new Flipbook(4, 0.85, (k, at) => k.add(baitfish(Math.sin(at * TAU)), FISH_BOX));
