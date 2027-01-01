// The one place the screens touch the scan, barber and drawing modules.
import { h, svgNode } from './dom.js';
import { renderLook, renderOutline } from '../draw/hair.js';
import { recommend, describeMatch, barberCard } from '../barber/engine.js';

export { describeMatch, barberCard };

const DATA = new URL('../../data/', import.meta.url);

async function json(name) {
  const res = await fetch(new URL(name, DATA));
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  return res.json();
}

export async function loadBarber() {
  const [styles, shapes, beards] = await Promise.all(['styles.json', 'shapes.json', 'beards.json'].map(json));
  return { styles: styles.styles, shapes, beards: beards.beards };
}

export const consult = (scan, prefs, data) => recommend(scan, prefs, data);

// Scanner: several megabytes, so it is fetched only when a scan begins, and kept for the visit.
let module = null;
let scanner = null;
let loading = null;
let attempts = 0;
const listeners = new Set();
const mourners = new Set();
let last = { fraction: 0, label: '' };

export function loadScanner(onProgress) {
  if (onProgress) {
    listeners.add(onProgress);
    onProgress(last.fraction, last.label);
  }
  if (scanner) {
    listeners.delete(onProgress);
    return Promise.resolve(scanner);
  }
  loading ??= (async () => {
    try {
      // After a failed import the browser remembers the failure, so a retry needs a new address.
      module ??= await import(`../scan/index.js${attempts ? `?retry=${attempts}` : ''}`);
      scanner = await module.createScanner({
        onProgress: (fraction, label) => {
          last = { fraction, label: label ?? '' };
          for (const fn of listeners) fn(fraction, label ?? '');
        },
      });
      scanner.onFailure = dropScanner;
      return scanner;
    } catch (error) {
      attempts += 1;
      last = { fraction: 0, label: '' };
      throw error;
    } finally {
      loading = null;
      listeners.clear();
    }
  })();
  return loading;
}

/** The graphics engine under the scanner can be taken away at any time. Then it is thrown out, so the next load starts afresh. */
export function dropScanner(error) {
  const lost = scanner;
  if (!lost) return;
  scanner = null;
  last = { fraction: 0, label: '' };
  for (const fn of [...mourners]) fn(error);
  try { lost.dispose(); } catch { /* it was already broken */ }
}
/** Calls back if the scanner breaks down. Returns a function that stops listening. */
export function onScannerLost(fn) {
  mourners.add(fn);
  return () => mourners.delete(fn);
}

export const finalise = (draft, options) => module.finalise(draft, options);
/** How far the hairline can be moved on this draft: [highest, lowest]. */
export const hairlineRange = (draft) => module.hairlineRange(draft);

const KEEP = { bust: 0.86, head: 0.7 };      // how far down the drawing each crop goes
/** Trims the empty space above the hair and whatever is below the collar or chin, so the head fills its frame. */
function trim(svg, crop) {
  const home = svg.parentNode;
  const host = h('div', { class: 'measure', 'aria-hidden': 'true' }, svg);
  document.body.append(host);
  const view = svg.viewBox.baseVal;
  const top = Math.max(view.y, svg.getBBox().y - 8);
  const bottom = view.y + view.height * KEEP[crop];
  const side = view.width * (crop === 'head' ? 0.13 : 0.06);
  home.append(svg);
  host.remove();
  svg.setAttribute('viewBox', `${view.x + side} ${top} ${view.width - side * 2} ${bottom - top}`);
  svg.classList.add('is-cropped');
  svg.removeAttribute('width');
  svg.removeAttribute('height');
}

let drawn = 0;
export function look(scan, style, { crop = null, ...options } = {}) {
  const box = h('div', { class: 'drawing' });
  box.append(svgNode(renderLook(scan, style.art, { size: 480, beard: null, showGuides: false, title: style.name, id: `look${++drawn}`, ...options })));
  if (crop) trim(box.firstElementChild, crop);
  return box;
}

export function outline(scan, options = {}, animated = false) {
  const box = h('div', { class: 'drawing' });
  const svg = svgNode(renderOutline(scan, { guides: true, ...options }));
  if (animated) svg.querySelector('path')?.setAttribute('pathLength', '1');
  box.append(svg);
  return box;
}
