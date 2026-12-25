/* The shape of a floating ramp. The sim rides up it and the art builds it, so that you fly off what you see. */

/** Half as wide and half as long as the deck, in game pixels, and how high its ridge stands on the screen. */
export interface RampShape { half: number; len: number; high: number }
export const KICKER: RampShape = { half: 11, len: 20, high: 8 }, MEGA: RampShape = { half: 18, len: 30, high: 13 };
export const rampShape = (mega: boolean): RampShape => (mega ? MEGA : KICKER);

/** How high the deck is `along` pixels past its middle: flat at the water on both ends, steeper and steeper up to the ridge. */
export const deckAt = (s: RampShape, along: number): number => s.high * Math.max(0, 1 - Math.abs(along) / s.len) ** 1.45;
