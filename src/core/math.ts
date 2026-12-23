export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const wrapPi = (a: number): number => {
  a = (a + Math.PI) % TAU;
  return a < 0 ? a + Math.PI : a - Math.PI;
};
/** World bearing of an offset: 0 is north (-y), clockwise. */
export const bearingOf = (dx: number, dy: number): number => Math.atan2(dx, -dy);
export const hypot2 = (dx: number, dy: number): number => dx * dx + dy * dy;
/** Frame-rate independent version of the classic `lerp(a, b, dt * k)` follower. */
export const follow = (a: number, b: number, k: number, dt: number): number => a + (b - a) * Math.min(1, dt * k);
/** A per-frame multiplier tuned at 60 Hz, applied over any dt. */
export const decay60 = (f: number, dt: number): number => Math.pow(f, dt * 60);

export const fmt = (n: number): string =>
  Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const mmss = (s: number): string => {
  s = Math.max(0, Math.floor(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
export const easeOutBack = (t: number): number => {
  const u = t - 1;
  return 1 + u * u * (2.7 * u + 1.7);
};
export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);
