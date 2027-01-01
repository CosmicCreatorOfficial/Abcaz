// Small vector toolkit for the drawings: seeded randomness, splines, contours, ribbons. No DOM, no dependencies.

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
export const smooth = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic random generator. rnd() is 0..1, rnd.r(a, b) is a..b. */
export function seeded(seed) {
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rnd.r = (a, b) => a + (b - a) * rnd();
  return rnd;
}

/** One decimal is a tenth of a pixel at the size we draw: enough, and it keeps the files small. */
export const n = (v) => {
  const r = Math.round(v * 10) / 10;
  return String(r === 0 ? 0 : r);
};
export const xy = (p) => `${n(p[0])} ${n(p[1])}`;

/** Catmull-Rom through the points, sampled to a polyline. */
export function curve(pts, step = 3, tension = 0.5) {
  if (pts.length < 3) return pts.map((p) => [...p]);
  const out = [[...pts[0]]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(1, Math.round(len / step));
    for (let j = 1; j <= k; j++) {
      const t = j / k;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a) => {
        const m1 = (p2[a] - p0[a]) * tension;
        const m2 = (p3[a] - p1[a]) * tension;
        return (2 * t3 - 3 * t2 + 1) * p1[a] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[a] + (t3 - t2) * m2;
      };
      out.push([f(0), f(1)]);
    }
  }
  return out;
}

export function lengths(poly) {
  const acc = [0];
  for (let i = 1; i < poly.length; i++) {
    acc.push(acc[i - 1] + Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]));
  }
  return acc;
}

/** Point and unit normal (left-hand side of travel, so outward when travelling clockwise) at fraction f. */
export function along(poly, f, acc = lengths(poly)) {
  const total = acc[acc.length - 1];
  const d = clamp(f, 0, 1) * total;
  let i = 1;
  while (i < poly.length - 1 && acc[i] < d) i++;
  const a = poly[i - 1];
  const b = poly[i] || a;
  const seg = acc[i] - acc[i - 1] || 1;
  const p = mix(a, b, clamp((d - acc[i - 1]) / seg, 0, 1));
  const a2 = poly[Math.max(0, i - 2)];
  const b2 = poly[Math.min(poly.length - 1, i + 1)];
  const dx = b2[0] - a2[0];
  const dy = b2[1] - a2[1];
  const l = Math.hypot(dx, dy) || 1;
  return { p, n: [dy / l, -dx / l], t: [dx / l, dy / l] };
}

export function resample(poly, count) {
  const acc = lengths(poly);
  return Array.from({ length: count }, (_, i) => along(poly, i / (count - 1), acc).p);
}

/** Polyline to compact smooth path data: quadratic curves through midpoints. No leading M. */
export function smoothTo(poly) {
  if (poly.length < 3) return poly.slice(1).map((p) => `L${xy(p)}`).join('');
  let d = '';
  for (let i = 1; i < poly.length - 1; i++) {
    const end = i === poly.length - 2 ? poly[i + 1] : mix(poly[i], poly[i + 1], 0.5);
    d += `Q${xy(poly[i])} ${xy(end)}`;
  }
  return d;
}

/** Thin a dense polyline so the smooth path stays small. */
export const thin = (poly, step = 7) => {
  const acc = lengths(poly);
  return resample(poly, Math.max(3, Math.round(acc[acc.length - 1] / step) + 1));
};
export const line = (poly, step = 7) => `M${xy(poly[0])}${smoothTo(thin(poly, step))}`;

/** Edge styles. Each takes a clockwise polyline and returns path data without the leading M. */
export function plainEdge(poly, step = 7) {
  return smoothTo(thin(poly, step));
}

/** Curl contour: a row of real round bumps, size jittered, so the silhouette itself is curly. */
export function scallopEdge(poly, r, rnd) {
  const acc = lengths(poly);
  const total = acc[acc.length - 1];
  const cuts = [0];
  let d = 0;
  while (d < total) {
    d += r * rnd.r(1.25, 1.95);
    cuts.push(d);
  }
  const scale = total / cuts[cuts.length - 1];
  let out = '';
  let prev = poly[0];
  for (let i = 1; i < cuts.length; i++) {
    const q = along(poly, (cuts[i] * scale) / total, acc);
    const end = i === cuts.length - 1;
    const p = end ? poly[poly.length - 1] : [q.p[0] - q.n[0] * r * 0.12, q.p[1] - q.n[1] * r * 0.12];
    const chord = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    const rad = chord * rnd.r(0.52, 0.6);
    out += `A${n(rad)} ${n(rad)} 0 0 1 ${xy(p)}`;
    prev = p;
  }
  return out;
}

/** Cut, piecey contour: flame-shaped locks. lean -1..1 tilts the tips along the travel direction. */
export function tuftEdge(poly, count, amp, lean, rnd, taper = true, ramp = false) {
  const acc = lengths(poly);
  let prev = poly[0];
  let out = '';
  const ws = Array.from({ length: count }, () => rnd.r(0.72, 1.3));
  const sum = ws.reduce((a, b) => a + b, 0);
  let f = 0;
  for (let i = 0; i < count; i++) {
    const f0 = f;
    f += ws[i] / sum;
    const end = i === count - 1 ? poly[poly.length - 1] : along(poly, f, acc).p;
    const env = taper ? Math.sin(Math.PI * clamp((i + 0.75) / (count + 0.5), 0.12, 0.88)) ** 0.6 : 1;
    const a = amp * env * rnd.r(0.65, 1.2) * (ramp ? lerp(0.25, 1, smooth(0, 0.45, (i + 0.5) / count)) : 1);
    const mid = along(poly, lerp(f0, f, 0.5 + lean * 0.5), acc);
    const tip = [mid.p[0] + mid.n[0] * a, mid.p[1] + mid.n[1] * a];
    const c1 = along(poly, lerp(f0, f, lean >= 0 ? 0.3 : 0.02), acc);
    const c2 = along(poly, lerp(f0, f, lean >= 0 ? 0.98 : 0.7), acc);
    const o1 = lean >= 0 ? 0.85 : 0.25;
    const o2 = lean >= 0 ? 0.25 : 0.85;
    out += `Q${xy([c1.p[0] + c1.n[0] * a * o1, c1.p[1] + c1.n[1] * a * o1])} ${xy(tip)}`;
    out += `Q${xy([c2.p[0] + c2.n[0] * a * o2, c2.p[1] + c2.n[1] * a * o2])} ${xy(end)}`;
    prev = end;
  }
  return prev ? out : '';
}

/** Loose S-bends along a contour. Amplitude grows from root to tip when grow is set. */
export function wave(poly, amp, lambda, phase = 0, grow = null) {
  const acc = lengths(poly);
  const total = acc[acc.length - 1];
  const count = Math.max(4, Math.round(total / 3));
  return Array.from({ length: count + 1 }, (_, i) => {
    const f = i / count;
    const q = along(poly, f, acc);
    let env = Math.min(1, f * 6, (1 - f) * 6);
    if (grow === 'start') env = Math.min(1, (1 - f) * 1.6 + 0.1) * Math.min(1, f * 6 + 0.4);
    if (grow === 'end') env = Math.min(1, f * 1.6);
    const o = amp * env * Math.sin((f * total * 2 * Math.PI) / lambda + phase);
    return [q.p[0] + q.n[0] * o, q.p[1] + q.n[1] * o];
  });
}

/** A tapered lock of hair: pointed at both ends, widest at peak. The unit of every highlight. */
export function ribbon(poly, w, peak = 0.45) {
  const pts = thin(poly, 12);
  const k = pts.length - 1;
  const up = [];
  const dn = [];
  pts.forEach((p, i) => {
    const f = i / k;
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(k, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / l;
    const ny = -(b[0] - a[0]) / l;
    const env = f < peak ? Math.sin((Math.PI / 2) * (f / peak)) : Math.cos((Math.PI / 2) * ((f - peak) / (1 - peak)));
    const h = (w / 2) * Math.max(0, env);
    up.push([p[0] + nx * h, p[1] + ny * h]);
    dn.push([p[0] - nx * h, p[1] - ny * h]);
  });
  dn.reverse();
  return `M${xy(up[0])}${smoothTo(up)}${smoothTo(dn)}Z`;
}

/** The line lying between two edges, at fraction f. */
export function between(a, b, f, count = 12) {
  const A = resample(a, count);
  const B = resample(b, count);
  return A.map((p, i) => mix(p, B[i], f));
}

export function inside(p, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

export function bounds(poly) {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Evenly spread jittered points inside a polygon, kept away from its edge by margin. */
export function scatter(poly, gap, rnd, margin = 0) {
  const [x0, y0, x1, y1] = bounds(poly);
  const pts = [];
  let row = 0;
  for (let y = y0 + gap * 0.4; y < y1; y += gap * 0.86, row++) {
    for (let x = x0 + (row % 2 ? gap * 0.5 : 0); x < x1; x += gap) {
      const p = [x + rnd.r(-0.22, 0.22) * gap, y + rnd.r(-0.22, 0.22) * gap];
      if (!inside(p, poly)) continue;
      if (margin && ![[margin, 0], [-margin, 0], [0, margin], [0, -margin]].every(([dx, dy]) => inside([p[0] + dx, p[1] + dy], poly))) continue;
      pts.push(p);
    }
  }
  return pts;
}

export const esc = (s) =>
  String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
