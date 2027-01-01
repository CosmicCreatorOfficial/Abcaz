// Clipper guards as a colour code. Every length that appears in Cutline carries the same chip.
import { h, s } from './dom.js';

// [number, millimetres, css name]. Zero is the bare blade.
const GUARDS = [
  ['0', 0, '0'], ['½', 1.5, '05'], ['1', 3, '1'], ['1½', 4.5, '15'], ['2', 6, '2'], ['3', 10, '3'],
  ['4', 13, '4'], ['5', 16, '5'], ['6', 19, '6'], ['7', 22, '7'], ['8', 25, '8'],
];
const nearest = (mm) => GUARDS.reduce((best, g, i) => (Math.abs(g[1] - mm) < Math.abs(GUARDS[best][1] - mm) ? i : best), 0);

function chip([number, , name]) {
  // A guard seen from the front: a solid back with comb teeth.
  const svg = s('svg', { viewBox: '0 0 44 48', 'aria-hidden': 'true', class: `guard guard-${name}` },
    s('path', { d: 'M4 0h36a4 4 0 0 1 4 4v44h-4V36h-4v12h-4V36h-4v12h-4V36h-4v12h-4V36h-4v12H8V36H4v12H0V4a4 4 0 0 1 4-4z' }),
    s('text', { x: 22, y: 26, 'text-anchor': 'middle' }));
  svg.lastChild.textContent = number;
  return svg;
}

const ZONES = { sides: 'Sides', back: 'Back', top: 'Top', neckline: 'Neckline' };
const inMm = (v) => `${Math.round(v * 10) / 10}`;

/** One row: the zone, every guard used from shortest to longest, and the written length. */
export function guardRow(guard) {
  const mm = (guard.mm ?? []).filter((v) => Number.isFinite(v));
  const lo = Math.min(...mm);
  const hi = Math.max(...mm);
  const chips = mm.length && lo <= 27 ? GUARDS.slice(nearest(lo), nearest(Math.min(hi, 25)) + 1) : [];
  const size = !mm.length ? '' : lo === hi ? `${inMm(lo)} mm` : `${inMm(lo)} to ${inMm(hi)} mm`;
  return h('div', { class: 'guard-row' },
    h('dt', {}, ZONES[guard.zone] ?? guard.zone),
    h('dd', {},
      chips.length ? h('span', { class: 'guard-set' }, chips.map(chip)) : null,
      h('span', { class: 'guard-label' }, guard.label, size ? h('span', { class: 'guard-mm' }, size) : null)));
}

export function guardList(guards) {
  if (!guards?.length) return h('p', { class: 'no-guards' }, 'No clippers. This one is all scissors.');
  return h('dl', { class: 'guards' }, guards.map(guardRow));
}
