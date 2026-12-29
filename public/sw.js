// Until 29 December 2026 the site could be kept on a device for use without the internet. Whoever did that still has a
// worker that answers from the saved copy, and would see the old site forever. This takes its place, empties the copy and
// signs off. It must stay here: a missing file would leave the old worker where it is.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
    await self.registration.unregister();
    // What is open now came from the copy: it loads once more, as it is today.
    for (const page of await self.clients.matchAll({ type: 'window' })) page.navigate(page.url);
  })());
});
