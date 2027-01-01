// Pieces shared by several screens.
import { h, s } from './dom.js';

let uid = 0;
export const nextId = (prefix) => `${prefix}-${++uid}`;

export function button(label, onClick, { kind = 'plain', ...props } = {}) {
  return h('button', { type: 'button', class: `btn btn-${kind}`, on: { click: onClick }, ...props }, label);
}

export const link = (label, hash, { kind = 'plain', ...props } = {}) =>
  h('a', { class: kind === 'text' ? 'text-link' : `btn btn-${kind}`, href: `#${hash}`, ...props }, label);

/** A real file input dressed as a button, so it works by touch, keyboard and in tests. */
export function photoButton(label, onFiles, { kind = 'plain', capture = false, multiple = false, id } = {}) {
  const input = h('input', {
    type: 'file', accept: 'image/*', class: 'file-input', id, capture: capture ? 'user' : null, multiple,
    on: {
      change: () => {
        const files = [...input.files];
        input.value = '';
        if (files.length) onFiles(files);
      },
    },
  });
  return h('label', { class: `btn btn-${kind} btn-file` }, input, h('span', {}, label));
}

export const isTouch = () => matchMedia('(pointer: coarse)').matches;

/** Barber-pole progress bar. */
export function pole(label) {
  const fill = h('span', { class: 'pole-fill' });
  const text = h('p', { class: 'pole-label' }, label);
  const bar = h('div', { class: 'pole', role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, fill);
  return {
    el: h('div', { class: 'pole-wrap' }, bar, text),
    set(fraction, next) {
      const f = Math.max(0, Math.min(1, fraction || 0));
      fill.style.setProperty('--done', f);
      bar.setAttribute('aria-valuenow', Math.round(f * 100));
      if (next) { text.textContent = next; bar.setAttribute('aria-label', next); }
    },
  };
}

export function topbar({ hash = 'start', actions = [] } = {}) {
  return h('header', { class: 'topbar' },
    h('a', { class: 'wordmark', href: `#${hash}`, 'aria-label': 'Cutline, back to the start' }, 'Cutline'),
    h('nav', { class: 'topbar-actions', 'aria-label': 'Cutline' }, actions));
}

export const listOf = (items, cls = 'plain-list') => h('ul', { class: cls }, items.map((i) => h('li', {}, i)));

export const SMOOTH = (points, sx = (p) => p) => {
  const q = points.map(sx);
  const n = q.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const f = ([x, y]) => `${x.toFixed(4)} ${y.toFixed(4)}`;
  let d = `M${f(mid(q[n - 1], q[0]))}`;
  for (let i = 0; i < n; i += 1) d += `Q${f(q[i])} ${f(mid(q[i], q[(i + 1) % n]))}`;
  return `${d}Z`;
};

/** The bare face outline as a small picture, used in history and next to the questions. */
export function faceMark(scan, label) {
  const pad = 0.06;
  const xs = scan.outline.map((p) => p[0]);
  const ys = scan.outline.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return s('svg', {
    viewBox: `${x0 - pad} ${y0 - pad} ${x1 - x0 + pad * 2} ${y1 - y0 + pad * 2}`, class: 'face-mark',
    ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }),
  }, s('path', { d: SMOOTH(scan.outline) }));
}
