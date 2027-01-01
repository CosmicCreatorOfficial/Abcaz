import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const KEY = 'cutline.v1';
const fixture = (name, takenAt = new Date().toISOString()) => ({
  ...JSON.parse(readFileSync(new URL(`./fixtures/scan-${name}.json`, import.meta.url))), takenAt,
});
const ago = (days) => new Date(Date.now() - days * 864e5).toISOString();

let box = {};
let listeners = [];
globalThis.addEventListener = (type, fn) => { if (type === 'storage') listeners.push(fn); };
globalThis.localStorage = {
  getItem: (k) => box[k] ?? null,
  setItem: (k, v) => { box[k] = String(v); },
  removeItem: (k) => { delete box[k]; },
};
const { createStore, readScan } = await import('../js/ui/store.js');
const fresh = () => { box = {}; listeners = []; };
const ids = (store) => store.scans.map((e) => e.id);
const stored = () => (JSON.parse(box[KEY] ?? '{"scans":[]}')).scans.map((e) => e.id);

test('a scan deleted in one tab stays deleted when the other tab saves', () => {
  fresh();
  const one = createStore();
  one.saveScan('a', fixture('oval', ago(2)));
  one.saveScan('b', fixture('round', ago(1)));
  const two = createStore();
  one.removeScan('a');
  two.savePrefs({ menu: 'salon' });
  assert.deepEqual(stored(), ['b']);
  one.clear();
  two.savePrefs({ menu: 'either' });
  assert.deepEqual(stored(), []);
});

test('a stale tab keeps what a newer tab saved', () => {
  fresh();
  const one = createStore();
  one.saveScan('a', fixture('oval', ago(3)));
  const two = createStore();
  two.saveScan('b', fixture('round', ago(1)));
  one.saveScan('c', fixture('heart', ago(0)));
  assert.deepEqual(stored(), ['c', 'b', 'a']);
  one.removeScan('a');
  assert.deepEqual(stored(), ['c', 'b']);
  two.restore([{ id: 'a', scan: readScan(fixture('oval', ago(3))) }]);
  assert.deepEqual(stored(), ['c', 'b', 'a']);
});

test('a change in another tab is picked up and announced', () => {
  fresh();
  const one = createStore();
  let told = 0;
  one.onOutsideChange(() => { told += 1; });
  createStore().saveScan('a', fixture('oval'));
  for (const fn of listeners) fn({ key: 'something-else' });
  assert.equal(told, 0);
  for (const fn of listeners) fn({ key: KEY });
  assert.equal(told, 1);
  assert.deepEqual(ids(one), ['a']);
});

test('a scan dated in the future is not the latest for ever', () => {
  fresh();
  const store = createStore();
  store.saveScan('future', fixture('oval', '2999-01-01T00:00:00.000Z'));
  store.saveScan('old', fixture('round', ago(9)));
  store.saveScan('now', fixture('heart'));
  assert.deepEqual(ids(store), ['now', 'old', 'future']);
});

test('outlines that cannot be drawn are refused, and repeated points are dropped', () => {
  const good = fixture('oval');
  const clean = readScan(good);
  assert.equal(clean.outline.length, good.outline.length, 'a real outline is left alone');
  assert.equal(readScan({ ...good, outline: good.outline.map(() => [0, 0]) }), null);
  assert.equal(readScan({ ...good, outline: good.outline.map((p, i) => (i % 2 ? [0, 0] : [0.1, 0.1])) }), null);
  assert.equal(readScan({ ...good, outline: good.outline.map(([x]) => [x, 0]) }), null);
  const doubled = readScan({ ...good, outline: [...good.outline.flatMap((p) => [p, [...p]]), good.outline[0]] });
  assert.deepEqual(doubled.outline, clean.outline);
});

test('storage that throws costs nothing but the memory', () => {
  fresh();
  const real = globalThis.localStorage;
  globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  const store = createStore();
  store.saveScan('a', fixture('oval', ago(1)));
  store.saveScan('b', fixture('round'));
  store.savePrefs({ menu: 'salon' });
  assert.deepEqual(ids(store), ['b', 'a']);
  assert.equal(store.prefs.menu, 'salon');
  assert.equal(store.persistent, false);
  store.clear();
  assert.deepEqual(ids(store), []);
  globalThis.localStorage = real;
});

test('a full disk does not lose this visit’s scans', () => {
  fresh();
  const store = createStore();
  store.saveScan('a', fixture('oval', ago(1)));
  const { setItem } = localStorage;
  localStorage.setItem = () => { throw new Error('quota'); };
  store.saveScan('b', fixture('round'));
  store.savePrefs({ menu: 'salon' });
  assert.deepEqual(ids(store), ['b', 'a']);
  localStorage.setItem = setItem;
});
