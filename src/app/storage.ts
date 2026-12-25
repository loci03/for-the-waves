/* Keeps scores and settings under the names the classic used, so nobody loses a high score. */

/** What could not be stored (private browsing, a full disk): it lasts for this visit. */
const unsaved = new Map<string, string>();
function store(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}
export function load(key: string): string | null {
  try { return unsaved.get(key) ?? store()?.getItem(key) ?? null; } catch { return null; }
}
export function save(key: string, value: string | number): void {
  const at = store();
  unsaved.set(key, String(value));
  try { if (at) { at.setItem(key, String(value)); unsaved.delete(key); } } catch { /* it stays in `unsaved` */ }
}
export const KEYS = { hi: 'ftw_hi', time: 'ftw_time', guide: 'ftw_guide', mute: 'ftw_mute', table: 'ftw_table',
  hand: 'ftw_duo_hand', haptics: 'ftw_duo_haptics',
  radio: 'ftw_radio' } as const;
/** A record: a whole number, or 0 when there is none or it makes no sense. */
export function loadNumber(key: string): number {
  const n = Math.floor(Number(load(key)));
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}
