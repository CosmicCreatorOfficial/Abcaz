/* Lets the site open without a connection. The page itself is always the newest when online; its files carry their version in their name.
   Family data never passes through here. FILES and VERSION are filled in by build.mjs. */
const VERSION = '__VERSION__', FILES = __FILES__, CACHE = 'site-' + VERSION;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return; const k = u.pathname;
  e.respondWith((async () => { const c = await caches.open(CACHE), had = await c.match(k); if (had && FILES.includes(k) && k !== '/') return had; try { const r = await fetch(e.request); if (r.ok && k === '/') c.put(k, r.clone()); return r; } catch (x) { if (had) return had; throw x; } })());
});
