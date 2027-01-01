// The barber card: what to read out, or hand over, in the chair.
import { cleanPrefs, cleanStyle, isNum } from './score.js';
import { guardFor, facts } from './tweaks.js';
import { text, plural } from './text.js';

const stop = (s) => { const t = text(s); return t && !/[.!?]$/.test(t) ? `${t}.` : t; };
const mmText = ([a, b]) => (a === b ? `${a} mm` : `${a} to ${b} mm`);

// Tweaks are written to the person; on the card the person is the one talking.
const mine = (s) => s.replace(/\byou'll\b/g, "I'll").replace(/\bYou'll\b/g, "I'll").replace(/\b[Yy]ou have\b/g, 'I have')
  .replace(/\byour\b/g, 'my').replace(/\bYour\b/g, 'My').replace(/\b[Yy]ou\b/g, 'I')
  .replace(/\bthe barber cuts\b/g, 'you cut').replace(/^Put my glasses on/, 'Let me put my glasses on');
// Advice for the client alone. It would only puzzle the barber.
const HOMEWORK = /^(Book|Plan|Speak up|Get it redone|Wash and|Dry it|Style it|Put a soft|Tie it|First time|Come in|Check the crown in|Agree)/;

function guardText(style, names, said) {
  const gs = (Array.isArray(style.guards) ? style.guards : []).filter((g) => g && names.includes(g.zone) && Array.isArray(g.mm) && g.mm.length === 2 && g.mm.every(isNum));
  const spoken = (g) => g.mm.every((v) => text(said).includes(`${v} mm`) || text(said).includes(`${v / 10} cm`));
  return gs.filter((g) => !spoken(g)).map((g) => {
    const mm = mmText(g.mm);
    const label = text(g.label) || (guardFor(g.mm[0]) ? `${guardFor(g.mm[0])} to ${guardFor(g.mm[1])}` : '');
    return label ? `Guard: ${label} (${mm}).` : `Clippers: ${mm}.`;
  }).join(' ');
}

// The scan's part is already in pick.tweaks; the argument stays for the contract.
export function barberCard(pick, _scanResult, prefsIn) {
  const style = pick?.style && typeof pick.style === 'object' ? pick.style : {};
  const ask = style.ask && typeof style.ask === 'object' ? style.ask : {};
  const prefs = cleanPrefs(prefsIn);
  const c = cleanStyle(style);
  const lines = [];
  const add = (label, ...parts) => { const t = parts.map(stop).filter(Boolean).join(' '); if (t) lines.push({ label, text: t }); };

  add('Cut', ask.summary || style.name || 'The cut we talked about');
  add('Sides', ask.sides, guardText(style, ['sides'], ask.sides));
  add('Top', ask.top, guardText(style, ['top'], ask.top));
  add('Back', ask.back, guardText(style, ['back', 'neckline'], ask.back));
  add('Fringe', ask.fringe);
  add('Finish', ask.finish);
  const tweaks = (Array.isArray(pick?.tweaks) ? pick.tweaks : []).map(text).filter((t) => t && !HOMEWORK.test(t)).map(mine);
  if (tweaks.length) add('For my head', 'Where these differ from the lines above, follow these', ...tweaks);
  add('Growth pattern', ...growth(prefs, c, /sponge/i.test(`${style.id} ${style.name}`), facts(style), tweaks.join(' ')));
  add('Avoid', ask.avoid);
  add('Next visit', c.visitWeeks < prefs.visits
    ? `In ${plural(c.visitWeeks, 'week')} to keep it sharp. I'd like to stretch it to ${prefs.visits}, so leave the edges as soft as the cut allows`
    : `In about ${plural(c.visitWeeks, 'week')}`);

  const title = text(style.name) || 'Haircut';
  const body = lines.map((l) => `${l.label}: ${l.text}`).join('\n');
  return { title, lines, text: `${title}\n\n${body}\n` };
}

function growth(prefs, c, sponge, f, tweaks) {
  const out = [];
  const worn = ['braids', 'locs', 'twists'].includes(c.art.special) && !sponge;
  if (worn) return ['Check the scalp and the front edge first'];
  const thin = prefs.hairline === 'thinning-crown';
  if (c.length === 'buzz') out.push(/grain|growth/.test(f.all) ? 'Check the crown for a whorl first and follow it round' : 'Check the crown for a whorl and go over it from each direction, so there are no dark patches');
  else if (prefs.texture === 'curly' || prefs.texture === 'coily') out.push('Compare the curl at the back with the front before you set the length. It may be tighter there');
  else if (c.art.fringe !== 'none') out.push(`Check the front for a cowlick before you cut the fringe${f.cutsDry || /dry/.test(tweaks) ? '' : ', and cut it dry'}`);
  else if (!thin) out.push('Find the crown whorl first and leave about 1 cm extra there, so it doesn\'t stick up');
  if (prefs.hairline === 'receding') { if (!/front edge|hairline/.test(tweaks)) out.push('The temples have moved back, so follow the hairline that\'s there'); }
  else if (thin) out.push('It\'s thinner at the crown, so show me the back in a mirror before you finish');
  else if (prefs.hairline === 'high-forehead') out.push('I have a high hairline, so leave me a little more at the front if you\'re unsure');
  else if (!/natur|neckline|nape/.test(`${f.back} ${f.avoid}`)) out.push('Follow the way the neck hair grows');
  return out;
}
