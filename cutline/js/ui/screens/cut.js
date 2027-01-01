import { h } from '../dom.js';
import { link, topbar, listOf, button } from '../parts.js';
import { look, describeMatch } from '../adapters.js';
import { guardList } from '../guards.js';
import { minutesFor, everyWeeks } from '../words.js';

const FACTORS = [['shape', 'Your face shape'], ['hair', 'Your hair'], ['lifestyle', 'Your routine']];
const inWords = (v) => (v >= 0.8 ? 'Great fit' : v >= 0.6 ? 'Good fit' : v >= 0.4 ? 'Fair fit' : 'Poor fit');

export function cut(ctx, id) {
  const { scan } = ctx.state;
  const pick = ctx.findPick(id);
  const { style } = pick;
  const skip = ctx.isSkip(id);
  const instead = skip && pick.instead ? ctx.findPick(pick.instead.id)?.style : null;

  const factors = h('dl', { class: 'factors' }, FACTORS.map(([key, label]) => h('div', { vars: { '--share': pick.factors[key] } }, h('dt', {}, label), h('dd', {}, h('span', { class: 'bar' }), inWords(pick.factors[key])))));
  const barber = h('blockquote', { class: 'barber-says' }, style.barberSays);

  const words = skip ? [
    h('p', { class: 'verdict' }, h('strong', {}, 'Skip this one. '), pick.whyNot ?? pick.why),
    instead ? h('p', { class: 'verdict' }, pick.tweaks[0] ?? `If you like the idea, look at ${instead.name} instead.`) : null,
    factors,
    h('div', { class: 'row-actions' },
      instead ? link(`See ${instead.name}`, `cut-${instead.id}`, { kind: 'lead' }) : null,
      button(instead ? 'Compare the two' : 'Compare with your best', () => ctx.compareWith(style.id, instead?.id), { kind: instead ? 'second' : 'lead' })),
    barber,
    h('section', {}, h('h2', {}, 'If you want it anyway'),
      h('p', {}, 'It’s your hair. The card has the exact lengths, so at least it gets cut properly.'),
      h('p', {}, link('Show the barber card', `card-${style.id}`, { kind: 'text' }))),
  ] : [
    h('p', { class: 'verdict' }, h('strong', {}, `${describeMatch(pick.match)}. `), pick.why),
    pick.whyNot ? h('p', { class: 'verdict' }, h('strong', {}, 'Watch out. '), pick.whyNot) : null,
    factors,
    h('div', { class: 'row-actions' },
      link('Show the barber card', `card-${style.id}`, { kind: 'lead' }),
      button('Compare it', () => ctx.compareWith(style.id), { kind: 'second', 'aria-label': 'Compare it with another cut' })),
    barber,
    h('section', {}, h('h2', {}, 'What to ask for'),
      h('p', { class: 'say-this' }, style.ask.summary),
      pick.tweaks.length ? listOf(pick.tweaks) : null,
      style.ask.avoid ? h('p', { class: 'dont-let' }, style.ask.avoid) : null,
      guardList(style.guards),
      style.guards.length ? h('p', { class: 'small' }, 'Guard numbers vary a little between clipper brands. The millimetres don’t.') : null),
    h('section', {}, h('h2', {}, 'Styling it'),
      h('p', {}, style.styling.product ? `${minutesFor(style)}. Use ${style.styling.product.charAt(0).toLowerCase()}${style.styling.product.slice(1)}.` : `${minutesFor(style)}.`),
      h('ol', { class: 'steps' }, style.styling.steps.map((step) => h('li', {}, step)))),
    h('section', {}, h('h2', {}, 'Growing out'), h('p', {}, `${everyWeeks(style.visitWeeks)} to keep it sharp. ${style.growOut}`)),
  ];

  const el = h('div', { class: `screen cut${skip ? ' is-skip' : ''}` },
    topbar({ actions: [button('Back to your result', () => ctx.back('result'), { kind: 'text' })] }),
    h('main', { id: 'main', class: 'cut-main' },
      h('div', { class: 'cut-picture' }, h('div', { class: 'cut-stick' }, look(scan, style, { size: 800, crop: 'bust' }))),
      h('div', { class: 'cut-words' },
        h('div', {}, h('h1', { class: 'title title-mid', tabindex: '-1' }, style.name),
          style.aka?.length ? h('p', { class: 'aka' }, `Also called ${style.aka.join(', ')}`) : null),
        words)));
  return { el, title: style.name };
}
