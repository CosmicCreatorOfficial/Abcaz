import { h, s, formatDate, plural } from '../dom.js';
import { button, link, topbar, faceMark, SMOOTH } from '../parts.js';
import { CONFIDENCE_SHORT } from '../words.js';

const two = (v) => v.toFixed(2);

/** Every outline laid over the others: the closer the lines, the steadier the scans. */
function overlay(scans) {
  const all = scans.flatMap((e) => e.scan.outline);
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return s('svg', { viewBox: `${x0 - 0.05} ${y0 - 0.05} ${x1 - x0 + 0.1} ${y1 - y0 + 0.1}`, class: 'overlay', role: 'img', 'aria-label': 'Outlines of your scans laid over each other' },
    scans.slice().reverse().map((e) => s('path', { d: SMOOTH(e.scan.outline) })));
}

function agreement(scans) {
  const lengths = scans.map((e) => e.scan.measures.faceLength);
  const jaws = scans.map((e) => e.scan.measures.jawWidth);
  const gap = (v) => ((Math.max(...v) - Math.min(...v)) / (v.reduce((a, b) => a + b) / v.length)) * 100;
  const tally = new Map();
  for (const e of scans) tally.set(e.scan.classification.primary, (tally.get(e.scan.classification.primary) ?? 0) + 1);
  const ranked = [...tally].sort((a, b) => b[1] - a[1]);
  const [top, count] = ranked[0];
  const [l, j] = [gap(lengths), gap(jaws)];
  const steady = l < 5 && j < 5;
  return {
    head: count === scans.length ? `${count === 2 ? 'Both' : `All ${count}`} scans say ${top}`
      : count > scans.length / 2 ? `${count} of ${scans.length} scans say ${top}`
        : steady ? `You sit between ${ranked[0][0]} and ${ranked[1][0]}` : 'Your scans don’t agree yet',
    body: `Face length varied by ${l.toFixed(0)}% and jaw width by ${j.toFixed(0)}%. ${steady
      ? count > scans.length / 2 ? 'That’s steady, so you can trust the shape more than any one scan.'
        : 'The measurements are steady. It’s the line between the two shapes that’s thin, so cuts that suit either will suit you.'
      : 'That’s a fair bit. Hairline, camera distance and a raised chin move it most, so scan again in even light at eye level.'}`,
  };
}

export function history(ctx) {
  const undo = h('div', { class: 'undo', role: 'status' });
  const list = h('ul', { class: 'past' });
  const summary = h('section', { class: 'field agreement' });
  const foot = h('div', { class: 'row-actions' });
  const main = h('main', { id: 'main' });
  const head = h('h1', { class: 'title title-mid', tabindex: '-1' }, 'Past scans');

  function offerUndo(message, entries, prefs) {
    undo.replaceChildren(h('span', {}, message), button('Undo', () => {
      ctx.store.restore(entries);
      if (prefs) ctx.store.savePrefs(prefs);
      ctx.syncFromStore();
      undo.replaceChildren();
      paint();
      head.focus();
    }, { kind: 'text' }));
  }

  function remove(entry) {
    ctx.store.removeScan(entry.id);
    ctx.syncFromStore();
    paint();
    offerUndo(`Deleted the scan from ${formatDate(entry.scan.takenAt)}.`, [entry]);
    undo.querySelector('button').focus();
  }

  function removeAll() {
    const entries = ctx.store.scans;
    const prefs = ctx.store.prefs;
    ctx.store.clear();
    ctx.syncFromStore();
    paint();
    offerUndo('Deleted every scan and your answers.', entries, prefs);
    undo.querySelector('button').focus();
  }

  function paint() {
    const { scans } = ctx.store;
    list.replaceChildren(...scans.map((entry) => {
      const { scan } = entry;
      const { primary, secondary, confidence } = scan.classification;
      const when = formatDate(scan.takenAt);
      return h('li', {},
        faceMark(scan),
        h('div', { class: 'past-words' },
          h('h2', {}, `${ctx.data.shapes[primary].name}${secondary ? `, some ${secondary}` : ''}`),
          h('p', {}, `${when}, from ${scan.source === 'camera' ? 'the camera' : plural(scan.frames, 'photo')}`),
          h('p', {}, CONFIDENCE_SHORT[confidence]),
          h('dl', { class: 'measures' },
            [['Length', scan.measures.faceLength], ['Forehead', scan.measures.foreheadWidth], ['Jaw', scan.measures.jawWidth]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, two(v))))),
          h('div', { class: 'row-actions' },
            button('Open', () => ctx.openScan(entry), { kind: 'second', 'aria-label': `Open the scan from ${when}` }),
            button('Delete', () => remove(entry), { kind: 'text', 'aria-label': `Delete the scan from ${when}` }))));
    }));
    if (scans.length > 1) {
      const { head: title, body } = agreement(scans);
      summary.replaceChildren(h('div', { class: 'wrap agreement-grid' }, overlay(scans), h('div', {}, h('h2', {}, title), h('p', {}, body))));
      summary.hidden = false;
    } else summary.hidden = true;
    foot.replaceChildren(...(scans.length
      ? [link('New scan', 'start', { kind: 'lead' }), button('Delete everything', removeAll, { kind: 'text' })]
      : [h('p', { class: 'lede' }, 'No scans saved here yet. Scan twice and you can see whether the results agree.'), link('Start a scan', 'start', { kind: 'lead' })]));
  }
  paint();

  main.append(
    h('div', { class: 'wrap history-head' }, head, h('p', {}, 'Widths and lengths are measured against your cheekbones, which count as 1. Only these numbers and the outline are kept on this device. No pictures.'), undo),
    summary, h('div', { class: 'wrap' }, list, foot));
  return { sync: paint, el: h('div', { class: 'screen history' }, topbar({ actions: ctx.state.rec ? [link('Your result', 'result', { kind: 'text' })] : [] }), main), title: 'Past scans' };
}
