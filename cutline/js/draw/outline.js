// Measuring drawings: thin guides over a look, and the bare measured outline with its numbers.
import { lerp, xy, n, hash, esc, thin, smoothTo } from './geom.js';
import { measureHead } from './head.js';

const G = 'var(--draw-guide,#b4462b)';
const LINE = 'var(--draw-line,#26211e)';
const SKIN = 'var(--draw-skin,#dcc3ad)';
const FONT = 'font-family="var(--draw-font,Archivo,system-ui,sans-serif)"';

const widths = (g) => {
  const jy = (g.A.jawL[1] + g.A.jawR[1]) / 2;
  const fy = lerp(g.hairY, g.browY, 0.62);
  return { fy, cy: 0, jy, at: (y) => [g.edge(y, -1), g.edge(y, 1)] };
};

export function drawGuides(g) {
  const w = widths(g);
  let d = '';
  for (const y of [w.fy, w.cy, w.jy]) {
    const [a, b] = w.at(y);
    d += `M${xy([a, y])}H${n(b)}M${xy([a, y - 3])}v6M${xy([b, y - 3])}v6`;
  }
  d += `M${xy([g.A.chin[0], g.hairY])}V${n(g.chinY)}M${xy([g.A.chin[0] - 3, g.hairY])}h6M${xy([g.A.chin[0] - 3, g.chinY])}h6`;
  return `<path d="${d}" fill="none" stroke="${G}" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>`;
}

/**
 * The measured contour. Drawn in a 320-wide box so type keeps its size on a small phone.
 * Numbers are relative to cheekbone width, exactly as measured.
 */
export function renderOutline(scan, opts = {}) {
  const { guides = true, title = 'Your measured face outline', size } = opts || {};
  const g = measureHead(scan);
  const m = (scan && scan.measures) || {};
  const H0 = 54;
  const k = guides ? Math.min(138 / (g.halfW * 2), 262 / g.len) : Math.min(210 / (g.halfW * 2), 288 / g.len);
  const cx = guides ? 145 : 160;
  const X = (x) => cx + (x - g.mx) * k;
  const Y = (y) => (guides ? H0 - 22 : 16) + (y - g.hairY) * k;
  const H = Math.round(Y(g.chinY) + (guides ? 30 : 16));
  const pts = thin([...g.raw, g.raw[0]], 7).map(([x, y]) => [X(x), Y(y)]);
  const w = widths(g);
  const val = (v, d) => (Number.isFinite(v) ? v : d).toFixed(2);
  const id = `o${hash(JSON.stringify([g.raw, guides, title, size ?? null])).toString(36)}`;
  let out = `<path d="M${xy(pts[0])}${smoothTo(pts)}Z" fill="${SKIN}" stroke="${LINE}" stroke-width="2.4" stroke-linejoin="round"/>`;
  let label = `${title}.`;
  if (guides) {
    const row = (y, name, v) => {
      const [a, b] = w.at(y);
      const yy = Y(y);
      return (
        `<path d="M${xy([X(a), yy])}H${n(X(b))}" fill="none" stroke="${G}" stroke-width="1.6"/><path d="M${xy([X(b) + 3, yy])}H224" fill="none" stroke="${G}" stroke-width="1" stroke-dasharray="2 3"/>` +
        `<circle cx="${n(X(a))}" cy="${n(yy)}" r="3.4" fill="${G}"/><circle cx="${n(X(b))}" cy="${n(yy)}" r="3.4" fill="${G}"/>` +
        `<text x="229" y="${n(yy - 2)}" font-size="14" fill="${LINE}">${name}</text><text x="229" y="${n(yy + 16)}" font-size="17" font-weight="700" fill="${LINE}">${v}</text>`
      );
    };
    const fw = val(m.foreheadWidth, (w.at(w.fy)[1] - w.at(w.fy)[0]) / 100);
    const cw = val(m.cheekboneWidth, 1);
    const jw = val(m.jawWidth, (w.at(w.jy)[1] - w.at(w.jy)[0]) / 100);
    const fl = val(m.faceLength, g.len / 100);
    out += row(w.fy, 'Forehead', fw) + row(w.cy, 'Cheekbones', cw) + row(w.jy, 'Jaw', jw);
    const lx = 60;
    const [t, b] = [Y(g.hairY), Y(g.chinY)];
    const cxp = X(g.A.chin[0]);
    out +=
      `<path d="M${n(lx - 6)} ${n(t)}h12M${n(lx - 6)} ${n(b)}h12M${lx} ${n(t)}V${n(b)}" fill="none" stroke="${G}" stroke-width="1.6" stroke-linecap="round"/>` +
      `<path d="M${lx + 8} ${n(t)}H${n(X(g.raw[0][0]) - 4)}M${lx + 8} ${n(b)}H${n(cxp - 4)}" fill="none" stroke="${G}" stroke-width="1" stroke-dasharray="2 3"/>` +
      `<text x="${lx - 9}" y="${n((t + b) / 2 - 4)}" font-size="14" text-anchor="end" fill="${LINE}">Length</text><text x="${lx - 9}" y="${n((t + b) / 2 + 14)}" font-size="17" font-weight="700" text-anchor="end" fill="${LINE}">${fl}</text>`;
    label += ` Length ${fl}, forehead ${fw}, cheekbones ${cw}, jaw ${jw}, in cheekbone widths.`;
  }
  const dims = Number.isFinite(size) ? ` width="${n(size)}" height="${n((size * H) / 320)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 ${H}"${dims} role="img" aria-labelledby="${id}t" ${FONT}><title id="${id}t">${esc(label)}</title>${out}</svg>`;
}
