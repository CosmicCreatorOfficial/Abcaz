// Property tests for the recommendation engine, over the real data and over made-up data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recommend, describeMatch, barberCard } from '../js/barber/engine.js';
import { scoreStyle, readHead, cleanPrefs, distance, NEUTRAL } from '../js/barber/score.js';
import { classify, NORMS } from '../js/scan/classify.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const data = { styles: load('data/styles.json').styles, shapes: load('data/shapes.json'), beards: load('data/beards.json').beards };
const SHAPES = ['oval', 'round', 'square', 'oblong', 'heart', 'diamond', 'triangle'];
const fixtures = Object.fromEntries([...SHAPES, 'lowconf'].map((k) => [k, load(`tests/fixtures/scan-${k}.json`)]));
const TEXTURES = ['straight', 'wavy', 'curly', 'coily'];
const DENSITY = ['fine', 'medium', 'thick'];
const HAIRLINE = ['full', 'receding', 'thinning-crown', 'high-forehead'];
const LENGTHS = ['buzz', 'short', 'medium', 'long'];
const UPKEEP = ['low', 'medium', 'high'];
const SUBSETS = Array.from({ length: 15 }, (_, i) => LENGTHS.filter((_, b) => (i + 1) & (1 << b)));

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const from = (r, xs) => xs[Math.floor(r() * xs.length)];
const clone = (x) => JSON.parse(JSON.stringify(x));
const prefsOf = (r, fixed = {}) => ({
  texture: from(r, TEXTURES), density: from(r, DENSITY), hairline: from(r, HAIRLINE), length: from(r, SUBSETS), upkeep: from(r, UPKEEP),
  visits: from(r, [2, 4, 8, 12]), facialHair: from(r, ['none', 'stubble', 'short-beard', 'full-beard', 'cannot-grow', 'not-asked']),
  setting: from(r, ['any', 'conservative', 'expressive']), glasses: r() < 0.3, menu: from(r, ['either', 'barbershop', 'salon', undefined]), ...fixed,
});
const base = { texture: 'wavy', density: 'medium', hairline: 'full', length: ['short', 'medium'], upkeep: 'medium', visits: 4, facialHair: 'not-asked', setting: 'any', glasses: false };
const ids = (ps) => ps.map((p) => p.style.id);

function checkOutput(out, prefs, where, styles = data.styles) {
  assert.equal(out.best.length, 3, `${where}: ${out.best.length} best`);
  assert.ok(out.good.length <= 8, where);
  assert.ok(out.avoid.length >= 3 && out.avoid.length <= 5, `${where}: ${out.avoid.length} avoid`);
  const every = [...ids(out.best), ...ids(out.good), ...ids(out.avoid)];
  assert.equal(new Set(every).size, every.length, `${where}: a cut is in two lists`);
  const veto = (s) => !s.textures[prefs.texture] || !s.density[prefs.density] || !s.hairline[prefs.hairline];
  for (const p of [...out.best, ...out.good]) {
    assert.ok(!veto(p.style), `${where}: vetoed ${p.style.id} recommended`);
    assert.ok(styles.includes(p.style));
  }
  for (const list of [out.best, out.good]) for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].match >= list[i].match, `${where}: order`);
  for (const p of out.good) assert.ok(prefs.length.includes(p.style.length), `${where}: good ${p.style.id} is ${p.style.length}`);
  const outside = out.best.filter((p) => !prefs.length.includes(p.style.length));
  if (outside.length) assert.ok(out.cautions.some((c) => c.includes('went outside')), `${where}: silent length change`);
  if (['barbershop', 'salon'].includes(prefs.menu)) {
    const on = (p) => !p.style.menu || p.style.menu.includes(prefs.menu);
    for (const p of out.good) assert.ok(on(p), `${where}: good ${p.style.id} is off the ${prefs.menu} menu`);
    if (!out.best.every(on)) assert.ok(out.cautions.some((c) => /from the (salon|barbershop) menu/.test(c)), `${where}: silent menu change`);
  }
  const set = out.cautions.map((c) => c.match(/If you're set on \w+ hair, the (.+) is the version to get/)?.[1]).find(Boolean);
  if (set) assert.ok(!out.avoid.some((p) => p.style.name.toLowerCase() === set.toLowerCase()), `${where}: told to get and to avoid ${set}`);
  const floor = Math.min(...out.best.map((p) => p.match));
  for (const p of out.avoid) {
    assert.ok(p.match < 45 && p.match < floor, `${where}: avoid ${p.style.id} at ${p.match}, best ${floor}`);
    assert.ok(p.whyNot && p.whyNot.length > 15, `${where}: avoid without a reason`);
  }
  for (const p of [...out.best, ...out.good, ...out.avoid]) {
    assert.ok(Number.isInteger(p.match) && p.match >= 1 && p.match <= 97, `${where}: match ${p.match}`);
    for (const k of ['shape', 'hair', 'lifestyle']) assert.ok(p.factors[k] >= 0 && p.factors[k] <= 1, `${where}: factor ${k}`);
    assert.ok(typeof p.why === 'string' && p.why.length > 15, `${where}: why`);
  }
  for (const p of [...out.best, ...out.good]) assert.ok(p.tweaks.length >= 1 && p.tweaks.length <= 3, `${where}: ${p.tweaks.length} tweaks`);
  const json = JSON.stringify(out, (k, v) => (k === 'style' || k === 'beard' ? undefined : v));
  assert.ok(!/NaN|undefined|Infinity|\[object|\s{2,}|\.\.|null mm/.test(json), `${where}: ${json.match(/.{30}(NaN|undefined|Infinity|\[object|\s{2,}|\.\.|null mm).{10}/)?.[0]}`);
  assert.ok(!/\b(ugly|flaws?|weak chin|weak jaw|fat|fix your face|unattractive)\b/i.test(json), `${where}: insulting`);
}

test('every shape, hair type, density, hairline and length choice gives a full, safe consultation', () => {
  const r = rng(11);
  let n = 0;
  for (const s of Object.keys(fixtures)) for (const texture of TEXTURES) for (const density of DENSITY) for (const hairline of HAIRLINE) for (const length of SUBSETS) {
    const prefs = prefsOf(r, { texture, density, hairline, length });
    checkOutput(recommend(fixtures[s], prefs, data), prefs, `${s} ${JSON.stringify(prefs)}`);
    n++;
  }
  assert.equal(n, 8 * 4 * 3 * 4 * 15);
});

test('best picks are really different cuts', () => {
  const r = rng(5);
  let close = 0;
  let total = 0;
  for (let i = 0; i < 600; i++) {
    const s = from(r, Object.keys(fixtures));
    const prefs = prefsOf(r, { length: from(r, SUBSETS.filter((l) => l.length > 1)) });
    const out = recommend(fixtures[s], prefs, data);
    const head = readHead(fixtures[s], cleanPrefs(prefs));
    const rows = out.best.map((p) => scoreStyle(p.style, head, cleanPrefs(prefs), data.shapes));
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) { total++; if (distance(rows[a], rows[b]) < 0.1) close++; }
  }
  assert.ok(close / total < 0.05, `${close} of ${total} pairs are near-identical`);
  for (const s of SHAPES) {
    const out = recommend(fixtures[s], { ...base, length: LENGTHS }, data);
    assert.ok(new Set(out.best.map((p) => p.style.length)).size >= 2, `${s}: all one length`);
  }
});

test('same input, same answer, whatever order the styles come in', () => {
  const r = rng(3);
  for (let i = 0; i < 60; i++) {
    const scan = fixtures[from(r, Object.keys(fixtures))];
    const prefs = prefsOf(r);
    const before = JSON.stringify([scan, prefs]);
    const a = recommend(scan, prefs, data);
    const mixed = [...data.styles].map((s) => [r(), s]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    assert.deepEqual(recommend(scan, prefs, { ...data, styles: mixed }), a);
    assert.equal(JSON.stringify([scan, prefs]), before, 'inputs were changed');
  }
});

test('the longer the face, the less a tall cut suits it, and the more a wide one does', () => {
  const prefs = cleanPrefs(base);
  for (const style of data.styles) {
    const { height, sideWidth } = style.effects;
    if (height < 0.55 || sideWidth > 0.4) continue;
    for (const k of Object.keys(fixtures)) {
      let last = Infinity;
      for (let len = 1.05; len <= 1.75; len += 0.05) {
        const scan = clone(fixtures[k]);
        scan.measures.faceLength = len;
        const { raw } = scoreStyle(style, readHead(scan, prefs), prefs, data.shapes);
        assert.ok(raw <= last + 1e-9, `${style.id} on ${k} rises at ${len.toFixed(2)}`);
        last = raw;
      }
    }
  }
  const at = (k, id) => scoreStyle(data.styles.find((s) => s.id === id), readHead(fixtures[k], prefs), prefs, data.shapes).match;
  assert.ok(at('round', 'mid-fade-textured-quiff') - at('oblong', 'mid-fade-textured-quiff') > 40);
});

test('hair beats face shape: a perfect shape cannot rescue the wrong hair', () => {
  for (const s of SHAPES) for (const texture of TEXTURES) {
    const prefs = cleanPrefs({ ...base, texture });
    const head = readHead(fixtures[s], prefs);
    for (const style of data.styles) {
      if (style.textures[texture] === 0) assert.ok(scoreStyle(style, head, prefs, data.shapes).match < 45, `${style.id} ${texture}`);
    }
  }
});

test('less time and fewer visits never raise a demanding cut, and work settings are respected', () => {
  const score = (style, p) => scoreStyle(style, readHead(fixtures.oval, cleanPrefs(p)), cleanPrefs(p), data.shapes).raw;
  for (const style of data.styles) {
    const byTime = ['high', 'medium', 'low'].map((upkeep) => score(style, { ...base, upkeep }));
    if (style.upkeep === 'high') assert.ok(byTime[0] > byTime[1] && byTime[1] > byTime[2], `${style.id} time ${byTime}`);
    const byVisits = [2, 4, 8, 12].map((visits) => score(style, { ...base, visits }));
    for (let i = 1; i < 4; i++) assert.ok(byVisits[i] <= byVisits[i - 1], `${style.id} visits ${byVisits}`);
  }
  for (const s of SHAPES) {
    const work = recommend(fixtures[s], { ...base, length: LENGTHS, setting: 'conservative' }, data);
    for (const p of work.best) assert.ok(p.style.setting.includes('conservative'), `${s} ${p.style.id}`);
  }
});

test('the menu is respected, and with no preference both are on show', () => {
  const on = (p, m) => !p.style.menu || p.style.menu.includes(m);
  let both = 0;
  let avoidOn = 0;
  let avoidAll = 0;
  let n = 0;
  for (const s of SHAPES) for (const texture of TEXTURES) for (const density of DENSITY) {
    const prefs = { ...base, texture, density, length: LENGTHS };
    for (const menu of ['barbershop', 'salon']) {
      const out = recommend(fixtures[s], { ...prefs, menu }, data);
      for (const p of [...out.best, ...out.good]) assert.ok(on(p, menu), `${s} ${texture} ${density} ${menu}: ${p.style.id}`);
      avoidAll += out.avoid.length;
      avoidOn += out.avoid.filter((p) => on(p, menu)).length;
    }
    const open = recommend(fixtures[s], prefs, data);
    assert.deepEqual(recommend(fixtures[s], { ...prefs, menu: 'either' }, data), open);
    if (['barbershop', 'salon'].every((m) => open.best.some((p) => on(p, m)))) both++;
    n++;
  }
  assert.ok(both / n > 0.9, `both menus shown in ${both} of ${n}`);
  assert.ok(avoidOn / avoidAll > 0.95, `${avoidOn} of ${avoidAll} avoid picks are on the chosen menu`);
  const untagged = data.styles.map(({ menu, ...rest }) => rest);
  const a = recommend(fixtures.oval, { ...base, menu: 'salon' }, { ...data, styles: untagged });
  assert.deepEqual(ids(a.best), ids(recommend(fixtures.oval, base, { ...data, styles: untagged }).best));
});

test('an unsure scan leans toward cuts that are safe on every likely shape, and says so', () => {
  const sure = clone(fixtures.lowconf);
  sure.classification.confidence = 'high';
  const prefs = { ...base, length: LENGTHS };
  const risk = (o) => o.best.reduce((a, p) => a + Math.min(p.style.fit.oval, p.style.fit.round, p.style.fit.square), 0);
  const low = recommend(fixtures.lowconf, prefs, data);
  assert.ok(risk(low) >= risk(recommend(sure, prefs, data)));
  for (const p of low.best) assert.ok(Math.min(p.style.fit.oval, p.style.fit.round) >= 0, p.style.id);
  assert.ok(low.cautions.some((c) => /oval/.test(c) && /round/.test(c)));
  assert.ok(low.cautions.some((c) => /hairline was estimated/i.test(c)));
  assert.ok(!recommend(fixtures.oval, prefs, data).cautions.some((c) => /estimated|safe on all/.test(c)));
});

test('best picks land in the range people expect when the answers leave room', () => {
  const all = [];
  for (const s of SHAPES) for (const texture of TEXTURES) for (const density of DENSITY) {
    const out = recommend(fixtures[s], { ...base, texture, density, length: LENGTHS }, data);
    all.push(...out.best.map((p) => p.match));
  }
  all.sort((a, b) => a - b);
  assert.ok(all[Math.floor(all.length * 0.1)] >= 78, `10th percentile ${all[Math.floor(all.length * 0.1)]}`);
  assert.ok(all.at(-1) <= 97);
});

test('tweaks and reasons fit the cut they are on', () => {
  const r = rng(21);
  for (let i = 0; i < 1500; i++) {
    const k = from(r, Object.keys(fixtures));
    const prefs = prefsOf(r);
    const out = recommend(fixtures[k], prefs, data);
    for (const p of [...out.best, ...out.good]) {
      const t = p.tweaks.join(' ');
      const { art } = p.style;
      const where = `${k} ${p.style.id}: ${t}`;
      if (art.fade === 'none') assert.ok(!/\bthe fade\b/i.test(t), where);
      if (art.fringe === 'none') assert.ok(!/\bfringe\b/i.test(t), where);
      if (['braids', 'locs', 'twists'].includes(art.special)) assert.ok(!/thinning scissors|dry the front|weight taken/i.test(t), where);
      if (!prefs.glasses) assert.ok(!/glasses|your frames/.test(t), where);
      if (k === 'oblong') assert.ok(!/upwards|stands taller/.test(t), where);
      if (k === 'round') assert.ok(!/length already|read longer|lower than usual/.test(t), where);
      if (k === 'oblong') assert.ok(!/takes the lift/.test(p.why), where);
      assert.equal(new Set(p.tweaks).size, p.tweaks.length);
    }
  }
});

test('beard advice appears only when it was asked for', () => {
  for (const facialHair of ['not-asked', 'cannot-grow']) assert.equal(recommend(fixtures.oval, { ...base, facialHair }, data).beard, null);
  for (const facialHair of ['none', 'stubble', 'short-beard', 'full-beard']) for (const s of SHAPES) {
    const { beard } = recommend(fixtures[s], { ...base, facialHair }, data);
    assert.ok(beard.pick.name && beard.pick.why && beard.pick.how, `${s} ${facialHair}`);
    assert.ok(beard.pick.match > 50, `${s} ${facialHair} ${beard.pick.match}`);
    if (beard.avoid) {
      assert.notEqual(beard.avoid.id, beard.pick.id);
      assert.ok(beard.avoid.whyNot && beard.avoid.match < beard.pick.match);
    }
  }
});

test('never throws, whatever it is given', () => {
  const junk = [undefined, null, {}, [], 'x', 5, { measures: null, classification: null }, { measures: { faceLength: NaN, jawWidth: 'wide', thirds: null }, spread: null, hairline: null },
    { classification: { primary: 'hexagon', scores: { oval: -3, round: NaN, blob: 9 }, confidence: '??' }, quality: { issues: [null, 'x'] } },
    { classification: { primary: 'heart' } }, { ...clone(fixtures.oval), spread: null, anchors: undefined, outline: undefined }];
  const answers = [undefined, null, {}, { length: [] }, { length: 'short' }, { length: ['huge'], texture: 'fluffy', density: 4, visits: 'often', upkeep: null, hairline: [], setting: 7, menu: 'x' }, base];
  for (const scan of junk) for (const prefs of answers) {
    const out = recommend(scan, prefs, data);
    assert.equal(out.best.length, 3);
    assert.ok(out.avoid.length >= 3);
    assert.ok(!/NaN|undefined/.test(JSON.stringify(out)));
    const card = barberCard(out.best[0], scan, prefs);
    assert.ok(card.text.length > 50 && !/NaN|undefined/.test(card.text));
  }
  for (const d of [undefined, null, {}, { styles: [] }, { styles: [null, 4, {}, { id: 'a' }, { id: 'a' }] }, { styles: [{ id: 'b', fit: { oval: 'x' }, guards: [{}], ask: null, art: null }], shapes: [], beards: [{}] }]) {
    const out = recommend(fixtures.oval, { ...base, facialHair: 'stubble' }, d);
    assert.ok(Array.isArray(out.best) && Array.isArray(out.cautions));
    for (const p of [...out.best, ...out.avoid]) assert.ok(!/NaN|undefined/.test(JSON.stringify(barberCard(p, null, null))));
  }
  assert.ok(barberCard(null, null, null).title);
});

test('made-up catalogues: lists stay disjoint, in range and finite', () => {
  const r = rng(77);
  const v = () => Math.round(r() * 100) / 100;
  for (let round = 0; round < 60; round++) {
    const styles = Array.from({ length: 8 + Math.floor(r() * 40) }, (_, i) => ({
      id: `s${i}`, name: `Style ${i}`, length: from(r, LENGTHS),
      textures: Object.fromEntries(TEXTURES.map((k) => [k, Math.floor(r() * 4)])), density: Object.fromEntries(DENSITY.map((k) => [k, Math.floor(r() * 4)])),
      hairline: Object.fromEntries(HAIRLINE.map((k) => [k, Math.floor(r() * 4)])), upkeep: from(r, UPKEEP), visitWeeks: 1 + Math.floor(r() * 12), setting: ['everyday'],
      effects: { height: v(), sideWidth: v(), foreheadCover: v(), jawSoftening: v(), jawWidth: v(), angularity: v() },
      fit: Object.fromEntries(SHAPES.map((k) => [k, Math.floor(r() * 7) - 3])), why: {}, whyNot: {}, ask: { top: '4 to 6 cm' }, guards: [],
      art: { topHeight: v(), topLength: v(), flow: from(r, ['up', 'back', 'side', 'down', 'forward']), sides: 'short', fade: 'none', sideBulk: v(), fringe: 'none', fringeLength: 0, part: 'none', backLength: 'short', curl: v(), special: 'none' },
    }));
    const prefs = prefsOf(r);
    const out = recommend(fixtures[from(r, SHAPES)], prefs, { styles, shapes: data.shapes, beards: [] });
    const every = [...ids(out.best), ...ids(out.good), ...ids(out.avoid)];
    assert.equal(new Set(every).size, every.length);
    for (const p of [...out.best, ...out.good]) assert.ok(p.style.textures[prefs.texture] && p.style.density[prefs.density] && p.style.hairline[prefs.hairline]);
    for (const p of [...out.best, ...out.good, ...out.avoid]) assert.ok(p.match >= 1 && p.match <= 97);
  }
});

test('the barber card can be read out in the chair', () => {
  for (const s of SHAPES) for (const style of data.styles) {
    const card = barberCard({ style, match: 90, tweaks: ['Leave 1 cm more at the front.'] }, fixtures[s], base);
    const line = (l) => card.lines.find((x) => x.label === l)?.text;
    for (const l of ['Cut', 'Sides', 'Top', 'Back', 'Fringe', 'Finish', 'For my head', 'Growth pattern', 'Next visit']) assert.ok(line(l), `${style.id}: no ${l}`);
    assert.match(line('Next visit'), /\d+ weeks?/);
    if (style.guards.some((g) => g.zone === 'sides')) assert.match(line('Sides'), /\d mm/);
    for (const l of card.lines) { assert.ok(card.text.includes(l.text)); assert.ok(!/\.\.|\s{2,}|undefined/.test(l.text), `${style.id}: ${l.text}`); }
  }
});

test('describeMatch covers the scale', () => {
  assert.deepEqual([97, 93, 80, 55, 20].map(describeMatch), ['Made for you', 'Made for you', 'Strong', 'Works', 'Risky']);
  assert.equal(describeMatch(undefined), 'Risky');
});

test('the engine and the scanner agree on what a typical head is', () => {
  assert.ok(Math.abs(NEUTRAL.faceLength - NORMS.length.mean) < 0.03);
  assert.ok(Math.abs(NEUTRAL.foreheadWidth - NORMS.forehead.mean) < 0.015);
  assert.ok(Math.abs(NEUTRAL.jawWidth - NORMS.jaw.mean) < 0.015);
  assert.ok(Math.abs(NEUTRAL.jawAngleDeg - NORMS.angle.mean) < 2);
});

test('realistic heads, classified by the real classifier, get full consultations that differ', () => {
  const r = rng(99);
  const near = (n) => n.mean + n.sd * (r() + r() + r() + r() - 2) * 1.7;
  const seen = new Set();
  const counts = {};
  for (let i = 0; i < 800; i++) {
    const upper = 0.323 + (r() - 0.5) * 0.08;
    const measures = {
      faceLength: near(NORMS.length), foreheadWidth: near(NORMS.forehead), cheekboneWidth: 1, jawWidth: near(NORMS.jaw), chinWidth: 0.315,
      jawAngleDeg: near(NORMS.angle), jawCurve: 0.2 + r() * 0.55, thirds: { upper, middle: 0.34, lower: 0.66 - upper }, asymmetry: 0.05, chinProjection: null,
    };
    const scan = { measures, spread: null, hairline: { source: from(r, ['detected', 'estimated']) }, quality: { issues: [] }, classification: classify(measures) };
    const prefs = prefsOf(r);
    checkOutput(recommend(scan, prefs, data), prefs, `head ${i} ${JSON.stringify({ measures, prefs })}`);
    const same = recommend(scan, { ...base, length: LENGTHS }, data);
    seen.add(ids(same.best).sort().join());
    counts[same.best[0].style.id] = (counts[same.best[0].style.id] || 0) + 1;
  }
  assert.ok(seen.size >= 30, `only ${seen.size} different answers for 800 heads with the same hair`);
  assert.ok(Math.max(...Object.values(counts)) < 800 * 0.4, `one cut wins too often: ${JSON.stringify(counts)}`);
});
