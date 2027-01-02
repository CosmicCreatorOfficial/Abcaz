/* Lets the site open without a connection. build.mjs fills in the version and the list of files.
   A version is stored whole or not at all. The newest page is shown when it, and every file it needs, arrives in time; otherwise the stored one, complete. */
const VERSION = '__VERSION__', FILES = __FILES__, CACHE = 'seeds-' + VERSION, NEXT = 'seeds-next', WAIT = 3000;
const own = async () => (await caches.keys()).filter(k => k.startsWith('seeds-'));
/* names with a fingerprint never change their content, so a copy from any version will do */
const stored = async url => { for (const k of await own()) { const r = await (await caches.open(k)).match(url); if (r) return r; } };
const hashed = p => /\.[0-9a-f]{10}\.\w+$/.test(p);
const ask = async url => { const r = await fetch(url, { cache: hashed(url) ? 'default' : 'no-cache' }); return r.ok || !hashed(url) ? r : fetch(url, { cache: 'reload' }); }; // "not found" may have been kept for a year, like the file itself
const fresh = async url => { const r = hashed(url) && await stored(url) || await ask(url); if (!r.ok || r.redirected) throw new Error(url + ' ' + r.status); return r; };

self.addEventListener('install', e => e.waitUntil((async () => {
  const got = await Promise.all(FILES.map(async f => [f, await fresh(f)]));
  if (!(await got[0][1].clone().text()).includes(VERSION)) throw new Error('a newer version came out meanwhile'); // the browser tries again later
  const c = await caches.open(CACHE); await Promise.all(got.map(([f, r]) => c.put(f, r))); await self.skipWaiting();
})()));
/* the version before this one stays for pages that are still open */
self.addEventListener('activate', e => e.waitUntil((async () => { const old = (await own()).filter(k => k !== CACHE && k !== NEXT); for (const k of [NEXT, ...old.slice(0, -1)]) await caches.delete(k); await self.clients.claim(); })()));

async function page(request) {
  const c = await caches.open(CACHE), saved = await c.match('/');
  const newest = (async () => {
    const r = await fetch(request); if (!saved) return r; if (!r.ok || r.redirected) throw new Error('no page'); const html = await r.clone().text(); if (html.includes(VERSION)) return r; if (!html.includes('name="version"')) throw new Error('not our page'); // a sign-in page of a hotel's wifi, for example
    const c = await caches.open(NEXT); await Promise.all([...html.matchAll(/<(?:script|link)\b[^>]*?\s(?:src|href)="(\/[^"]+)"/g)].map(async ([, f]) => { if (hashed(f)) await c.put(f, await fresh(f)); })); return r;
  })();
  if (!saved) return newest;
  newest.catch(() => {}); return Promise.race([newest.catch(() => saved), new Promise(r => setTimeout(r, WAIT, saved))]);
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/sw.js') return;
  if (e.request.mode === 'navigate') { if (u.pathname === '/' || u.pathname === '/index.html') e.respondWith(page(e.request)); return; }
  if (hashed(u.pathname)) e.respondWith(stored(u.pathname).then(r => r || ask(u.pathname)));
  else if (FILES.includes(u.pathname)) e.respondWith(fetch(e.request).catch(async x => { const r = await stored(u.pathname); if (r) return r; throw x; }));
});
