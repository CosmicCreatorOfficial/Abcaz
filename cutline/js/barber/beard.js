// Facial hair advice, only when the person said it's on the table.
import { SHAPES, clamp, isNum } from './score.js';
import { shapeWord } from './words.js';

const LEVEL = { none: 0, stubble: 1, 'short-beard': 2, 'full-beard': 3 };
const text = (v) => (typeof v === 'string' ? v.trim() : '');

export function pickBeards(input, head, prefs, shapes) {
  if (!(prefs.facialHair in LEVEL)) return null;
  const beards = (Array.isArray(input) ? input : Array.isArray(input?.beards) ? input.beards : []).filter((b) => b && typeof b.id === 'string');
  if (!beards.length) return null;
  const have = LEVEL[prefs.facialHair];
  const bare = (b) => /clean-?shaven|^none$/.test(b.id);
  const scored = beards.filter((b) => have > 0 || !bare(b)).map((b) => {
    const needs = LEVEL[b.needs] ?? 1;
    let units = 0;
    for (const k of SHAPES) units += head.weights[k] * clamp(isNum(b.fit?.[k]) ? b.fit[k] : 0, -3, 3);
    // Having the growth already counts; asking for two more months of it has a cost.
    const reach = have === 0 ? 0.25 * (needs - 1) : needs > have ? 0.9 * (needs - have) : 0.55 * (have - needs);
    const usual = SHAPES.reduce((a, k) => a + (isNum(b.fit?.[k]) ? b.fit[k] : 0), 0) / SHAPES.length;
    return { b, units, needs, value: units - reach, special: units - 0.7 * usual };
  }).sort((a, z) => z.value - a.value || (a.b.id < z.b.id ? -1 : 1));

  const reason = (x, field, sign) => {
    const ks = SHAPES.filter((k) => text(x.b[field]?.[k]) && sign * (x.b.fit?.[k] ?? 0) >= 1 && head.weights[k] > 0.08)
      .sort((a, z) => head.weights[z] * Math.abs(x.b.fit[z]) - head.weights[a] * Math.abs(x.b.fit[a]));
    return ks.length ? text(x.b[field][ks[0]]) : '';
  };
  const wrap = (x, good) => ({
    beard: x.b, id: x.b.id, name: x.b.name, how: text(x.b.how), needs: x.b.needs,
    match: Math.round(clamp(62 + x.units * 11.5, 5, good ? 96 : 44)),
    why: good ? reason(x, 'why', 1) || `It sits quietly on a ${shapeWord(head.primary, shapes)} face and keeps the edges tidy.` : '',
    whyNot: good ? (reason(x, 'whyNot', -1) || null) : reason(x, 'whyNot', -1),
    tweaks: good && !bare(x.b) ? beardTweaks(x, head, text(x.b.how)) : [],
    note: good && have === 0 ? 'Only if you feel like growing it. Every cut above works clean-shaven too.'
      : good && x.needs > have ? 'This needs more growth than you have now. Give it three to six weeks before shaping it.' : null,
  });
  const pick = scored[0];
  const against = scored.filter((x) => x !== pick && x.units <= -0.4 && reason(x, 'whyNot', -1))
    .sort((a, z) => (a.needs <= have + 1 ? 0 : 1) - (z.needs <= have + 1 ? 0 : 1) || a.special - z.special || (a.b.id < z.b.id ? -1 : 1))[0];
  return { pick: wrap(pick, true), avoid: against ? wrap(against, false) : null };
}

function beardTweaks(x, head, how) {
  const { signal: s, measure: m } = head;
  const out = [];
  if (x.needs >= 2 && !/moustache|stache|strap/.test(x.b.id)) {
    if (s.long >= 0.6) out.push('Keep the chin within 3 mm of the cheeks. Extra length there adds to the length of your face.');
    else if (s.long <= -0.6) out.push('Leave the chin 5 to 8 mm longer than the cheeks, and keep the cheeks tight.');
    if (m.chinProjection !== null && m.chinProjection <= -0.3 && s.long < 0.6) out.push('From the side, a little extra length under the lip and on the chin evens out your profile.');
    if (s.taper >= 0.9) out.push('Leave the corners of the jaw fuller than the rest, by about 3 mm.');
  }
  if (!/two fingers/.test(how) && !/moustache$/.test(x.b.id)) out.push('Set the neckline about two fingers above the Adam\'s apple, not on the jawline.');
  return out.slice(0, 2);
}
