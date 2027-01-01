import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { renderLook, renderOutline, shapeScan } from '../js/draw/hair.js';
import { SHAPES } from '../js/draw/face-model.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const has = (p) => existsSync(new URL(p, import.meta.url));
const { styles } = read('../data/styles.json');
const beards = has('../data/beards.json') ? read('../data/beards.json').beards.map((b) => b.id) : ['short-boxed-beard', 'goatee', 'light-stubble'];

const scans = [['average head', null]];
for (const s of Object.keys(SHAPES)) {
  scans.push([`model ${s}`, shapeScan(s)]);
  if (has(`./fixtures/scan-${s}.json`)) scans.push([`fixture ${s}`, read(`./fixtures/scan-${s}.json`)]);
}

/** Small strict XML check: balanced tags, quoted unique attributes, no stray markup. */
function parse(svg) {
  const stack = [];
  const els = [];
  let at = 0;
  const re = /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g;
  let m;
  while ((m = re.exec(svg))) {
    assert.doesNotMatch(svg.slice(at, m.index), /[<>]|&(?!(amp|lt|gt|quot|#39);)/, 'stray markup');
    at = re.lastIndex;
    if (m[1]) {
      assert.equal(stack.pop(), m[2], 'closing tag matches');
      continue;
    }
    const attrs = {};
    for (const a of m[3].matchAll(/([\w:-]+)="([^"]*)"/g)) {
      assert.ok(!(a[1] in attrs), `duplicate attribute ${a[1]} on ${m[2]}`);
      attrs[a[1]] = a[2];
    }
    els.push({ tag: m[2], attrs, parents: [...stack] });
    if (!m[4]) stack.push(m[2]);
  }
  assert.equal(at, svg.length, 'nothing after the last tag');
  assert.equal(stack.length, 0, 'all tags closed');
  return els;
}

/** All points (ends and controls) of a path, relative commands resolved. */
function points(d) {
  const size = { M: 2, L: 2, Q: 4, T: 2, C: 6, A: 7, H: 1, V: 1, Z: 0 };
  const out = [];
  let [x, y, sx, sy] = [0, 0, 0, 0];
  for (const [, cmd, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const nums = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) || []).map(Number);
    const up = cmd.toUpperCase();
    const k = size[up];
    assert.ok(k !== undefined, `known command ${cmd}`);
    assert.equal(rest.replace(/-?(?:\d+\.?\d*|\.\d+)/g, '').trim().replace(/[ ,]/g, ''), '', `clean numbers in ${cmd}${rest}`);
    if (!k) { [x, y] = [sx, sy]; continue; }
    assert.ok(nums.length && nums.length % k === 0, `argument count for ${cmd}${rest}`);
    for (let i = 0; i < nums.length; i += k) {
      const a = nums.slice(i, i + k);
      const [ox, oy] = cmd === up ? [0, 0] : [x, y];
      if (up === 'H') x = a[0] + ox;
      else if (up === 'V') y = a[0] + oy;
      else {
        if (up !== 'A') for (let j = 0; j < k; j += 2) out.push([a[j] + ox, a[j + 1] + oy]);
        x = a[k - 2] + ox;
        y = a[k - 1] + oy;
      }
      if (up === 'M' && i === 0) [sx, sy] = [x, y];
      out.push([x, y]);
    }
  }
  return out;
}

function check(svg, where, { max = 25 * 1024 } = {}) {
  assert.doesNotMatch(svg, /NaN|undefined|null|Infinity|class=|\[object/, where);
  const els = parse(svg);
  assert.equal(els[0].tag, 'svg');
  assert.equal(els[0].attrs.role, 'img');
  const ids = els.map((e) => e.attrs.id).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length, `${where}: ids unique`);
  for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref), `${where}: ${ref} exists`);
  assert.ok(ids.includes(els[0].attrs['aria-labelledby']), 'labelled by its title');
  assert.ok(svg.length < max, `${where}: ${svg.length} bytes`);
  for (const c of svg.matchAll(/(?:fill|stroke|stop-color)="([^"]+)"/g)) {
    assert.match(c[1], /^(none|#fff|var\(--draw-[a-z-]+,#[0-9a-f]{6}\)|url\(#[\w-]+\))$/, `${where}: colour ${c[1]} comes from the theme`);
  }
  const [vx, vy, vw, vh] = els[0].attrs.viewBox.split(' ').map(Number);
  for (const e of els) {
    if (e.tag !== 'path') continue;
    const pts = points(e.attrs.d);
    const hair = /--draw-hair/.test((e.attrs.fill || '') + (e.attrs.stroke || ''));
    if (!hair) continue;
    for (const [x, y] of pts) {
      assert.ok(x >= vx && x <= vx + vw && y >= vy && y <= vy + vh, `${where}: hair at ${x},${y} is inside ${els[0].attrs.viewBox}`);
    }
  }
  return ids;
}

test('every style on every shape: valid, themed, inside the frame, under 25 KB', () => {
  assert.ok(styles.length >= 12);
  for (const [name, scan] of scans) for (const s of styles) check(renderLook(scan, s.art, { title: s.name }), `${s.id} on ${name}`);
});

test('ids never collide between different looks', () => {
  const seen = new Set();
  for (const [, scan] of scans) for (const s of styles) for (const id of check(renderLook(scan, s.art, { title: s.name }), s.id)) {
    assert.ok(!seen.has(id), `${id} repeated`);
    seen.add(id);
  }
});

test('drawing is deterministic', () => {
  for (const s of styles) assert.equal(renderLook(scans[2][1], s.art, { title: s.name }), renderLook(structuredClone(scans[2][1]), structuredClone(s.art), { title: s.name }));
});

test('the same cut differs from face to face, at one scale', () => {
  const made = Object.keys(SHAPES).map((k) => renderLook(shapeScan(k), styles[0].art));
  assert.equal(new Set(made).size, made.length);
  const size = (svg) => svg.match(/viewBox="[^ ]+ [^ ]+ ([^"]+)"/)[1];
  assert.equal(new Set(made.map(size)).size, 1);
});

test('no two styles share a picture', () => {
  const body = (s) => renderLook(null, s.art, { id: 'x' });
  assert.equal(new Set(styles.map(body)).size, new Set(styles.map((s) => JSON.stringify(s.art))).size);
});

test('beards fit every face', () => {
  for (const [name, scan] of scans) for (const b of [...beards, 'something-new', 'soul-patch', 'handlebar-moustache', 'mutton-chops']) {
    check(renderLook(scan, styles[0].art, { beard: b }), `${b} on ${name}`);
  }
  assert.equal(renderLook(null, styles[0].art, { beard: 'clean-shaven', id: 'x' }), renderLook(null, styles[0].art, { id: 'x' }));
});

test('every art value combination we allow survives, including junk', () => {
  const o = {
    flow: ['up', 'back', 'forward', 'side', 'down'], sides: ['skin', 'faded', 'short', 'medium', 'long'], fade: ['none', 'low', 'mid', 'high'],
    fringe: ['none', 'straight', 'side', 'textured', 'curtain'], part: ['none', 'side', 'middle'], backLength: ['short', 'nape', 'jaw', 'shoulder', 'long'],
    special: ['none', 'mullet', 'bun', 'braids', 'locs', 'twists', 'afro', 'flat-top', 'waves', 'mohawk'],
    topHeight: [0, 0.5, 1], topLength: [0, 0.5, 1], sideBulk: [0, 0.5, 1], fringeLength: [0, 0.5, 1], curl: [0, 0.3, 0.6, 1],
  };
  let seed = 7;
  const pick = (list) => list[(seed = (seed * 48271) % 2147483647) % list.length];
  for (let i = 0; i < 1500; i++) {
    const art = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, pick(v)]));
    check(renderLook(scans[i % scans.length][1], art), JSON.stringify(art), { max: 34 * 1024 });
  }
  for (const art of [null, undefined, {}, { topHeight: 'tall', flow: 9, curl: NaN }, { topHeight: 99, sideBulk: -4, special: 'constructor' }]) check(renderLook(null, art), 'junk art');
});

test('odd scans still draw: no anchors, few points, reversed winding, lopsided', () => {
  const base = shapeScan('oval');
  const bare = { outline: base.outline };
  const sparse = { ...base, outline: base.outline.filter((_, i) => i % 3 === 0) };
  const reversed = { ...base, outline: [...base.outline].reverse() };
  const skew = { ...base, outline: base.outline.map(([x, y]) => [x + y * 0.07, y + x * 0.05]) };
  for (const s of styles) for (const scan of [bare, sparse, reversed, skew, { outline: [] }, {}]) check(renderLook(scan, s.art), s.id);
});

test('options: size, title escaping, guides, id prefix', () => {
  const svg = renderLook(null, styles[0].art, { size: 110, title: 'A "B" <script>&\'', showGuides: true });
  check(svg, 'options');
  assert.match(svg, /width="110" height="154"/);
  assert.match(svg, /A &quot;B&quot; &lt;script&gt;&amp;&#39;/);
  assert.match(svg, /--draw-guide/);
  assert.match(renderLook(null, styles[0].art, { id: 'mine' }), /id="minet"/);
});

test('measured outline: values shown, labels stay apart and big enough on a 320 px phone', () => {
  for (const [name, scan] of scans) {
    const svg = renderOutline(scan);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
    const els = parse(svg);
    const [, , w, h] = els[0].attrs.viewBox.split(' ').map(Number);
    assert.equal(w, 320);
    const texts = els.filter((e) => e.tag === 'text').map((e) => ({ y: +e.attrs.y, x: +e.attrs.x, size: +e.attrs['font-size'] }));
    assert.equal(texts.length, 8);
    for (const t of texts) assert.ok(t.size >= 13 && t.y > t.size && t.y < h, name);
    const right = texts.filter((t) => t.x > 200).sort((a, b) => a.y - b.y);
    for (let i = 1; i < right.length; i++) assert.ok(right[i].y - right[i - 1].y >= right[i].size * 0.9, `${name}: labels overlap`);
    if (scan) for (const k of ['faceLength', 'foreheadWidth', 'jawWidth']) assert.ok(svg.includes(`>${scan.measures[k].toFixed(2)}<`), `${name} ${k}`);
  }
  const plain = renderOutline(scans[1][1], { guides: false });
  assert.ok(!plain.includes('<text') && !plain.includes('--draw-guide'));
});
