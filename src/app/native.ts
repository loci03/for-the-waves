import type { Fold, Insets } from '../ui/layout';

/* Everything the iPhone app and the browser can tell us about the phone. See docs/IOS.md for the app's side. */

export interface NativeState {
  v: 1; w: number; h: number; safe: Insets; fold: Fold | null;
  blocked: { x: number; y: number; w: number; h: number }[];
  angle: number | null;
}
interface Handler { postMessage(m: unknown): void }
declare global {
  interface Window {
    webkit?: { messageHandlers?: Record<string, Handler | undefined> };
    __ftwNative?: { v: number };
    __ftwDeviceState?: NativeState;
    __ftwDevice?: (s: NativeState) => void;
    __ftwPause?: () => void;
    __ftwReady?: boolean;
    __ftw?: unknown;
  }
}
/** What the app last said about a page of the size that we have. */
let known: NativeState | null = null;
/**
 * The app's word on a page of this size. While the phone turns or folds, the app can be a moment ahead of the page or
 * behind it, and a fold in the wrong place is worse than none: then there is no answer, unless an older one fits.
 */
export function nativeState(w: number, h: number): NativeState | null {
  const fits = (s: NativeState): boolean => Math.abs(s.w - w) < 2 && Math.abs(s.h - h) < 2;
  const s = window.__ftwDeviceState;
  if (s && fits(s)) known = s;
  return known && fits(known) ? known : null;
}

const send = (name: string, m: unknown): boolean => {
  const h = window.webkit?.messageHandlers?.[name];
  if (!h) return false;
  try { h.postMessage(m); } catch { return false; }
  return true;
};

/** This is the iPhone app and not a browser. */
export const inApp = (): boolean => !!window.webkit?.messageHandlers?.game;
/** Safari on an iPhone cannot, and neither can most computers: the app can. */
export const canVibrate = (): boolean => !!window.webkit?.messageHandlers?.haptic || typeof navigator.vibrate === 'function';
/** How much of it is left at each setting: off, light and full. */
const STRENGTH = [0, 0.42, 1] as const;
export type Haptics = 0 | 1 | 2;
/** One knock, as long as the longest of a pattern that goes on, off, on. */
export function vibrate(ms: number | number[], level: Haptics): void {
  const longest = Array.isArray(ms) ? Math.max(...ms.filter((_, i) => i % 2 === 0)) : ms;
  if (!level || !(longest > 0)) return;
  const knock = Math.max(1, Math.round(longest * STRENGTH[level]));
  if (send('haptic', knock)) return;
  try { navigator.vibrate?.(knock); } catch { /* not allowed before the first touch */ }
}
/** The policy opens in the browser, and the run waits. */
export function showPrivacy(): void {
  if (!send('game', { type: 'privacy' })) window.open('https://wasabiari.com/for-the-waves/privacy/', '_blank', 'noopener');
}
export const tellMode = (mode: string): void => { send('game', { type: 'mode', mode }); };

/** The crease, for browsers that can say where it is (Viewport Segments and Device Posture). */
export function browserFold(): Fold | null {
  const view = (window as { viewport?: { segments?: readonly DOMRect[] } }).viewport;
  const parts = view?.segments ?? (window.visualViewport as { segments?: readonly DOMRect[] } | null)?.segments;
  if (!parts || parts.length !== 2) return null;
  const [a, b] = parts as unknown as [DOMRect, DOMRect];
  const posture = (navigator as { devicePosture?: { type: string } }).devicePosture?.type;
  const active = posture ? posture === 'folded' : true;
  return b.left >= a.right - 0.5
    ? { x: a.right, y: 0, w: b.left - a.right, h: innerHeight, axis: 'v', active }
    : { x: 0, y: a.bottom, w: innerWidth, h: b.top - a.bottom, axis: 'h', active };
}
