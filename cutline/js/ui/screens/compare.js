import { h } from '../dom.js';
import { topbar, button, link } from '../parts.js';
import { look, describeMatch } from '../adapters.js';
import { minutesFor, LENGTH, everyWeeks } from '../words.js';
import { guardList } from '../guards.js';

export function compare(ctx) {
  const { scan, rec } = ctx.state;
  const ids = ctx.state.compare;
  const groups = [['Best for you', rec.best], ['Also work', rec.good], ['Skip', rec.avoid]];

  const sides = ids.map((_, i) => {
    const select = h('select', { 'aria-label': i ? 'Second cut' : 'First cut', on: { change: () => { ids[i] = select.value; paint(i); } } },
      groups.filter(([, picks]) => picks.length).map(([label, picks]) => h('optgroup', { label }, picks.map((p) => h('option', { value: p.style.id }, p.style.name)))));
    select.value = ids[i];
    return { select, art: h('div', { class: 'compare-art' }) };
  });
  const table = h('div', { class: 'compare-rows' });

  function paint(only) {
    const picks = ids.map((id) => ctx.findPick(id));
    sides.forEach((side, i) => { if (only === undefined || only === i) side.art.replaceChildren(look(scan, picks[i].style, { size: 560 })); });
    const row = (label, cell) => h('tr', {}, h('th', { scope: 'row' }, label), picks.map((p) => h('td', {}, cell(p))));
    table.replaceChildren(h('table', {},
      h('caption', { class: 'sr-only' }, 'The two cuts side by side'),
      h('thead', {}, h('tr', {}, h('th', {}, ''), picks.map((p) => h('th', { scope: 'col' }, p.style.name)))),
      h('tbody', {},
        row('Verdict', (p) => h('strong', {}, ctx.isSkip(p.style.id) ? 'Skip' : describeMatch(p.match))),
        row('On your face', (p) => (ctx.isSkip(p.style.id) ? p.whyNot ?? p.why : p.why)),
        row('Length', (p) => LENGTH[p.style.length]),
        row('Styling', (p) => minutesFor(p.style)),
        row('Haircuts', (p) => everyWeeks(p.style.visitWeeks)),
        row('Clippers', (p) => guardList(p.style.guards)),
        row('More', (p) => link('See this cut', `cut-${p.style.id}`, { kind: 'text', 'aria-label': `See this cut: ${p.style.name}` })))));
  }
  paint();

  const el = h('div', { class: 'screen compare' },
    topbar({ actions: [button('Back to your result', () => ctx.back('result'), { kind: 'text' })] }),
    h('main', { id: 'main' },
      h('h1', { class: 'title title-mid compare-title', tabindex: '-1' }, 'Two cuts, same face'),
      h('div', { class: 'compare-pair' }, sides.map((side) => h('div', { class: 'compare-side' }, side.art, side.select))),
      table));
  return { el, title: 'Compare' };
}
