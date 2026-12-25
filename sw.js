// For the Waves — offline cache. tools/build.mjs names CACHE after the page it goes with: 'ftw-' and the start of its SHA-256.
const CACHE = 'ftw-829a987d1b11';
const PAGE = './index.html';
const REST = [
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];
// cache:'reload' skips the HTTP cache, so a new build can never be
// installed from a stale edge/browser copy of index.html.
const fresh = u => new Request(u, { cache: 'reload' });

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    // For some minutes after a release the host can hand out this file with the page of the version before. Kept under
    // our name, the old page would stay until the next release. So give up: the browser tries again on the next visit.
    const page = await fetch(fresh(PAGE));
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', await page.clone().arrayBuffer()));
    const id = Array.from(sum, b => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
    if (CACHE !== 'ftw-' + id) throw new Error('index.html is not the one for ' + CACHE);

    const cache = await caches.open(CACHE);
    await cache.addAll(REST.map(fresh));
    await cache.put('./', page.clone());
    await cache.put(PAGE, page);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache first — the whole game is local, so a run never waits on the network.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      // never keep an error page: it would be served for good
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}); }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
