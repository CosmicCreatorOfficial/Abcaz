/* The built website on this computer, with the headers it has on Vercel.   node build.mjs && node dev.mjs [port] [folder] */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', ico: 'image/x-icon', webp: 'image/webp', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8', xml: 'application/xml', json: 'application/json', webmanifest: 'application/manifest+json' };
/** site.dir can be changed while it runs, to try out an update. → the server; close() stops it */
export async function start(port, site = { dir: path.join(here, 'dist') }) {
  const rules = JSON.parse(fs.readFileSync(path.join(here, 'vercel.json'), 'utf8')).headers.map(r => [new RegExp('^' + r.source + '$'), r.headers]);
  const server = http.createServer((q, r) => {
    let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.statusCode = 400; return r.end(); }
    for (const [re, list] of rules) if (re.test(p)) for (const h of list) if (h.key !== 'Strict-Transport-Security') r.setHeader(h.key, h.value); // that one would lock this address to https
    if (q.method !== 'GET' && q.method !== 'HEAD') { r.statusCode = 405; return r.end(); }
    const f = path.join(site.dir, path.normalize(p.endsWith('/') ? p + 'index.html' : p)), ok = f.startsWith(path.resolve(site.dir) + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile(), lost = path.join(site.dir, '404.html');
    if (!ok) { r.statusCode = 404; if (!fs.existsSync(lost)) return r.end('Not found'); } const send = ok ? f : lost; r.setHeader('Content-Type', TYPES[send.split('.').pop()] || 'application/octet-stream'); r.end(q.method === 'HEAD' ? '' : fs.readFileSync(send));
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, '127.0.0.1', ok)); return server;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const port = +process.argv[2] || 4180; await start(port, { dir: path.resolve(process.argv[3] || path.join(here, 'dist')) }); console.log('http://127.0.0.1:' + port); }
