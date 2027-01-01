// Read a consultation in the terminal.
//   node js/barber/preview.mjs oblong texture=wavy length=short,medium upkeep=low visits=4 [card] [good]
import { readFileSync } from 'node:fs';
import { recommend, describeMatch, barberCard } from './engine.js';

const at = (p) => new URL(`../../${p}`, import.meta.url);
const json = (p) => JSON.parse(readFileSync(at(p), 'utf8'));
const [fixture = 'oval', ...args] = process.argv.slice(2);
const scan = fixture.endsWith('.json') ? JSON.parse(readFileSync(fixture, 'utf8')) : json(`tests/fixtures/scan-${fixture}.json`);
const prefs = { texture: 'straight', density: 'medium', hairline: 'full', length: ['short', 'medium'], upkeep: 'medium', visits: 4, facialHair: 'not-asked', setting: 'any', glasses: false, menu: 'either' };
for (const a of args) {
  const [k, v] = a.split('=');
  if (v === undefined) continue;
  prefs[k] = k === 'length' ? v.split(',') : k === 'visits' ? Number(v) : k === 'glasses' ? v === 'true' : v;
}
const styles = json('data/styles.json').styles;
let beards = [];
try { beards = json('data/beards.json').beards; } catch { /* not written yet */ }
const out = recommend(scan, prefs, { styles, shapes: json('data/shapes.json'), beards });

const wrap = (s, pad) => s.replace(new RegExp(`(.{1,${104 - pad}})(\\s|$)`, 'g'), `${' '.repeat(pad)}$1\n`).trimEnd();
const show = (p, full) => {
  const f = p.factors;
  console.log(`\n  ${String(p.match).padStart(2)}  ${p.style.name} [${p.style.length}] ${describeMatch(p.match)}  (shape ${f.shape}, hair ${f.hair}, life ${f.lifestyle})`);
  if (full) console.log(wrap(p.why, 6));
  if (p.whyNot) console.log(wrap(`But: ${p.whyNot}`, 6));
  for (const t of p.tweaks) console.log(wrap(`- ${t}`, 6));
};
console.log(`${fixture}: ${scan.classification?.primary}/${scan.classification?.secondary} (${scan.classification?.confidence})  ${JSON.stringify(prefs)}`);
console.log(`\nGoal\n${wrap(out.goal.headline, 2)}`);
for (const p of out.goal.points) console.log(wrap(`- ${p}`, 2));
console.log('\nBest');
out.best.forEach((p) => show(p, true));
console.log('\nGood');
if (args.includes('good')) out.good.forEach((p) => show(p, true));
else console.log(wrap(out.good.map((p) => `${p.style.name} ${p.match}`).join(', ') || 'none', 2));
console.log('\nAvoid');
out.avoid.forEach((p) => show(p, true));
if (out.beard) {
  const { pick, avoid } = out.beard;
  console.log(`\nBeard\n${wrap(`${pick.name} ${pick.match}: ${pick.why} ${pick.note || ''} ${pick.tweaks.join(' ')}`, 2)}`);
  if (avoid) console.log(wrap(`Not: ${avoid.name} ${avoid.match}: ${avoid.whyNot}`, 2));
}
console.log('\nCautions');
for (const c of out.cautions) console.log(wrap(`- ${c}`, 2));
if (args.includes('card')) console.log(`\n----\n${barberCard(out.best[0], scan, prefs).text}`);
