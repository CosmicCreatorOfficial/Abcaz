// Tweaks: the one to three adjustments that turn a good cut into a good cut for this head.
// House rule: a tweak adds to the cut or holds it where it is. It never asks for less length than the cut
// already asks for in that zone, and never argues with the card, the guards or the goal.
import { isNum, TENSION } from './score.js';
import { text, lower, plural, cm } from './text.js';

const GUARDS = [[0.5, 1.5], [1, 3], [1.5, 4.5], [2, 6], [3, 10], [4, 13], [5, 16], [6, 19], [7, 22], [8, 25]];
export function guardFor(mm) {
  if (!isNum(mm)) return '';
  if (mm < 1) return 'no guard';
  const g = GUARDS.reduce((a, b) => (Math.abs(b[1] - mm) < Math.abs(a[1] - mm) ? b : a));
  return Math.abs(g[1] - mm) <= 1.5 ? `number ${g[0]}` : '';
}

/** Every length in a sentence, in mm. "7 to 9 cm" gives [70, 90]. */
export function lengthsIn(sentence) {
  const out = [];
  const t = text(sentence).replace(/(\d),(?=\d)/g, '$1.');
  for (const m of t.matchAll(/(?:(\d+(?:\.\d+)?)\s*(?:cm|mm)?\s*(?:to|or|-|–)\s*)?(\d+(?:\.\d+)?)\s*(cm|mm)\b/gi)) {
    const unit = m[3].toLowerCase() === 'cm' ? 10 : 1;
    if (m[1]) out.push(Number(m[1]) * unit);
    out.push(Number(m[2]) * unit);
  }
  return out;
}

/** What the cut already asks for, read from its own words and guards. Lengths in mm, null when it doesn't say. */
export function facts(style) {
  const ask = style?.ask && typeof style.ask === 'object' ? style.ask : {};
  const guard = (name) => (Array.isArray(style?.guards) ? style.guards : []).filter((g) => g?.zone === name && Array.isArray(g.mm)).flatMap((g) => g.mm).filter(isNum);
  const sides = [...lengthsIn(ask.sides), ...guard('sides')];
  const scissored = /scissor/i.test(text(ask.sides));
  const topText = text(ask.top).split(/above the ends/i)[0];
  const top = /above the ends/i.test(text(ask.top)) ? [] : [...lengthsIn(topText), ...guard('top')];
  const all = lower(Object.values(ask).map(text).join(' '));
  return {
    scissored,
    temples: Math.max(scissored ? 20 : 0, ...sides) || null,             // the longest point of the sides
    topLo: top.length ? Math.min(...top) : null, topHi: top.length ? Math.max(...top) : null,
    range: lengthsIn(topText.match(/\d+(?:[.,]\d+)?\s*(?:to|-|–)\s*\d+(?:[.,]\d+)?\s*cm/i)?.[0]),
    front: lengthsIn(text(ask.top).match(/\d+(?:[.,]\d+)?\s*cm\s+(?:at|in|on)\s+the\s+front/i)?.[0])[0] ?? null,
    stretched: /stretched/i.test(text(ask.top)) ? ' stretched' : '',
    evenTop: /\beven\b/i.test(text(ask.top)),
    top: lower(ask.top), sides: lower(ask.sides), fringe: lower(ask.fringe), back: lower(ask.back), finish: lower(ask.finish), avoid: lower(ask.avoid),
    all,
    cutsDry: /cut (it )?dry|cut dry|shaped dry|(cut|fringe)[^.]* wet|checked dry|adjusted dry|blow[^.]*straight|stretch|flat iron|straighten/.test(all),
    softEnds: /wispy|soft|feather|airy|light|choppy|piecey|blended|point cut|not straight across/.test(lower(`${ask.finish} ${ask.back} ${ask.summary}`)),
    noThinning: /thin (it|out|the)|remove bulk/.test(lower(ask.avoid)),
  };
}

const spin = (t) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) % 9973; return h / 9973; };
const EDGY = ['round', 'oval', 'triangle']; // the only shapes whose goal leaves room for harder corners

/** Concrete adjustments for this head, best first. Topics already used on other picks rank lower. */
export function tweaksFor(r, head, prefs, used = new Map()) {
  const { style } = r;
  const { art, effects: e, length, visitWeeks } = r.clean;
  const { signal: s } = head;
  const f = facts(style);
  const out = [];
  const add = (topic, weight, line) => out.push({ topic, weight, line });
  const name = `${lower(style?.name)} ${lower(style?.id)}`;
  const faded = art.fade !== 'none';
  const taper = /fade/.test(`${name} ${f.sides}`) ? 'fade' : 'taper';
  const worn = TENSION.includes(art.special) && !r.sponge;
  const shaped = r.sponge || ['afro', 'flat-top', 'mohawk', 'waves'].includes(art.special);
  const cropped = length === 'buzz' || length === 'short';
  const crownThin = prefs.hairline === 'thinning-crown';
  const [lo, hi] = cropped && f.range.length === 2 && f.range[1] > f.range[0] ? f.range.map((v) => v / 10) : [null, null];
  const front = cropped && f.front && f.front >= 20 ? f.front / 10 : null;

  if (length === 'buzz' && art.sides === 'skin' && !faded) {
    // Shaved: there is only one decision to make, and it is a big one.
    return ['Take it to a number 1 (3 mm) first and live with that for a week. If you like it, go to skin.'];
  }

  // Height on top, against the length of the face.
  if (s.long >= 0.6 && e.height >= 0.4 && length !== 'buzz' && !worn) {
    add('top', 2 + s.long, hi && !shaped ? `Keep the top at ${cm(lo)}${f.stretched} rather than ${cm(hi)}${art.flow === 'forward' || art.flow === 'down' ? ', and let it lie forward instead of standing up' : ', and hold the lift at the front to about 2 cm'}. You have the length already.`
      : hi && faded ? `Keep the height at ${cm(lo)}${f.stretched} rather than ${cm(hi)}. You have the length already.`
        : shaped ? (faded ? 'Ask for the height to stop level with the widest part of the top. You have the length already.' : 'Have it shaped 1 to 2 cm wider than it is tall. You have the length already.')
          : !cropped ? 'Dry it so the lift sits beside the eyes, not on the crown. You have the length already.'
            : 'Hold the lift at the front to about 2 cm and push the rest across. You have the length already.');
  } else if (s.long <= -0.6 && length !== 'buzz' && !worn) {
    const crown = crownThin ? '' : ' and crown';
    if (art.special === 'flat-top') add('top', 2 - s.long, 'Keep the full height at the front. The height is what does the work here.');
    else if (shaped && faded && hi) add('top', 2 - s.long, `Leave the top at the full ${cm(hi)}${f.stretched}${f.evenTop || r.sponge ? '' : `, fullest at the front${crown}`}, so the shape stands taller than it is wide.`);
    else if (art.special === 'afro' && !/full circle|round/.test(f.finish)) add('top', 2 - s.long, 'Leave it 1 to 2 cm taller than it is wide, so the shape stands up.');
    else if (!shaped && e.height >= 0.3 && e.height <= 0.85 && ['up', 'back', 'side'].includes(art.flow) && art.fringe !== 'straight' && (cropped || (length === 'medium' && e.height >= 0.45))) {
      add('top', 1.8 - s.long, hi && art.curl >= 0.5 ? `Leave the top at the full ${cm(hi)}${f.stretched} and keep the fullest part at the front${crown}, not above the ears.`
        : hi ? `Leave the top at the full ${cm(hi)} and dry the front 2 to 3 cm upwards, so the height reads from the front.`
          : front ? `Leave the full ${cm(front)} at the front and dry it upwards, so the height reads from the front.`
            : 'Dry the front upwards by 2 to 3 cm, so the height reads from the front.');
    }
  }

  // Temples. The cut's own length there is the floor.
  if (faded && !shaped && s.long >= 0.6 && art.fade !== 'low') {
    add('sides', 1.9 + s.long, `Ask for the ${taper} to start about 1 cm lower than the cut calls for. The extra hair at the sides balances the length of your face.`);
  } else if (faded && !shaped && art.fade === 'low' && (head.narrowTop || head.wideCheeks)) {
    const weight = head.narrowTop ? 1.3 - s.taper : 2;
    const why = head.narrowTop ? 'That width above the ears balances your jaw.' : 'That width sits level with your brows, right above your cheekbones.';
    const own = f.scissored ? lengthsIn(f.sides.match(/scissor[^.]*?\d+[^.]*?cm/)?.[0]).pop() : null;
    add('sides', weight, f.scissored || f.temples >= 13
      ? `Keep the full length at the temples${own ? `, ${cm(own / 10)}` : f.scissored ? '' : `, ${f.temples} mm`}, and let the ${taper} touch only the edge round the ear. ${why}`
      : length === 'buzz' ? `Stop the ${taper} below the temples, so the hair there stays as long as the top. ${why}`
        : `Stop the ${taper} below the temples and leave 10 to 13 mm (number 3 to 4) there. ${why}`);
  }

  // Fringe.
  if (art.fringe !== 'none' && !worn) {
    const solid = art.fringe === 'straight' || art.fringe === 'textured';
    const atBrow = /brow length|(touch\w*|just above|under|at|to) the brows|brow to eye|brow fringe/.test(f.fringe);
    if (s.upper >= 0.55 && solid && art.fringeLength < 0.75 && !atBrow) add('fringe', 1.6 + s.upper, 'Leave the fringe 1 cm longer than the cut calls for, so it covers a little more of your forehead.');
    else if (s.upper <= -0.55 && art.fringe === 'textured' && !shaped) add('fringe', 1.6 - s.upper, 'Keep the fringe broken up, with some forehead showing through. A solid one closes off the top of your face.');
    else if (prefs.glasses && art.fringeLength >= 0.45 && solid) add('fringe', 1.5, 'Put your glasses on while the fringe is cut, so the ends don\'t sit on top of the frames.');
    else if (art.fringe === 'straight' && length !== 'buzz' && !f.cutsDry && ['wavy', 'curly'].includes(prefs.texture)) add('fringe', 1.1, 'Have the fringe cut dry, 1 cm longer than you think you want. A wave springs up as it dries.');
  }
  if (prefs.glasses && !faded && art.sideBulk >= 0.25 && ['short', 'medium'].includes(length) && !worn) {
    add('glasses', 1, 'Put your glasses on for the last check, so the hair over the arms is cut to lie flat around them.');
  }

  // Ends and corners.
  if (!cropped && !worn && !shaped && art.special !== 'bun') {
    if (s.taper >= 0.8 && e.jawWidth >= 0.35 && !['round', 'square', 'triangle'].includes(head.primary)) {
      add('ends', 1.3 + s.taper * 0.6, art.backLength === 'jaw' ? 'Let the fullest part sit level with the chin. The width there balances a narrower jaw.'
        : art.curl >= 0.5 || e.height >= 0.4 || f.softEnds ? 'Style it fullest between the jaw and the collarbone. The width there balances a narrower jaw.'
          : 'Keep the last 5 cm blunt, not layered away. The weight there balances a narrower jaw.');
    } else if (s.long <= -0.6 && art.backLength === 'jaw' && !/chin|lip/.test(f.sides)) add('ends', 1.9, 'Let the front fall 2 to 3 cm below the jaw. Ending right on it draws a line across the widest part.');
    else if (s.square >= 0.9 && ['jaw', 'shoulder'].includes(art.backLength) && art.special === 'none' && !/blunt|solid|sharp|clean hem/.test(f.finish)) add('ends', 1.7, 'Have the front pieces point cut where they pass the jaw, so there is no hard edge next to it.');
    else if (s.long >= 0.8 && ['shoulder', 'long'].includes(art.backLength)) add('ends', 1.9, prefs.texture === 'straight' || prefs.texture === 'wavy' ? 'Put a soft bend in it at cheek level when you dry it. Width there balances the length of your face.' : 'Style it widest at cheek level. Width there balances the length of your face.');
  }
  if (length === 'short' && !shaped && !worn && EDGY.includes(head.primary) && s.square <= -0.7 && e.angularity >= 0.45 && !/soft|feather|blended/.test(`${f.finish} ${f.sides} ${f.avoid}`)) {
    add('corners', 1.2 - s.square * 0.5, 'Leave the corners square where the top meets the sides. Rounded off, you lose the edge that frames a soft jaw.');
  }

  // Hairline and crown.
  if (length === 'buzz') {
    if (crownThin && !shaped) add('crown', 2, `Get it redone every ${plural(Math.max(2, visitWeeks), 'week')}. As it grows, a thinner crown is the first place that shows.`);
    if (prefs.hairline === 'receding') add('hairline', 2, 'Leave the hairline as it grows. A razored line has to sit behind where yours is now, and it shows within days.');
    if (s.long >= 0.6 && !faded) add('sides', 1.8, 'Keep the sides exactly as long as the top, with no fade, so the outline doesn\'t get narrower.');
    if (s.square <= -0.7 && EDGY.includes(head.primary) && prefs.hairline === 'full' && e.angularity >= 0.4 && !/soft|natural|round/.test(`${f.fringe} ${f.finish} ${f.avoid}`)) add('corners', 1.1, 'Ask for the front corners cleaned up square, but only tidied, never pushed back.');
  } else {
    if (prefs.hairline === 'receding' && worn) add('hairline', 2.4, 'Keep the front row loose. Any pull at the temples makes a receding hairline move faster.');
    else if (prefs.hairline === 'receding' && cropped) add('hairline', 2, 'Leave the front edge soft and natural. A razored line has to be cut behind the hairline you have, and it shows within days.');
    else if (prefs.hairline === 'receding') {
      add('hairline', 2, art.special === 'bun' || art.flow === 'back' ? 'Don\'t pull it tight at the temples. Leave a few loose pieces there, so the corners aren\'t the first thing you see.'
        : art.fringe !== 'none' ? 'Keep the outer edges of the fringe long enough to fall over the temples.'
          : 'Let the front fall loosely over the temples instead of tucking it back.');
    }
    if (crownThin && !worn && !shaped) {
      const layered = /layer/.test(f.top) && !/no (short )?layers/.test(f.top);
      const limit = f.top.match(/(?:shorter than|no shorter than)/) ? null : layered && f.topHi ? f.topHi / 10 : null;
      if (cropped) add('crown', 2.1, 'Have the crown cut to lie the way it grows, so it covers instead of parting.');
      else if (layered && limit) add('crown', 2.1, `Keep the crown layers at the long end, ${cm(limit)}${f.stretched} or more. Short ones separate there and show more scalp.`);
      else if (/deep side/.test(name)) add('crown', 2.1, 'Check the crown in a second mirror before you leave. The part should start in front of it, never run into it.');
      else add('crown', 2.1, 'Keep the part in front of the crown, never running into it, so the hair falls across the thinner area.');
    }
  }

  // Texture and weight.
  if (length !== 'buzz') {
    const wearsCurl = (prefs.texture === 'curly' && art.curl >= 0.25) || (prefs.texture === 'coily' && art.curl >= 0.4);
    if (worn) add('tension', 1.5, 'Speak up if the roots feel tight in the chair. It should be comfortable the same evening.');
    else if (wearsCurl && (art.special === 'afro' || art.special === 'flat-top') && prefs.texture === 'coily') add('texture', 1.5, 'Come in with it washed, dried and picked out, so the barber cuts the outline you\'ll really wear.');
    else if (wearsCurl && prefs.texture === 'coily' && cropped) add('texture', 1.4, 'Have the shape judged where your coils sit, not pulled straight. They can shrink back by half or more.');
    else if (wearsCurl && (prefs.texture === 'coily' || f.cutsDry)) add('texture', f.cutsDry ? 0.89 : 1.5, 'Come in with it washed, fully dry and styled the way you wear it, so the barber cuts the outline you\'ll really wear.');
    else if (wearsCurl) add('texture', 1.5, `Ask for a dry cut. If it's cut wet, leave ${cropped ? '1 to 2' : '3 to 4'} cm extra, because your curl springs up as it dries.`);

    if (prefs.density === 'fine' && !worn && !shaped) {
      if (!cropped && /layer/.test(f.top + f.sides) && !/no layers/.test(f.top) && e.height >= 0.3) add('density', 1.35, 'Keep the layers to the top half. Fine hair needs its weight in the lengths.');
      else if (!/thinning shears/.test(f.avoid)) add('density', 1.35, 'No thinning scissors. Fine hair needs every strand it has.');
    } else if (prefs.density === 'thick' && !worn && !shaped && !f.noThinning && art.topLength >= 0.3) {
      if (prefs.texture === 'curly' && !/thinning shears/.test(f.avoid)) add('density', 1.25, 'Take weight out curl by curl. Thinning scissors on curly hair only make frizz.');
      else if (prefs.texture === 'straight' || prefs.texture === 'wavy') {
        add('density', 1.25, cropped ? 'Have the weight taken out from underneath, starting about 2 cm from the root, so it lies down instead of pushing out.'
          : 'Have the weight taken out from underneath and leave the top layer and the ends alone, so it hangs instead of spreading.');
      }
    }
  }
  if (visitWeeks + 1 < prefs.visits && cropped) {
    const part = faded ? `the ${taper}` : 'the neck and ears';
    add('visits', 0.9, prefs.visits > 2.5 * visitWeeks ? `Plan a quick clean-up of ${part} every ${visitWeeks} to ${visitWeeks + 1} weeks. Only the top can wait ${prefs.visits}.`
      : `Book a quick clean-up of just ${part} around week ${visitWeeks}, and the top will carry you to week ${prefs.visits}.`);
  }

  // Nothing unusual to work around: one small craft choice that separates a good version from an average one.
  if (!out.some((x) => x.weight >= 1)) {
    const layered = /layer/.test(f.top + f.sides) && !/no layers/.test(f.top);
    const hem = ['jaw', 'shoulder'].includes(art.backLength) && !layered;
    if (head.primary === 'oval' && e.height >= 0.5 && art.curl < 0.5 && !worn && !shaped && length === 'short') add('top', 0.95, 'Keep the lift to about 3 cm at the front. Your proportions are even, so more than that only stretches them.');
    if (art.special === 'bun') add('top', 0.85, 'Tie it loosely and pull a little slack out at the sides, so it isn\'t flat to the head.');
    else if (art.flow === 'back' && !worn) add('dry', 0.94, 'Dry it back from the root with a brush. If you only comb it, it falls forward by noon.');
    if (/deep side/.test(name)) add('part', 0.96, 'Find the part with your hair wet, about 2 cm further over than you usually wear it. It should sit without clips.');
    else if (art.part === 'side' && !worn && !/falls naturally/.test(f.top)) add('part', layered ? 0.88 : 0.92, 'Let the part go where your hair already falls, roughly above the arch of the brow.');
    if (art.part === 'middle' && !worn && !/middle|centre/.test(f.all)) add('part', 0.9, 'Set the part about 1 cm off centre. It sits flatter and moves better than a dead-centre one.');
    if (art.fringe === 'textured' && length === 'short') add('fringe', 0.93, 'Have the fringe finished last, once the top is styled. That\'s when you see where it really lands.');
    if (layered && !cropped && !worn) add('layers', 0.9, 'Ask to see the shortest layer held against your face before it\'s cut. Everything else follows from it.');
    if (hem && !worn && !f.cutsDry) add('hem', 0.91, 'Have the line checked dry, with your head level. Wet hair hides about 1 cm.');
    if (!faded && length === 'short' && f.temples && !worn && !shaped) add('sides', 0.86, `Leave the full ${cm(f.temples / 10)} at the temples, so it keeps its line as it grows.`);
    if (length === 'buzz') add('first', 0.84, 'First time this short? Start one guard longer, then look in the mirror. It\'s easy to go shorter and impossible to go back.');
    else if (faded && !worn) add('first', 0.84, 'Agree the length on top before the clippers come out. The sides are quick to change, the top isn\'t.');
    add('after', 0.5, 'Wash and style it yourself within the first week. If a detail sits wrong, most shops will adjust it.');
  }
  const rank = (x) => x.weight - 0.5 * (used.get(x.topic) || 0);
  // Small talk shouldn't sound like a script: which everyday tip leads depends on the cut, not on list order.
  for (const x of out) if (x.weight < 1 && x.topic !== 'after') x.weight += 0.1 * spin(`${style?.id}${x.topic}`);
  const strong = out.some((x) => x.weight >= 1);
  out.sort((a, b) => rank(b) - rank(a) || (a.topic < b.topic ? -1 : 1));
  const keep = out.filter((x, i) => out.findIndex((y) => y.topic === x.topic) === i).filter((x, i) => i === 0 || strong && rank(x) >= 0.6).slice(0, 3);
  for (const x of keep) used.set(x.topic, (used.get(x.topic) || 0) + 1);
  return keep.map((x) => x.line);
}
