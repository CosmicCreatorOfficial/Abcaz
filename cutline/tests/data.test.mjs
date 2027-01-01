// Checks the barber's data files against CONTRACT.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const { styles } = load('styles.json');
const shapes = load('shapes.json');
const { beards } = load('beards.json');

const SHAPES = ['oval', 'round', 'square', 'oblong', 'heart', 'diamond', 'triangle'];
const EFFECTS = ['height', 'sideWidth', 'foreheadCover', 'jawSoftening', 'jawWidth', 'angularity'];
const TEXTURES = ['straight', 'wavy', 'curly', 'coily'];
const DENSITY = ['fine', 'medium', 'thick'];
const HAIRLINE = ['full', 'receding', 'thinning-crown', 'high-forehead'];
const MENUS = ['barbershop', 'salon'];
const LENGTHS = ['buzz', 'short', 'medium', 'long'];
const ART = {
  flow: ['up', 'back', 'forward', 'side', 'down'], sides: ['skin', 'faded', 'short', 'medium', 'long'],
  fade: ['none', 'low', 'mid', 'high'], fringe: ['none', 'straight', 'side', 'textured', 'curtain'],
  part: ['none', 'side', 'middle'], backLength: ['short', 'nape', 'jaw', 'shoulder', 'long'],
  special: ['none', 'mullet', 'bun', 'braids', 'locs', 'twists', 'afro', 'flat-top', 'waves', 'mohawk'],
};
const ART_NUMBERS = ['topHeight', 'topLength', 'sideBulk', 'fringeLength', 'curl'];

const say = (v, where) => assert.ok(typeof v === 'string' && v.trim().length > 2, `${where}: missing text`);
const within = (v, lo, hi, where) => assert.ok(typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi, `${where}: ${v} is outside ${lo}..${hi}`);
const level = (v, where) => assert.ok(Number.isInteger(v) && v >= 0 && v <= 3, `${where}: ${v} should be 0..3`);
const keys = (o, want, where) => assert.deepEqual(Object.keys(o || {}).sort(), [...want].sort(), `${where}: keys`);
/** Collect every problem, so one run shows the whole list. */
function each(items, name, check) {
  const problems = [];
  for (const it of items) {
    try { check(it, name(it)); } catch (e) { problems.push(e.message.split('\n')[0]); }
  }
  assert.equal(problems.length, 0, `${problems.length} problems:\n  ${problems.join('\n  ')}`);
}
const styleTest = (title, check) => test(title, () => each(styles, (s) => s.id, check));

test('there are 45 or more styles with unique ids and names', () => {
  assert.ok(styles.length >= 45, `only ${styles.length} styles`);
  assert.equal(new Set(styles.map((s) => s.id)).size, styles.length, 'duplicate id');
  assert.equal(new Set(styles.map((s) => s.name.toLowerCase())).size, styles.length, 'duplicate name');
  for (const s of styles) assert.match(s.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

styleTest('styles: basic fields and enums', (s, id) => {
  say(s.name, `${id}.name`);
  assert.ok(Array.isArray(s.aka) && s.aka.every((a) => typeof a === 'string'), `${id}.aka`);
  assert.ok(LENGTHS.includes(s.length), `${id}.length ${s.length}`);
  assert.ok(Array.isArray(s.menu) && s.menu.length >= 1 && new Set(s.menu).size === s.menu.length && s.menu.every((m) => ['barbershop', 'salon'].includes(m)), `${id}.menu ${s.menu}`);
  assert.ok(Array.isArray(s.menu) && s.menu.length && new Set(s.menu).size === s.menu.length && s.menu.every((x) => MENUS.includes(x)), `${id}.menu ${s.menu}`);
  keys(s.textures, TEXTURES, `${id}.textures`);
  keys(s.density, DENSITY, `${id}.density`);
  keys(s.hairline, HAIRLINE, `${id}.hairline`);
  for (const g of ['textures', 'density', 'hairline']) for (const [k, v] of Object.entries(s[g])) level(v, `${id}.${g}.${k}`);
  assert.ok(['low', 'medium', 'high'].includes(s.upkeep), `${id}.upkeep ${s.upkeep}`);
  within(s.visitWeeks, 1, 26, `${id}.visitWeeks`);
  assert.ok(Array.isArray(s.setting) && s.setting.length && s.setting.every((x) => ['conservative', 'everyday', 'expressive'].includes(x)), `${id}.setting`);
});

styleTest('styles: effects and art', (s, id) => {
  keys(s.effects, EFFECTS, `${id}.effects`);
  for (const k of EFFECTS) within(s.effects[k], 0, 1, `${id}.effects.${k}`);
  keys(s.art, [...Object.keys(ART), ...ART_NUMBERS], `${id}.art`);
  for (const k of ART_NUMBERS) within(s.art[k], 0, 1, `${id}.art.${k}`);
  for (const [k, ok] of Object.entries(ART)) assert.ok(ok.includes(s.art[k]), `${id}.art.${k} ${s.art[k]}`);
  if (s.art.fade !== 'none') assert.ok(['skin', 'faded'].includes(s.art.sides), `${id}: a ${s.art.fade} fade with ${s.art.sides} sides`);
  if (s.art.fringe === 'none') assert.ok(s.art.fringeLength <= 0.15, `${id}: no fringe but fringeLength ${s.art.fringeLength}`);
  if (s.length === 'buzz') assert.ok(s.art.topLength <= 0.3 && s.art.topHeight <= 0.3, `${id}: too long for a buzz cut`);
});

styleTest('styles: fit uses integers, and every strong opinion has a reason', (s, id) => {
  keys(s.fit, SHAPES, `${id}.fit`);
  for (const k of SHAPES) {
    const v = s.fit[k];
    assert.ok(Number.isInteger(v) && v >= -3 && v <= 3, `${id}.fit.${k} ${v}`);
    if (v >= 2) say(s.why?.[k], `${id}.why.${k}`);
    if (v <= -1) say(s.whyNot?.[k], `${id}.whyNot.${k}`);
    if (s.why?.[k]) assert.ok(v >= 0, `${id}: why.${k} but fit ${v}`);
    if (s.whyNot?.[k]) assert.ok(v <= 1, `${id}: whyNot.${k} but fit ${v}`);
  }
  for (const k of [...Object.keys(s.why || {}), ...Object.keys(s.whyNot || {})]) assert.ok(SHAPES.includes(k), `${id}: unknown shape ${k}`);
});

styleTest('styles: wording is complete', (s, id) => {
  say(s.barberSays, `${id}.barberSays`);
  keys(s.ask, ['summary', 'sides', 'top', 'back', 'fringe', 'finish', 'avoid'], `${id}.ask`);
  for (const [k, v] of Object.entries(s.ask)) say(v, `${id}.ask.${k}`);
  say(s.growOut, `${id}.growOut`);
  say(s.styling?.product, `${id}.styling.product`);
  assert.ok(Array.isArray(s.styling.steps) && s.styling.steps.length && s.styling.steps.every((x) => typeof x === 'string' && x), `${id}.styling.steps`);
  within(s.styling.minutes, 0, 60, `${id}.styling.minutes`);
  const [lo, hi] = { low: [0, 4], medium: [2, 10], high: [6, 60] }[s.upkeep];
  within(s.styling.minutes, lo, hi, `${id}.styling.minutes against ${s.upkeep} upkeep`);
});

// Clipper guard sizes in mm. Brands differ a little, hence the tolerance.
const GUARD_MM = { 0: 0.3, 0.5: 1.5, 1: 3, 1.5: 4.5, 2: 6, 3: 10, 4: 13, 5: 16, 6: 19, 7: 22, 8: 25 };
styleTest('styles: guard labels agree with their millimetres', (s, id) => {
  assert.ok(Array.isArray(s.guards), `${id}.guards`);
  if (['skin', 'faded'].includes(s.art.sides)) assert.ok(s.guards.some((g) => g.zone === 'sides'), `${id}: faded sides but no sides guard`);
  for (const g of s.guards) {
    assert.ok(['sides', 'back', 'top', 'neckline'].includes(g.zone), `${id}: zone ${g.zone}`);
    say(g.label, `${id}.guards.label`);
    assert.ok(Array.isArray(g.mm) && g.mm.length === 2, `${id}.guards.mm`);
    within(g.mm[0], 0, 60, `${id}.guards.mm[0]`);
    within(g.mm[1], g.mm[0], 60, `${id}.guards.mm[1]`);
    const m = g.label.match(/^\s*(?:number\s+)?(skin|bare|bald|zero|\d+(?:\.\d+)?)(?:\s*(?:to|-|–)\s*(\d+(?:\.\d+)?))?(?!\s*(?:mm|cm|\d))/i);
    if (!m || /\d\s*(mm|cm)/.test(g.label)) continue;
    const size = (x) => (/\d/.test(x) ? GUARD_MM[Number(x)] : 0);
    const a = size(m[1]);
    const b = m[2] ? size(m[2]) : a;
    assert.ok(a !== undefined && b !== undefined, `${id}: unknown guard in "${g.label}"`);
    assert.ok(Math.abs(a - g.mm[0]) <= 1.05 && Math.abs(b - g.mm[1]) <= 1.05, `${id} ${g.zone}: "${g.label}" should be about ${a} to ${b} mm, has ${g.mm.join(' to ')}`);
  }
});

test('styles: every kind of head has real choices', () => {
  for (const l of LENGTHS) assert.ok(styles.filter((s) => s.length === l).length >= 4, `few ${l} styles`);
  for (const k of SHAPES) {
    assert.ok(styles.filter((s) => s.fit[k] >= 2).length >= 6, `few good cuts for ${k}`);
    assert.ok(styles.filter((s) => s.fit[k] <= -1).length >= (k === 'oval' ? 2 : 5), `few warnings for ${k}`);
    assert.ok(styles.some((s) => s.fit[k] === 3), `no top fit for ${k}`);
  }
  const thin = [];
  for (const t of TEXTURES) for (const d of DENSITY) for (const h of HAIRLINE) {
    const ok = styles.filter((s) => s.textures[t] && s.density[d] && s.hairline[h]);
    if (ok.length < 6) thin.push(`${t} ${d} ${h}: ${ok.length}`);
  }
  assert.deepEqual(thin, []);
  for (const t of TEXTURES) assert.ok(styles.filter((s) => s.textures[t] === 3).length >= 8, `few cuts made for ${t} hair`);
});

test('styles: each menu is a full menu', () => {
  for (const menu of ['barbershop', 'salon']) {
    const on = styles.filter((s) => s.menu.includes(menu));
    assert.ok(on.length >= 20, `${menu}: ${on.length}`);
    for (const k of SHAPES) assert.ok(on.filter((s) => s.fit[k] >= 2).length >= 4, `${menu}: few good cuts for ${k}`);
    for (const t of TEXTURES) assert.ok(on.filter((s) => s.textures[t] >= 2).length >= 6, `${menu}: few cuts for ${t} hair`);
  }
});

test('styles: both menus have real choices for every shape and texture', () => {
  for (const m of MENUS) {
    const on = styles.filter((s) => s.menu.includes(m));
    for (const k of SHAPES) {
      const good = on.filter((s) => s.fit[k] >= 2);
      assert.ok(good.length >= 6, `${m}: only ${good.length} good cuts for ${k}`);
      for (const t of TEXTURES) assert.ok(good.some((s) => s.textures[t] >= 2), `${m}: nothing good for ${k} with ${t} hair`);
    }
  }
});

test('shapes: complete for all seven', () => {
  keys(shapes, SHAPES, 'shapes');
  for (const k of SHAPES) {
    const s = shapes[k];
    for (const f of ['name', 'oneLiner', 'tell', 'goal', 'partnerNote']) say(s[f], `${k}.${f}`);
    keys(s.goalEffects, EFFECTS, `${k}.goalEffects`);
    for (const e of EFFECTS) within(s.goalEffects[e], -1, 1, `${k}.goalEffects.${e}`);
    for (const r of ['do', 'dont']) {
      within(s.rules[r].length, 3, 5, `${k}.rules.${r} count`);
      s.rules[r].forEach((x) => say(x, `${k}.rules.${r}`));
    }
  }
  assert.ok(shapes.round.goalEffects.height > 0.4 && shapes.oblong.goalEffects.height < -0.4, 'height goes the wrong way');
});

test('beards: complete, with reasons', () => {
  assert.ok(beards.length >= 5);
  assert.equal(new Set(beards.map((b) => b.id)).size, beards.length);
  each(beards, (b) => b.id, (b, id) => {
    say(b.name, `${id}.name`);
    say(b.how, `${id}.how`);
    assert.ok(['stubble', 'short-beard', 'full-beard'].includes(b.needs), `${id}.needs ${b.needs}`);
    keys(b.fit, SHAPES, `${id}.fit`);
    for (const k of SHAPES) {
      assert.ok(Number.isInteger(b.fit[k]) && Math.abs(b.fit[k]) <= 3, `${id}.fit.${k}`);
      if (b.fit[k] >= 2) say(b.why?.[k], `${id}.why.${k}`);
      if (b.fit[k] <= -1) say(b.whyNot?.[k], `${id}.whyNot.${k}`);
    }
  });
});

test('reasons talk about the cut, not about what is wrong with a face', () => {
  const unkind = /stick(s|ing)? out past|\bjut|stand(s|ing)? alone|still wins|takes? over|full(er|est)? cheek|\bpears?\b|widest (part|thing|spot)|look(s|ing)? (larger|wider|broader)|helmet|year-old|already (long|full|wide|the widest)|nothing lower|too (wide|long|narrow|broad|big)|cheekbones stick/i;
  const hits = [];
  const check = (v, path) => Object.entries(v || {}).forEach(([k, x]) => { if (unkind.test(x)) hits.push(`${path}.${k}: ${x}`); });
  for (const s of [...styles, ...beards]) { check(s.why, `${s.id}.why`); check(s.whyNot, `${s.id}.whyNot`); check({ barberSays: s.barberSays || '' }, s.id); }
  for (const k of SHAPES) { const { oneLiner, tell, goal, partnerNote } = shapes[k]; check({ oneLiner, tell, goal, partnerNote }, k); }
  assert.deepEqual(hits, []);
});

test('lengths on curly and coily cuts say stretched, at rest or picked out', () => {
  const vague = [];
  for (const s of styles.filter((x) => x.textures.straight === 0)) for (const f of ['summary', 'top']) {
    const t = s.ask[f];
    if (/\d\s*cm\b/.test(t) && !/trim|off the ends|dust/i.test(t) && !/stretched|at rest|picked out|hanging|once twisted/i.test(t)) vague.push(`${s.id}.ask.${f}: ${t}`);
  }
  assert.deepEqual(vague, []);
});

test('wording judges haircuts, never faces or people', () => {
  const banned = /\b(ugly|flaws?|flawed|defects?|imperfections?|unattractive|fix your face|double chin|fat|chubby|weak chin|weak jaw|big nose|abnormal|feminine|masculine|manly|girly|for men|for women|gentlemen|ladies)\b/i;
  const hits = [];
  const walk = (v, path) => {
    if (typeof v === 'string') { if (banned.test(v)) hits.push(`${path}: ${v.match(banned)[0]}`); } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  styles.forEach((s) => walk(s, s.id));
  walk(shapes, 'shapes');
  beards.forEach((b) => walk(b, b.id));
  assert.deepEqual(hits, []);
});
