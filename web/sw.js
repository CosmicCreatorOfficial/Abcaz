/* Lets the site open without a connection: always the newest version when online, the last one seen when not. Family data never passes through here. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith((async () => { const c = await caches.open('site'), k = u.origin + u.pathname; try { const r = await fetch(e.request); if (r.ok) c.put(k, r.clone()); return r; } catch (x) { const r = await c.match(k); if (r) return r; throw x; } })());
});
