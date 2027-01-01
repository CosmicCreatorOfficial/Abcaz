// Six questions, one to a screen: a tap answers and moves on. The same questions, plus four optional ones,
// sit together on "Your answers" for changing later. "Not sure" is an answer, and the result says what it assumed.
import { h, s, plural, reducedMotion } from '../dom.js';
import { button, topbar, nextId, faceMark, pole } from '../parts.js';
import { look } from '../adapters.js';
import { NEEDED, answered } from '../store.js';

const STRANDS = {
  straight: 'M8 4v40M18 4v40M28 4v40M38 4v40',
  wavy: 'M8 4c8 8-6 12 0 20s-6 12 0 20M18 4c8 8-6 12 0 20s-6 12 0 20M28 4c8 8-6 12 0 20s-6 12 0 20M38 4c8 8-6 12 0 20s-6 12 0 20',
  curly: 'M9 4c13 0 13 16 3 16c-6 0-6-7-3-6c13 0 13 16 3 16c-6 0-6-7-3-6c13 0 13 16 3 16c-6 0-6-7-3-6c8 0 8 8 4 10M29 4c13 0 13 16 3 16c-6 0-6-7-3-6c13 0 13 16 3 16c-6 0-6-7-3-6c13 0 13 16 3 16c-6 0-6-7-3-6c8 0 8 8 4 10',
  coily: 'M10 5l5 3-6 3 7 3-7 3 7 3-7 3 7 3-7 3 7 3-7 3 7 3-6 3 5 2M22 5l5 3-6 3 7 3-7 3 7 3-7 3 7 3-7 3 7 3-7 3 7 3-6 3 5 2M34 5l5 3-6 3 7 3-7 3 7 3-7 3 7 3-7 3 7 3-7 3 7 3-6 3 5 2',
  fine: 'M10 4v40M24 4v40M38 4v40',
  medium: 'M6 4v40M13 4v40M20 4v40M27 4v40M34 4v40M41 4v40',
  thick: 'M4 4v40M8 4v40M12 4v40M16 4v40M20 4v40M24 4v40M28 4v40M32 4v40M36 4v40M40 4v40M44 4v40',
  full: 'M6 42V22C6 10 14 5 24 5s18 5 18 17v20M6 20c10-3 26-3 36 0',
  receding: 'M6 42V22C6 10 14 5 24 5s18 5 18 17v20M6 25c5-1 6-12 10-12s5 4 8 4 4-4 8-4 5 11 10 12',
  'thinning-crown': 'M6 42V22C6 10 14 5 24 5s18 5 18 17v20M6 21c10-3 26-3 36 0M19 9h1M24 8h1M29 9h1M21 13h1M27 13h1',
  'high-forehead': 'M6 42V22C6 10 14 5 24 5s18 5 18 17v20M7 13c9-3 25-3 34 0',
};
const strand = (name) => s('svg', { viewBox: '0 0 48 48', class: `strand strand-${name}`, 'aria-hidden': 'true' }, s('path', { d: STRANDS[name] }));

// One representative cut for each length, drawn on the person's own outline.
const LENGTH_ART = { buzz: 'even-buzz-cut', short: 'crew-cut', medium: 'chin-length-blunt-bob', long: 'long-layers' };

const QUESTIONS = {
  menu: { ask: 'Where do you usually get your hair cut?', options: [['barbershop', 'Barbershop'], ['salon', 'Salon'], ['either', 'Either, show me both']] },
  length: { ask: 'Which lengths would you wear?', help: 'Pick as many as you like.', many: true, art: 'look',
    options: [['buzz', 'Buzzed'], ['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']] },
  texture: { ask: 'How does your hair dry on its own?', art: strand,
    options: [['straight', 'Straight'], ['wavy', 'Wavy'], ['curly', 'Curly'], ['coily', 'Coily']] },
  density: { ask: 'How thick is your hair?', art: strand, unsure: 'medium',
    options: [['fine', 'Fine', 'Scalp shows easily'], ['medium', 'Medium', 'Scalp shows when it’s wet'], ['thick', 'Thick', 'Scalp hardly shows']] },
  hairline: { ask: 'What does your hairline look like?', art: strand, unsure: 'full',
    options: [['full', 'Full and even'], ['receding', 'Further back at the temples'], ['thinning-crown', 'Thinner on top'], ['high-forehead', 'Always been high']] },
  upkeep: { ask: 'How long will you spend on it each morning?', options: [['low', '3 minutes or less'], ['medium', '5 to 8 minutes'], ['high', '9 minutes or more']] },
  visits: { ask: 'How long can you go between haircuts?', options: [[2, '2 weeks'], [4, '4 weeks'], [8, '8 weeks'], [12, '12 weeks']] },
  setting: { ask: 'Does school or work limit your hair?', options: [['any', 'No limits'], ['conservative', 'Keep it conservative'], ['expressive', 'I want it to stand out']] },
  glasses: { ask: 'Do you wear glasses most days?', options: [[false, 'No'], [true, 'Yes']] },
  facialHair: { ask: 'Want advice on facial hair?', options: [
    ['not-asked', 'No thanks'], ['none', 'Yes, I’m clean-shaven'], ['stubble', 'Yes, I have stubble'], ['short-beard', 'Yes, I have a short beard'],
    ['full-beard', 'Yes, I have a full beard'], ['cannot-grow', 'Yes, mine grows in patchy']] },
};

export const STEPS = NEEDED;
export const OPTIONAL = ['visits', 'setting', 'glasses', 'facialHair'];
export const firstMissing = (prefs) => STEPS.find((key) => !answered(prefs, key)) ?? STEPS[0];

const optionsOf = (q) => (q.unsure ? [...q.options, ['unsure', 'Not sure']] : q.options);

function isPicked(prefs, key, value) {
  if (QUESTIONS[key].many) return prefs[key].includes(value);
  const unsure = prefs.unsure.includes(key);
  return value === 'unsure' ? unsure : !unsure && prefs[key] === value;
}

function save(ctx, key, value, on = true) {
  const { prefs } = ctx.state;
  const q = QUESTIONS[key];
  if (q.many) prefs[key] = q.options.map((o) => o[0]).filter((v) => (v === value ? on : prefs[key].includes(v)));
  else {
    prefs.unsure = prefs.unsure.filter((k) => k !== key);
    if (value === 'unsure') prefs.unsure.push(key);
    prefs[key] = value === 'unsure' ? q.unsure : value;
  }
  ctx.store.savePrefs(prefs);
  ctx.state.prefs = ctx.store.prefs;
}

/** Picture and words of one option, shared by both layouts. */
function face(ctx, q, [value, label, note]) {
  let art = null;
  if (q.art === 'look') {
    const style = ctx.data.styles.find((st) => st.id === LENGTH_ART[value]) ?? ctx.data.styles.find((st) => st.length === value);
    if (style) art = look(ctx.state.scan, style, { size: 200, title: '', crop: 'head' });
    art?.setAttribute('aria-hidden', 'true');
  } else if (q.art && value !== 'unsure') art = q.art(value);
  return [art, h('span', { class: 'choice-text' }, h('span', { class: 'choice-name' }, label), note ? h('span', { class: 'choice-note' }, note) : null)];
}

const tick = (ctx, key, option, name, onChange) => {
  const q = QUESTIONS[key];
  const input = h('input', {
    type: q.many ? 'checkbox' : 'radio', name, value: String(option[0]), checked: isPicked(ctx.state.prefs, key, option[0]),
    on: { change: () => { save(ctx, key, option[0], input.checked); onChange?.(); } },
  });
  return h('label', { class: 'choice' }, input, face(ctx, q, option));
};

/** One question, full screen. */
export const question = (key) => (ctx) => {
  const q = QUESTIONS[key];
  const at = STEPS.indexOf(key);
  let timer = 0;
  const onward = () => {
    const next = STEPS[at + 1] ?? STEPS.find((k) => !answered(ctx.state.prefs, k));
    if (next) { ctx.go(`q-${next}`); return; }
    ctx.state.landOn = '#best';
    ctx.go('result');
  };
  const progress = pole(`Question ${at + 1} of ${STEPS.length}`);
  progress.set((at + 1) / STEPS.length);
  const headId = nextId('ask');
  const error = h('p', { class: 'missing', role: 'alert' });

  let body;
  if (q.many) {
    const next = () => {
      if (ctx.state.prefs[key].length) { onward(); return; }
      error.textContent = 'Pick at least one.';
      body.querySelector('input').focus();
    };
    body = h('form', { class: 'step-body', novalidate: true, on: { submit: (event) => { event.preventDefault(); next(); } } }, error,
      h('div', { class: 'choices', role: 'group', 'aria-labelledby': headId }, q.options.map((o) => tick(ctx, key, o, key, () => { error.textContent = ''; }))),
      h('div', { class: 'step-next' }, h('button', { type: 'submit', class: 'btn btn-lead' }, 'Next')));
  } else {
    // Buttons, not radios: a tap both answers and moves on, and arrow keys can't do it by accident.
    const choices = optionsOf(q).map((option) => {
      const choice = h('button', {
        type: 'button', class: 'choice', 'aria-pressed': String(isPicked(ctx.state.prefs, key, option[0])),
        on: { click: () => {
          if (timer) return;
          save(ctx, key, option[0]);
          for (const other of choices) other.setAttribute('aria-pressed', String(other === choice));
          timer = setTimeout(onward, reducedMotion() ? 0 : 170);      // long enough to see what was picked
        } },
      }, face(ctx, q, option));
      return choice;
    });
    body = h('div', { class: 'step-body' }, h('div', { class: 'choices', role: 'group', 'aria-labelledby': headId }, choices));
  }

  const el = h('div', { class: 'screen step' },
    topbar({ actions: [button('Back', () => ctx.back(at ? `q-${STEPS[at - 1]}` : 'result'), { kind: 'text' })] }),
    h('main', { id: 'main', class: `step-main q-${key}` },
      h('div', { class: 'step-head' }, progress.el,
        h('h1', { class: 'title', tabindex: '-1', id: headId }, q.ask),
        q.help ? h('p', { class: 'lede' }, q.help) : null),
      body));
  return { el, title: q.ask, leave: () => clearTimeout(timer) };
};

/** Every question on one page, filled in, for changing later. */
export function answers(ctx) {
  const block = (key) => {
    const q = QUESTIONS[key];
    const name = nextId(key);
    const error = h('p', { class: 'missing', id: nextId('missing') });
    return h('fieldset', { class: `question q-${key}`, 'aria-describedby': error.id },
      h('legend', {}, q.ask, q.help ? h('span', { class: 'help' }, q.help) : null), error,
      h('div', { class: 'choices' }, optionsOf(q).map((o) => tick(ctx, key, o, name, () => { error.textContent = ''; }))));
  };
  const open = OPTIONAL.filter((key) => !answered(ctx.state.prefs, key)).length;
  const form = h('form', { class: 'questions-form', novalidate: true, on: { submit: (event) => {
    event.preventDefault();
    if (!ctx.state.prefs.length.length) {
      const set = form.querySelector('.q-length');
      set.querySelector('.missing').textContent = 'Pick at least one.';
      set.querySelector('input').focus({ preventScroll: true });
      set.scrollIntoView({ block: 'center' });
      return;
    }
    ctx.state.landOn = '#best';
    ctx.go('result');
  } } },
    STEPS.map(block),
    h('div', { class: 'optional-head', id: 'optional', tabindex: '-1' },
      h('h2', {}, 'Optional'),
      h('p', {}, open ? `${plural(open, 'question')} still open. Anything you leave blank doesn’t count for or against a cut.` : 'These fine-tune the list.')),
    OPTIONAL.map(block),
    h('div', { class: 'step-next' }, h('button', { type: 'submit', class: 'btn btn-lead' }, 'Show my cuts')));

  const el = h('div', { class: 'screen questions' },
    topbar({ actions: [button('Back to your result', () => ctx.back('result'), { kind: 'text' })] }),
    h('main', { id: 'main', class: 'questions-main' },
      h('div', { class: 'questions-head' }, h('h1', { class: 'title title-mid', tabindex: '-1' }, 'Your answers'), faceMark(ctx.state.scan)),
      form));
  const land = ctx.state.landOn;
  ctx.state.landOn = null;
  return { el, title: 'Your answers', land };
}
