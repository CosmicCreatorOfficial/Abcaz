// Public drawing API. Pure string output: no DOM, no network, no dependencies.
import { seeded, hash, esc, n } from './geom.js';
import { VIEW, measureHead, drawBust, drawHead, drawFace } from './head.js';
import { buildCut } from './cuts.js';
import { drawBeard } from './beards.js';
import { drawGuides } from './outline.js';

export { renderOutline } from './outline.js';
export { shapeScan, averageScan } from './face-model.js';

const V = {
  line: 'var(--draw-line,#26211e)',
  skin: 'var(--draw-skin,#dcc3ad)',
  hair: 'var(--draw-hair,#2f2724)',
  light: 'var(--draw-hair-light,#75604f)',
};
const round = 'stroke-linecap="round" stroke-linejoin="round"';
// Shorthand classes are expanded to attributes, so an inline SVG never leaks CSS into the page around it.
const PAINT = {
  s: `fill="${V.skin}"`,
  's lw': `fill="${V.skin}" stroke="${V.line}" stroke-width="1.7" ${round}`,
  l: `fill="none" stroke="${V.line}" ${round}`,
  d: `fill="${V.line}"`,
  sh: `fill="${V.line}" opacity=".16"`,
  kt: `fill="${V.line}" opacity=".07"`,
  h: `fill="${V.hair}"`,
  hb: `fill="${V.hair}"`,
  hl: `fill="${V.light}"`,
  hs: `fill="none" stroke="${V.light}" ${round}`,
  ht: `fill="none" stroke="${V.hair}" stroke-linecap="round"`,
  sp: `fill="none" stroke="${V.skin}" stroke-linecap="round"`,
  st: 'stop-color="#fff"',
  ro: `stroke="${V.light}"`,
  rh: `stroke="${V.hair}"`,
};
export const paint = (svg) =>
  svg.replace(/ d="([^"]+)"/g, (_, d) => ` d="${d.replace(/([ ,]|(?<=[A-Za-z]))(-?)0\./g, '$1$2.').replace(/ -/g, '-').replace(/(l-?[\d.]+[ -][\d.]+)l/g, (m, x) => (x + ' ')).replace(/ -/g, '-')}"`).replace(/class="([^"]+)"/g, (_, c) => PAINT[c]).replace(/(<path [^>]*?)fill="none" stroke="([^"]+)"([^>]*)>/g, (m) => (m.includes('stroke-width') ? m : m.replace('stroke=', 'stroke-width="1.7" stroke=')));

/**
 * The person's own measured head with a haircut drawn on it.
 * @param {object|null} scan  ScanResult, or null for a neutral average head
 * @param {object} art        Style.art
 * @param {{size?:number, beard?:string|null, showGuides?:boolean, title?:string, id?:string}} opts  id: optional prefix for
 *   internal ids; by default it is a hash of everything drawn, so only identical pictures ever share one
 */
export function renderLook(scan, art, opts = {}) {
  const { size, beard = null, showGuides = false, id: ownId = null, title = 'Haircut drawn on your face outline' } = opts || {};
  const g = measureHead(scan);
  const key = JSON.stringify([art ?? null]);
  const rnd = seeded(hash(key));
  const id = ownId ? String(ownId).replace(/[^\w-]/g, '') : `c${hash(JSON.stringify([art ?? null, g.raw, g.A, size ?? null, beard, showGuides, title])).toString(36)}`;
  const cut = buildCut(g, art || {}, id, rnd);
  const bust = drawBust(g);
  const b = drawBeard(g, beard, seeded(hash(`${beard}`)));
  const body = [
    cut.behind ? `<g clip-path="url(#${id}s)">${cut.behind}</g>` : '', bust.cape, cut.back, bust.neck, bust.band, drawHead(g), cut.cap, drawFace(g), b.svg, cut.front,
    showGuides ? drawGuides(g) : '',
  ].join('');
  const dims = Number.isFinite(size) ? ` width="${n(size)}" height="${n((size * VIEW.h) / VIEW.w)}"` : '';
  const defs = (cut.defs || '') + b.defs + (cut.behind ? `<clipPath id="${id}s"><path d="${bust.above}"/></clipPath>` : '');
  return paint(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(g.mx - VIEW.w / 2)} ${n(g.top)} ${VIEW.w} ${VIEW.h}"${dims} role="img" aria-labelledby="${id}t">` +
      `<title id="${id}t">${esc(title)}</title>${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`,
  );
}

/** Tiny DOM helper: put a look into an element. */
export function mountLook(el, scan, art, opts) {
  el.innerHTML = renderLook(scan, art, opts);
  return el.firstElementChild;
}
