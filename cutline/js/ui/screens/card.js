import { h } from '../dom.js';
import { button, topbar } from '../parts.js';
import { look, barberCard } from '../adapters.js';
import { guardList } from '../guards.js';

async function copy(text, source) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* blocked or missing: fall back to the old way */ }
  const area = h('textarea', { class: 'sr-only', readonly: true, 'aria-hidden': 'true' });
  area.value = text;
  source.append(area);
  area.select();
  let done = false;
  try { done = document.execCommand('copy'); } catch { /* not allowed either */ }
  area.remove();
  return done;
}

export function card(ctx, id) {
  const { scan, prefs } = ctx.state;
  const pick = ctx.findPick(id);
  const words = barberCard(pick, scan, prefs);
  const status = h('p', { class: 'copy-status', role: 'status' });
  const plain = h('textarea', { class: 'copy-plain', readonly: true, rows: 8, hidden: true, 'aria-label': 'Card as plain text' });
  plain.value = words.text;
  const copyButton = button('Copy as text', async () => {
    const ok = await copy(words.text, el);
    status.textContent = ok ? 'Copied. Paste it into a message to your barber.' : 'This page can’t copy for you. The text is below, ready to select.';
    if (ok) return;
    plain.hidden = false;
    plain.focus();
    plain.select();
  }, { kind: 'second' });
  const el = h('div', { class: 'screen card' },
    topbar({ actions: [button('Close card', () => ctx.back(`cut-${id}`, 'result'), { kind: 'text' })] }),
    h('main', { id: 'main', class: 'card-main' },
      h('div', { class: 'card-picture' }, look(scan, pick.style, { size: 480 })),
      h('div', { class: 'card-title' },
        h('h1', { class: 'title title-mid', tabindex: '-1' }, words.title),
        h('p', { class: 'small' }, 'Turn your screen up and hand this over.')),
      h('div', { class: 'card-guards' }, guardList(pick.style.guards)),
      h('dl', { class: 'card-lines' }, words.lines.map(({ label, text }) => h('div', { class: label === 'For my head' ? 'is-mine' : null }, h('dt', {}, label), h('dd', {}, text)))),
      h('div', { class: 'row-actions card-actions' }, copyButton, status, plain)));
  return { el, title: `Barber card: ${pick.style.name}` };
}
