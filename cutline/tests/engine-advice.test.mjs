// What a sceptical barber would catch: advice that argues with the card, the guards, the goal or itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recommend, describeMatch, barberCard } from '../js/barber/engine.js';
import { scoreStyle, readHead, cleanPrefs } from '../js/barber/score.js';
import { tweaksFor } from '../js/barber/tweaks.js';
import { classify, NORMS } from '../js/scan/classify.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const data = { styles: load('data/styles.json').styles, shapes: load('data/shapes.json'), beards: load('data/beards.json').beards };
const LENGTHS = ['buzz', 'short', 'medium', 'long'];
const TEXTURES = ['straight', 'wavy', 'curly', 'coily'];
const HAIRLINE = ['full', 'receding', 'thinning-crown', 'high-forehead'];
const TIGHT = ['braids', 'locs', 'twists'];
const isSponge = (s) => /sponge/.test(s.id);

let a = 1234;
const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const from = (xs) => xs[Math.floor(r() * xs.length)];
const near = (n) => n.mean + n.sd * (r() + r() + r() + r() - 2) * 1.75;
function head(over = {}) {
  const upper = 0.323 + (r() - 0.5) * 0.08;
  const measures = {
    faceLength: near(NORMS.length), foreheadWidth: near(NORMS.forehead), cheekboneWidth: 1, jawWidth: near(NORMS.jaw), chinWidth: 0.315,
    jawAngleDeg: near(NORMS.angle), jawCurve: 0.1 + r() * 0.65, thirds: { upper, middle: 0.34, lower: 0.66 - upper }, asymmetry: 0.05, chinProjection: null, ...over,
  };
  return { measures, spread: null, hairline: { source: 'detected' }, quality: { issues: [] }, classification: classify(measures) };
}
const NARROW = { foreheadWidth: 0.8, jawWidth: 0.845 };   // triangle
const CHEEKS = { foreheadWidth: 0.805, jawWidth: 0.745 }; // diamond
const prefsOf = (over = {}) => ({
  texture: from(TEXTURES), density: from(['fine', 'medium', 'thick']), hairline: from(HAIRLINE), length: from([['buzz'], ['short'], ['medium'], ['long'], ['short', 'medium'], LENGTHS]),
  upkeep: from(['low', 'medium', 'high']), visits: from([2, 4, 8, 12]), setting: 'any', glasses: r() < 0.3, menu: 'either', ...over,
});
/** Every style on many heads, recommended or not: a tweak must be right wherever it can appear. */
function* everyTweak(n = 24) {
  for (const style of data.styles) for (let i = 0; i < n; i++) {
    const scan = head(i % 3 === 0 ? NARROW : i % 3 === 1 ? CHEEKS : {});
    const textures = TEXTURES.filter((t) => style.textures[t] > 0);
    const prefs = prefsOf({ texture: from(textures.length ? textures : TEXTURES) });
    const p = cleanPrefs(prefs);
    const h = readHead(scan, p);
    for (const tweak of tweaksFor(scoreStyle(style, h, p, data.shapes), h, p)) yield { style, prefs: p, scan, h, tweak };
  }
}
const mm = (t) => [...t.matchAll(/(?:(\d+(?:\.\d+)?)\s*(?:cm|mm)?\s*(?:to|or)\s*)?(\d+(?:\.\d+)?)\s*(cm|mm)/g)].flatMap((m) => [m[1], m[2]].filter(Boolean).map((v) => v * (m[3] === 'cm' ? 10 : 1)));
const guard = (s, z) => s.guards.filter((g) => g.zone === z).flatMap((g) => g.mm);

test('no tweak asks for less length than the cut already asks for', () => {
  const bad = new Set();
  let checked = 0;
  for (const { style, tweak } of everyTweak()) {
    if (style.id === 'shaved-head') continue;
    // Offsets and movement are not hair lengths: "1 cm longer", "lift of 2 cm", "1 cm off centre".
    const t = tweak.replace(/\d+(\.\d+)?( to \d+(\.\d+)?)? cm (longer|extra|lower|wider|taller|below|further|off|from|upwards|come)/g, '').replace(/(lift|upwards)[^.]*?\d+( to \d+)? cm/g, '').replace(/last [\d to]+ cm/g, '').replace(/about 1 cm/g, '');
    assert.ok(!/shorter than the top|cm (more )?off the (top|height)|take the sides to/i.test(tweak), `${style.id}: ${tweak}`);
    const asked = mm(t);
    if (!asked.length) continue;
    checked++;
    const top = /above the ends/.test(style.ask.top) ? [] : [...mm(style.ask.top), ...guard(style, 'top')];
    const sides = [...mm(style.ask.sides), ...guard(style, 'sides'), ...(/scissor/i.test(style.ask.sides) ? [20] : [])];
    const zone = /temples|sides/.test(t) ? Math.max(0, ...sides) : top.length ? Math.min(...top) : 0;
    if (Math.min(...asked) < zone) bad.add(`${style.id} (${zone} mm): ${tweak}`);
  }
  assert.ok(checked > 50, `only ${checked} tweaks with lengths`);
  assert.deepEqual([...bad], []);
});

test('scissor-length temples stay scissor length on triangle and diamond heads', () => {
  const side = data.styles.find((s) => s.id === 'classic-side-part-taper');
  for (const over of [NARROW, CHEEKS]) {
    const p = cleanPrefs({ texture: 'straight', density: 'medium', hairline: 'full', visits: 4 });
    const h = readHead(head({ ...over, faceLength: 1.4 }), p);
    const t = tweaksFor(scoreStyle(side, h, p, data.shapes), h, p).join(' ');
    assert.match(t, /Keep the full length at the temples/);
    assert.doesNotMatch(t, /10 to 13 mm/);
  }
});

// [what a tweak says, what the cut's own words must then not say]
const CLASHES = [
  [/corners square|corners cleaned up square/i, /square my neck|corners (kept )?soft|soft corners|soft, no hard lines|not line it up/i],
  [/\bblunt\b|solid (last|ends)/i, /do not blunt|wispy|soft ends|feathery|light at the ends/i],
  [/thinning scissors on curly|No thinning scissors/i, /thinning shears/i],
  [/weight taken out|Take weight out/i, /do not (thin|[^.]*or thin|[^.]*thin (it|out|the))|remove bulk/i],
  [/off centre/i, /parted in the middle|off-centre/i],
  [/picked out/i, /twist|defined|stretching|worn stretched/i],
  [/third of the forehead|forehead showing/i, /full fringe/i],
  [/layers to the top half/i, /No layers/i],
  [/fringe cut dry|dry cut/i, /(cut|shaped) dry/i],
  [/with the grain|from each direction/i, /against the grain/i],
  [/fade to start|fade touch/i, /do not fade|no fade/i],
];
test('no tweak argues with the card', () => {
  const bad = new Set();
  for (const { style, tweak } of everyTweak()) {
    const own = Object.values(style.ask).join(' ');
    for (const [says, not] of CLASHES) if (says.test(tweak) && not.test(own)) bad.add(`${style.id}: "${tweak}" against "${own.match(not)[0]}"`);
  }
  assert.deepEqual([...bad], []);
});

test('no tweak or reason argues with the goal', () => {
  for (const { style, prefs, scan, h, tweak } of everyTweak(9)) {
    const goal = data.shapes[h.primary].goal;
    const where = `${h.primary} ${style.id}: ${tweak}`;
    if (['heart', 'diamond', 'oblong', 'square'].includes(h.primary)) assert.ok(!/corners square|cleaned up square/.test(tweak), where);
    if (h.signal.long >= 0.6) assert.ok(!/upwards|taller than it is wide|full height/.test(tweak), where);
    if (h.signal.long <= -0.6) assert.ok(!/You have the length already|balances the length/.test(tweak), where);
    assert.ok(goal && scan && prefs);
  }
  for (let i = 0; i < 400; i++) {
    const scan = head(i % 3 === 0 ? NARROW : i % 3 === 1 ? CHEEKS : {});
    const { goal } = recommend(scan, prefsOf(), data);
    const points = goal.points.join(' ');
    const shape = scan.classification.primary;
    if (['triangle', 'diamond'].includes(shape)) assert.ok(!/sides slim/.test(points), `${shape}: ${points}`);
    if (['heart', 'diamond', 'oblong', 'square'].includes(shape)) assert.ok(!/Add a clean edge/.test(points), `${shape}: ${points}`);
    if (['heart', 'diamond', 'oblong'].includes(shape)) assert.ok(!/forehead mostly open/.test(points), `${shape}: ${points}`);
    assert.ok(!(/lift on top low|Keep the top low/.test(points) && /Put the volume on top/.test(points)), points);
  }
});

test('lengths the card gives as stretched are never repeated without that word', () => {
  for (const { style, tweak } of everyTweak()) {
    if (!/stretched/.test(style.ask.top)) continue;
    const top = mm(style.ask.top).map((v) => `${v / 10} cm`);
    for (const t of top) if (new RegExp(`(top|height|crown)[^.]*\\b${t}(?! (to|stretched|rather|longer|extra))`).test(tweak)) assert.match(tweak, /stretched/, `${style.id}: ${tweak}`);
  }
});

test('thinning crown: one story, from goal to card', () => {
  for (let i = 0; i < 500; i++) {
    const scan = head();
    const prefs = prefsOf({ hairline: 'thinning-crown' });
    const out = recommend(scan, prefs, data);
    for (const p of [...out.best, ...out.good]) {
      const t = p.tweaks.join(' ');
      assert.ok(!/fullest (part )?at the front and crown/.test(t), `${p.style.id}: ${t}`);
      assert.ok(!/half a guard|guard \(3 mm\) shorter|crown a little shorter/.test(t), `${p.style.id}: ${t}`);
      if (p.style.length === 'long' || p.style.length === 'medium') assert.ok(!/crown short\b/i.test(t));
    }
    const points = out.goal.points.join(' ');
    if (!prefs.length.some((l) => l === 'buzz' || l === 'short')) assert.ok(!/Keep the crown short/.test(points), points);
  }
});

test('the avoid list only holds cuts this hair could plausibly order', () => {
  let strong = 0;
  let all = 0;
  for (let i = 0; i < 1500; i++) {
    const prefs = prefsOf({ menu: from(['either', 'barbershop', 'salon']) });
    const out = recommend(head(), prefs, data);
    assert.ok(out.avoid.length >= 3);
    for (const { style } of out.avoid) {
      const t = style.textures[prefs.texture];
      assert.ok(t >= 1, `${prefs.texture}: ${style.id}`);
      if ([...TIGHT, 'afro', 'waves'].includes(style.art.special)) assert.ok(t >= 2, `${prefs.texture}: ${style.id}`);
      if (t >= 2) strong++;
      all++;
    }
  }
  assert.ok(strong / all > 0.75, `${strong} of ${all}`);
});

test('wording about hair is true of the cut it is on', () => {
  for (let i = 0; i < 900; i++) {
    const out = recommend(head(), prefsOf({ texture: from(['curly', 'coily', 'coily']) }), data);
    for (const p of [...out.best, ...out.good, ...out.avoid]) {
      const s = `${p.why} ${p.whyNot || ''} ${p.tweaks.join(' ')}`;
      assert.ok(!/blow-drying it flat|without much product|would fight it|holds this shape all day/.test(s), `${p.style.id}: ${s}`);
      if (/picked out/.test(s)) assert.ok(['afro', 'flat-top'].includes(p.style.art.special), `${p.style.id}: ${s}`);
      if (/before you touch it|does most of the shaping/.test(s)) assert.ok(p.style.styling.minutes <= 5, p.style.id);
      if (/stretch your/.test(s)) assert.ok(!['buzz', 'short'].includes(p.style.length), p.style.id);
    }
  }
});

test('minutes are the real ones', () => {
  for (const s of data.styles) {
    const [lo, hi] = { low: [0, 3], medium: [4, 8], high: [9, 60] }[s.upkeep];
    assert.ok(s.styling.minutes >= lo && s.styling.minutes <= hi, `${s.id}: ${s.upkeep} but ${s.styling.minutes} minutes`);
  }
  let seen = 0;
  for (let i = 0; i < 500; i++) {
    const out = recommend(head(), prefsOf({ upkeep: from(['low', 'medium']) }), data);
    const c = out.cautions.find((x) => x.startsWith('You asked for'));
    for (const p of out.best) { const m = p.why.match(/takes about (a|\d+) minutes? in/); if (m) assert.equal(m[1] === 'a' ? 1 : Number(m[1]), p.style.styling.minutes || 1); }
    if (!c) continue;
    seen++;
    assert.match(c, /three minutes or less|five to eight minutes/);
    const named = out.best.filter((p) => c.toLowerCase().includes(p.style.name.toLowerCase())).map((p) => p.style.styling.minutes);
    assert.ok(named.length && named.every((m) => mmMinutes(c).some((x) => x === m) || (m > mmMinutes(c)[0] && m < mmMinutes(c).at(-1))), c);
  }
  assert.ok(seen > 30);
});
const mmMinutes = (c) => c.match(/about (\d+)(?: to (\d+))? minutes/).slice(1).filter(Boolean).map(Number);

test('tension styles come with a word about sore scalps, and never lead on fine hair', () => {
  let shown = 0;
  for (let i = 0; i < 1200; i++) {
    const prefs = prefsOf({ texture: from(['curly', 'coily']) });
    const out = recommend(head(), prefs, data);
    const tight = [...out.best, ...out.good].some((p) => TIGHT.includes(p.style.art.special) && !isSponge(p.style));
    if (tight) { shown++; assert.ok(out.cautions.some((c) => /sore/.test(c) && /braids/.test(c)), 'no traction caution'); }
    const top = out.best[0].style;
    if (prefs.density === 'fine') assert.ok(!TIGHT.includes(top.art.special) || isSponge(top), `${top.id} leads on fine hair`);
  }
  assert.ok(shown > 50);
});

test('the card says which lines win, and never says a thing twice', () => {
  const words = (t) => t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const bad = new Set();
  for (const style of data.styles) for (let i = 0; i < 10; i++) {
    const scan = head(i % 3 === 0 ? NARROW : i % 3 === 1 ? CHEEKS : {});
    const p = cleanPrefs(prefsOf({ texture: from(TEXTURES.filter((t) => style.textures[t] > 0)) }));
    const h = readHead(scan, p);
    const card = barberCard({ style, tweaks: tweaksFor(scoreStyle(style, h, p, data.shapes), h, p) }, scan, p);
    const mine = card.lines.find((l) => l.label === 'For my head');
    if (mine) assert.match(mine.text, /^Where these differ from the lines above, follow these\./);
    const own = Object.values(style.ask).join(' ');
    for (const l of card.lines.filter((x) => ['For my head', 'Growth pattern'].includes(x.label))) {
      const w = words(l.text);
      const rest = ` ${words(card.lines.filter((x) => x !== l).map((x) => x.text).join(' . ')).join(' ')} `;
      for (let k = 0; k + 7 <= w.length; k++) { const g = w.slice(k, k + 7).join(' '); if (rest.includes(` ${g} `)) bad.add(`${style.id}: "${g}"`); }
      assert.doesNotMatch(l.text, /\b(you'll|your)\b/i, `${style.id}: ${l.text}`);
      assert.doesNotMatch(l.text, /the barber (then|cuts)/, `${style.id}: ${l.text}`);
    }
    if (/cut dry/.test(own)) assert.ok(!/cut it dry|dry cut/.test(card.lines.find((l) => l.label === 'Growth pattern').text), style.id);
  }
  assert.deepEqual([...bad], []);
});

test('a 97 is rare, the words are honest, and no sentence becomes a script', () => {
  const n = 1600;
  let ceiling = 0;
  let made = 0;
  const top = {};
  const said = {};
  for (let i = 0; i < n; i++) {
    const easy = i % 2 === 0;
    const prefs = easy ? { texture: from(TEXTURES), density: 'medium', hairline: 'full', length: LENGTHS, upkeep: 'high', visits: 2 } : prefsOf();
    const out = recommend(head(), prefs, data);
    const first = out.best[0];
    if (easy) {
      if (first.match >= 97) ceiling++;
      if (describeMatch(first.match) === 'Made for you') { made++; assert.ok(first.factors.hair >= 0.85 && first.factors.shape >= 0.9, `${first.style.id} ${JSON.stringify(first.factors)}`); }
    } else {
      top[first.style.id] = (top[first.style.id] || 0) + 1;
      for (const t of new Set(out.best.flatMap((p) => p.tweaks))) said[t] = (said[t] || 0) + 1;
    }
  }
  assert.ok(ceiling / (n / 2) < 0.05, `${ceiling} of ${n / 2} at the ceiling`);
  assert.ok(made / (n / 2) < 0.5, `${made} of ${n / 2} made for you`);
  const [id, share] = Object.entries(top).sort((x, y) => y[1] - x[1])[0];
  assert.ok(share / (n / 2) < 0.12, `${id} leads ${share} of ${n / 2}`);
  const [line, times] = Object.entries(said).sort((x, y) => y[1] - x[1])[0];
  assert.ok(times / (n / 2) < 0.34, `${times} of ${n / 2}: ${line}`);
  for (const [t, c] of Object.entries(said)) if (/fringe cut dry/.test(t)) assert.ok(c / (n / 2) < 0.1, `${c}: ${t}`);
});
