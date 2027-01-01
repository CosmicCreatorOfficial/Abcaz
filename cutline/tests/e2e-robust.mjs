// Things people do to an app without meaning to: double clicks, two tabs, reloads, leaving half way, lost connections.
// No face photo needed: node tests/e2e-robust.mjs
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.log('Skipped: Playwright is not installed.');
  process.exit(0);
}

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: '0', HOST: '127.0.0.1' } });
const base = await new Promise((resolve, reject) => {
  server.stdout.on('data', (d) => { const m = /http:\/\/localhost:(\d+)/.exec(d); if (m) resolve(`http://127.0.0.1:${m[1]}/`); });
  server.on('exit', () => reject(new Error('The server stopped')));
});

const fixture = (name, days) => ({
  ...JSON.parse(readFileSync(new URL(`./fixtures/scan-${name}.json`, import.meta.url))), takenAt: new Date(Date.now() - days * 864e5).toISOString(),
});
const SAVED = JSON.stringify({
  prefs: { menu: 'either', texture: 'wavy', density: 'medium', hairline: 'full', upkeep: 'medium', visits: 4, facialHair: 'not-asked', setting: 'any', length: ['short', 'medium'], glasses: false, unsure: [] },
  scans: ['oval', 'heart', 'square'].map((name, i) => ({ id: `s${i}`, scan: fixture(name, i) })),
});

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
async function open({ saved = true, init } = {}) {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  if (saved) await context.addInitScript((v) => { if (location.protocol.startsWith('http') && !localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('cutline.v1', v); } }, SAVED);
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push(e.message));
  return page;
}
const hash = (page) => page.evaluate(() => location.hash);
const setHidden = (page, hidden) => page.evaluate((value) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (value ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);
// Counts live camera tracks, and can hold the permission prompt open.
const cameraSpy = () => {
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  window.tracks = [];
  window.hold = null;
  navigator.mediaDevices.getUserMedia = async (c) => {
    if (window.hold) await window.hold;
    const stream = await real(c);
    window.tracks.push(...stream.getTracks());
    return stream;
  };
};
const live = (page) => page.evaluate(() => window.tracks.filter((t) => t.readyState === 'live').length);

const cases = {
  async 'leaving while the camera prompt is open, then coming back, still scans'() {
    const page = await open({ init: cameraSpy });
    await page.goto(base);
    await page.waitForSelector('.start');
    await page.evaluate(() => { window.hold = new Promise((r) => { window.allow = r; }); });
    await page.evaluate(() => { location.hash = 'scan'; });
    await page.waitForFunction(() => /Allow the camera/.test(document.querySelector('.scan-hint')?.textContent));
    await page.goBack();
    await page.waitForSelector('.start');
    await page.goForward();
    await page.waitForFunction(() => /Allow the camera/.test(document.querySelector('.scan-hint')?.textContent));
    await page.evaluate(() => { window.allow(); window.hold = null; });
    await page.waitForFunction(() => /No face/.test(document.querySelector('.scan-hint')?.textContent));
    await page.waitForTimeout(800);
    assert.equal(await live(page), 1, 'one camera is on');
    assert.equal(await page.evaluate(() => document.querySelector('video').paused), false);
    await page.goBack();
    await page.waitForSelector('.start');
    assert.equal(await live(page), 0, 'and it goes off on leaving');
    return page;
  },

  async 'the camera goes off in a hidden tab and waits to be asked'() {
    const page = await open({ init: cameraSpy });
    await page.goto(`${base}#scan`);
    await page.waitForFunction(() => /No face/.test(document.querySelector('.scan-hint')?.textContent));
    await setHidden(page, true);
    assert.equal(await live(page), 0);
    await setHidden(page, false);
    await page.waitForTimeout(300);
    assert.equal(await live(page), 0);
    assert.equal(await page.locator('h1').innerText(), 'Scan paused');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForFunction(() => /No face/.test(document.querySelector('.scan-hint')?.textContent));
    assert.equal(await live(page), 1);
    return page;
  },

  async 'a double click on a back button goes back once'() {
    const page = await open();
    await page.goto('about:blank');
    await page.goto(base);
    await page.waitForSelector('.start');
    await page.evaluate(() => { location.hash = 'history'; });
    await page.waitForSelector('.past');
    await page.evaluate(() => { location.hash = 'result'; });
    await page.waitForSelector('.best-cut');
    await page.evaluate(() => { location.hash = 'compare'; });
    await page.waitForSelector('.compare-pair');
    await page.getByRole('button', { name: 'Back to your result' }).dblclick();
    await page.waitForTimeout(700);
    assert.equal(await hash(page), '#result');
    // The same with the two clicks in one task, as a slow phone delivers them.
    await page.evaluate(() => { location.hash = 'compare'; });
    await page.waitForSelector('.compare-pair');
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /Back to your result/.test(x.textContent)); b.click(); b.click(); });
    await page.waitForTimeout(700);
    assert.equal(await hash(page), '#result');
    assert.ok(await page.$('.best-cut'));
    return page;
  },

  async 'back still lands right after a reload'() {
    const page = await open();
    await page.goto('about:blank');
    await page.goto(base);
    await page.waitForSelector('.start');
    for (const [name, sel] of [['result', '.best-cut'], ['history', '.past'], ['result', '.best-cut'], ['compare', '.compare-pair']]) {
      await page.evaluate((n) => { location.hash = n; }, name);
      await page.waitForSelector(sel);
    }
    await page.reload();
    await page.waitForSelector('.compare-pair');
    await page.getByRole('button', { name: 'Back to your result' }).click();
    await page.waitForSelector('.best-cut');
    await page.goBack();
    await page.waitForSelector('.past');
    assert.equal(await hash(page), '#history');
    await page.reload();
    await page.waitForSelector('.past');
    await page.goBack();
    await page.waitForSelector('.best-cut');
    await page.goBack();
    await page.waitForSelector('.start');
    return page;
  },

  async 'two tabs agree on what was deleted and what was saved'() {
    const one = await open();
    await one.goto(`${base}#result`);
    await one.waitForSelector('.best-cut');
    const two = await one.context().newPage();
    two.problems = [];
    two.on('pageerror', (e) => two.problems.push(e.message));
    await two.goto(`${base}#history`);
    await two.waitForSelector('.past li');
    // Delete the scan the first tab is showing.
    await two.locator('.past li').first().getByRole('button', { name: /Delete/ }).click();
    await one.waitForSelector('.past li');
    assert.equal(await one.locator('.past li').count(), 2, 'the first tab closes the deleted scan');
    await two.getByRole('button', { name: 'Undo' }).click();
    await one.waitForFunction(() => document.querySelectorAll('.past li').length === 3);
    await two.getByRole('button', { name: 'Delete everything' }).click();
    await one.waitForFunction(() => document.querySelectorAll('.past li').length === 0);
    await one.goto(`${base}#result`);
    await one.waitForSelector('.start');
    assert.equal(await one.evaluate(() => localStorage.getItem('cutline.v1')), null, 'nothing comes back');
    assert.deepEqual(two.problems, []);
    return one;
  },

  async 'a cut that has left the list goes to the result and says so'() {
    const page = await open();
    await page.goto(`${base}#cut-not-a-real-cut`);
    await page.waitForSelector('.best-cut');
    assert.match(await page.locator('main [role=status]').first().innerText(), /isn’t in this list/);
    await page.evaluate(() => { location.hash = 'history'; });
    await page.waitForSelector('.past');
    await page.goBack();
    await page.waitForSelector('.best-cut');
    assert.equal(await page.getByText('isn’t in this list').count(), 0, 'once is enough');
    return page;
  },

  async 'holding Enter on "Delete everything" does not undo it'() {
    const page = await open();
    await page.goto(`${base}#history`);
    await page.getByRole('button', { name: 'Delete everything' }).focus();
    await page.keyboard.down('Enter');
    for (let i = 0; i < 5; i += 1) await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    assert.equal(await page.locator('.past li').count(), 0);
    return page;
  },

  async 'a file that never arrives is explained, with a way to reload'() {
    const page = await open();
    await page.route('**/js/ui/words.js', (r) => r.abort());
    await page.goto(base);
    await page.getByRole('button', { name: 'Reload' }).waitFor();
    await page.unroute('**/js/ui/words.js');
    await page.getByRole('button', { name: 'Reload' }).click();
    await page.waitForSelector('.start');
    return page;
  },

  async 'a failed scanner download can be tried again'() {
    const page = await open({ init: cameraSpy });
    await page.route('**/*.task', (r) => r.abort());
    await page.goto(`${base}#scan`);
    await page.waitForSelector('.trouble');
    await page.unroute('**/*.task');
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.waitForFunction(() => /No face/.test(document.querySelector('.scan-hint')?.textContent));
    return page;
  },

  async 'losing the graphics engine is explained and a retry starts afresh'() {
    const page = await open({ init: cameraSpy });
    await page.goto(`${base}#scan`);
    await page.waitForFunction(() => /No face/.test(document.querySelector('.scan-hint')?.textContent));
    await page.evaluate(async (at) => {
      const { loadScanner } = await import(at);
      window.old = await loadScanner();
      window.old.onFailure({ code: 'engine-lost' });
    }, `${base}js/ui/adapters.js`);
    assert.match(await page.locator('h1').innerText(), /stopped/);
    assert.equal(await live(page), 0);
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.waitForFunction(() => /No face/.test(document.querySelector('.scan-hint')?.textContent));
    assert.equal(await page.evaluate(async (at) => (await (await import(at)).loadScanner()) !== window.old, `${base}js/ui/adapters.js`), true);
    return page;
  },

  async 'a photo dropped on the page is scanned, not opened'() {
    const page = await open();
    await page.goto(base);
    await page.waitForSelector('.start');
    const allowed = await page.evaluate(() => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array([1, 2, 3])], 'x.jpg', { type: 'image/jpeg' }));
      const event = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data });
      document.querySelector('h1').dispatchEvent(event);
      return event.defaultPrevented;
    });
    assert.equal(allowed, true);
    await page.waitForFunction(() => location.hash === '#photo' && /didn’t open as a photo/.test(document.querySelector('h1').textContent));
    return page;
  },

  async 'hopping between screens leaves no errors behind'() {
    const page = await open();
    await page.goto(`${base}#result`);
    await page.waitForSelector('.best-cut');
    for (let i = 0; i < 12; i += 1) {
      await page.evaluate((n) => { location.hash = n; }, ['history', 'compare', 'answers', 'result'][i % 4]);
      await page.waitForTimeout(30);
    }
    await page.waitForTimeout(600);
    assert.ok(await page.$('.best-cut'));
    return page;
  },
};

let failed = 0;
const only = process.argv[2];
for (const [name, run] of Object.entries(cases)) {
  if (only && !name.includes(only)) continue;
  try {
    const page = await run();
    assert.deepEqual(page.problems, []);
    await page.context().close();
    console.log(`  ok  ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`  FAILED  ${name}\n${error.stack}`);
  }
}
await browser.close();
server.kill();
console.log(failed ? `${failed} failed` : 'Passed');
process.exit(failed ? 1 : 0);
