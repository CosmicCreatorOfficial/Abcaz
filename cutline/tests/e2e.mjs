// The whole app in a real browser, with the real models: photo route, then camera route with a fake camera.
// FACE_IMG=/path/to/face.jpg node tests/e2e.mjs        (SHOTS=/some/folder also saves every screen)
// The camera only accepts a relaxed face held straight. If FACE_IMG smiles or tilts, give a neutral one as CAMERA_IMG.
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const FACE = process.env.FACE_IMG;
const CAMERA_FACE = process.env.CAMERA_IMG || FACE;
if (!FACE || !existsSync(FACE)) {
  console.log('Skipped: set FACE_IMG to a photo of one face, looking at the camera. No face photos are kept in this repository.');
  process.exit(0);
}
let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.log('Skipped: Playwright is not installed.');
  process.exit(0);
}

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const temp = mkdtempSync(join(tmpdir(), 'cutline-e2e-'));
const SIZES = { phone: { width: 375, height: 812 }, desktop: { width: 1280, height: 800 } };

const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: '0', HOST: '127.0.0.1' } });
const base = await new Promise((resolve, reject) => {
  server.stdout.on('data', (d) => { const m = /http:\/\/localhost:(\d+)/.exec(d); if (m) resolve(`http://127.0.0.1:${m[1]}/`); });
  server.on('exit', () => reject(new Error('The server stopped')));
});

let browser;
const step = (name) => console.log(`  ok  ${name}`);

async function open(size, init) {
  const context = await browser.newContext({ viewport: SIZES[size], hasTouch: size === 'phone' });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.setDefaultTimeout(90_000);
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push(`page error: ${e.message}`));
  // MediaPipe's own C++ log goes to console.error even when all is well, so only the app's failures count.
  page.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy|Uncaught|Failed to load/.test(m.text())) page.problems.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) page.problems.push(`outside request: ${r.url()}`); });
  return page;
}

async function look(page, size, name) {
  await page.waitForTimeout(700);
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(extra <= 0, `${name} (${size}) overflows sideways by ${extra}px`);
  if (SHOTS) {
    await page.screenshot({ path: join(SHOTS, `${size}-${name}.png`) });
    await page.screenshot({ path: join(SHOTS, `${size}-${name}-full.png`), fullPage: true });
  }
}

const choose = (page, group, label) => page.locator(`.q-${group} .choice`, { hasText: label }).first().click();

/** From the hairline screen to the result: the shape first, then six questions, one to a screen. */
async function answer(page, size) {
  if (await page.locator('.q-selfie').count()) {      // the photo doesn't say how far away the camera was
    await page.getByRole('button', { name: 'Show my face shape' }).click();
    assert.match(await page.locator('.q-selfie .missing').innerText(), /Pick one/, 'who took the photo has to be answered');
    const reading = () => page.locator('.reading').innerText();
    await page.locator('.q-selfie .choice', { hasText: 'selfie' }).click();
    await page.waitForTimeout(400);
    const close = await reading();
    await page.locator('.q-selfie .choice', { hasText: 'Someone else' }).click();
    await page.waitForTimeout(400);
    assert.notEqual(await reading(), close, 'the answer changes the measurement straight away');
  }
  await page.getByRole('button', { name: 'Show my face shape' }).click();
  await page.waitForSelector('.is-shape-only .shape-name');
  await page.waitForTimeout(1800);
  await look(page, size, 'shape');
  await page.getByRole('link', { name: 'Find my cuts' }).click();
  await page.waitForSelector('.q-menu');
  await look(page, size, 'question-1');
  await choose(page, 'menu', 'show me both');
  await page.waitForSelector('.q-length');
  await page.getByRole('button', { name: 'Next' }).click();
  assert.match(await page.locator('.missing').innerText(), /at least one/, 'a length has to be picked');
  await choose(page, 'length', 'Short');
  await choose(page, 'length', 'Medium');
  await look(page, size, 'question-2');
  await page.getByRole('button', { name: 'Next' }).click();
  await choose(page, 'texture', 'Wavy');
  await page.waitForSelector('.q-density');
  await look(page, size, 'question-4');
  await choose(page, 'density', 'Not sure');
  await choose(page, 'hairline', 'Full and even');
  await choose(page, 'upkeep', '5 to 8');
  await page.waitForSelector('.best-cut');
  await page.waitForTimeout(400);
  const top = await page.evaluate(() => document.getElementById('best').getBoundingClientRect().top);
  assert.ok(Math.abs(top - 50) <= 3, `the cuts are what you see first (best cuts at ${top}px)`);
  await look(page, size, 'result');
}

async function photoRoute(size) {
  console.log(`Photo route, ${size}`);
  const page = await open(size);
  await page.goto(base);
  await page.waitForSelector('.start');
  await look(page, size, 'start');
  await page.click('#start-camera');
  await page.waitForSelector('.tips');
  await look(page, size, 'prep');
  await page.goBack();
  await page.setInputFiles('#photo-input', FACE);
  await page.waitForSelector('.scan-hint');
  await look(page, size, 'photo');
  await page.waitForSelector('.marker');
  await page.waitForTimeout(1300);
  await look(page, size, 'hairline');
  step('a photo is measured');

  const marker = page.locator('.marker');
  const before = await page.locator('.trace').getAttribute('d');
  await marker.focus();
  for (let i = 0; i < 6; i += 1) await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(400);
  const keyed = await page.locator('.trace').getAttribute('d');
  assert.notEqual(keyed, before, 'arrow keys move the hairline');
  const box = await marker.boundingBox();
  await page.mouse.move(box.x + 40, box.y + 24);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y + 50, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  assert.notEqual(await page.locator('.trace').getAttribute('d'), keyed, 'dragging moves the hairline');
  await page.locator('.switch input').check();
  await page.locator('.switch input').uncheck();
  step('the hairline can be dragged and keyed');

  await answer(page, size);
  assert.match(await page.locator('.shape-name').innerText(), /^(Oval|Round|Square|Oblong|Heart|Diamond|Triangle)$/i);
  assert.equal(await page.locator('.best-cut').count(), 3);
  assert.ok(await page.locator('.skip-cut').count() >= 3);
  assert.match(await page.locator('.know-grid').innerText(), /sure how thick[^]*haven’t asked about/);
  assert.equal(await page.locator('.beard').count(), 0, 'no beard advice unless asked for');
  step(`result: ${await page.locator('.shape-name').innerText()}, ${(await page.locator('.best-cut h3').allInnerTexts()).join(', ')}`);

  const top = () => page.evaluate(() => Math.round(document.querySelector('.menu-switch').getBoundingClientRect().top));
  await page.locator('.menu-switch').scrollIntoViewIfNeeded();
  const was = await top();
  await page.locator('.menu-switch label', { hasText: 'Salon' }).click();
  await page.waitForTimeout(300);
  assert.ok(Math.abs((await top()) - was) <= 2, 'changing the menu keeps your place');
  assert.equal(await page.evaluate(() => document.activeElement.value), 'salon');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('cutline.v1')).prefs.menu), 'salon');
  step(`salon menu: ${(await page.locator('.best-cut h3').allInnerTexts()).join(', ')}`);

  await page.getByRole('button', { name: 'Add those answers' }).click();
  await page.waitForSelector('.questions-form');
  await look(page, size, 'answers');
  await choose(page, 'facialHair', 'stubble');
  await choose(page, 'glasses', 'No');
  await page.getByRole('button', { name: 'Show my cuts' }).click();
  await page.waitForSelector('.beard');
  await page.getByRole('navigation', { name: 'On this page' }).getByRole('button', { name: 'Skip' }).click();
  await page.waitForFunction(() => Math.abs(document.getElementById('skip').getBoundingClientRect().top - 50) < 4);
  await page.getByRole('button', { name: /^Show \d+ more$/ }).click().catch(() => {});
  step('optional answers add a beard section, and the page bar jumps');

  await page.locator('.best-1 .btn-lead').click();
  await page.waitForSelector('.cut-words');
  await look(page, size, 'cut');
  await page.getByRole('link', { name: 'Show the barber card' }).click();
  await page.waitForSelector('.card-main');
  await look(page, size, 'card');
  if (await page.locator('.is-mine').count()) assert.match(await page.locator('.is-mine').innerText(), /differ from the lines above, follow these/);
  await page.getByRole('button', { name: 'Copy as text' }).click();
  await page.waitForFunction(() => document.querySelector('.copy-status').textContent.length > 0);
  await page.getByRole('button', { name: 'Close card' }).click();
  await page.waitForSelector('.cut-words');
  await page.getByRole('button', { name: 'Compare it with another cut' }).click();
  await page.waitForSelector('.compare-pair');
  await look(page, size, 'compare');
  const second = page.locator('.compare-side select').nth(1);
  await second.selectOption({ index: 5 });
  await page.getByRole('button', { name: 'Back to your result' }).click();
  await page.waitForSelector('.poster');
  step('cut, barber card and compare');

  await page.reload();
  await page.waitForSelector('.poster');
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  assert.ok(!/data:image|blob:/.test(stored) && stored.length < 40_000, 'only measurements are stored');
  await page.getByRole('link', { name: 'Past scans' }).click();
  await page.waitForSelector('.past li');
  await look(page, size, 'history');
  await page.getByRole('button', { name: 'Delete everything' }).click();
  assert.equal(await page.locator('.past li').count(), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem('cutline.v1')), null);
  step('result survives a reload, history can be emptied');

  assert.deepEqual(page.problems, []);
  await page.context().close();
}

/** Uses the app's own crop of the face, so any photo turns into a well framed fake camera. */
async function fakeCamera() {
  const page = await open('phone');
  await page.goto(base);
  await page.setInputFiles('#photo-input', CAMERA_FACE);
  await page.waitForSelector('.marker');
  const url = await page.evaluate(() => document.querySelector('.still canvas').toDataURL('image/png'));
  await page.context().close();
  const still = join(temp, 'face.png');
  const video = join(temp, 'face.mjpeg');
  writeFileSync(still, Buffer.from(url.split(',')[1], 'base64'));
  const made = spawnSync('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-i', still, '-vf', 'scale=-2:720,pad=1280:720:(ow-iw)/2:0:color=gray,format=yuvj420p', '-t', '2', '-r', '20', '-q:v', '3', video]);
  return made.status === 0 ? video : null;
}

async function cameraRoute(size) {
  console.log(`Camera route, ${size}`);
  const page = await open(size);
  await page.goto(base);
  await page.click('#start-camera');
  await page.getByRole('link', { name: 'Open the camera' }).click();
  await page.waitForSelector('.checks .is-ok');
  await look(page, size, 'scan');
  await page.getByRole('button', { name: 'Skip the turns' }).waitFor({ state: 'visible' });
  await look(page, size, 'scan-turn');
  step('front view held');
  await page.getByRole('button', { name: 'Skip the turns' }).click();
  await page.waitForSelector('.marker');
  assert.equal(await page.evaluate(() => document.querySelector('video')), null);
  await answer(page, size);
  step(`result: ${await page.locator('.shape-name').innerText()}`);
  assert.deepEqual(page.problems, []);
  await page.context().close();
}

async function refusals() {
  console.log('When things go wrong');
  let page = await open('phone', () => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
  });
  await page.goto(`${base}#scan`);
  await page.waitForSelector('.trouble');
  assert.match(await page.locator('.trouble h1').innerText(), /blocked/);
  assert.equal(await page.locator('.trouble input[type=file]').count(), 1);
  await page.context().close();
  step('a refused camera is explained and the photo route offered');

  page = await open('phone', () => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no', 'SecurityError'); } });
  });
  await page.goto(`${base}#result`);
  await page.waitForSelector('.start');
  assert.deepEqual(page.problems, []);
  await page.context().close();
  step('works without storage');

  page = await open('phone', () => {
    localStorage.setItem('cutline.v1', '{"scans":[{"id":"x","scan":{"version":1,"outline":"<img>"}},null,7],"prefs":{"texture":"<b>"}}');
  });
  await page.goto(`${base}#result`);
  await page.waitForSelector('.start');
  assert.deepEqual(page.problems, []);
  await page.context().close();
  step('ignores damaged storage');
}

let failed = false;
try {
  browser = await chromium.launch();
  await photoRoute('phone');
  await photoRoute('desktop');
  await refusals();
  const video = await fakeCamera();
  await browser.close();
  if (video) {
    browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`] });
    await cameraRoute('phone');
    await cameraRoute('desktop');
  } else console.log('Skipped the camera route: ffmpeg could not make the fake camera video.');
  console.log('Passed');
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  await browser?.close();
  server.kill();
  rmSync(temp, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
