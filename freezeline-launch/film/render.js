#!/usr/bin/env node
// Deterministic seek renderer: HTML (window.__seek) -> MP4, no frames on disk.
// Same idea as huashu-design/scripts/render-video-seek.js, but each worker renders
// a contiguous range and pipes PNG frames straight into its own ffmpeg; the
// segments are then joined losslessly with the concat demuxer.
//
//   node render.js <html> <out.mp4> [--fps=60] [--duration=60] [--w=1920] [--h=1080] [--workers=4] [--crf=17]
const { chromium } = require('playwright');
const { spawn, spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.split('=')[1] : d; };
const [, , HTML, OUT] = process.argv;
const FPS = +arg('fps', 60), DUR = +arg('duration', 60), W = +arg('w', 1920), H = +arg('h', 1080);
const WORKERS = +arg('workers', 4), CRF = arg('crf', '17');
const N = Math.round(FPS * DUR);
const tmp = fs.mkdtempSync(path.join(path.dirname(path.resolve(OUT)), '.render-'));

async function worker(browser, i, a, b) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { window.__seekRender = true; });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('file://' + path.resolve(HTML), { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__ready === true && typeof window.__seek === 'function', null, { timeout: 120000 });
  const seg = path.join(tmp, `seg${i}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'png', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', CRF, '-pix_fmt', 'yuv420p', '-r', String(FPS), seg], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg ' + c)))));
  for (let f = a; f < b; f++) {
    await page.evaluate((t) => window.__seek(t), f / FPS);
    const buf = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: W, height: H } });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i === 0 && (f - a) % 60 === 0) process.stdout.write(`  w0 ${f - a}/${b - a}\n`);
  }
  ff.stdin.end(); await done; await ctx.close();
  if (errs.length) console.log(`worker ${i} page errors:`, errs.slice(0, 3));
  return seg;
}

(async () => {
  const t0 = Date.now();
  console.log(`render ${HTML} -> ${OUT}  ${W}x${H} ${FPS}fps ${DUR}s = ${N} frames, ${WORKERS} workers`);
  const browser = await chromium.launch();
  const per = Math.ceil(N / WORKERS), jobs = [];
  for (let i = 0; i < WORKERS; i++) { const a = i * per, b = Math.min(N, a + per); if (a < b) jobs.push(worker(browser, i, a, b)); }
  const segs = await Promise.all(jobs);
  await browser.close();
  const list = path.join(tmp, 'list.txt');
  fs.writeFileSync(list, segs.map((s) => `file '${s}'`).join('\n'));
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(1);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s: ${OUT} (${(fs.statSync(OUT).size / 1e6).toFixed(1)} MB)`);
})();
