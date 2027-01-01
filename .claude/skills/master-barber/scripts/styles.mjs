#!/usr/bin/env node
// Looks things up in the Cutline style library without loading all of it.
//   node styles.mjs --shape round --texture curly --density medium --hairline full --length short,medium --upkeep low --weeks 4 --menu barbershop
//   node styles.mjs --shape round --avoid            the cuts that fight this shape, with the reason
//   node styles.mjs --shape heart --texture coily --sore    scalp or edges are sore: leaves out everything braided, twisted, tied or shaved close
//   node styles.mjs --id textured-crop-low-fade      one entry in full, with the words to say at the shop
//   node styles.mjs --beards --shape oblong          beards ranked for a shape
//   node styles.mjs --scan scan.json --texture wavy  read a Cutline scan; fits are blended over its shape scores (works with --avoid and --beards)
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) continue;
  const next = argv[i + 1];
  args[argv[i].slice(2)] = next && !next.startsWith('--') ? argv[++i] : true;
}
const here = dirname(fileURLToPath(import.meta.url));
const dir = [join(here, '../../../../cutline/data'), resolve('cutline/data'), resolve('data')].find((d) => existsSync(join(d, 'styles.json')));
if (!dir) { console.error('No cutline/data/styles.json found. Use references/shape-playbook.md instead.'); process.exit(1); }
const load = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'));
const { styles } = load('styles.json');
const shapes = load('shapes.json');
const fail = (m) => { console.error(m); process.exit(1); };
const sign = (n) => (n > 0 ? `+${n}` : String(n));

if (args.id) {
  const s = styles.find((x) => x.id === args.id) || fail(`No style called ${args.id}. Ids: ${styles.map((x) => x.id).join(', ')}`);
  const { art, effects, ...rest } = s; // drawing data, no use in a consultation
  console.log(JSON.stringify(rest, null, 1));
  process.exit(0);
}
let shape = args.shape;
let mix = null;
if (args.scan) {
  const scan = JSON.parse(readFileSync(args.scan, 'utf8'));
  const c = scan.classification, m = scan.measures;
  mix = c.scores;
  shape = shape || c.primary;
  const two = (v) => (typeof v === 'number' ? v.toFixed(2) : 'n/a');
  console.log(`Shape ${c.primary}${c.secondary ? `, leaning ${c.secondary}` : ''}; confidence ${c.confidence}; scores ${Object.entries(c.scores).sort((a, z) => z[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${two(v)}`).join(', ')}`);
  console.log(`In cheekbone widths: length ${two(m.faceLength)}, forehead ${two(m.foreheadWidth)}, jaw ${two(m.jawWidth)}, chin ${two(m.chinWidth)}. Jaw angle ${Math.round(m.jawAngleDeg)} deg, curve ${two(m.jawCurve)}. Thirds ${two(m.thirds.upper)} / ${two(m.thirds.middle)} / ${two(m.thirds.lower)}. Chin projection ${two(m.chinProjection)}`);
  console.log(`${scan.source}, ${scan.frames} frame(s), quality ${two(scan.quality.score)}, hairline ${scan.hairline.source}. ${scan.quality.issues.map((i) => i.message).join(' ') || 'No quality issues.'}\n`);
}
if (!shapes[shape]) fail(`Give --shape, one of ${Object.keys(shapes).join(', ')}, or --scan <file>, or --id <style>.`);
const fit = (x) => (mix ? Math.round(10 * Object.entries(x.fit).reduce((sum, [k, v]) => sum + v * (mix[k] || 0), 0)) / 10 : x.fit[shape]);
if (args.beards) {
  for (const b of load('beards.json').beards.sort((a, z) => fit(z) - fit(a))) console.log(`${sign(fit(b))}  ${b.id} (${b.needs})  ${b.why[shape] || b.whyNot[shape] || ''}`);
  process.exit(0);
}
const pick = (group, key) => {
  if (!args[group]) return () => 2;
  if (!(args[group] in styles[0][key])) fail(`--${group} must be one of ${Object.keys(styles[0][key]).join(', ')}`);
  return (s) => s[key][args[group]];
};
const tex = pick('texture', 'textures'), den = pick('density', 'density'), hl = pick('hairline', 'hairline');
const lengths = args.length ? String(args.length).split(',') : null;
const up = ['low', 'medium', 'high'];
if (args.upkeep && !up.includes(args.upkeep)) fail('--upkeep must be low, medium or high');
if (args.menu && !['barbershop', 'salon'].includes(args.menu)) fail('--menu must be barbershop or salon');
const onMenu = (s) => !args.menu || s.menu.includes(args.menu); // where the cut is ordered, says nothing about the client
const weeks = args.weeks ? Number(args.weeks) : null;

// Sore scalp or edges: nothing that pulls, sits under a durag, or takes clippers or foil close to the skin.
const PULLS = ['braids', 'locs', 'twists', 'bun', 'waves'];
const calm = (s) => !args.sore || (!PULLS.includes(s.art.special) && s.guards.every((g) => g.mm[0] >= 3) && !/line-up/.test(s.name));
if (args.sore) console.log('Sore scalp filter on: no tension styles, no close shaving. See "When the edges are sore" in references/styles-to-avoid.md.');

if (args.avoid) {
  const bad = styles.filter((s) => s.fit[shape] <= -1 && fit(s) < 0 && (!args.texture || tex(s) > 0) && onMenu(s)).sort((a, z) => fit(a) - fit(z));
  for (const s of bad) console.log(`${sign(fit(s))}  ${s.id} [${s.length}]  ${s.whyNot[shape]}`);
  process.exit(0);
}
// Hair can veto, shape only ranks: a 0 for texture, density or hairline removes the cut.
const ok = styles.filter((s) => calm(s) && onMenu(s) && tex(s) > 0 && den(s) > 0 && hl(s) > 0 && (!lengths || lengths.includes(s.length))
  && (!args.upkeep || up.indexOf(s.upkeep) <= up.indexOf(args.upkeep)) && (!weeks || s.visitWeeks >= weeks));
// A 1 means possible with extra work (stretching, heat, a compromise), so it costs more than a missing point.
const grade = (v) => (v === 1 ? -1 : v);
const score = (s) => 2 * fit(s) + 1.5 * grade(tex(s)) + 0.7 * grade(den(s)) + grade(hl(s));
ok.sort((a, z) => score(z) - score(a));
console.log(`${ok.length} of ${styles.length} cuts pass. shape fit | texture | density | hairline (0 to 3) | upkeep | weeks between visits`);
for (const s of ok.slice(0, Number(args.top) || 12)) {
  console.log(`${sign(fit(s))} | ${tex(s)} | ${den(s)} | ${hl(s)} | ${s.upkeep} | ${s.visitWeeks}  ${s.id} [${s.length}]  ${s.why[shape] || s.whyNot[shape] || ''}`);
}
