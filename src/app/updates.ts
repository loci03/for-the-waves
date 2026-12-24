/* Playing offline, and taking in new versions without ever interrupting a run. */

/** Null where a page may not have one: in the iPhone app, and embedded in somebody else's page, where even asking throws. */
function workers(): ServiceWorkerContainer | null {
  try {
    return location.protocol.startsWith('http') ? navigator.serviceWorker ?? null : null;
  } catch { return null; }
}

let ready = false;
/** True once a new version is waiting: the title is the moment to swap it in. */
export const updateReady = (): boolean => ready;

export function keepOffline(): void {
  const sw = workers();
  if (!sw) return;
  let had = !!sw.controller;
  const returning = had;
  sw.addEventListener('controllerchange', () => { ready = had; had = true; });
  addEventListener('load', async () => {
    try {
      const reg = await sw.register('sw.js');
      if (returning) await reg.update(); // left to itself, the browser may not look while the game keeps it busy
    } catch { /* no connection: the copy we have is fine */ }
  });
}

/**
 * For some minutes after a release a big host can hand out the old and the new version by turns. A page that has only just
 * reloaded itself stays, or it would go on for ever: the next launch gets the new version anyway.
 */
const justSwapped = (history.state as { swapped?: boolean } | null)?.swapped === true;
if (justSwapped) history.replaceState(null, '');
export function swapIn(): void {
  ready = false;
  if (justSwapped && performance.now() < 600_000) return;
  history.replaceState({ swapped: true }, '');
  location.reload();
}
