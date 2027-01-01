// A service worker with one job: when the server is gone and the page is opened or loaded again, show away.html in
// place of the browser's own error. Everything else goes by as if it weren't here.
const PAGE = '/away',
  take = async () => {
    try {
      const r = await fetch(PAGE, { cache: 'no-store' });
      if (r.ok) await (await caches.open('away')).put(PAGE, r);
    } catch {
      /* the one there is will do */
    }
  };
self.addEventListener('install', e => {
  try {
    e.addRoutes?.({ condition: { not: { requestMode: 'navigate' } }, source: 'network' })?.catch?.(() => {});
  } catch {}
  self.skipWaiting();
  e.waitUntil(take());
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => {
  if (e.data === 'take') e.waitUntil(take());
}); // at each start of the page: the command may have changed
self.addEventListener('fetch', e => {
  if (
    e.request.mode === 'navigate' &&
    /^(\/|\/experiments\/prototype\/page\/(index\.html)?)$/.test(new URL(e.request.url).pathname)
  )
    e.respondWith(fetch(e.request).catch(async () => (await caches.match(PAGE)) || Response.error()));
});
