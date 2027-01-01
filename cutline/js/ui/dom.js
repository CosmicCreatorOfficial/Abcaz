// Small DOM helpers. All text goes in through textContent, never as markup.

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'on') for (const [type, fn] of Object.entries(value)) el.addEventListener(type, fn);
    else if (key === 'data') Object.assign(el.dataset, value);
    else if (key === 'vars') for (const [name, v] of Object.entries(value)) el.style.setProperty(name, v);
    else if (key in el && typeof value === 'boolean') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) if (value != null) el.setAttribute(key, value);
  el.append(...children.flat());
  return el;
}

/** Turns an SVG string from js/draw into a node, without scripts or handlers. */
export function svgNode(markup) {
  const root = new DOMParser().parseFromString(markup, 'text/html').querySelector('svg');
  if (!root) return s('svg', { viewBox: '0 0 1 1' });
  for (const el of root.querySelectorAll('script, foreignObject, iframe')) el.remove();
  for (const el of [root, ...root.querySelectorAll('*')]) {
    for (const attr of [...el.attributes]) if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
  }
  return document.importNode(root, true);
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => reduced.matches;

let sayTimer = 0;
/** Speaks a short message through the page's live region. */
export function say(message) {
  const region = document.getElementById('say');
  if (!region) return;
  region.textContent = '';
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => { region.textContent = message; }, 60);
}

/** Largest font size at which a single line fills its box, up to a cap. */
export function fitLine(el, { max = 400, min = 40 } = {}) {
  const fit = () => {
    const box = el.parentElement?.clientWidth;
    if (!box) return;
    el.style.fontSize = '100px';
    const width = el.scrollWidth || 1;
    const cap = typeof max === 'function' ? max() : max;
    el.style.fontSize = `${Math.max(min, Math.min(cap, Math.floor((box / width) * 98)))}px`;
  };
  const watch = new ResizeObserver(fit);
  queueMicrotask(() => { if (el.parentElement) watch.observe(el.parentElement); fit(); });
  document.fonts?.ready.then(fit);
  return () => watch.disconnect();
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const sentenceList = (items, word = 'and') =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${word} ${items.at(-1)}`;

export function formatDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  try {
    return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
