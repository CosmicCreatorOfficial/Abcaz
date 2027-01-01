// Cutline recommendation engine. Pure: same scan + same answers = same consultation.
// Order of importance is a barber's: what the hair can do, then what the face wants, then how the person lives.
import { SHAPES, LENGTHS, MENUS, TENSION, clamp, cleanPrefs, readHead, scoreStyle, distance, isNum } from './score.js';
import { whyFor, watchOut, reasonAgainst, goalFor, rulesFor, insteadOf, shapeWord, list } from './words.js';
import { tweaksFor } from './tweaks.js';
import { pickBeards } from './beard.js';
export { barberCard } from './card.js';

const GOOD_ENOUGH = 55;      // below this a cut isn't a recommendation, whatever the filters say
// Anything on the avoid list reads as risky: squeeze 36..55 into 36..44 and keep the order.
const avoidMatch = (raw) => Math.min(44, raw <= 36 ? raw : 36 + ((raw - 36) * 8) / 19);

const byMatch = (a, b) => b.raw - a.raw || (a.style.id < b.style.id ? -1 : a.style.id > b.style.id ? 1 : 0);

export function describeMatch(match) {
  const m = isNum(match) ? match : 0;
  return m >= 93 ? 'Made for you' : m >= 78 ? 'Strong' : m >= 50 ? 'Works' : 'Risky';
}

/** Three cuts that are really three different cuts: give up a few points of match before giving up variety. */
function pickVaried(pool, count, taken = [], stray = () => 0) {
  const out = [...taken];
  const left = pool.filter((r) => !out.includes(r));
  while (out.length < count && left.length) {
    let choice = null;
    for (const [apart, slack] of [[0.34, 8], [0.24, 10], [0.14, 15], [0, 100]]) {
      const far = left.filter((r) => out.every((o) => distance(o, r) >= apart));
      if (!far.length) continue;
      const value = (r) => r.raw - stray(r) - (out.length ? 18 * (1 - Math.min(...out.map((o) => distance(o, r)))) : 0);
      const top = far.reduce((a, b) => (value(b) > value(a) + 1e-9 ? b : a));
      // Variety isn't worth a clearly worse haircut; not naming the same one twice is worth a little more.
      if (!out.length || top.raw - stray(top) >= left[0].raw - stray(left[0]) - slack) { choice = top; break; }
    }
    choice = choice || left[0];
    out.push(choice);
    left.splice(left.indexOf(choice), 1);
  }
  return out;
}

export function recommend(scanResult, prefsIn, data) {
  const prefs = cleanPrefs(prefsIn);
  const head = readHead(scanResult, prefs);
  const shapes = data && typeof data.shapes === 'object' && data.shapes ? data.shapes : {};
  const rawStyles = Array.isArray(data?.styles) ? data.styles : Array.isArray(data?.styles?.styles) ? data.styles.styles : [];
  const seen = new Set();
  const styles = rawStyles.filter((s) => s && typeof s === 'object' && typeof s.id === 'string' && !seen.has(s.id) && seen.add(s.id));
  const all = styles.map((s) => scoreStyle(s, head, prefs, shapes)).sort(byMatch);

  // Best three. Lifestyle only lowers scores; length and hair vetoes are real gates, relaxed in a fixed order.
  const wanted = (r) => prefs.length.includes(r.clean.length);
  const near = (r) => prefs.length.some((l) => Math.abs(LENGTHS.indexOf(l) - LENGTHS.indexOf(r.clean.length)) === 1);
  const sound = (r) => !r.veto && r.levels.t > 0 && r.hairFactor >= 0.4 && r.units > -0.35;
  const onMenu = (r) => prefs.menu === 'either' || r.clean.menu.includes(prefs.menu);
  const steps = [
    (r) => onMenu(r) && wanted(r) && sound(r) && r.raw >= GOOD_ENOUGH,
    (r) => onMenu(r) && wanted(r) && sound(r) && r.raw >= 50,        // the routine is the compromise
    (r) => onMenu(r) && near(r) && sound(r) && r.raw >= GOOD_ENOUGH, // one length over, same menu
    (r) => wanted(r) && sound(r) && r.raw >= GOOD_ENOUGH,            // their length, the other menu
    (r) => onMenu(r) && sound(r) && r.raw >= GOOD_ENOUGH,            // any length on their menu
    (r) => sound(r) && r.raw >= GOOD_ENOUGH,                         // any length that really works
    (r) => wanted(r) && !r.veto && r.raw >= 45,
    (r) => !r.veto && r.raw >= 45,
    (r) => !r.veto && wanted(r),
    (r) => !r.veto,
  ];
  // Stepping outside the lengths they asked for, stay as close to them as possible.
  const tops = all.filter(wanted).map((r) => r.clean.art.topLength);
  const stray = (r) => (wanted(r) || !tops.length ? 0 : 45 * Math.max(0, Math.min(...tops) - r.clean.art.topLength, r.clean.art.topLength - Math.max(...tops)));
  const closest = (a, b) => (b.raw - stray(b)) - (a.raw - stray(a)) || byMatch(a, b);
  let best = [];
  let relaxed = 0;
  for (let i = 0; i < steps.length && best.length < 3; i++) {
    const before = best.length;
    best = pickVaried(all.filter((r) => !best.includes(r) && steps[i](r)).sort(closest), 3, best, stray);
    if (best.length > before) relaxed = i;
  }
  if (prefs.menu === 'either') best = showBothMenus(best, all.filter(steps[0]));
  best.sort(byMatch);

  let good = all.filter((r) => !best.includes(r) && steps[0](r));
  good = pickVaried(good, 8).sort(byMatch);

  // Nothing in their length made the list: still say which version to get if their mind is made up.
  const ifSet = best.length && !best.some(wanted) ? all.find((r) => onMenu(r) && wanted(r) && !r.veto && r.hairFactor >= 0.4) : undefined;
  const avoid = pickAvoid(all, best, ifSet ? [...good, ifSet] : good, head, prefs, shapes, onMenu);

  const usedClauses = new Set();
  const usedTweaks = new Map();
  const toPick = (r) => ({
    style: r.style, match: r.match,
    why: whyFor(r, head, prefs, shapes, usedClauses),
    whyNot: watchOut(r, head, shapes),
    tweaks: tweaksFor(r, head, prefs, usedTweaks),
    factors: r.factors,
  });
  const bestPicks = best.map(toPick);
  usedClauses.clear();
  usedTweaks.clear();
  const goodPicks = good.map((r, i) => { if (i % 3 === 0) { usedClauses.clear(); usedTweaks.clear(); } return toPick(r); });
  const avoidPicks = avoid.map(({ r, reason }) => {
    const swap = insteadOf(r, [...best, ...good]);
    return {
      style: r.style, match: Math.max(1, Math.min(Math.round(avoidMatch(r.raw)), ...best.map((b) => b.match - 1))),
      why: reason.why ? (r.units < 0.2 ? reason.why.replace('The outline would suit you. ', '') : reason.why)
        : r.hairFactor >= 0.6 ? 'Your hair could do this one. It\'s the proportions that work against you.'
          : 'It asks a lot of your hair, and the proportions don\'t repay the effort.',
      whyNot: reason.line,
      tweaks: swap ? [`If you like the idea, ask for the ${lowerName(swap.name)} instead.`] : [],
      instead: swap ? { id: swap.id, name: swap.name } : null,
      factors: r.factors,
    };
  });

  return {
    best: bestPicks, good: goodPicks, avoid: avoidPicks,
    beard: pickBeards(data?.beards, head, prefs, shapes),
    goal: goalFor(head, prefs, shapes),
    rules: rulesFor(head, shapes),
    cautions: cautionsFor({ head, prefs, shapes, best, good, all, relaxed, wanted, sound, ifSet, onMenu }),
  };
}

const lowerName = (n) => (typeof n === 'string' && n ? (/^[A-Z][a-z]/.test(n) && !/^(French|Ivy|Caesar|Edgar|Mohawk|Dutch|Cuban|Senegalese|Italian|Bantu)/.test(n) ? n[0].toLowerCase() + n.slice(1) : n) : 'pick above');

/** With no menu chosen, let people see both, as long as the other menu's best cut really holds up. */
function showBothMenus(best, pool) {
  const missing = MENUS.find((m) => !best.some((r) => r.clean.menu.includes(m)));
  if (!missing || best.length < 3) return best;
  const ranked = [...best].sort(byMatch);
  for (const out of [ranked[2], ranked[1]]) {
    const keep = ranked.filter((r) => r !== out);
    const swap = pool.find((r) => r.clean.menu.includes(missing) && !best.includes(r) && r.raw >= out.raw - 12 && keep.every((k) => distance(k, r) >= 0.14));
    if (swap) return [...keep, swap];
  }
  return best;
}

/** Cuts this person might really ask for, that we'd talk them out of, with a reason. */
// A cut for another hair type isn't a temptation, it's a different menu.
const HAIR_SPECIFIC = [...TENSION, 'afro', 'waves'];
const plausible = (r) => r.levels.t > 1 || (r.levels.t === 1 && !HAIR_SPECIFIC.includes(r.clean.art.special));

function pickAvoid(all, best, good, head, prefs, shapes, onMenu) {
  const taken = new Set([...best, ...good]);
  const floor = Math.min(...best.map((r) => r.raw), 100);
  let pool = all.filter((r) => !taken.has(r) && r.raw < floor && plausible(r)).map((r) => ({ r, reason: reasonAgainst(r, head, prefs, shapes) })).filter((x) => x.reason);
  const temptation = ({ r, reason }) => {
    const wantedLength = prefs.length.includes(r.clean.length);
    const clash = clamp(-r.units, -0.5, 3);
    return (reason.kind === 'shape' ? 2 : 0) + (wantedLength ? 3 : prefs.length.some((l) => Math.abs(LENGTHS.indexOf(l) - LENGTHS.indexOf(r.clean.length)) === 1) ? 1.2 : 0) + (r.levels.t < 2 ? -2.5 : 0) + (r.veto ? -2.5 : r.hairFactor * 1.6) + r.lifeFactor * 0.8 + clash * 0.9;
  };
  pool.sort((a, b) => temptation(b) - temptation(a) || (a.r.style.id < b.r.style.id ? -1 : 1));
  const out = [];
  const take = (test, limit, apart) => {
    for (const x of pool) {
      if (out.length >= limit) return;
      if (out.includes(x) || !test(x)) continue;
      if (out.some((o) => distance(o.r, x.r) < apart)) continue;
      out.push(x);
    }
  };
  const inLength = (x) => prefs.length.includes(x.r.clean.length);
  const nearLength = (x) => prefs.length.some((l) => Math.abs(LENGTHS.indexOf(l) - LENGTHS.indexOf(x.r.clean.length)) === 1);
  const shape = (x) => x.reason.kind === 'shape' && x.r.units <= -0.35 && !x.r.veto;
  // Nobody needs warning off a cut they'd never order: their own menu first, the other only to fill up.
  const everything = pool;
  pool = everything.filter((x) => onMenu(x.r));
  take((x) => shape(x) && inLength(x), 4, 0.2);
  take((x) => x.reason.kind === 'hair' && inLength(x) && x.r.raw < GOOD_ENOUGH, out.length < 3 ? 3 : Math.min(5, out.length + 1), 0.2);
  take((x) => shape(x) && nearLength(x), 3, 0.12);
  take((x) => inLength(x) && x.r.raw < GOOD_ENOUGH, 3, 0.1);
  take((x) => shape(x), 3, 0.12);
  take((x) => x.r.raw < GOOD_ENOUGH, 3, 0);
  pool = everything;
  take((x) => x.r.raw < GOOD_ENOUGH, 3, 0);
  // Almost nothing clashes: still name the three weakest, in words that say so.
  if (out.length < 3) {
    for (const r of all.filter((x) => !taken.has(x) && plausible(x)).reverse()) {
      if (out.length >= 3) break;
      if (out.some((o) => o.r === r)) continue;
      out.push({ r, reason: reasonAgainst(r, head, prefs, shapes) || { kind: 'shape', line: r.lifeFactor < 0.7 ? 'It asks for more time and more visits than you want to give it.' : 'It would do no harm, but everything above does more for you.' } });
    }
  }
  return out.sort((a, b) => a.r.raw - b.r.raw || (a.r.style.id < b.r.style.id ? -1 : 1));
}

function cautionsFor({ head, prefs, shapes, best, good, all, relaxed, wanted, sound, ifSet, onMenu }) {
  const out = [];
  const names = (ids) => list(ids.map((k) => shapeWord(k, shapes)));
  if (!head.scanned) out.push('There are no face measurements to go on, so this is based on your hair and your answers.');
  else if (head.confidence === 'low') {
    out.push(head.likely.length > 1
      ? `Your measurements sit between ${names(head.likely.slice(0, 3))}, so these lean toward cuts that are safe on all of them. A rescan in even light will sharpen this.`
      : 'The scan wasn\'t clear enough to be sure of your shape, so these lean toward safe cuts. A rescan in even light will sharpen this.');
  }
  if (head.scanned && head.hairlineSource === 'estimated') out.push('Your hairline was estimated, so face length is approximate. Set it by hand on the scan, or push your hair back and scan again, before you commit to a big change.');
  if (head.issues.includes('beard')) out.push('Your beard covers your jaw, so the jaw measurements are a best guess.');

  const outside = best.filter((r) => !wanted(r));
  const lengths = `${list(prefs.length.map((l) => LENGTH_WORD[l]), 'or')}`;
  if (outside.length) {
    out.push(`Not enough ${lengths}${prefs.menu === 'either' ? '' : ` ${prefs.menu}`} cuts suit your hair and face, so I went outside that for ${list(outside.map((r) => `the ${lowerName(r.style.name)}`))}.`
      + (ifSet ? ` If you're set on ${LENGTH_WORD[ifSet.clean.length]} hair, the ${lowerName(ifSet.style.name)} is the version to get.` : ''));
  }
  const offMenu = best.filter((r) => !onMenu(r));
  if (offMenu.length) {
    const other = prefs.menu === 'salon' ? 'barbershop' : 'salon';
    out.push(`Not enough ${prefs.menu} cuts suit your hair, face and length, so ${list(offMenu.map((r) => `the ${lowerName(r.style.name)}`))} ${offMenu.length > 1 ? 'come' : 'comes'} from the ${other} menu.`);
  }
  if (relaxed >= 6) out.push('Your answers leave very few cuts that really suit you. Treat the lower matches as compromises and talk them through with your barber.');

  const minutesOf = (rs) => {
    const m = rs.map((r) => r.clean.minutes ?? { low: 3, medium: 6, high: 10 }[r.clean.upkeep]);
    return `about ${[...new Set([Math.min(...m), Math.max(...m)])].join(' to ')} minutes`;
  };
  const fussy = best.filter((r) => r.lifeParts.gap > 0);
  if (fussy.length) {
    out.push(`You asked for ${prefs.upkeep === 'low' ? 'three minutes or less' : 'five to eight minutes'} a day. ${cap(list(fussy.map((r) => `the ${lowerName(r.style.name)}`)))} ${fussy.length > 1 ? 'take' : 'takes'} ${minutesOf(fussy)}.`);
  }
  const needy = best.filter((r) => r.lifeParts.visitRatio <= 0.65);
  if (needy.length) {
    const weeks = needy.map((r) => r.clean.visitWeeks);
    const span = [...new Set([Math.min(...weeks), Math.max(...weeks)])].join(' to ');
    out.push(`You'd like ${prefs.visits} weeks between cuts. ${cap(list(needy.map((r) => `the ${lowerName(r.style.name)}`)))} ${needy.length > 1 ? 'look' : 'looks'} sharp for about ${span} weeks, then ${needy.length > 1 ? 'start' : 'starts'} to grow out.`);
  }
  if (prefs.hairline === 'thinning-crown') out.push(`No cut hides a thinning crown from every angle. ${best.some((r) => r.clean.length === 'buzz' || r.clean.length === 'short') ? 'Short and low contrast is what makes it stop being noticeable.' : 'In longer hair, a part that stays in front of it does the most.'} If it changed quickly, a doctor can tell you more than a barber.`);
  const shown = [...best, ...good];
  if (shown.some((r) => r.tension || r.clean.art.special === 'bun')) {
    const what = shown.some((r) => r.tension) ? 'braids, twists, retwists and tight ties' : 'tight ties';
    out.push(`If your scalp or edges are sore, bumpy or thinning right now, leave ${what} until that has settled, and see a doctor if it doesn't. None of these styles should ever hurt.`);
  }
  if (prefs.hairline === 'receding') out.push('These are chosen for the hairline you have now, and they still work if it moves a little further back.');

  // The advice that costs a barber a visit: what opens up if you let it grow.
  const openDoor = all.find((r) => onMenu(r) && !wanted(r) && !best.includes(r) && sound(r) && r.raw >= 80);
  if (openDoor && best.length && prefs.length.length < 4 && openDoor.raw - best[0].raw >= 7) {
    out.push(`If you're ever open to ${LENGTH_WORD[openDoor.clean.length]} hair, the ${lowerName(openDoor.style.name)} would suit you even better (${openDoor.match}).`);
  }
  return out;
}
const LENGTH_WORD = { buzz: 'buzzed', short: 'short', medium: 'medium', long: 'long' };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export { SHAPES };
