/** Keeps scores and settings under the names the classic used, so nobody loses a high score. */
const mem = new Map<string, string>();
function store(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}
export function load(key: string): string | null {
  try { return store()?.getItem(key) ?? mem.get(key) ?? null; } catch { return mem.get(key) ?? null; }
}
export function save(key: string, value: string | number): void {
  mem.set(key, String(value));
  try { store()?.setItem(key, String(value)); } catch { /* private browsing: it lasts for this visit */ }
}
export const KEYS = { hi: 'ftw_hi', time: 'ftw_time', guide: 'ftw_guide', mute: 'ftw_mute', table: 'ftw_table' } as const;
export const loadNumber = (key: string): number => { const n = Number(load(key)); return Number.isFinite(n) ? n : 0; };
