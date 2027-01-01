/* The website on this computer, with a stand-in for the hosted database.
   node dev.mjs [port]   then open http://127.0.0.1:<port>   (run node build.mjs first) */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
/* a tiny copy of the Redis commands the server uses */
export const memory = (mem = new Map()) => Object.assign(async ([c, ...a]) => { switch (c) { case 'GETEX': case 'GET': return mem.get(a[0]) ?? null; case 'DEL': return +mem.delete(a[0]); case 'INCR': mem.set(a[0], String(+(mem.get(a[0]) || 0) + 1)); return +mem.get(a[0]); case 'EXPIRE': return 1; case 'EVAL': { const n = +a[1], [base, d, , , from] = a.slice(2 + n), k = a[2], cur = mem.get(k); if (from === undefined) return !cur ? null : /^\d+/.exec(cur)[0] === base ? 'same' : cur; if (cur) { if (/^\d+/.exec(cur)[0] !== base) return cur; } else if (base !== '0') return 'gone'; const v = cur ? +base + 1 : +from; mem.set(k, v + ':' + d); return 'ok:' + v; } } }, { mem });
export async function start(port, redis = memory(), watch = {}) {
  const store = http.createServer(async (q, r) => { let b = ''; for await (const x of q) b += x; try { r.end(JSON.stringify({ result: await redis(JSON.parse(b)) })); } catch (e) { r.statusCode = 400; r.end(JSON.stringify({ error: e.message })); } }); await new Promise(k => store.listen(port + 1, '127.0.0.1', k));
  process.env.KV_REST_API_URL = 'http://127.0.0.1:' + (port + 1); process.env.KV_REST_API_TOKEN = 'test';
  const api = await import('./api/family.js'), head = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(here, 'vercel.json'))).headers[0].headers.filter(h => !h.key.startsWith('Strict')).map(h => [h.key, h.value]));
  const web = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'); for (const k in head) r.setHeader(k, head[k]);
    if (u.pathname === '/api/family') { let b = ''; for await (const x of q) b += x; watch.seen = (watch.seen || '') + q.url + ' ' + q.headers['x-family'] + ' ' + b; if (watch.hang) { watch.hang--; return; } if (watch.slow) await new Promise(k => setTimeout(k, watch.slow)); const a = await api[q.method](new Request('http://x' + q.url, { method: q.method, headers: q.headers, body: b || undefined })); if (watch.drop) { watch.drop--; return q.socket.destroy(); } r.statusCode = a.status; a.headers.forEach((v, k) => r.setHeader(k, v)); return r.end(await a.text()); }
    const f = path.join(here, 'dist', path.normalize(u.pathname === '/' ? 'index.html' : u.pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', json: 'application/json', woff2: 'font/woff2' }[f.split('.').pop()] || 'application/json'); r.end(fs.readFileSync(f));
  }); await new Promise(k => web.listen(port, '127.0.0.1', k)); return () => { web.close(); store.close(); };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const p = +process.argv[2] || 4173; await start(p); console.log('http://127.0.0.1:' + p); }
