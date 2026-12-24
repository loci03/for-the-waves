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

export function vibrate(ms: number | number[]): void {
  const strength = Array.isArray(ms) ? ms.reduce((a, b) => a + b, 0) / ms.length : ms;
  if (send('haptic', strength)) return;
  try { navigator.vibrate?.(ms); } catch { /* not allowed before the first touch */ }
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
