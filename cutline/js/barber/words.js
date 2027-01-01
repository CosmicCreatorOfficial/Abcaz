// Wording: turns the numbers from score.js into what a good barber would say out loud.
// Rules: judge the haircut, never the face. Only say something when this head's numbers back it up.
import { SHAPES, distance, TENSION } from './score.js';
import { text, lower } from './text.js';

const pct = (v) => `${Math.round(v * 100)} percent`;
const ratio = (v) => (Math.round(v * 100) / 100).toFixed(2).replace(/0$/, '');
export const list = (xs, join = 'and') => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${join} ${xs[xs.length - 1]}`);
const sentence = (s) => { const t = text(s); return t && !/[.!?]$/.test(t) ? `${t}.` : t; };
// Shapes whose goal asks for softer lines; telling them to add edges would contradict their own page.
const SOFT = ['heart', 'diamond', 'oblong', 'square'];
const ADJ = { heart: 'heart-shaped', diamond: 'diamond', triangle: 'triangular' };
export const shapeWord = (id, shapes) => ADJ[id] || lower(shapes?.[id]?.name) || id;

/** True things about this face or hair that this cut makes use of, strongest first. */
export function clauses(r, head, prefs) {
  const { effects: e, art, length, visitWeeks, minutes } = r.clean;
  const { signal: s, measure: m } = head;
  const about = head.hairlineSource === 'estimated' ? 'about ' : '';
  const R = ratio(head.ratio);
  const out = [];
  const add = (topic, weight, line) => out.push({ topic, weight, line });
  const tightSides = e.sideWidth <= 0.25 && ['skin', 'faded', 'short'].includes(art.sides);
  const cropped = length === 'buzz' || length === 'short';

  if (s.long >= 0.6 && e.height <= 0.35) add('long', 1.2 * s.long, `Your face is ${about}${R} times as long as it is wide, and this adds next to nothing on top.`);
  if (s.long >= 0.6 && e.sideWidth >= 0.5) add('long-sides', 1.15 * s.long, `Your face is ${about}${R} times as long as it is wide, so the width this keeps at the sides balances it.`);
  if (s.long <= -0.6 && e.height >= 0.5) add('short', 1.25 * -s.long, `At ${about}${R} times as long as it is wide, your face takes the lift on top well.`);
  if (s.long <= -0.6 && tightSides) add('short-sides', -s.long, `Tight sides keep your outline slim, which counts when a face is ${about}${R} times as long as it is wide.`);
  if (s.upper >= 0.55 && e.foreheadCover >= 0.5) {
    add('upper', 1.1 * s.upper, m.upper >= 0.34 && head.known.upper
      ? `The fringe breaks up the space above your brows, which is ${about}${pct(m.upper)} of your face.`
      : 'The fringe breaks up the space between your brows and your hairline.');
  }
  if (s.upper <= -0.55 && e.foreheadCover <= 0.25 && head.known.upper) add('upper', -0.9 * s.upper, `Your hairline sits fairly close to your brows, and this leaves that space open.`);
  if (s.taper >= 0.7 && e.jawWidth >= 0.5) add('jaw', 1.1 * s.taper, `Your jaw is ${pct(m.jawWidth)} of your cheekbone width, and the hair down there fills in beside it.`);
  if (head.wideJaw && s.square > -0.3 && e.jawSoftening >= 0.5) add('jaw', 1.1, `Your jaw is ${pct(m.jawWidth)} of your cheekbone width, and the softer edges here take some of the corner off it.`);
  if (s.square <= -0.7 && e.angularity >= 0.5 && !SOFT.includes(head.primary)) add('frame', -s.square, 'Your jawline is softly curved, so the clean edges up top give it a frame.');
  if (s.square >= 0.7 && e.angularity >= 0.7 && r.blend >= 1) add('frame', 0.9 * s.square, 'The straight edges up top pick up the defined corners of your jaw.');
  if (head.wideCheeks && (e.sideWidth >= 0.45 || e.foreheadCover >= 0.55)) {
    add('cheek', 1.5, e.sideWidth >= 0.45 ? 'Your cheekbones are your widest point, and the hair left at the temples evens that out.' : 'Your cheekbones are your widest point, and the fringe adds width above them.');
  }
  if (head.known.faceLength && Math.abs(s.long) < 0.4 && Math.abs(s.upper) < 0.6 && Math.abs(s.taper) < 0.9 && head.primary === 'oval') {
    add('even', 0.55, `At ${about}${R} times as long as it is wide, your proportions are even, so the cut only has to suit your hair and your taste.`);
  }

  const { t, d, h } = r.levels;
  const easy = minutes !== null && minutes <= 5;
  if (t === 3 && prefs.texture === 'straight' && length !== 'buzz') add('texture', 0.85, e.angularity >= 0.7 ? 'Straight hair shows a clean line, and this cut is all about the line.' : 'Straight hair falls into this shape with very little help.');
  if (t === 3 && prefs.texture === 'wavy' && length !== 'buzz') add('texture', 0.9, easy ? 'Your wave gives it movement, so it looks styled before you touch it.' : 'This cut is drawn for a wave like yours, so you work with your hair.');
  if (t === 3 && prefs.texture === 'curly' && length !== 'buzz') add('texture', 0.95, easy ? 'Your curl does most of the shaping here.' : 'The shape is built on your curl, so it holds once it has dried.');
  if (t === 3 && prefs.texture === 'coily') add('texture', 0.95, length === 'buzz' ? 'Coily hair gives an even, solid finish at this length.' : TENSION.includes(art.special) && !r.sponge ? 'Coily hair grips well, so this stays put.' : 'The shape is built on your coil pattern, so it holds once it has dried.');
  if (d === 3 && prefs.density === 'fine') add('density', 0.9, cropped ? 'At this length fine hair looks fuller than it does long.' : e.height >= 0.3 ? 'The shorter layers on top give fine hair some lift.' : 'The cut keeps its ends heavy, which is what fine hair needs.');
  if (d === 3 && prefs.density === 'thick' && length !== 'buzz' && (art.topLength >= 0.35 || !cropped)) add('density', 0.8, 'Thick hair gives it the body it needs.');
  if (h === 3 && prefs.hairline === 'receding') add('hairline', 1.3, cropped ? 'Kept this short, the temples blend in instead of standing out.' : 'It works with your hairline where it is now.');
  if (h === 3 && prefs.hairline === 'thinning-crown') add('hairline', 1.3, length === 'buzz' || art.topLength < 0.3 ? 'This short, there is far less contrast between the crown and the rest.' : 'It doesn\'t rely on the crown for its shape.');
  if (visitWeeks >= prefs.visits && prefs.visits >= 8) add('life', 0.6, `It keeps its shape for about ${visitWeeks} weeks, so your long gaps between visits are fine.`);
  else if (minutes !== null && minutes <= 3 && prefs.upkeep === 'low') add('life', 0.6, minutes <= 1 ? 'It takes about a minute in the morning.' : `It takes about ${minutes} minutes in the morning.`);
  return out.sort((a, b) => b.weight - a.weight || (a.topic < b.topic ? -1 : 1));
}

/** Which shape's reasoning applies most to this person for this cut. */
function leadShape(r, head, sign) {
  const pull = (k) => head.weights[k] * Math.max(0, sign * r.clean.fit[k]);
  // Don't credit a second shape with features this face doesn't show.
  const sq = head.signal.square;
  const shows = (k) => k === head.primary || (head.scores[k] >= 0.2 && !(k === 'square' && sq < -0.2) && !(k === 'round' && sq > 0.5)
    && !(k === 'oblong' && head.signal.long < 0.3));
  const field = sign > 0 ? r.style.why : r.style.whyNot;
  const usable = SHAPES.filter((k) => text(field?.[k]) && sign * r.clean.fit[k] >= 1 && shows(k) && pull(k) > 0);
  if (!usable.length) return null;
  const top = usable.reduce((a, b) => (pull(b) > pull(a) ? b : a));
  return usable.includes(head.primary) && pull(head.primary) >= 0.5 * pull(top) ? head.primary : top;
}

function plainWhy(r, head, shapes, used) {
  const e = r.clean.effects;
  const name = `${/^[aeiou]/.test(shapeWord(head.primary, shapes)) ? 'an' : 'a'} ${shapeWord(head.primary, shapes)}`;
  if (r.units >= 0.5) {
    const { terms: t } = r;
    if (e.height >= 0.45 && t.height >= 0) return `The lift on top is the point of this one, and ${name} face carries it.`;
    if (e.sideWidth >= 0.5 && t.sides >= 0) return `It keeps its volume at the sides, and ${name} face has room for that.`;
    if (e.foreheadCover >= 0.5 && t.cover >= 0) return `The hair comes forward and frames the eyes, which sits well on ${name} face.`;
    if (e.jawSoftening >= 0.5) return `The loose pieces around the face keep the outline soft, and that sits easily on ${name} face.`;
    if (e.angularity >= 0.5) return `It is all clean lines, and they give ${name} face a tidy frame.`;
    if (used.has('plain')) return `An easy one to wear on ${name} face. It doesn't ask the outline to do anything.`;
    used.add('plain');
    return `Nothing in this one works against ${name} face${r.hairFactor >= 0.85 ? ', and your hair is right for it' : ''}.`;
  }
  return `This one leaves the outline of ${name} face as it is. Pick it for your hair and your mornings.`;
}

export function whyFor(r, head, prefs, shapes, used) {
  const k = leadShape(r, head, 1);
  const parts = [];
  if (k && k !== head.primary) parts.push(`There's some ${shapes?.[k]?.name ? lower(shapes[k].name) : k} in your face too.`);
  const options = clauses(r, head, prefs);
  const measured = k ? null : options.find((c) => c.weight >= 1 && r.units >= 0.5);
  if (measured) { options.splice(options.indexOf(measured), 1); used.add(measured.topic); }
  parts.push(k ? sentence(r.style.why[k]) : measured ? measured.line : plainWhy(r, head, shapes, used));
  const fresh = options.find((c) => !used.has(c.topic)) || options.find((c) => c.weight >= 1);
  if (fresh) { parts.push(fresh.line); used.add(fresh.topic); }
  return parts.join(' ');
}

/** The honest trade-off on a cut we still recommend. */
export function watchOut(r, head, shapes) {
  // If this face's own measures argue for the cut, a second shape's general warning is noise.
  if (r.clean.fit[head.primary] >= 0 && (r.personal > 0.15 || r.shapeFactor >= 0.95)) return null;
  const cost = (x) => head.weights[x] * -r.clean.fit[x];
  const k = SHAPES.filter((x) => x !== head.primary && head.scores[x] >= 0.17 && r.clean.fit[x] <= -1 && text(r.style.whyNot?.[x]))
    .sort((a, b) => cost(b) - cost(a))[0];
  if (r.clean.fit[head.primary] <= -1 && text(r.style.whyNot?.[head.primary])) return sentence(r.style.whyNot[head.primary]);
  if (k) return `You also lean ${shapeWord(k, shapes)}, and there's a catch on that side. ${sentence(r.style.whyNot[k])}`;
  return null;
}

/** Concrete things this cut does against this face's measures. */
function measureProblem(r, head) {
  const { effects: e, art } = r.clean;
  const s = head.signal;
  const R = ratio(head.ratio);
  const found = [];
  if (s.long >= 0.6 && e.height >= 0.5) found.push([-r.terms.height, `Your face is already ${R} times as long as it is wide, and this stacks more height on top.`]);
  if (s.long >= 0.6 && e.sideWidth <= 0.2) found.push([-r.terms.sides, `It strips the sides, which makes a face that is ${R} times as long as it is wide read longer still.`]);
  if (s.long <= -0.6 && e.sideWidth >= 0.55) found.push([-r.terms.sides, `It puts its volume at the sides, and at ${R} times as long as it is wide your face doesn't need more width.`]);
  if (s.long <= -0.6 && e.height <= 0.15) found.push([-r.terms.height, 'It sits flat on top, so it gives up the bit of height that would help you most.']);
  if (s.upper <= -0.6 && e.foreheadCover >= 0.6) found.push([-r.terms.cover, 'Your hairline sits fairly close to your brows, so a heavy fringe closes off what space there is.']);
  if (s.upper >= 0.7 && e.foreheadCover <= 0.15 && e.height >= 0.4) found.push([-r.terms.cover, 'It lifts everything off the forehead, and on you that puts all the attention up there.']);
  if (s.square <= -0.8 && e.angularity <= 0.15 && art.sideBulk >= 0.5) found.push([-r.terms.jaw, 'It is round on round: there is no edge anywhere to give your jawline a frame.']);
  found.sort((a, b) => b[0] - a[0]);
  return found[0] && found[0][0] > 0.08 ? found[0][1] : null;
}

/** The measurement behind a shape reason, without saying the reason twice. */
function evidence(r, head) {
  const { effects: e } = r.clean;
  const s = head.signal;
  if (!head.known.faceLength) return null;
  const R = `${head.hairlineSource === 'estimated' ? 'about ' : ''}${ratio(head.ratio)}`;
  if (head.wideJaw && e.jawWidth >= 0.45) return `Your jaw is already ${pct(head.measure.jawWidth)} of your cheekbone width.`;
  if (s.long >= 0.6 && (e.height >= 0.5 || e.sideWidth <= 0.2)) return `Your face is already ${R} times as long as it is wide.`;
  if (s.long <= -0.6 && (e.sideWidth >= 0.5 || e.height <= 0.2)) return `Your face is ${R} times as long as it is wide, so height helps you and width doesn't.`;
  if (s.taper >= 0.9 && e.jawWidth <= 0.2) return `Your jaw is ${pct(head.measure.jawWidth)} of your cheekbone width, and this cut puts no hair down there.`;
  if (head.narrowTop && e.sideWidth <= 0.25) return `Your jaw is ${pct(head.measure.jawWidth)} of your cheekbone width, so the top half needs the hair.`;
  return null;
}

function hairProblem(r, prefs) {
  const { t, d, h } = r.levels;
  const { art, length } = r.clean;
  const out = [];
  if (t <= 1 && prefs.texture) {
    const loose = { braids: 'Braids need grip at the root.', locs: 'Locs form from tight curl.', twists: 'Twists hold on tight curl.' }[art.special];
    const needs = { afro: 'tight curl', waves: 'a tight curl pattern', 'flat-top': 'curl that stands up by itself' }[art.special];
    out.push([t, loose && prefs.texture !== 'coily' ? `${loose} In ${prefs.texture} hair they ${t === 0 ? 'slip out within days' : 'loosen much sooner and take far more upkeep'}.`
      : needs && prefs.texture !== 'coily' ? `It needs ${needs}, and ${prefs.texture} hair won't hold it.`
      : prefs.texture === 'straight' ? (art.curl >= 0.35 ? 'The shape comes from curl, so straight hair would drop flat unless you curl it every morning.' : 'Straight hair drops out of this shape by lunchtime.')
        : prefs.texture === 'wavy' ? (art.curl >= 0.5 ? 'It is shaped out of tight curl, and a wave is too loose to hold it up.' : 'Your wave would pull this out of line within an hour of styling.')
          : t === 0 ? `${prefs.texture === 'curly' ? 'Curly' : 'Coily'} hair would have to be straightened every day to sit like this, and that wears it out.`
            : length === 'buzz' || length === 'short' ? `This cut is drawn for hair that lies down. Your ${prefs.texture === 'curly' ? 'curls lift' : 'coils stand up'}, so it would turn into a different haircut.`
              : `This cut is drawn for a looser pattern. You'd have to stretch your ${prefs.texture === 'curly' ? 'curls' : 'coils'} to get the outline, and damp air undoes it.`,
    'The outline would suit you. The cut is made for a different hair type.']);
  }
  if (d <= 1 && prefs.density) {
    out.push([d, prefs.density === 'fine' ? 'It needs bulk to hold its outline, and on fine hair it goes see-through by the afternoon.'
      : prefs.density === 'thick' ? 'Thick hair puffs out at this length and loses the outline within a couple of weeks.' : 'It needs a different weight of hair to hold its outline.',
    'The shape of this cut isn\'t the issue. It\'s how much hair it needs.']);
  }
  if (h <= 1 && prefs.hairline && prefs.hairline !== 'full') {
    const open = art.fringe === 'none' && (art.flow === 'up' || art.flow === 'back');
    out.push([h, prefs.hairline === 'receding' ? (open ? 'It pulls the hair off the temples, so the corners become the first thing people see.' : 'It needs a full front edge to hold its line, and yours has moved back at the temples.')
      : prefs.hairline === 'thinning-crown' ? (length === 'buzz' ? 'The finish depends on even cover over the crown.' : art.special === 'braids' || art.special === 'locs' || art.special === 'twists' ? 'The parts run right over the crown, so the thinner area is on show, and the pull there doesn\'t help it.'
        : r.clean.effects.height >= 0.35 ? 'It relies on volume at the crown to hold its shape, and that\'s where you have the least.' : 'The hair lies flat and straight down from the crown, so the thinner area shows through.')
        : open ? 'It clears the whole forehead, and with a high hairline that is a lot of open space.' : 'With a high hairline this leaves the forehead looking taller than it is.',
    `The shape of this cut isn't the issue. It's where it leaves your ${prefs.hairline === 'thinning-crown' ? 'crown' : 'hairline'}.`]);
  }
  out.sort((a, b) => a[0] - b[0]);
  return out[0] ? { line: out[0][1], why: out[0][2] } : null;
}

/** Why a cut is on the avoid list. kind says whether the face, the hair or the routine is the problem. */
export function reasonAgainst(r, head, prefs, shapes) {
  const k = leadShape(r, head, -1);
  const measured = measureProblem(r, head);
  const hair = hairProblem(r, prefs);
  if (k && (k === head.primary || head.weights[k] >= 0.12) && r.units < 0.2) {
    const lead = k === head.primary ? '' : `You lean partly ${shapeWord(k, shapes)}. `;
    return { kind: 'shape', line: [lead + sentence(r.style.whyNot[k]), evidence(r, head)].filter(Boolean).join(' ') };
  }
  if (measured && r.units < 0.2) return { kind: 'shape', line: measured };
  if (hair) return { kind: 'hair', ...hair };
  return null;
}

export function goalFor(head, prefs, shapes) {
  const s = head.signal;
  const R = ratio(head.ratio);
  const shape = shapes?.[head.primary];
  const points = [];
  const about = head.hairlineSource === 'estimated' ? 'about ' : '';
  if (s.long >= 0.6) points.push([s.long, `Keep the lift on top low and leave some width at the sides. Your face is ${about}${R} times as long as it is wide.`]);
  else if (s.long <= -0.6) points.push([-s.long, `Put the volume on top${['triangle', 'diamond'].includes(head.primary) || head.narrowTop || head.wideCheeks ? '' : ' and keep the sides slim'}. Your face is ${about}${R} times as long as it is wide.`]);
  else if (head.known.faceLength && Math.abs(s.taper) < 0.8 && Math.abs(s.upper) < 0.55 && head.primary !== 'diamond') points.push([0.5, `Your length and width are in balance at ${about}${R} to 1, so choose the cut for your hair and your mornings.`]);
  if (s.upper >= 0.55) points.push([s.upper, 'Let a light, broken fringe fall on the forehead to break up the space above the brows.']);
  else if (s.upper <= -0.55 && !['heart', 'diamond', 'oblong'].includes(head.primary)) points.push([-s.upper, 'Keep the forehead mostly open. Your hairline sits close to your brows already.']);
  if (s.taper >= 0.8 && !['round', 'square', 'triangle'].includes(head.primary)) points.push([s.taper, `Leave weight low down, around the ears and nape. Your jaw is ${pct(head.measure.jawWidth)} of your cheekbone width.`]);
  else if (head.narrowTop) points.push([-s.taper, 'Keep hair at the temples, so the top half is as wide as the jaw.']);
  if (s.square >= 0.9) points.push([s.square * 0.8, 'Decide what you want from your jaw: straight edges up top play it up, texture and movement soften it.']);
  else if (s.square <= -0.9 && !SOFT.includes(head.primary)) points.push([-s.square * 0.8, 'Add a clean edge somewhere. Your jawline is softly curved, so the haircut can bring the lines.']);
  points.sort((a, b) => b[0] - a[0]);
  const goesShort = prefs.length.some((l) => l === 'buzz' || l === 'short');
  const hair = prefs.hairline === 'receding' ? (goesShort ? 'Keep contrast low at the temples. Short and blended beats long and combed over.' : 'Keep the front loose at the temples, never pulled back tight.')
    : prefs.hairline === 'thinning-crown' ? (prefs.length.every((l) => l === 'buzz' || l === 'short') ? 'Keep the crown short. Less contrast shows less scalp.'
      : goesShort ? 'Go short at the crown or keep it in long layers. The lengths in between separate and show scalp.' : 'Keep the crown in long layers and the part away from it.')
      : prefs.density === 'fine' ? 'Keep weight in the ends and skip the thinning scissors. Fine hair needs every strand.'
        : prefs.density === 'thick' && !['curly', 'coily'].includes(prefs.texture) ? 'Take weight out from the inside, so it lies down.'
          : prefs.texture === 'curly' || prefs.texture === 'coily' ? 'Cut for the curl you have when it is dry.' : null;
  return {
    headline: sentence(shape?.goal) || 'Pick a cut that works with your hair first, then your proportions.',
    points: [...points.slice(0, 3).map((p) => p[1]), ...(hair ? [hair] : [])].slice(0, 4),
  };
}

export function rulesFor(head, shapes) {
  const r = shapes?.[head.primary]?.rules;
  const lines = (v) => (Array.isArray(v) ? v.filter((x) => text(x)) : []);
  return { do: lines(r?.do), dont: lines(r?.dont) };
}

/** An "if you like that, have this" pointer for the avoid list. */
export function insteadOf(bad, picks) {
  const near = picks.map((p) => [distance(bad, p), p]).sort((a, b) => a[0] - b[0] || b[1].raw - a[1].raw)[0];
  return near && near[0] <= 0.3 ? near[1].style : null;
}
