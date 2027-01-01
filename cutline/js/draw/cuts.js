// The haircuts. Every builder returns layers { back, skinSide, cap, front } of SVG, built from the measured skull.
// Rules that keep the drawings honest: hair is always rooted on a scalp cap (no gaps), contours always run
// clockwise, and the silhouette does the identifying while the light locks only show direction.
import {
  clamp, lerp, mix, smooth, curve, along, lengths, resample, plainEdge, scallopEdge, tuftEdge, wave, ribbon,
  between, bounds, scatter, smoothTo, thin, line, xy, n,
} from './geom.js';
import { hairline, VIEW } from './head.js';

const SIDE_T = { skin: 0, faded: 1, short: 2, medium: 5, long: 7 };
const LONG_BACK = { jaw: 1, shoulder: 2, long: 3 };

export function normalise(art = {}) {
  const num = (v, d) => clamp(Number.isFinite(v) ? v : d, 0, 1);
  const pick = (v, list, d) => (list.includes(v) ? v : d);
  return {
    topHeight: num(art?.topHeight, 0.3),
    topLength: num(art?.topLength, 0.4),
    flow: pick(art?.flow, ['up', 'back', 'forward', 'side', 'down'], 'forward'),
    sides: pick(art?.sides, ['skin', 'faded', 'short', 'medium', 'long'], 'short'),
    fade: pick(art?.fade, ['none', 'low', 'mid', 'high'], 'none'),
    sideBulk: num(art?.sideBulk, 0.2),
    fringe: pick(art?.fringe, ['none', 'straight', 'side', 'textured', 'curtain'], 'none'),
    fringeLength: num(art?.fringeLength, 0),
    part: pick(art?.part, ['none', 'side', 'middle'], 'none'),
    backLength: pick(art?.backLength, ['short', 'nape', 'jaw', 'shoulder', 'long'], 'short'),
    curl: num(art?.curl, 0.1),
    special: pick(art?.special, ['none', 'mullet', 'bun', 'braids', 'locs', 'twists', 'afro', 'flat-top', 'waves', 'mohawk'], 'none'),
  };
}

/** Choose the contour that belongs to this hair: clean, choppy, wavy or scalloped. */
function edgeFor(a, rnd, opt = {}) {
  const c = a.curl;
  return (poly) => {
    if (c >= 0.45) return scallopEdge(poly, opt.r ?? lerp(7.5, 3.4, smooth(0.45, 1, c)), rnd);
    if (opt.tufts) return tuftEdge(poly, opt.tufts, opt.amp ?? 4, opt.lean ?? 0.3, rnd, opt.taper ?? true, opt.ramp);
    if (c >= 0.2) return plainEdge(wave(poly, lerp(0.8, 2.2, smooth(0.2, 0.45, c)) * (opt.wavy ?? 1), opt.lambda ?? 22, rnd.r(0, 6)), 5);
    return plainEdge(poly, 7);
  };
}

const hair = (d, extra = '') => `<path d="${d}" class="h"${extra}/>`;
const light = (d, o = 1) => (d ? `<path d="${d}" class="hl"${o < 1 ? ` opacity="${o}"` : ''}/>` : '');
const marks = (d, w = 1.2, o = 0.9) => (d ? `<path d="${d}" class="hs" stroke-width="${w}" opacity="${o}"/>` : '');

/** Curl and coil marks: open rings and hooks that follow the curl size. */
function curlMarks(poly, a, rnd, { margin = 4, gap, density = 1 } = {}) {
  const c = smooth(0.45, 1, a.curl);
  const g = gap ?? lerp(13, 8.2, c);
  const r = lerp(4.2, 1.9, c);
  let d = '';
  const [x0, y0, x1, y1] = bounds(poly);
  for (const p of scatter(poly, g, rnd, margin)) {
    const lit = clamp(0.5 + ((x1 - p[0]) / (x1 - x0) - 0.5) * 0.5 + ((y1 - p[1]) / (y1 - y0) - 0.5) * 0.9, 0, 1);
    if (rnd() > density * (0.58 + 0.6 * lit)) continue;
    const t = rnd.r(0, Math.PI * 2);
    const s = [p[0] + Math.cos(t) * r, p[1] + Math.sin(t) * r];
    const sweep = rnd.r(2.6, 4.4);
    const e = [p[0] + Math.cos(t + sweep) * r, p[1] + Math.sin(t + sweep) * r];
    d += `M${xy(s)}A${n(r)} ${n(r)} 0 ${sweep > Math.PI ? 1 : 0} 1 ${xy(e)}`;
    if (c < 0.6) {
      const k = [p[0] + Math.cos(t + sweep + 1.3) * r * 0.45, p[1] + Math.sin(t + sweep + 1.3) * r * 0.45];
      d += `Q${xy([p[0] + Math.cos(t + sweep + 0.7) * r * 0.95, p[1] + Math.sin(t + sweep + 0.7) * r * 0.95])} ${xy(k)}`;
    }
  }
  return marks(d, lerp(1.5, 1.1, c), 0.95);
}

// ---------------------------------------------------------------------------------------------------------------
// Sides: the fade and the scalp cap
// ---------------------------------------------------------------------------------------------------------------

/** Where the fade starts being solid, where it reaches skin, and where the top takes over. */
function fadePlan(g, a) {
  let f = a.fade;
  if (f === 'none' && a.sides === 'faded') f = 'low';
  if (f === 'none' && a.sides === 'skin') f = 'bare';
  // One short length all over the sides under long hair on top: an undercut. The step has to show.
  const undercut = f === 'none' && a.sides === 'short' && a.sideBulk <= 0.12 && a.topLength >= 0.5 && a.special !== 'braids';
  if (undercut) f = 'bare';
  const brow = g.browY;
  const hl = g.hairY;
  const plan = {
    none: { a0: 74, y1: 1e3, y2: 1e3 },
    low: { a0: 72, y1: lerp(brow, g.earTop, 0.35), y2: g.earTop + 13 },
    mid: { a0: 64, y1: lerp(hl, brow, 0.55), y2: g.earTop + 3 },
    high: { a0: 55, y1: lerp(hl, brow, 0.2), y2: brow + 5 },
    bare: { a0: 52, y1: 1e3, y2: 1e3 },
  }[f];
  return { kind: f, ...plan, tone: undercut ? 0.6 : 0.3, floor: a.sides === 'skin' || a.fade !== 'none' ? 0 : 0.35 };
}

/** Scalp cap from hairline to skull. Everything else sits on top of it. */
function scalpCap(g, a, id, rnd, { t = 1.5, tone = 1, plan = fadePlan(g, a), bulk = true, bare = null, burns = true } = {}) {
  const hl = hairline(g, burns);
  const b = bulk ? SIDE_T[a.sides] + a.sideBulk * { skin: 0, faded: 2, short: 5, medium: 15, long: 15 }[a.sides] : t;
  const thick = (u) => {
    const y = g.sk(u)[1];
    if (plan.kind === 'bare') return 0;
    if (plan.kind === 'none') return lerp(t, b, smooth(30, 72, u)) * (a.sides === 'short' ? 1 - 0.75 * smooth(74, 98, u) : 1);
    return lerp(t, b, smooth(30, 70, u)) * (1 - smooth(plan.y1, plan.y2, y));
  };
  const pts = [];
  for (let u = -98; u <= 98; u += 7) pts.push(g.sk(u, thick(Math.abs(u))));
  const d = `M${xy(hl.poly[0])}${smoothTo(thin(hl.poly, 6))}L${xy(pts[pts.length - 1])}${smoothTo(thin([...pts].reverse(), 9))}Z`;
  const gid = `${id}f`;
  let defs = '';
  let out = '';
  if (plan.kind === 'bare') {
    // Shaved sides: clipped to a shadow, the same tone all over.
    out = `<path d="${d}" class="h" opacity="${n(bare ?? plan.tone)}"/>` + fadeStipple(g, hl, g.hairY - 4, lerp(g.earTop, g.earBot, 0.3), rnd, 1, 0.5);
  } else if (plan.kind === 'none') {
    out = hair(d) + (tone < 1 ? `<path d="${d}" class="hl" opacity="${n((1 - tone) * 1.6)}"/>` : '');
  } else {
    const y1 = plan.y1;
    const y2 = plan.y2;
    const fl = plan.floor;
    const stop = (o, v) => `<stop offset="${n(o * 100)}%" class="st" stop-opacity="${Math.round(v * 100) / 100}"/>`;
    // A white alpha mask, not a coloured gradient: the hair colour always comes from the theme where it is drawn.
    const bx = `x="${n(g.mx - VIEW.w / 2)}" y="${n(g.top)}" width="${VIEW.w}" height="${VIEW.h}"`;
    defs = `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y1)}" x2="0" y2="${n(y2)}">${stop(0, tone)}${stop(0.3, tone * lerp(0.74, 1, fl))}${stop(0.62, tone * lerp(0.38, 0.8, fl))}${stop(0.86, lerp(0.12, 0.52, fl))}${stop(1, lerp(0.03, 0.34, fl))}</linearGradient><mask id="${gid}m" maskUnits="userSpaceOnUse" ${bx}><rect ${bx} fill="url(#${gid})"/></mask>`;
    out = `<path d="${d}" class="h" mask="url(#${gid}m)"/>`;
    out += fadeStipple(g, hl, y1, y2, rnd, fl);
  }
  return { svg: out, defs, plan, hl, thick, outer: pts };
}

/** Clipper stipple through the blend, so the fade reads as hair getting shorter and not as a shadow. */
function fadeStipple(g, hl, y1, y2, rnd, floor, o = 0.62) {
  const A = [];
  const from = y1 + (y2 - y1) * 0.12;
  const to = y2 + 5;
  for (const s of [-1, 1]) {
    for (let y = from; y < to; y += 1.9) {
      const inner = innerAt(hl, y, s);
      const outerX = g.headX(y, s);
      if (outerX === null || (outerX - inner) * s < 1) continue;
      const w = Math.abs(outerX - inner);
      const f = (y - from) / (to - from);
      const count = Math.ceil((w / 2.1) * lerp(1, 0.25 + floor * 0.4, f) - rnd() * 0.8);
      for (let i = 0; i < count; i++) {
        if (rnd() < 0.12) continue;
        const x = inner + s * (1 + (w - 2) * ((i + rnd.r(0.1, 0.9)) / count));
        A.push(`M${n(x)} ${n(y + rnd.r(-0.7, 0.7))}v.7`);
      }
    }
  }
  return `<path d="${A.join('')}" class="ht" stroke-width=".95" opacity="${o}"/>`;
}

const innerAt = (hl, y, s) => {
  const side = s < 0 ? hl.L : hl.R;
  const pts = side.slice(1);
  if (y >= pts[0][1]) return pts[0][0];
  for (let i = 0; i < pts.length - 1; i++) {
    if (y <= pts[i][1] && y >= pts[i + 1][1]) return lerp(pts[i][0], pts[i + 1][0], (y - pts[i][1]) / (pts[i + 1][1] - pts[i][1] || 1));
  }
  return pts[pts.length - 1][0];
};
// ---------------------------------------------------------------------------------------------------------------
// Fringe edges: polylines running right to left, so a mass closed by one stays clockwise
// ---------------------------------------------------------------------------------------------------------------

function fringeEdge(g, a, hl, rnd, plan = { kind: 'none' }) {
  const reach = lerp(g.hairY + 7, g.browY + 2.5, a.fringeLength);
  const yc = lerp(g.hairY, g.browY, 0.42);
  const xr = g.edge(Math.min(reach, g.browY), 1) - 1;
  const xl = g.edge(Math.min(reach, g.browY), -1) + 1;
  const w = xr - xl;
  const wide = plan.kind === 'none' || plan.kind === 'low';
  // Over faded sides the fringe follows the hairline down and stops there; over hair it runs into the sides.
  const yR = wide ? Math.min(reach, yc + 12) : Math.min(reach - 3, plan.y1 + 3);
  const R = [[wide ? xr : innerAt(hl, yR, 1) + 1, yR]];
  const L = [[wide ? xl : innerAt(hl, yR, -1) - 1, yR]];
  if (a.fringe === 'curtain') {
    const low = lerp(g.hairY + 12, g.eyeY + 10, a.fringeLength);
    const px = g.mx;
    const arm = (s) => [
      [px + s * 1.5, g.hairY - 2],
      [px + s * w * 0.14, lerp(g.hairY, low, 0.34)],
      [px + s * w * 0.3, lerp(g.hairY, low, 0.68)],
      [(s > 0 ? g.edge(Math.min(low, 0), 1) : g.edge(Math.min(low, 0), -1)) - s * 1, low],
    ];
    const r = curve(arm(1), 3);
    const l = curve(arm(-1), 3);
    return { kind: 'curtain', r: r.reverse(), l, poly: [...r, ...l], low };
  }
  if (a.fringe === 'side') {
    // Falls from a part on image left to its lowest point over the other temple.
    const top = lerp(g.hairY + 2, reach, 0.18);
    return {
      kind: 'side',
      poly: curve([[xr + 1, reach + 3], [lerp(xl, xr, 0.84), reach + 1.5], [lerp(xl, xr, 0.55), lerp(top, reach, 0.72)], [lerp(xl, xr, 0.28), lerp(top, reach, 0.28)], [lerp(xl, xr, 0.13), top]], 3),
    };
  }
  const bow = a.fringe === 'straight' ? 1.2 : 2.5;
  const ends = (x, k) => (wide ? [x, reach + 0.5] : [innerAt(hl, reach - 3, k) - k * 1.5, reach - 1.5]);
  const mid = [[lerp(xl, xr, 0.75), reach + 0.3], [g.mx, reach - bow], [lerp(xl, xr, 0.25), reach + 0.3]];
  return { kind: a.fringe, wide, poly: curve([...R, ends(lerp(xl, xr, 0.93), 1), ...mid, ends(lerp(xl, xr, 0.07), -1), ...L], 3), reach };
}

/** Fringe edge path data (after the mass has arrived at its first point). */
function fringePath(a, f, rnd) {
  if (a.curl >= 0.45) return scallopEdge(f.poly, lerp(6.5, 3.2, smooth(0.45, 1, a.curl)), rnd);
  if (f.kind === 'straight') return blunt(f.poly, rnd);
  if (f.kind === 'textured') return tuftEdge(f.poly, f.wide ? 8 : 7, f.wide ? 5.5 : 4.5, -0.35, rnd, !f.wide);
  if (f.kind === 'side') return tuftEdge(f.poly, 5, 3.4, -0.7, rnd, false);
  return plainEdge(f.poly, 7);
}

/** A cut line: almost ruler straight, with two or three snips in it. */
function blunt(poly, rnd) {
  const pts = thin(poly, 9);
  let d = '';
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    d += `L${xy(p)}`;
    if (i < pts.length - 1 && i % 2 === 0) d += `l${n(rnd.r(-0.5, 0.5))} ${n(-rnd.r(2, 4))}L${xy([p[0] - 1.1, p[1] - 0.2])}`;
  }
  return d;
}

// ---------------------------------------------------------------------------------------------------------------
// Top mass for short and medium cuts
// ---------------------------------------------------------------------------------------------------------------

function topProfile(a, a0) {
  const h = a.topHeight * 40;
  const base = 2.2 + a.topLength * 4.5;
  return (ang) => {
    const u = clamp(Math.abs(ang) / a0, 0, 1);
    if (a.curl >= 0.45) return base + h * 0.9 * (1 - u ** 3.2) ** 0.7 * (a.flow === 'side' ? lerp(0.72, 1.08, (ang + a0) / (2 * a0)) : 1);
    const s = clamp((ang + a0) / (2 * a0), 0, 1);
    switch (a.flow) {
      case 'up': return base + h * (1 - u ** 2.6) ** 0.75 * lerp(0.74, 1.08, smooth(0.1, 0.75, s));
      case 'back': return base + h * 0.92 * (1 - u ** 3.4) ** 0.55 * lerp(0.9, 1.04, s);
      case 'side': {
        const rise = smooth(0.02, 0.34, s);
        const fall = (1 - clamp((s - 0.34) / 0.66, 0, 1) ** 2.8) ** 0.8;
        return base * (0.35 + 0.65 * rise) + h * rise * fall;
      }
      case 'forward': return base + h * 0.8 * (1 - u ** 2.6) ** 0.8;
      default: return base + h * 0.9 * (1 - u ** 2.2) ** 0.8;
    }
  };
}

/** Hair combed up or back gains height, not width: the sideways share of the lift stays small. */
const lift = (a, v) => (a.curl >= 0.45 ? v * 0.78 : a.flow === 'up' ? 2 + Math.max(0, v - 2) * 0.34 : a.flow === 'back' ? 2 + Math.max(0, v - 2) * 0.5 : a.flow === 'side' ? 2 + Math.max(0, v - 2) * 0.55 : v * 0.8);

function topMass(g, a, cap, rnd) {
  const { plan, hl } = cap;
  const disconnected = plan.kind === 'high' || plan.kind === 'bare';
  const a0 = plan.a0;
  const choppy = (a.flow === 'up' || (a.flow === 'forward' && (a.fringe === 'textured' || a.topLength > 0.35))) && a.curl < 0.45;
  const amp = a.flow === 'up' ? (a.topHeight > 0.4 ? 1.5 + a.topHeight * 9 : 1.9) : 1.6 + a.topLength * 2.5;
  const raw = topProfile(a, a0);
  const t = (u) => Math.min(raw(u), VIEW.headroom - 4 - (choppy ? amp * 1.25 : 4));
  const sideAt = cap.thick(a0);
  const pts = [];
  for (let u = -a0; u <= a0 + 0.01; u += a0 / 12) {
    const k = smooth(0.86, 1, Math.abs(u) / a0);
    const v = lerp(t(u), disconnected ? Math.max(1.2, t(u) * 0.3) : sideAt, k);
    pts.push(g.sk(u, lift(a, v), v));
  }
  const top = curve(pts, 3);
  // Where the top meets the side on the hairline.
  const yS = Math.max(g.hairY + 5, lerp(g.sk(a0)[1], g.hairY, 0.25) + (plan.kind === 'none' || plan.kind === 'low' ? 15 : 7));
  const cR = [innerAt(hl, yS, 1) + 0.4, yS];
  const cL = [innerAt(hl, yS, -1) - 0.4, yS];
  const hasFringe = a.fringe !== 'none';
  const front = hl.poly.filter((p) => p[1] <= yS);
  const roots = [cR, ...front.slice().reverse(), cL];
  const edge = edgeFor(a, rnd, choppy
    ? { tufts: a.flow === 'up' ? (a.topHeight > 0.4 ? 6 : 10) : 9, amp, lean: a.flow === 'up' ? (a.topHeight > 0.4 ? 0.7 : 0.25) : 0.15, ramp: a.flow === 'up' && a.topHeight > 0.4 }
    : { wavy: a.flow === 'back' ? 0.8 : 1 });
  let d = `M${xy(top[0])}${edge(top)}`;
  let f = null;
  if (hasFringe) {
    f = fringeEdge(g, a, hl, rnd, plan);
    d += `L${xy(f.poly[0])}${fringePath(a, f, rnd)}`;
    if (f.kind === 'side') d += `L${xy(mix(cL, [g.edge(g.hairY + 6, -1), g.hairY + 6], 0.6))}`;
  } else {
    d += `L${xy(roots[0])}${smoothTo(thin(roots, 6))}`;
  }
  d += 'Z';
  const poly = [...top, ...(f ? f.poly : roots)];
  return { d, top, roots, f, a0, poly, t };
}

/** Highlight locks: which way the barber combed it. */
function topLocks(g, a, m, rnd) {
  const out = [];
  const lock = (p, w, pk) => {
    const k = p.length;
    return ribbon(p.slice(Math.floor(rnd.r(0, k * 0.14)), k - Math.floor(rnd.r(0, k * 0.16))), w * rnd.r(0.72, 1.3), pk);
  };
  const at = (s, k) => {
    const ang = lerp(-m.a0, m.a0, s);
    return g.sk(ang, lift(a, m.t(ang)) * k, m.t(ang) * k);
  };
  const root = (s, lift = 0) => {
    const q = along(m.roots, 1 - s);
    return [q.p[0], q.p[1] - lift];
  };
  const tall = a.topHeight > 0.4;
  if (a.flow === 'back') {
    // Off the forehead, up and over: every lock leans toward the crown.
    for (const s of tall ? [0.07, 0.19, 0.33, 0.48, 0.64, 0.79, 0.92] : [0.08, 0.22, 0.38, 0.55, 0.72, 0.9]) {
      const q = root(s, 1.5);
      const e = at(0.53 + (s - 0.5) * 0.66, 0.86);
      const b = at(0.5 + (s - 0.5) * 1.02, 0.42);
      out.push(lock(curve([q, [lerp(q[0], b[0], 0.7), lerp(q[1], b[1], 0.55)], b, e], 3), tall ? 3.8 : 2.8, 0.42));
    }
  } else if (a.flow === 'up') {
    for (const s of tall ? [0.1, 0.24, 0.4, 0.57, 0.74, 0.89] : [0.14, 0.3, 0.46, 0.62, 0.78, 0.9]) {
      const q = root(s, 1.5);
      const e = at(clamp(s + 0.05, 0, 0.97), tall ? 1 : 0.8);
      const c = mix(q, e, 0.5);
      const bend = tall ? -5 : -1.5;
      out.push(lock(curve([q, [c[0] + bend, c[1] + 1], e], 3), tall ? 4.4 : 2.4, 0.5));
    }
  } else if (a.flow === 'side') {
    const o = [g.sk(-m.a0 * 0.62)[0], g.hairY - 2];
    const ends = m.f ? [[0.95, 0.15], [0.86, 0.5], [0.97, 0.55], [0.8, 0.82]] : [[0.98, 0.1], [0.96, 0.42], [0.9, 0.62], [0.78, 0.85]];
    ends.forEach(([s, k], i) => {
      const e = at(s, k);
      const mid = at(0.5 - i * 0.02, [0.02, 0.3, 0.56, 0.84][i]);
      if (m.f && i < 2) {
        const tip = along(m.f.poly, [0.04, 0.3][i]).p;
        const c = along(m.f.poly, [0.5, 0.72][i]).p;
        out.push(lock(curve([[o[0] + 3, o[1]], [c[0], lerp(c[1], o[1], 0.62)], mix(tip, c, 0.16)], 3), 3.4, 0.5));
      }
      out.push(lock(curve([[o[0] + i * 2, o[1] - i * 3.2], mid, e], 3), [2.6, 3.2, 3, 2.4][i], 0.5));
    });
  } else if (a.flow === 'forward') {
    const tips = m.f ? m.f.poly : m.roots;
    for (const s of [0.1, 0.24, 0.38, 0.52, 0.66, 0.8, 0.92]) {
      const e = along(tips, 1 - s).p;
      const q = at(lerp(0.47, s, 0.66), rnd.r(0.1, 0.78));
      const e2 = mix([e[0] + 2, e[1]], q, rnd.r(0.08, 0.3));
      out.push(lock(curve([q, [lerp(q[0], e2[0], 0.72), lerp(q[1], e2[1], 0.45)], e2], 3), 2.8, 0.55));
    }
  } else {
    for (const s of [0.1, 0.22, 0.36, 0.64, 0.78, 0.9]) {
      const e = along(m.f ? m.f.poly : m.roots, 1 - s).p;
      const q = at(lerp(0.5, s, 0.5), 0.55);
      out.push(lock(curve([q, at(lerp(0.5, s, 0.92), 0.2), mix(e, q, 0.12)], 3), 2.8, 0.55));
    }
  }
  return light(out.join(''));
}

/** Part line: a fine channel of scalp. */
function partLine(g, a) {
  if (a.part === 'none') return '';
  const s = a.part === 'side' ? -0.56 : 0;
  const x = g.mx + s * g.W * 0.86;
  const q = [x, g.raw.reduce((y, p) => (Math.abs(p[0] - x) < 7 ? Math.min(y, p[1]) : y), g.hairY + 30) + 1];
  const ang = a.part === 'side' ? -33 : 0;
  const e = g.sk(ang, 0);
  return `<path d="M${xy(q)}Q${xy([lerp(q[0], e[0], 0.35), lerp(q[1], e[1], 0.55)])} ${xy(mix(q, e, 0.9))}" class="sp" stroke-width="1.5"/>`;
}

/** Hair left on the sides that covers part of the ear. */
function sideFlaps(g, a, rnd, cap) {
  if (a.sides !== 'medium' && a.sides !== 'long') return '';
  const b = SIDE_T[a.sides] + a.sideBulk * 15;
  const swept = a.flow === 'back';
  const yEnd = lerp(g.earTop, g.earBot, swept ? 0.3 : a.sides === 'long' ? 1.1 : 0.55);
  let d = '';
  const outs = [];
  for (const s of [-1, 1]) {
    const x0 = Math.abs(g.sk(90)[0] - g.mx);
    const X = (v) => g.mx + s * v;
    const outer = curve([g.sk(s * 48, cap.thick(48)), g.sk(s * 72, b * 0.92), [X(x0 + b), g.cY + 3], [X(x0 + b * (swept ? 0.5 : 0.8) + 1), lerp(g.cY, yEnd, 0.7)], [X(x0 - 1), yEnd + 3]], 3);
    const inner = curve([[X(x0 - 1), yEnd + 3], [X(x0 - 7), yEnd - 3], [innerAt(cap.hl, g.eyeY, s), g.eyeY + 2], [innerAt(cap.hl, g.browY, s), g.browY], [innerAt(cap.hl, lerp(g.hairY, g.browY, 0.35), s), lerp(g.hairY, g.browY, 0.35)]], 3);
    const poly = s > 0 ? outer : [...outer].reverse();
    const rest = s > 0 ? inner : [...inner].reverse();
    const e = edgeFor(a, rnd, a.curl < 0.2 && !swept ? { tufts: 4, amp: 2, lean: 0.55, taper: true } : {});
    if (s > 0) d += `M${xy(poly[0])}${e(poly)}${plainEdge(rest)}Z`;
    else d += `M${xy(rest[0])}${plainEdge(rest)}${e(poly)}Z`;
    outs.push({ s, outer, inner });
  }
  let over = '';
  if (a.curl >= 0.45) over = outs.map((o) => curlMarks([...o.outer, ...o.inner], a, rnd, { margin: 2.5 })).join('');
  else over = light(outs.map(({ outer, inner }) => [0.35, 0.7].map((f) => ribbon(between(outer, [...inner].reverse(), f).slice(swept ? 1 : 3, 11), 2.4)).join('')).join(''));
  return hair(d) + over;
}

// ---------------------------------------------------------------------------------------------------------------
// Long hair
// ---------------------------------------------------------------------------------------------------------------

function lengthY(g, a) {
  return {
    short: g.earBot, nape: lerp(g.mouthY, g.chinY, 0.35), jaw: g.chinY - 5, shoulder: g.chinY + 38, long: Math.min(g.bottom - 14, g.chinY + 84),
  }[a.backLength];
}

/** Inner and outer edges of the hair falling on one side (top to bottom). */
function curtainSide(g, a, s, { tucked = false } = {}) {
  const b = a.sideBulk * 20;
  const t = 5 + a.topHeight * 30;
  const L = lengthY(g, a);
  const px = g.mx + (a.part === 'side' ? -g.W * 0.44 : 0);
  const X = (v) => g.mx + s * v;
  const ex = (y) => Math.abs(g.edge(y, s) - g.mx);
  const far = a.part === 'side' && s > 0 ? 1.15 : 1;
  const wide = g.W + 5 + b;
  const crown = [px, g.sk((a.part === 'side' ? -26 : 0), t * 0.8)[1]];
  const outer = [crown];
  if (a.part === 'side' && s > 0) outer.push(g.sk(-2, t * 1.02));
  outer.push(g.sk(s * 30, t * far), g.sk(s * 54, (t * 0.8 + b * 0.3) * far), g.sk(s * 75, 4 + b * 0.75), [X(wide), g.cY + 14]);
  const inner = [];
  const long = L > g.chinY + 10;
  if (!long) {
    const bow = a.backLength === 'jaw' ? 2 : 0;
    outer.push([X(wide + bow), lerp(g.cY + 14, L, 0.62)], [X(wide - 3 + bow), L]);
  } else {
    outer.push([X(wide + 1), lerp(g.cY, g.chinY, 0.62)], [X(Math.max(g.neckHalf + 20, wide - 1)), g.chinY + 6], [X(Math.max(g.neckHalf + 24, wide + 2)), lerp(g.chinY, L, 0.62)], [X(Math.max(g.neckHalf + 18, wide - 5)), L]);
  }
  const hx = g.edge(lerp(g.hairY, g.browY, 0.45), s);
  if (tucked) {
    inner.push(...hairline(g)[s < 0 ? 'L' : 'R'].slice(1).reverse());
  } else {
    inner.push([px, g.hairY - 1]);
    if (a.part === 'side' && s > 0) inner.push([lerp(px, hx, 0.35), g.hairY + 2], [lerp(px, hx, 0.75), lerp(g.hairY, g.browY, 0.4)]);
    else inner.push([lerp(px, hx, 0.55), lerp(g.hairY, g.browY, 0.22)]);
    inner.push([X(ex(g.browY) - 2.5), g.browY - 2], [X(ex(g.eyeY + 8) - 1.5), g.eyeY + 10]);
  }
  const yM = lerp(g.noseBase, g.mouthY, 0.6);
  if (!tucked) {
    if (L > yM) inner.push([X(ex(yM) - 4.5), yM]);
    if (long) inner.push([X(Math.max(g.neckHalf - 2, ex(g.chinY - 9) + 1)), g.chinY - 2], [X(g.neckHalf + 1), lerp(g.chinY, L, 0.5)], [X(g.neckHalf + 4), L - 1]);
    else if (L > yM + 4) inner.push([X(ex(L - 4) - 3), L - 1]);
  }
  return { s, outer: curve(outer, 3), inner: curve(inner, 3), L, long };
}

function tipEdge(a, from, to, rnd, long) {
  const mid = mix(from, to, 0.5);
  const poly = curve([from, [mid[0], mid[1] + (long ? 4 : 1)], to], 2);
  if (a.curl >= 0.45) return scallopEdge(poly, lerp(6, 3.2, smooth(0.45, 1, a.curl)), rnd);
  if (a.fringe === 'textured' || a.topLength > 0.55 && long) return tuftEdge(poly, 3, 5, 0.15, rnd, false);
  return blunt(poly, rnd);
}

function longHair(g, a, rnd, opts = {}) {
  const L = curtainSide(g, a, -1, opts);
  const R = curtainSide(g, a, 1, opts);
  const wav = (p, k = 1, grow = 'end') => (a.curl >= 0.2 && a.curl < 0.45 ? wave(p, lerp(1.2, 3.2, smooth(0.2, 0.45, a.curl)) * k, 30, 0.6, grow) : p);
  const e = edgeFor({ ...a, curl: a.curl >= 0.45 ? a.curl : 0 }, rnd, { r: lerp(10, 4, smooth(0.45, 1, a.curl)) });
  const Lo = wav([...L.outer]).reverse();
  const Ro = wav([...R.outer]);
  const Li = wav(L.inner, 0.7);
  const Ri = [...wav(R.inner, 0.7)].reverse();
  const end = (x) => x[x.length - 1];
  const d = `M${xy(Lo[0])}${e(Lo)}${e(Ro)}${tipEdge(a, end(Ro), Ri[0], rnd, R.long)}${plainEdge(Ri)}L${xy(Li[0])}${plainEdge(Li)}${tipEdge(a, end(Li), Lo[0], rnd, L.long)}Z`;
  // Back layer, behind the neck.
  const yB = Math.min(L.L - 3, g.bottom - 18);
  const bw = Math.abs(end(L.outer)[0] - g.mx) - 2;
  const back = L.L > g.chinY - 30
    ? `<path d="M${xy([g.mx - g.W * 0.9, g.cY])}L${xy([g.mx - bw, yB])}${blunt(curve([[g.mx - bw, yB], [g.mx, yB + 3], [g.mx + bw, yB]].reverse(), 4).reverse(), rnd)}L${xy([g.mx + g.W * 0.9, g.cY])}Z" class="hb"/>`
    : '';
  let over = '';
  if (a.curl >= 0.45) {
    over = ringlets(L, R, a, rnd);
  } else {
    const fr = a.topLength > 0.5 ? [0.2, 0.42, 0.66, 0.86] : [0.28, 0.6, 0.84];
    over = light([L, R].map((c, k) => fr.map((f, i) => {
      const p = wav(strand(g, c, f));
      const a0 = [0.06, 0.24, 0.1, 0.3][i % 4];
      const a1 = [0.93, 0.97, 0.82, 0.94][(i + k) % 4];
      return ribbon(p.slice(Math.round(a0 * p.length), Math.round(a1 * p.length)), [3.2, 2.6, 3.4, 2.2][i % 4], 0.5);
    }).join('')).join(''));
  }
  return { behind: back, front: hair(d) + over, L, R };
}

/** A strand lying between the two edges of a curtain, matched by height so it never leaves the hair. */
function strand(g, c, f) {
  const cut = (p) => {
    const i = p.findIndex((q, k) => k > 4 && q[1] > g.browY + 4);
    return [p.slice(0, i + 1), p.slice(i)];
  };
  const [o1, o2] = cut(c.outer);
  const [i1, i2] = cut(c.inner);
  return [...between(o1, i1, f, 12), ...between(o2, i2, f, 16).slice(1)];
}

/** Long curls keep the same ring marks as short ones, larger and looser. */
function ringlets(L, R, a, rnd) {
  const c = smooth(0.45, 1, a.curl);
  return [L, R].map((q) => curlMarks([...q.outer, ...[...q.inner].reverse()], a, rnd, { margin: lerp(5, 3.5, c), gap: lerp(14.5, 9, c) })).join('');
}

/** Fringe laid over long hair. */
function longFringe(g, a, rnd, hl) {
  if (a.fringe === 'none') return '';
  const t = 4 + a.topHeight * 26;
  const f = fringeEdge(g, a, hl, rnd);
  const first = f.poly[0];
  const last = f.poly[f.poly.length - 1];
  const crown = curve([last, [g.edge(g.hairY + 12, -1) + 1, g.hairY + 8], g.sk(-26, t * 0.2), g.sk(0, t * 0.45), g.sk(26, t * 0.2), [g.edge(g.hairY + 12, 1) - 1, g.hairY + 8], first], 3);
  const locks = [];
  for (const s of [0.1, 0.25, 0.4, 0.56, 0.72, 0.88]) {
    const e = along(f.poly, 1 - s).p;
    const q = along(crown, lerp(0.5, s, 0.42)).p;
    locks.push(ribbon(curve([mix(q, e, 0.12), [lerp(q[0], e[0], 0.75), lerp(q[1], e[1], 0.45)], mix(e, q, 0.1)], 3), 2.6, 0.55));
  }
  const poly = [...crown, ...f.poly];
  return hair(`M${xy(crown[0])}${plainEdge(crown)}${fringePath(a, f, rnd)}Z`) + (a.curl >= 0.45 ? curlMarks(poly, a, rnd) : light(locks.join('')));
}

// ---------------------------------------------------------------------------------------------------------------
// Ropes: braids, locs, twists
// ---------------------------------------------------------------------------------------------------------------

const ROPE = { braids: { w: 7.2 }, locs: { w: 8 }, twists: { w: 6.4 } };

function rope(poly, kind, w, rnd, bare = false) {
  const pts = resample(poly, Math.max(4, Math.round(lengths(poly).at(-1) / (bare ? 26 : 17))));
  const d = `M${xy(pts[0])}${smoothTo(pts)}`;
  const acc = lengths(poly);
  const total = acc[acc.length - 1];
  const step = kind === 'braids' ? 8.6 : kind === 'twists' ? 5.6 : 11;
  let m = '';
  for (let s = step * 0.8; s < total - 1 && !bare; s += step) {
    const q = along(poly, s / total, acc);
    const P = (u, v) => [q.p[0] + q.n[0] * u + q.t[0] * v, q.p[1] + q.n[1] * u + q.t[1] * v];
    const h = w * 0.36;
    const rel = (pts) => pts.map((p, i) => (i ? `l${n(p[0] - pts[i - 1][0])} ${n(p[1] - pts[i - 1][1])}` : `M${xy(p)}`)).join('');
    if (kind === 'braids') m += rel([P(h, -1.9), P(0, 1.1), P(-h, -1.9)]);
    else if (kind === 'twists') m += rel([P(h, -2), P(-h, 2)]);
    else if (rnd() < 0.8) {
      const k = rnd.r(-0.3, 0.6) * h;
      m += `M${xy(P(k - h * 0.7, 0))}q${n(h * 0.7)} 1.4 ${n(h * 1.2)} 0`;
    }
  }
  return { d, m, end: pts[pts.length - 1] };
}

const paintRopes = (list, w, kind) => {
  // Each rope is edged in the light tone so neighbours separate, drawn in order so they overlap like real ones.
  const bodies = list.map((r) => `<path d="${r.d}" class="ro" stroke-width="${n(w + 1.5)}"/><path d="${r.d}" class="rh" stroke-width="${n(w)}"/>`).join('');
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${bodies}</g>` + marks(list.map((r) => r.m).join(''), kind === 'locs' ? 1 : 1.15, kind === 'locs' ? 0.75 : 0.95);
};

function hangingRopes(g, a, id, rnd) {
  const kind = a.special;
  const w = ROPE[kind].w;
  const cap = scalpCap(g, { ...a, sides: 'medium', sideBulk: 0.15, fade: 'none' }, id, rnd, { t: 4, burns: false });
  const side = { ...a, sideBulk: Math.min(a.sideBulk, 0.6), topHeight: Math.min(0.3, a.topHeight), part: a.part };
  const back = [];
  const front = [];
  const Lmax = lengthY(g, a);
  const pulled = a.flow === 'back';
  for (const s of [-1, 1]) {
    const c = curtainSide(g, side, s, {});
    const fr = pulled ? [0.06, 0.34, 0.64] : [0.05, 0.27, 0.49, 0.71, 0.92];
    fr.forEach((f, i) => {
      const p = strand(g, c, f);
      const cut = p.slice(0, p.length - Math.round(rnd.r(0, 2.4)));
      front.push({ f, s, r: rope(wave(cut, 0.8, 40, rnd.r(0, 6)), kind, w, rnd), i });
    });
  }
  const crownOf = (s) => {
    const c = curtainSide(g, side, s, {});
    const cut = (p) => p.slice(0, Math.max(3, p.findIndex((q, i) => i > 4 && q[1] > g.browY)));
    return { o: cut(c.outer), i: cut(c.inner) };
  };
  const [cl, cr] = [crownOf(-1), crownOf(1)];
  const under = hair(`M${xy(cl.i.at(-1))}L${xy(cl.o.at(-1))}${plainEdge([...cl.o].reverse())}${plainEdge(cr.o)}L${xy(cr.i.at(-1))}${plainEdge([...cr.i].reverse())}${plainEdge(cl.i)}Z`);
  const bw = g.neckHalf + 20;
  for (let x = -bw; x <= bw; x += w * 1.15) if (Math.abs(x) > g.neckHalf - 4) back.push(rope([[g.mx + x * 0.9, g.cY + 10], [g.mx + x, g.chinY], [g.mx + x, Lmax - 4 - rnd.r(0, 8)]], kind, w, rnd, true));
  // Inner strands first, outer last, both sides balanced.
  front.sort((p, q) => q.f - p.f);
  return {
    behind: paintRopes(back, w, kind),
    back: '',
    cap: cap.svg,
    defs: cap.defs,
    front: under + paintRopes(front.map((o) => o.r), w, kind),
  };
}

/** Short ropes standing off or falling from the top, over faded or short sides. */
function shortRopes(g, a, id, rnd) {
  const kind = a.special;
  const w = ROPE[kind].w * lerp(0.76, 1, smooth(0.25, 0.5, a.topLength));
  const cap = scalpCap(g, a, id, rnd, { t: 3 });
  const a0 = cap.plan.a0 + 4;
  const len = 4 + a.topLength * 20 + a.topHeight * 8;
  const falls = a.fringe !== 'none' || a.flow === 'forward' || a.flow === 'down';
  const list = [];
  const row = (k, rootT, l, droop, spread) => {
    for (let i = 0; i < k; i++) {
      const u = lerp(-1, 1, k === 1 ? 0.5 : i / (k - 1));
      const ang = u * a0 * spread + rnd.r(-2, 2);
      const q = g.sk(ang, rootT);
      const ll = l * rnd.r(0.82, 1.04);
      const up = g.sk(ang * 1.04, rootT + ll * (1 - 0.45 * Math.abs(u)), rootT + ll);
      const e = [up[0] + u * droop * 0.5 + rnd.r(-1.5, 1.5), up[1] + droop * Math.abs(u) ** 1.3 * (l * 0.09)];
      const mid = [lerp(q[0], up[0], 0.62), lerp(q[1], up[1], 0.66)];
      list.push(rope(curve([q, mid, e], 2), kind, w, rnd));
    }
  };
  const lim = VIEW.headroom - 8 - w;
  const k0 = Math.round(76 / w);
  row(k0, -3, Math.min(lim, len), 8, 1);
  row(k0 - 1, -9, Math.min(lim, len) * 0.72, 5, 0.9);
  const front = [];
  const k = Math.round(62 / w);
  for (let i = 0; i < k; i++) {
    const u = lerp(-1, 1, i / (k - 1));
    const xr = (g.edge(g.hairY + 9, 1) - g.mx) * 0.97;
    const root = [g.mx + u * xr * 0.8, g.hairY - 9 + Math.abs(u) * 5];
    if (falls) {
      const drop = lerp(8, g.browY + 2 - g.hairY, a.fringe === 'none' ? 0.3 : a.fringeLength) * rnd.r(0.82, 1.03);
      front.push(rope(curve([root, [g.mx + u * xr * 0.98 + u * 1.5, g.hairY - 5], [g.mx + u * xr * 1.03, g.hairY + drop]], 2), kind, w, rnd));
    } else {
      const e = g.sk(u * a0 * 0.8, 2 + len * 0.3);
      front.push(rope(curve([[g.mx + u * xr * 0.86, g.hairY + 1 + Math.abs(u) ** 2 * 6], mix(root, e, 0.4), [e[0] + rnd.r(-2, 2), e[1]]], 2), kind, w, rnd));
    }
  }
  const order = front.map((r, i) => ({ r, k: Math.abs(i - (k - 1) / 2) })).sort((p, q) => q.k - p.k).map((o) => o.r);
  return { back: '', cap: cap.svg, defs: cap.defs, front: paintRopes(list, w, kind) + paintRopes(order, w, kind) };
}

/** Cornrows: woven rows running back from the hairline with clean scalp between them. */
function cornrows(g, a, id, rnd) {
  const cap = scalpCap(g, { ...a, sides: a.sides === 'medium' || a.sides === 'long' ? 'short' : a.sides }, id, rnd, { t: 2.5 });
  const { hl, plan } = cap;
  const all = plan.kind === 'none' || plan.kind === 'low';
  const k = all ? 9 : 7;
  const yS = all ? g.browY - 4 : Math.max(g.hairY + 7, plan.y1 - 2);
  const root = hl.poly.filter((p) => p[1] <= yS);
  const rows = [];
  let gaps = '';
  const way = (s, lift = 0) => {
    const q = along(root, s).p;
    const ang = lerp(-1, 1, s) * (all ? 74 : plan.a0);
    const e = g.sk(ang * 0.82, lift);
    const far = g.sk(ang * 0.34, 1);
    return curve([q, mix(q, e, 0.55), mix(e, far, 0.35)], 2);
  };
  for (let i = 0; i < k; i++) rows.push(rope(way((i + 0.5) / k, 2), 'braids', 7.4, rnd));
  for (let i = 1; i < k; i++) gaps += line(way(i / k, 2), 5);
  const bumps = [];
  for (let u = -plan.a0; u <= plan.a0; u += 4) bumps.push(g.sk(u, 1));
  const silhouette = `M${xy(bumps[0])}${scallopEdge(bumps, 5.4, rnd)}${smoothTo([bumps.at(-1), ...thin(root, 6).reverse()])}Z`;
  const layers = {
    back: '', defs: cap.defs, cap: cap.svg,
    front: hair(silhouette) + `<path d="${gaps}" class="sp" stroke-width="2.2"/>` + marks(rows.map((r) => r.m).join(''), 1.4, 1),
  };
  if (LONG_BACK[a.backLength]) {
    const w = 5.8;
    const bw = g.neckHalf + 19;
    const list = [];
    for (let x = -bw; x <= bw; x += w * 1.15) list.push(rope(curve([[g.mx + x * 0.92, g.cY + 4], [g.mx + x * 1.02, g.chinY - 4], [g.mx + x, lengthY(g, a) - 2 - rnd.r(0, 7)]], 3), 'braids', w, rnd));
    layers.back = paintRopes(list, w, 'braids');
  }
  return layers;
}

// ---------------------------------------------------------------------------------------------------------------
// Shapes with their own silhouette
// ---------------------------------------------------------------------------------------------------------------

function afro(g, a, id, rnd) {
  const aa = { ...a, curl: Math.max(a.curl, 0.8) };
  const faded = a.sides === 'skin' || a.sides === 'faded' || a.fade !== 'none';
  const cap = scalpCap(g, a, id, rnd, { t: 3 });
  const t = 5 + a.topHeight * 38;
  const b = faded ? 2 : 4 + Math.max(a.sideBulk, a.topHeight * 0.6) * 34;
  const r = lerp(3.2, 4.6, a.topLength);
  let outer;
  if (faded) {
    const a0 = cap.plan.a0 + 6;
    const pts = [];
    for (let u = -a0; u <= a0 + 0.1; u += a0 / 10) pts.push(g.sk(u, lerp(t, 1.6, smooth(0.45, 1, Math.abs(u) / a0))));
    outer = curve(pts, 3);
  } else {
    const yEnd = lerp(g.earTop, g.earBot, lerp(0.35, 1.05, clamp(b / 30, 0, 1)));
    const side = (s) => [g.sk(s * 92, b), [g.mx + s * (g.W + b * 0.86), lerp(g.cY, yEnd, 0.6) + 3], [g.mx + s * (g.W + b * 0.34), yEnd + 7], [g.edge(yEnd, s) - s * 1, yEnd + 2]];
    const pts = [];
    for (let u = -80; u <= 80; u += 10) pts.push(g.sk(u, lerp(t, b, smooth(15, 85, Math.abs(u))), t));
    outer = curve([...side(-1).reverse(), ...pts, ...side(1)], 3);
  }
  const hlp = cap.hl.poly.filter((p) => p[1] <= outer[outer.length - 1][1]);
  const inner = [outer[outer.length - 1], ...thin(hlp, 5).reverse(), outer[0]];
  const d = `M${xy(outer[0])}${scallopEdge(outer, r, rnd)}${scallopEdge(inner, r * 0.72, rnd)}Z`;
  const poly = [...outer, ...inner];
  return { back: '', cap: cap.svg, defs: cap.defs, front: hair(d) + curlMarks(poly, aa, rnd, { margin: 3.5, gap: 8.6 }) };
}

function flatTop(g, a, id, rnd) {
  const cap = scalpCap(g, a, id, rnd, { t: 2 });
  const a0 = cap.plan.a0 + 2;
  const h = clamp(7 + a.topHeight * 37, 7, VIEW.headroom - 6);
  const y = g.topY - h;
  const base = g.sk(a0, 1.5);
  const bw = Math.abs(base[0] - g.mx);
  const tw = Math.min(g.W + 3 + a.sideBulk * 6, bw + h * 0.16 + 3);
  const X = (v) => g.mx + v;
  const c = 4;
  const side = (s) => [[X(s * bw), base[1]], [X(s * (bw + tw) * 0.5), lerp(base[1], y, 0.5)], [X(s * tw), y + c]];
  const grain = a.curl >= 0.45;
  const e = (p) => (grain ? scallopEdge(p, 2.2, rnd) : plainEdge(p));
  const topLine = curve([[X(-tw + c), y], [g.mx, y - 0.8], [X(tw - c), y]], 4);
  const yS = Math.max(g.hairY + 6, cap.plan.kind === 'high' ? g.hairY + 7 : g.hairY + 13);
  const roots = [[innerAt(cap.hl, yS, 1), yS], ...cap.hl.poly.filter((p) => p[1] <= yS).reverse(), [innerAt(cap.hl, yS, -1), yS]];
  const L = side(-1);
  const R = side(1).reverse();
  const d = `M${xy(L[0])}${e(L)}Q${xy([X(-tw), y])} ${xy(topLine[0])}${e(topLine)}Q${xy([X(tw), y])} ${xy(R[0])}${e(R)}L${xy(roots[0])}${plainEdge(roots, 6)}Z`;
  const poly = [...L, ...topLine, ...R, ...roots];
  const over = grain
    ? curlMarks(poly, { ...a, curl: Math.max(0.8, a.curl) }, rnd, { margin: 3.5, gap: 8.4 })
    : light([-0.78, -0.48, -0.16, 0.16, 0.48, 0.78].map((u) => ribbon(curve([[X(u * bw * 0.86), g.hairY - 2 + Math.abs(u) * 4], [X(u * (bw + tw) * 0.48), lerp(g.hairY, y, 0.5)], [X(u * tw * 0.95), y + 4]], 3), 2.6)).join(''));
  return { back: '', cap: cap.svg, defs: cap.defs, front: hair(d) + over };
}

function mohawk(g, a, id, rnd) {
  const cap = scalpCap(g, { ...a, sides: a.sides === 'medium' || a.sides === 'long' ? 'short' : a.sides }, id, rnd, { t: 1, plan: { ...fadePlan(g, { ...a, sides: 'skin', fade: 'high' }), y1: g.topY - 34, y2: lerp(g.browY, g.earTop, 0.3) } });
  const h = clamp(13 + a.topHeight * 28, 13, 39);
  const half = lerp(30, 35, a.sideBulk);
  const yH = (x) => cap.hl.poly.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b), cap.hl.poly[0])[1];
  // A standing wall of hair from the hairline back: near-vertical sides, slightly fuller at the crest.
  const crest = g.topY - h;
  const sideY = (k) => lerp(yH(g.mx + half * 0.9), crest, k);
  const wall = a.curl >= 0.45
    ? [[0.94, 0], [1.1, 0.26], [1.14, 0.5], [1.06, 0.72], [0.72, 0.94]]
    : [[0.94, 0], [1.12, 0.24], [0.98, 0.46], [0.78, 0.7], [0.56, 0.92]];
  const pts = [...wall.map(([u, k]) => [-u, k]), [0, 1.03], ...wall.slice().reverse()].map(([u, k]) => [g.mx + u * half, sideY(k)]);
  const top = curve(pts, 3);
  const e = (p) => {
    if (a.curl >= 0.45) return scallopEdge(p, lerp(6, 3.4, smooth(0.45, 1, a.curl)), rnd);
    const k = Math.round(p.length * 0.3);
    return plainEdge(p.slice(0, k + 1)) + tuftEdge(p.slice(k, -k), 5, 6, 0, rnd) + plainEdge(p.slice(-k - 1));
  };
  const roots = [[g.mx + half * 0.86, yH(g.mx + half * 0.86)], [g.mx, g.hairY + 1.5], [g.mx - half * 0.86, yH(g.mx - half * 0.86)]];
  const d = `M${xy(top[0])}${e(top)}L${xy(roots[0])}${plainEdge(curve(roots, 3))}Z`;
  const poly = [...top, ...roots];
  const over = a.curl >= 0.45
    ? curlMarks(poly, a, rnd, { margin: 3 })
    : light([-0.62, -0.2, 0.24, 0.64].map((u) => ribbon(curve([[g.mx + u * half * 0.75, g.hairY - 1], [g.mx + u * half * 0.9 - 2, lerp(g.hairY, g.topY - h, 0.5)], [g.mx + u * half, g.topY - h * 0.82]], 3), 3)).join(''));
  return { back: backHair(g, a, rnd), cap: cap.svg, defs: cap.defs, front: hair(d) + over };
}

function waves(g, a, id, rnd) {
  const cap = scalpCap(g, a, id, rnd, { t: 1.6 });
  // Ripples run in rings around the crown, so from the front they stack up behind the hairline.
  let d = '';
  const clipY = cap.plan.kind === 'none' ? g.earTop - 4 : lerp(cap.plan.y1, cap.plan.y2, 0.45);
  const spanY = g.hairY - g.topY;
  const k = 5;
  for (let i = 0; i < k + 5; i++) {
    const off = (i + 0.55) * (spanY / k);
    const arc = [];
    for (let u = -96; u <= 96; u += 4) {
      const p = g.sk(u, -off * 0.8, -off);
      const y = p[1];
      if (y > clipY) continue;
      const inn = innerAt(cap.hl, Math.max(y, g.hairY + 0.1), Math.sign(p[0] - g.mx) || 1);
      const hl = y < g.hairY || Math.abs(p[0] - g.mx) > Math.abs(inn - g.mx) + 1;
      if (hl) arc.push(p); else arc.push(null);
    }
    let run = [];
    const flush = () => {
      if (run.length > 2) d += line(wave(curve(run, 2), 1.15, 9, i * 1.9), 2.6);
      run = [];
    };
    for (const p of arc) if (p) run.push(p); else flush();
    flush();
  }
  return { back: '', cap: cap.svg, defs: cap.defs, front: marks(d, 1.5, 0.95) };
}

function bun(g, a, id, rnd) {
  const low = a.topHeight < 0.2 && a.backLength !== 'short';
  if (a.sides === 'long' && !LONG_BACK[a.backLength]) a = { ...a, sides: 'short', sideBulk: 0.3 };
  const loose = a.sides === 'long' && LONG_BACK[a.backLength] && a.part !== 'none';
  const cap = scalpCap(g, a, id, rnd, { t: 2.5 });
  const pulled = { ...a, flow: 'back', topHeight: Math.min(a.topHeight, 0.3) * 0.5, topLength: 0.25, fringe: 'none', part: 'none', curl: Math.min(a.curl, 0.15) };
  const m = topMass(g, pulled, { ...cap, plan: { ...cap.plan, a0: cap.plan.kind === 'none' ? 80 : cap.plan.a0 } }, rnd);
  const puff = a.curl >= 0.6;
  const r = puff ? 20 : 12 + a.topLength * (low ? 6 : 4);
  const y = low ? lerp(g.mouthY, g.chinY, 0.6) : Math.max(g.topY - r * (puff ? 0.62 : 0.72), g.top + r + 5);
  const kx = low ? g.mx + g.neckHalf + 5 : g.mx;
  const ring = [];
  for (let u = 0; u <= 360; u += 15) {
    const q = (u * Math.PI) / 180;
    ring.push([kx + Math.sin(q) * r * (puff ? 1.32 : 1.14), y - Math.cos(q) * r]);
  }
  let knob = hair(`M${xy(ring[0])}${a.curl >= 0.45 ? scallopEdge(ring, 4, rnd) : plainEdge(ring, 5)}Z`);
  if (a.curl >= 0.45) knob += curlMarks(ring, a, rnd, { margin: 3.5 });
  else {
    knob += light(ribbon(curve([[kx - r * 0.95, y + 2], [kx - r * 0.3, y - r * 0.72], [kx + r * 0.72, y - r * 0.3]], 2), 3) + ribbon(curve([[kx - r * 0.5, y + r * 0.5], [kx + r * 0.15, y - r * 0.18], [kx + r * 0.98, y + 1]], 2), 2.8));
  }
  const strands = [];
  for (const s of [0.06, 0.2, 0.34, 0.5, 0.66, 0.8, 0.94]) {
    const q = along(m.roots, 1 - s).p;
    const e = [g.mx + (s - 0.5) * r * (low ? 2.6 : 1.1), g.topY + (low ? -2 : 1)];
    const bow = g.sk(lerp(-m.a0, m.a0, s) * 0.72, 0);
    strands.push(ribbon(curve([[q[0], q[1] - 2], mix(mix(q, e, 0.5), bow, 0.35), e], 3), 2.3, 0.4));
  }
  const tie = low ? '' : `<path d="M${xy([g.mx - r * 0.62, g.topY + 0.5])}Q${xy([g.mx, g.topY + 4])} ${xy([g.mx + r * 0.62, g.topY + 0.5])}" class="hs" stroke-width="2.4"/>`;
  let long = { behind: '', front: '' };
  if (loose) long = longHair(g, { ...a, topHeight: 0, part: 'none' }, rnd, { tucked: true });
  return { behind: long.behind, back: low ? knob : '', cap: cap.svg, defs: cap.defs, front: (low ? '' : knob) + long.front + hair(m.d) + light(strands.join('')) + tie };
}

/** Length left at the back, seen either side of the neck. */
function backHair(g, a, rnd) {
  const mullet = a.special === 'mullet';
  if (a.backLength === 'short' && !mullet) return '';
  if (a.backLength === 'nape' && !mullet) {
    const y = g.chinY + 7;
    const w = g.neckHalf + 4 + a.sideBulk * 3;
    const half = (q) => `M${xy([g.mx + q * (w + 6), g.earBot - 8])}C${xy([g.mx + q * (w + 4), lerp(g.earBot, y, 0.5)])} ${xy([g.mx + q * w, y - 9])} ${xy([g.mx + q * (g.neckHalf - 1), y])}V${n(g.earBot - 8)}Z`;
    const d = half(-1) + half(1);
    return `<path d="${d}" class="hb"/>`;
  }
  const L = Math.max(lengthY(g, { backLength: a.backLength === 'short' ? 'jaw' : a.backLength }), g.chinY + (mullet ? 16 : 0));
  const wT = g.W * 0.82;
  const w = g.neckHalf + 15 + a.sideBulk * 8;
  const side = (s) => [[g.mx + s * wT, g.cY + 6], [g.mx + s * (w + 5), lerp(g.cY, g.chinY, 0.72)], [g.mx + s * (w + 1), g.chinY + 4], [g.mx + s * (w + 9), L]];
  const Lp = curve(side(-1), 3).reverse();
  const Rp = curve(side(1), 3);
  const tip = curve([[g.mx + w + 9, L], [g.mx + w * 0.5, L + 4], [g.mx, L + 5], [g.mx - w * 0.5, L + 4], [g.mx - w - 9, L]], 3);
  const e = edgeFor(a, rnd, { lambda: 20 });
  const tips = a.curl >= 0.45 ? scallopEdge(tip, 5.5, rnd) : tuftEdge(tip, 9, 6, -0.2, rnd, false);
  const d = `M${xy(Lp[0])}${e(Lp)}L${xy(Rp[0])}${e(Rp)}${tips}Z`;
  const poly = [...Lp, ...Rp, ...tip];
  let over = '';
  if (a.curl >= 0.45) over = curlMarks(poly, a, rnd, { margin: 3.5 });
  else {
    const rs = [];
    for (const s of [-1, 1]) for (const f of [0.55, 0.8]) {
      const p = curve(side(s).map(([x, y]) => [lerp(g.mx, x, f + 0.08), y + 1]), 3);
      rs.push(ribbon(wave(p.slice(8, -2), a.curl > 0.2 ? 1.4 : 0.4, 24, 1), 2.8));
    }
    over = light(rs.join(''));
  }
  return hair(d) + over;
}

// ---------------------------------------------------------------------------------------------------------------

/** Clipper cut: no top mass, just dense short hair with an honest hairline. */
function buzz(g, a, id, rnd) {
  const bald = a.sides === 'skin' && a.fade === 'none';
  if (bald) {
    const cap = scalpCap(g, a, id, rnd, { t: 0, bare: 0.1 });
    const s = [[-26, -5], [-14, -6.5], [0, -7]].map(([u, t]) => g.sk(u - 8, t));
    return { back: '', cap: cap.svg, defs: '', front: `<path d="${line(curve(s, 3))}" class="l" stroke-width="1.3" opacity=".3"/>` };
  }
  const cap = scalpCap(g, a, id, rnd, { t: 0.8 + a.topLength * 6 + a.topHeight * 6, tone: lerp(0.7, 1, clamp(a.topLength * 5, 0, 1)) });
  const top = [];
  for (let u = -62; u <= 62; u += 8) top.push(g.sk(u, -1.5));
  const poly = [...top, ...cap.hl.poly.filter((p) => p[1] < g.hairY + 12).reverse()];
  let d = '';
  for (const p of scatter(poly, 4.1, rnd, 1)) {
    const dx = (p[0] - g.mx) * 0.02;
    d += `M${xy(p)}l${n(dx)} 1.2`;
  }
  return { back: '', cap: cap.svg, defs: cap.defs, front: marks(d, 0.9, 0.7) };
}

function standard(g, a, id, rnd) {
  const over = (a.sides === 'long' || (a.sides === 'medium' && LONG_BACK[a.backLength])) && a.special !== 'mullet';
  if (over && a.backLength !== 'short' && a.backLength !== 'nape') {
    const tucked = a.flow === 'back' && a.part === 'none' && a.fringe === 'none';
    const cap = scalpCap(g, { ...a, sides: 'short', fade: 'none' }, id, rnd, { t: 3, burns: a.flow === 'back' });
    if (tucked) {
      const m = topMass(g, a, { ...cap, plan: { ...cap.plan, a0: 82 } }, rnd);
      const b = backHair(g, { ...a, sideBulk: 0.4 + a.sideBulk, special: 'mullet' }, rnd);
      return { back: b, cap: cap.svg, defs: cap.defs, front: hair(m.d) + (a.curl >= 0.45 ? curlMarks(m.poly, a, rnd) : topLocks(g, a, m, rnd)) };
    }
    const lh = longHair(g, a, rnd);
    const fringe = longFringe(g, a, rnd, cap.hl);
    return { behind: lh.behind, back: '', cap: cap.svg, defs: cap.defs, front: lh.front + (a.fringe === 'none' ? partLine(g, a) : fringe) };
  }
  if (a.topLength < 0.13 && a.topHeight < 0.16 && a.fringe === 'none' && !(a.curl >= 0.45 && a.topHeight > 0.08)) {
    const z = buzz(g, a, id, rnd);
    return { ...z, back: backHair(g, a, rnd) };
  }
  const cap = scalpCap(g, a, id, rnd, { t: 2 });
  const m = topMass(g, a, cap, rnd);
  let strands = a.curl >= 0.45 ? curlMarks(m.poly, a, rnd) : topLocks(g, a, m, rnd);
  if (a.sides === 'short' && a.fade === 'none' && a.curl < 0.45) {
    // Scissored sides: a little combed-down grain, so they read as hair and not as a helmet.
    strands += light([-1, 1].flatMap((s) => [0.3, 0.68].map((f, i) => {
      const y0 = lerp(g.hairY, g.browY, 0.62 + i * 0.16);
      const p = [0, 0.33, 0.66, 1].map((k) => {
        const y = lerp(y0, lerp(g.earTop, g.earBot, 0.16), k);
        return [lerp(innerAt(cap.hl, y, s), g.headX(y, s) + s * 2, f), y];
      });
      return ribbon(curve(p, 3), 1.9);
    })).join(''));
  }
  const part = a.fringe === 'curtain' || a.fringe === 'textured' || a.fringe === 'straight' || (a.fringe === 'side' && a.part === 'none') ? '' : partLine(g, a);
  return { back: backHair(g, a, rnd), cap: cap.svg, defs: cap.defs, front: sideFlaps(g, a, rnd, cap) + hair(m.d) + strands + part };
}

export function buildCut(g, art, id, rnd) {
  const a = normalise(art);
  const long = LONG_BACK[a.backLength];
  switch (a.special) {
    case 'afro': return afro(g, a, id, rnd);
    case 'flat-top': return flatTop(g, a, id, rnd);
    case 'mohawk': return mohawk(g, a, id, rnd);
    case 'waves': return waves(g, a, id, rnd);
    case 'bun': return bun(g, a, id, rnd);
    case 'braids': return long && a.flow !== 'back' ? hangingRopes(g, a, id, rnd) : cornrows(g, a, id, rnd);
    case 'locs':
    case 'twists': return long ? hangingRopes(g, a, id, rnd) : shortRopes(g, a, id, rnd);
    default: return standard(g, a, id, rnd);
  }
}
