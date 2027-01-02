// Shared by the commands: a tiny file server and a ready browser page.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync, execSync } from 'node:child_process'; import { createRequire } from 'node:module';
export const HERE = import.meta.dirname;
if (!fs.existsSync(path.join(HERE, 'node_modules/three'))) execFileSync('npm', ['install', '--no-audit', '--no-fund', '--silent'], { cwd: HERE, stdio: 'inherit' });
const req = createRequire(import.meta.url);
function playwright() { for (const p of ['playwright', path.join(execSync('npm root -g').toString().trim(), 'playwright')]) try { return req(p); } catch {} throw new Error('Playwright is missing: npm i -g playwright && npx playwright install chromium'); }
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
export function serve(scenePath) {
  const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/scene.json' ? path.resolve(scenePath) : path.join(HERE, path.normalize(u));
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); r.end(e ? '' : b); });
  });
  return new Promise(ok => s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/page.html?scene=scene.json`, close: () => s.close() })));
}
export async function open(url, size) {
  const b = await playwright().chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: size[0], height: size[1] } }); p.on('pageerror', e => { console.error(e.stack ?? e.message); process.exit(1); });
  p.on('console', m => { if (m.type() === 'error') console.error(m.text()); });
  await p.goto(url); await p.waitForFunction('window.ready', null, { timeout: 60000 }); return { p, close: () => b.close() };
}
