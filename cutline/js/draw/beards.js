// Facial hair, fitted to the measured jaw. Known ids map to a recipe; unknown ids fall back to keywords.
import { clamp, lerp, curve, along, lengths, tuftEdge, plainEdge, smoothTo, thin, ribbon, scatter, xy, n } from './geom.js';

// jaw: how wide the strip along the jaw is (0 none, 1 up to the cheek line). drop: length below the chin. tone: coverage.
const BASE = { jaw: 1, chin: 1, moustache: 1, drop: 0, tone: 1, stipple: false, burns: true, link: true, point: 0, square: 0 };
const KINDS = {
  none: null,
  stubble: { ...BASE, tone: 0.2, stipple: true },
  heavyStubble: { ...BASE, tone: 0.42, stipple: true },
  short: { ...BASE, drop: 3, jaw: 0.85 },
  boxed: { ...BASE, drop: 4, jaw: 0.62, square: 0.5 },
  full: { ...BASE, drop: 11, jaw: 1 },
  long: { ...BASE, drop: 26, jaw: 1 },
  ducktail: { ...BASE, drop: 20, jaw: 0.8, point: 1 },
  square: { ...BASE, drop: 12, jaw: 0.85, square: 1 },
  fade: { ...BASE, drop: 9, jaw: 0.9, burns: false },
  goatee: { ...BASE, jaw: 0, drop: 6, moustache: 0, burns: false },
  circle: { ...BASE, jaw: 0, drop: 5, burns: false },
  vandyke: { ...BASE, jaw: 0, drop: 12, burns: false, link: false, point: 1 },
  balbo: { ...BASE, jaw: 0.3, drop: 7, burns: false, link: false },
  anchor: { ...BASE, jaw: 0.22, drop: 9, burns: false, link: false, point: 0.7 },
  strap: { ...BASE, jaw: 0.24, drop: 2, moustache: 0 },
  moustache: { ...BASE, jaw: 0, chin: 0, burns: false },
  soul: { ...BASE, jaw: 0, chin: 0, moustache: 0, burns: false, soul: true },
  chops: { ...BASE, chin: 0, jaw: 1, moustache: 0 },
};
const WORDS = [
  [/clean|^none$|no-beard|shaven|shaved/, 'none'],
  [/heavy|five|designer|long-stubble/, 'heavyStubble'], [/stubble|shadow/, 'stubble'],
  [/duck/, 'ducktail'], [/van-?dyke/, 'vandyke'], [/balbo/, 'balbo'], [/anchor/, 'anchor'],
  [/circle|door-?knocker/, 'circle'], [/goatee/, 'goatee'], [/strap|chin-?curtain|jawline/, 'strap'],
  [/chop|sideburn/, 'chops'], [/soul/, 'soul'], [/boxed|corporate/, 'boxed'], [/square|garibaldi-short/, 'square'],
  [/fade/, 'fade'], [/long|garibaldi|bandholz|yeard|viking/, 'long'],
  [/full/, 'full'], [/beardstache/, 'heavyStubble'], [/mou?sta(ch|sh)e|handlebar|chevron|pencil|walrus/, 'moustache'], [/short|trim|groom|beard/, 'short'],
];

export function beardKind(id) {
  if (!id || typeof id !== 'string') return null;
  const key = id.toLowerCase();
  for (const [re, kind] of WORDS) if (re.test(key)) return { name: kind, spec: KINDS[kind], id: key };
  return { name: 'short', spec: KINDS.short, id: key };
}

export function drawBeard(g, beard, rnd) {
  const kind = beardKind(beard);
  if (!kind || !kind.spec) return { svg: '', defs: '' };
  const s = kind.spec;
  const A = g.A;
  const my = g.mouthY;
  const mc = (A.mouthL[0] + A.mouthR[0]) / 2;
  const half = (A.mouthR[0] - A.mouthL[0]) / 2;
  const lipT = Math.min(A.lipTop[1], my - 2.5);
  const lipB = Math.max(A.lipBottom[1], my + 4);
  const parts = [];
  const polys = [];
  const body = [];
  const add = (d, poly) => { parts.push(d); if (poly) polys.push(poly); };

  // Jaw and chin.
  if (s.chin || s.jaw) {
    const burnY = lerp(g.earTop, g.earBot, 0.55);
    const startY = s.jaw > 0 ? (s.burns ? burnY : lerp(g.earBot, my, 0.5)) : 0;
    const pts = g.face.filter((p) => (s.jaw > 0 ? p[1] >= startY : p[1] > my && Math.abs(p[0] - mc) <= half + 8));
    const k = pts.length;
    if (k > 4) {
      const cx = A.chin[0];
      const jawHalf = Math.max(12, (g.edge(lerp(my, g.chinY, 0.25), 1) - g.edge(lerp(my, g.chinY, 0.25), -1)) / 2);
      let outer;
      if (s.jaw > 0) {
        outer = pts.map((p) => {
          const c = clamp(Math.abs(p[0] - cx) / jawHalf, 0, 1);
          const prof = s.point ? (1 - c) ** 1.15 : s.square ? 1 - c ** 5 : (1 - c ** 2.3) ** 0.85;
          const fall = p[1] > my ? prof : prof * clamp((p[1] - startY) / (my - startY + 1), 0, 1);
          const out = (s.drop > 2 ? 1 + s.drop * (s.point ? 0.05 : 0.12) : 0.4) * Math.sin(Math.PI * clamp((p[1] - startY) / (g.chinY - startY + 8), 0, 1));
          return [p[0] + Math.sign(p[0] - cx) * out * Math.min(1, c * 1.6), p[1] + s.drop * fall];
        });
      } else {
        // Chin-only beards: a rounded patch hugging the chin.
        const at = (x) => g.face.reduce((b, p) => (p[1] > my && Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b), A.chin)[1];
        const q = half + 5;
        const d = s.drop;
        const low = (k, f) => [mc + k * q, at(mc + k * q) + d * f];
        const a = s.link && s.moustache ? my + 1 : my + 8;
        outer = curve([[mc + q, a], [mc + q * 1.1, lerp(a, g.chinY, 0.42)], low(0.84, s.point ? 0 : 0.3), low(0.45, s.point ? 0.5 : 0.85), [mc, g.chinY + d], low(-0.45, s.point ? 0.5 : 0.85), low(-0.84, s.point ? 0 : 0.3), [mc - q * 1.1, lerp(a, g.chinY, 0.42)], [mc - q, a]], 2);
      }
      const face = [...outer]; // runs right ear, chin, left ear: clockwise
      let inner;
      const X = (v) => mc + v;
      if (s.jaw > 0) {
        const j = s.jaw;
        const ex = (y, side) => g.edge(y, side);
        const yC = lerp(my + (g.chinY - my) * 0.42, lerp(g.noseBase, my, 0.55), smoothJaw(j));
        const side = (q) => [
          [ex(startY, q) - q * 5.5, startY],
          [ex(lerp(startY, yC, 0.55), q) - q * lerp(6, 9, j), lerp(startY, yC, 0.55)],
          [lerp(ex(yC, q), X(q * (half + 5)), lerp(0.35, 0.62, j)), yC],
        ];
        const under = lipB + (j < 0.35 ? lerp(8, 3, j / 0.35) : 3.2);
        const centre = s.chin
          ? [[X(-(half + 5)), j < 0.35 ? yC + 3 : my + 1], [X(-half * 0.72), under - 1], [X(0), under + 1], [X(half * 0.72), under - 1], [X(half + 5), j < 0.35 ? yC + 3 : my + 1]]
          : null;
        if (!centre) {
          for (const q of [-1, 1]) {
            const run = face.filter((p) => q * (p[0] - mc) > half + 4 && p[1] < g.chinY - 6);
            const inn = curve(side(q), 3);
            const ring = q > 0 ? [...run, [X(q * (half + 9)), my + 6], ...inn.reverse()] : [...run, ...inn, [X(q * (half + 9)), my + 6]];
            add(`M${xy(ring[0])}${smoothTo(thin(ring, 6))}Z`, ring);
          }
        } else {
          inner = curve([...side(-1), ...centre, ...side(1).reverse()], 3);
        }
      } else {
        const under = lipB + 3;
        const ring = s.link && s.moustache;
        inner = curve([[X(-half - (ring ? 0 : 3)), my + (ring ? 1 : 7.5)], [X(-half * 0.95), my + (ring ? 4 : 7)], [X(-half * 0.5), under], [X(0), under + 1], [X(half * 0.5), under], [X(half * 0.95), my + (ring ? 4 : 7)], [X(half + (ring ? 0 : 3)), my + (ring ? 1 : 7.5)]], 3);
      }
      if (inner) {
        const e = s.drop > 8 ? edgeChin(face, rnd, s) : plainEdge(face, 6);
        add(`M${xy(face[0])}${e}L${xy(inner[0])}${plainEdge(inner, 6)}Z`, [...face, ...inner]);
      }
      if (s.drop > 8 && inner) {
        for (const f of [-0.75, -0.4, 0, 0.4, 0.75]) {
          const x0 = X(f * (half + 9));
          const yTop = lipB + 6 + Math.abs(f) * 2;
          const q = along(face, 0.5 - f * 0.2, lengths(face)).p;
          body.push(ribbon(curve([[x0, yTop], [lerp(x0, q[0], 0.4), lerp(yTop, q[1], 0.5)], [lerp(x0, q[0], 0.75), q[1] - 3]], 3), 2.2));
        }
      }
    }
  }
  if (s.soul) {
    const y = lipB + 1.5;
    const sp = [[mc - 3.6, y], [mc + 3.6, y], [mc + 2, y + 7], [mc, y + 9], [mc - 2, y + 7]];
    add(`M${xy(sp[0])}L${xy(sp[1])}Q${xy(sp[2])} ${xy(sp[3])}Q${xy(sp[4])} ${xy(sp[0])}Z`, sp);
  }
  if (s.moustache) {
    const thinOne = /pencil/.test(kind.id);
    const big = /walrus|chevron|handlebar/.test(kind.id) ? 1.25 : 1;
    const yT = lerp(g.noseBase + 2, lipT, thinOne ? 0.55 : 0.12);
    const end = half + (s.link && s.chin ? 6 : 4) * big;
    const yE = s.link && s.chin ? my + 5 : my + (kind.name === 'moustache' ? 3.5 : 1.5);
    const curl = /handlebar/.test(kind.id) ? -6 : 0;
    const m = [[mc - end, yE + curl], [mc - half * 0.85, lerp(yT, my, 0.45)], [mc - 4.5, yT], [mc, yT + 1.6], [mc + 4.5, yT], [mc + half * 0.85, lerp(yT, my, 0.45)], [mc + end, yE + curl]];
    const low = [[mc + end, yE + curl], [mc + half * 0.82, my - 0.4 + (curl ? 1.5 : 0)], [mc + half * 0.4, lipT + 1.4 * big], [mc, lipT + 0.4], [mc - half * 0.4, lipT + 1.4 * big], [mc - half * 0.82, my - 0.4 + (curl ? 1.5 : 0)], [mc - end, yE + curl]];
    const up = curve(m, 2);
    const dn = curve(low, 2);
    add(`M${xy(up[0])}${plainEdge(up, 4)}${plainEdge(dn, 4)}Z`, [...up, ...dn]);
    if (/beardstache/.test(kind.id)) body.push(`M${xy(up[0])}${plainEdge(up, 4)}${plainEdge(dn, 4)}Z`);
  }
  const wrapped = s.moustache && s.chin && s.link && s.tone > 0.6 && !(s.jaw > 0 && s.jaw < 0.35);
  if (wrapped) {
    // Beard and moustache meet around the mouth; the lips are then cut back out of it.
    const w = half + 5;
    add(`M${xy([mc - w, my + 4])}C${xy([mc - w + 1, my - 3])} ${xy([mc - half * 0.5, lipT - 1])} ${xy([mc, lipT])}C${xy([mc + half * 0.5, lipT - 1])} ${xy([mc + w - 1, my - 3])} ${xy([mc + w, my + 4])}L${xy([mc + half * 0.7, lipB + 7])}H${n(mc - half * 0.7)}Z`);
  }
  if (!parts.length) return { svg: '', defs: '' };
  let svg = `<path d="${parts.join('')}" class="h" opacity="${n(s.tone)}"/>`;
  if (s.stipple) {
    let d = '';
    for (const poly of polys) for (const p of scatter(poly, 3.1, rnd, 0.8)) d += `M${xy(p)}v.8`;
    svg = `<path d="${parts.join('')}" class="h" opacity="${s.tone}"/><path d="${d}" class="ht" stroke-width="1" opacity="${s.tone > 0.3 ? 0.85 : 0.6}"/>`;
    if (body.length) svg += `<path d="${body.join('')}" class="h"/>`;
  } else if (body.length) svg += `<path d="${body.join('')}" class="hl" opacity=".9"/>`;
  if (wrapped) {
    const l = half * 0.74;
    const lips = [[mc - l, my + 0.4], [mc - l * 0.45, lipT + 1.8], [mc, lipT + 2.8], [mc + l * 0.45, lipT + 1.8], [mc + l, my + 0.4]];
    svg += `<path d="M${xy(lips[0])}${plainEdge(curve(lips, 2), 4)}Q${xy([mc, lipB + 5.5])} ${xy(lips[0])}Z" class="s"/>` +
      `<path d="M${xy(lips[0])}Q${xy([mc - l * 0.5, my + 0.9])} ${xy([mc, my + 0.7])}Q${xy([mc + l * 0.5, my + 0.9])} ${xy(lips[4])}" class="l" stroke-width="1.7"/>`;
  }
  return { svg, defs: '' };
}

const smoothJaw = (j) => clamp((j - 0.15) / 0.85, 0, 1);

/** Only the chin end of a longer beard is choppy; the cheeks stay clean. */
function edgeChin(face, rnd, s) {
  const k = face.length;
  const a = Math.round(k * 0.34);
  const b = Math.round(k * 0.66);
  return plainEdge(face.slice(0, a + 1), 6) + tuftEdge(face.slice(a, b + 1), s.point ? 5 : 7, s.point ? 2 : 3.2, 0, rnd, false) + plainEdge(face.slice(b), 6);
}
