import { h, say, fitLine, formatDate, reducedMotion, sentenceList } from '../dom.js';
import { button, link, topbar, listOf } from '../parts.js';
import { look, outline, describeMatch } from '../adapters.js';
import { article, confidence, DENSITY, LENGTH, TEXTURE, UPKEEP } from '../words.js';
import { answered } from '../store.js';
import { OPTIONAL, firstMissing } from './questions.js';

const FIRST_GOOD = 4;
/** The first sentence, or the first two when one alone is too short to explain anything. The cut's own page has the rest. */
const gist = (text = '') => {
  const parts = text.match(/[^.!?]+[.!?]+(?=\s|$)/g) ?? [text];
  return (parts[0].length < 60 ? parts.slice(0, 2) : parts.slice(0, 1)).join('').trim();
};
const hairWords = ({ texture, density }) => (density === 'medium' ? `${TEXTURE[texture].toLowerCase()} hair of medium thickness` : `${DENSITY[density].toLowerCase()}, ${TEXTURE[texture].toLowerCase()} hair`);
const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);

function evidence(scan) {
  const out = [];
  out.push(scan.source === 'camera' ? `Averaged over ${scan.frames} camera frames.` : scan.frames > 1 ? `Averaged over ${scan.frames} photos.` : 'Measured from one photo, so there is nothing to average against.');
  if (scan.spread && scan.frames > 1) out.push(`The length reading moved by about ${(100 * scan.spread.faceLength / scan.measures.faceLength).toFixed(1)}% between them.`);
  if (scan.hairline.source === 'estimated') out.push('Your hairline was estimated, which makes the length less certain.');
  if (scan.hairline.source === 'adjusted') out.push('You set the hairline yourself.');
  return out;
}

// "You lean partly heart-shaped." opens every warning that comes from the second shape. Said once, above the list, is enough.
const LEAN = /^You lean partly (.+?)[.,]\s+/;

/** The two nearest shapes stay in view, because most people are a blend. The rest of the working folds away. */
function reading(scan, shapes) {
  const { scores, reasons } = scan.classification;
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const bars = (rows) => h('dl', { class: 'bars' }, rows.map(([id, score]) => h('div', { vars: { '--share': score } },
    h('dt', {}, shapes[id].name), h('dd', {}, h('span', { class: 'bar' }), h('span', { class: 'sr-only' }, `${Math.round(score * 100)} out of 100`)))));
  return [
    bars(ranked.slice(0, 2)),
    h('details', { class: 'working' }, h('summary', {}, 'How we read your face'),
      listOf(reasons, 'reasons'), h('h2', {}, 'The other shapes'), bars(ranked.slice(2)), listOf(evidence(scan), 'evidence')),
  ];
}

const busts = (scan, pick, options) => h('a', { class: 'art-link', href: `#cut-${pick.style.id}`, tabindex: '-1', 'aria-hidden': 'true' }, look(scan, pick.style, { crop: 'bust', ...options }));
const nameLink = (pick) => h('h3', {}, h('a', { href: `#cut-${pick.style.id}` }, pick.style.name));

function bestCut(pick, scan, i) {
  return h('article', { class: `best-cut best-${i + 1}` },
    busts(scan, pick, { size: 640 }),
    h('div', { class: 'best-words' },
      nameLink(pick),
      h('p', { class: 'match' }, describeMatch(pick.match)),
      h('p', { class: 'why' }, i ? gist(pick.why) : pick.why),
      pick.tweaks.length ? h('p', { class: 'tweak' }, h('strong', {}, 'For your face: '), lower(gist(pick.tweaks[0]))) : null,
      h('div', { class: 'row-actions' },
        link('See this cut', `cut-${pick.style.id}`, { kind: 'lead', 'aria-label': `See this cut: ${pick.style.name}` }),
        link('Barber card', `card-${pick.style.id}`, { kind: 'text', 'aria-label': `Barber card: ${pick.style.name}` }))));
}

const MENUS = [['barbershop', 'Barbershop'], ['salon', 'Salon'], ['either', 'Both']];

/** The one answer worth changing while looking at the cuts. Everything else is under "Change my answers". */
function menuSwitch(ctx) {
  const { prefs } = ctx.state;
  return h('fieldset', { class: 'menu-switch' }, h('legend', { class: 'sr-only' }, 'Show cuts from'),
    h('div', {}, MENUS.map(([value, label]) => h('label', {},
      h('input', {
        type: 'radio', name: 'menu', value, checked: prefs.menu === value,
        on: { change: () => { prefs.menu = value; ctx.store.savePrefs(prefs); ctx.redraw('.menu-switch'); say(`Showing ${value === 'either' ? 'barbershop and salon' : value} cuts`); } },
      }), h('span', {}, label)))));
}

function goodPart(good, scan) {
  if (!good.length) return null;
  const item = (pick, i) => h('li', { hidden: i >= FIRST_GOOD }, h('a', { href: `#cut-${pick.style.id}` },
    look(scan, pick.style, { size: 320, crop: 'bust' }), h('span', { class: 'good-name' }, pick.style.name)));
  const items = good.map(item);
  const rest = items.slice(FIRST_GOOD);
  const more = rest.length ? button(`Show ${rest.length} more`, () => {
    for (const el of rest) el.hidden = false;
    more.remove();
    rest[0].querySelector('a').focus({ preventScroll: true });
  }, { kind: 'second' }) : null;
  return h('section', { class: 'field good', id: 'more', tabindex: '-1' },
    h('div', { class: 'wrap' }, h('h2', {}, 'More that work'), h('ul', { class: 'good-grid' }, items), more));
}

function beardPart(beard, scan, style) {
  if (!beard) return null;
  const { pick, avoid } = beard;
  const on = (id) => look(scan, style, { size: 480, beard: id, crop: 'bust' });
  return h('section', { class: 'field beard', id: 'beard', tabindex: '-1' },
    h('div', { class: 'wrap' },
      h('h2', {}, 'Your facial hair'),
      h('div', { class: 'beard-grid' },
        h('div', { class: 'beard-side' }, on(pick.id), h('div', {}, h('h3', {}, `${pick.name} suits this shape`), h('p', {}, pick.why), h('p', {}, pick.how),
          pick.tweaks.map((t) => h('p', {}, t)), pick.note ? h('p', { class: 'small' }, pick.note) : null)),
        avoid ? h('div', { class: 'beard-side is-skip' }, on(avoid.id), h('div', {}, h('h3', {}, `${avoid.name} does less for you`), h('p', {}, avoid.whyNot))) : null)));
}

const OPEN = { visits: 'how often you get a haircut', setting: 'rules at school or work', glasses: 'glasses', facialHair: 'facial hair' };

function jumpNav(items) {
  const buttons = items.map(([id, label]) => h('button', { type: 'button', data: { to: id }, on: { click: () => {
    const target = document.getElementById(id);
    target.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' });
    target.focus({ preventScroll: true });
  } } }, label));
  const nav = h('nav', { class: 'jump', 'aria-label': 'On this page' }, h('div', { class: 'wrap' }, buttons));
  const mark = () => {
    const line = innerHeight * 0.35;
    const here = items.findLast(([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line)?.[0];
    for (const b of buttons) {
      if (b.dataset.to === here) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    }
  };
  addEventListener('scroll', mark, { passive: true });
  requestAnimationFrame(mark);
  return { nav, stop: () => removeEventListener('scroll', mark) };
}

export function result(ctx) {
  const { scan, rec, prefs } = ctx.state;
  const { shapes } = ctx.data;
  const c = scan.classification;
  const shape = shapes[c.primary];

  const drawing = ctx.state.fresh && !reducedMotion();
  const name = h('span', { class: 'shape-name' }, shape.name);
  const lean = c.secondary
    ? c.confidence === 'low' ? `or maybe ${c.secondary}` : `Mostly ${c.primary}, with some ${c.secondary} in it`
    : c.confidence === 'high' ? `Clearly ${c.primary}` : `Most likely ${c.primary}`;

  const poster = h('section', { class: 'field poster', id: 'shape', tabindex: '-1' },
    h('div', { class: 'wrap poster-grid' },
      h('div', { class: `poster-name${/[gjpqy]/.test(shape.name) ? ' has-tail' : ''}` }, h('h1', { tabindex: '-1' }, h('span', { class: 'sr-only' }, 'Your face shape: '), name)),
      h('div', { class: 'poster-words' },
        h('p', { class: `lean${c.secondary && c.confidence === 'low' ? ' is-or' : ''}` }, lean),
        rec ? null : h('div', { class: 'poster-next' },
          link('Find my cuts', `q-${firstMissing(prefs)}`, { kind: 'lead' }),
          h('p', {}, 'Six quick questions about your hair.')),
        h('p', { class: `confidence is-${c.confidence}` }, confidence(c.confidence, c.primary, c.secondary)),
        scan.quality.issues.length ? listOf(scan.quality.issues.map((issue) => issue.message), 'issues') : null,
        reading(scan, shapes)),
      h('div', { class: `poster-outline${drawing ? ' is-drawing' : ''}` }, outline(scan, {}, drawing))));

  const unfit = fitLine(name, { max: () => Math.min(innerHeight * 0.42, 340) });
  ctx.state.fresh = false;
  const bar = topbar({ actions: [link('Past scans', 'history', { kind: 'text' })] });
  const title = `Your result: ${shape.name}`;
  if (!rec) return { el: h('div', { class: 'screen result is-shape-only' }, bar, h('main', { id: 'main' }, poster)), title, leave: unfit };

  // Anything that explains why the three cuts aren't what was asked for goes above them. The rest can follow.
  const upfront = rec.cautions.filter((t) => /^Not enough /.test(t));
  const assumed = prefs.unsure.map((key) => (key === 'density'
    ? `You weren’t sure how thick your hair is, so this assumes ${DENSITY[prefs.density].toLowerCase()}.`
    : 'You weren’t sure about your hairline, so this assumes it’s full and even.'));
  const cautions = [...rec.cautions.filter((t) => !upfront.includes(t)).map((t) => t.replace(/ \(\d+\)(?=\.)/, '')), ...assumed];      // words, never a bare score
  if (!ctx.store.persistent) cautions.push('This browser won’t let Cutline save anything, so this result goes when you close the page.');
  const leans = rec.avoid.map((pick) => LEAN.exec(pick.whyNot ?? '')?.[1]);
  const partly = leans.find(Boolean);
  const everyLean = leans.every(Boolean);
  const open = OPTIONAL.filter((key) => !answered(prefs, key));
  const toOptional = () => { ctx.state.landOn = '#optional'; ctx.go('answers'); };

  const { nav, stop } = jumpNav([['shape', 'Shape'], ['best', 'Best cuts'], ['skip', 'Skip'], ...(rec.good.length ? [['more', 'More']] : []), ...(rec.beard ? [['beard', 'Beard']] : [])]);

  const el = h('div', { class: 'screen result' }, bar,
    h('main', { id: 'main' }, poster, nav,
      h('section', { class: 'field best', id: 'best', tabindex: '-1' },
        h('div', { class: 'wrap' },
          h('div', { class: 'best-head' },
            h('h2', {}, 'Your three best cuts'),
            h('div', { class: 'plan' },
              h('p', { class: 'lede' }, `The aim: ${lower(rec.goal.headline)}`),
              upfront.map((t) => h('p', { class: 'caution' }, t)),
              h('p', {}, `Chosen for ${hairWords(prefs)}, worn ${sentenceList(prefs.length.map((l) => LENGTH[l].toLowerCase()), 'or')}, with ${UPKEEP[prefs.upkeep].toLowerCase()}.`),
              h('p', {}, link('Change my answers', 'answers', { kind: 'text' })))),
          menuSwitch(ctx),
          h('div', { class: 'best-grid' }, rec.best.map((pick, i) => bestCut(pick, scan, i))),
          link('Compare two cuts', 'compare', { kind: 'second' })),
        h('div', { class: 'wrap know-grid' },
          h('div', {}, h('h3', {}, 'Worth knowing'), listOf([...rec.goal.points, ...cautions]),
            open.length ? h('p', { class: 'open-answers' }, `We haven’t asked about ${sentenceList(open.map((k) => OPEN[k]))} yet, so none of that counted. `,
              button(open.length === 1 ? 'Add that answer' : 'Add those answers', toOptional, { kind: 'text' })) : null),
          h('details', { class: 'rules', open: matchMedia('(min-width: 860px)').matches }, h('summary', {}, `Always and never for ${article(shape.name)} face`),
            h('h3', {}, 'Always'), listOf(rec.rules.do), h('h3', {}, 'Never'), listOf(rec.rules.dont, 'plain-list is-never')))),

      h('section', { class: 'field skip', id: 'skip', tabindex: '-1' },
        h('div', { class: 'wrap' },
          h('h2', {}, 'Skip these'),
          partly ? h('p', { class: 'lede' }, `You lean partly ${partly}, and ${everyLean ? 'these pull' : 'some of these pull'} against that.`) : null,
          h('ul', { class: 'skip-grid', vars: { '--n': Math.min(5, Math.max(3, rec.avoid.length)) } }, rec.avoid.map((pick) => h('li', { class: 'skip-cut' },
            h('div', { class: 'skip-art' }, busts(scan, pick, { size: 420 }), h('span', { class: 'no-entry', 'aria-hidden': 'true' })),
            h('div', {}, nameLink(pick), h('p', {}, gist((pick.whyNot ?? pick.why).replace(LEAN, ''))))))))),

      goodPart(rec.good, scan),
      beardPart(rec.beard, scan, rec.best[0].style),

      h('section', { class: 'field after' },
        h('div', { class: 'wrap after-grid' },
          h('p', {}, `Scanned ${formatDate(scan.takenAt)}. A second scan is the best check on the first: if both say the same, trust it more.`),
          h('div', { class: 'row-actions' },
            button('Scan again', () => ctx.go('start'), { kind: 'lead' }),
            link('Change my answers', 'answers', { kind: 'second' }))))));

  const land = ctx.state.landOn;
  ctx.state.landOn = null;
  return { el, title, land, leave: () => { unfit(); stop(); } };
}
