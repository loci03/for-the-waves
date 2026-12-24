import { clamp } from './math';

/* The shape of a floating ramp. The sim rides up it and the art builds it, so that you fly off what you see. */

/** Half as wide and half as long as the deck, in game pixels, and how high its lip stands on the screen. */
export interface RampShape { half: number; len: number; high: number }
export const KICKER: RampShape = { half: 11, len: 12, high: 8 }, MEGA: RampShape = { half: 18, len: 18, high: 13 };
export const rampShape = (mega: boolean): RampShape => (mega ? MEGA : KICKER);

/** How high the deck is `along` pixels past its middle: flat at the water, steeper and steeper up to the lip. */
export const deckAt = (s: RampShape, along: number): number => s.high * clamp((along + s.len) / (2 * s.len), 0, 1) ** 1.45;
