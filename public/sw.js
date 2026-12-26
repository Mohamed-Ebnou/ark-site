// Installed only when the visitor presses "Keep this site on this device".
// scripts/postbuild.mjs fills in the file list and a fingerprint of the whole build. Any change to the site changes
// this file, and that is how a saved copy finds out that there is a newer one.
const CACHE = 'ark-offline';
const FILES = self.__PRECACHE__ || [];
const isPage = (file) => file.endsWith('/');

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const tell = async (msg) => (await self.clients.matchAll({ includeUncontrolled: true })).forEach((c) => c.postMessage(msg));
    const pages = FILES.filter(isPage), parts = FILES.filter((f) => !isPage(f));
    const twice = (get) => get().catch(get); // one more try: mobile connections drop now and then
    try {
      for (let i = 0; i < parts.length; i += 8) {
        await Promise.all(parts.slice(i, i + 8).map((f) => twice(() => cache.add(f))));
        await tell({ type: 'progress', n: Math.min(i + 8, parts.length), total: FILES.length });
      }
      // Pages last, all at once: if an update stops half-way, the old pages still have everything they need.
      await twice(() => cache.addAll(pages));
      await tell({ type: 'progress', n: FILES.length, total: FILES.length });
    } catch (err) {
      // Half a copy would look saved and then fail without the internet, so a first save is all or nothing.
      if (!self.registration.active) await caches.delete(CACHE);
      throw err;
    }
  })());
});

// Runs once no open page uses the previous copy any more: files that only it needed can go.
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE), keep = new Set(FILES);
    await Promise.all((await cache.keys()).filter((r) => !keep.has(new URL(r.url).pathname)).map((r) => cache.delete(r)));
    await self.clients.claim();
  })());
});

// The saved copy answers first; only what isn't in it goes to the network.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true, ignoreVary: true });
    if (hit) return hit;
    try {
      return await fetch(req);
    } catch (err) {
      // Without the internet, an address that isn't in the copy opens the home page.
      const home = req.mode === 'navigate' && (await cache.match('/'));
      if (home) return home;
      throw err;
    }
  })());
});
