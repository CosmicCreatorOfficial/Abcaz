// The head under the haircut: turns a ScanResult into drawing geometry and draws the calm poster face.
// 100 drawing units = one cheekbone width. Every look shares this scale, so looks compare side by side.
import { clamp, lerp, curve, line, smoothTo, thin, xy, n } from './geom.js';
import { averageScan, modelScan } from './face-model.js';

export const VIEW = { w: 220, h: 308, headroom: 52 };

const ok = (p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);

/** Landmark dents between jaw corner and chin are scan noise: ease them most of the way to a convex line. */
function firm(raw, fromY, chinY) {
  const pts = raw.filter((p) => p[1] > fromY).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const hull = [];
  for (const p of pts) {
    while (hull.length > 1) {
      const [a, b] = [hull[hull.length - 2], hull[hull.length - 1]];
      if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) < 0) break;
      hull.pop();
    }
    hull.push(p);
  }
  return raw.map((p) => {
    if (p[1] <= fromY || p[1] >= chinY - 0.01) return p;
    for (let i = 0; i < hull.length - 1; i++) {
      const [a, b] = [hull[i], hull[i + 1]];
      if (p[0] >= a[0] && p[0] <= b[0] && b[0] > a[0]) return [p[0], lerp(p[1], Math.max(p[1], lerp(a[1], b[1], (p[0] - a[0]) / (b[0] - a[0]))), 0.75)];
    }
    return p;
  });
}

/** Everything the hair needs to know about this skull. */
export function measureHead(scan) {
  const src = scan && Array.isArray(scan.outline) && scan.outline.filter(ok).length >= 12 ? scan : averageScan();
  let raw = src.outline.filter(ok).map(([x, y]) => [x * 100, y * 100]);
  // Clockwise on screen, starting at the top.
  let area = 0;
  raw.forEach((p, i) => {
    const q = raw[(i + 1) % raw.length];
    area += p[0] * q[1] - q[0] * p[1];
  });
  if (area < 0) raw = raw.reverse();
  const topAt = raw.reduce((b, p, i) => (p[1] < raw[b][1] ? i : b), 0);
  raw = [...raw.slice(topAt), ...raw.slice(0, topAt)];
  const ys = raw.map((p) => p[1]);
  const xs = raw.map((p) => p[0]);
  const hairY = Math.min(...ys);
  const chinY = Math.max(...ys);
  const len = chinY - hairY;
  const model = modelScan({ faceLength: len / 100 });
  const shift = chinY / 100 - model.anchors.chin[1];
  const A = {};
  for (const [k, v] of Object.entries(model.anchors)) {
    const own = src.anchors && src.anchors[k];
    if (typeof v === 'number') A[k] = (Number.isFinite(own) ? own : v) * 100;
    else A[k] = (ok(own) ? own : [v[0], v[1] + shift]).slice(0, 2).map((c) => c * 100);
  }
  // The drawing wears a neutral mouth even if the scan caught a smile: limit width, settle the lips.
  const mc = (A.mouthL[0] + A.mouthR[0]) / 2;
  const mh = clamp((A.mouthR[0] - A.mouthL[0]) / 2, 13, 19.5);
  const room = chinY - A.noseBase[1];
  const mouthAt = clamp((A.mouthL[1] + A.mouthR[1]) / 2, A.noseBase[1] + room * 0.32, A.noseBase[1] + room * 0.5);
  A.mouthL = [mc - mh, mouthAt];
  A.mouthR = [mc + mh, mouthAt];
  A.lipTop = [A.lipTop[0], clamp(A.lipTop[1], mouthAt - 6, mouthAt - 2.5)];
  A.lipBottom = [A.lipBottom[0], clamp(A.lipBottom[1], mouthAt + 4, mouthAt + 7)];
  const closed = [...raw, raw[0]];
  /** x of the face edge at height y, on one side (-1 left, 1 right). */
  const edge = (y, side) => {
    const yy = clamp(y, hairY + 0.5, chinY - 0.5);
    let best = side * 2;
    for (let i = 0; i < closed.length - 1; i++) {
      const [a, b] = [closed[i], closed[i + 1]];
      if ((a[1] <= yy && b[1] >= yy) || (a[1] >= yy && b[1] <= yy)) {
        const t = a[1] === b[1] ? 0 : (yy - a[1]) / (b[1] - a[1]);
        const x = lerp(a[0], b[0], t);
        if (x * side > best * side) best = x;
      }
    }
    return best;
  };
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const halfW = (Math.max(...xs) - Math.min(...xs)) / 2;
  const browY = (A.browL[1] + A.browR[1]) / 2;
  const eyeY = (A.eyeL[1] + A.eyeR[1]) / 2;
  // Crown of the skull: eyes sit near half head height; the hairline puts a limit on it either way.
  const byEyes = eyeY - 0.97 * (chinY - eyeY);
  const byLine = hairY - 0.2 * len;
  const topY = clamp((byEyes + byLine) / 2, hairY - 34, hairY - 21);
  const earTop = clamp((A.earL[1] + A.earR[1]) / 2, browY, eyeY + 12);
  const noseBase = A.noseBase[1];
  const earBot = Math.max(earTop + 20, noseBase + 1);
  const cY = earTop - 2;
  const W = halfW * 1.055;
  const Hh = cY - topY;
  const P = 2 / 2.3;
  /** Point on the skull at angle a (degrees from the crown, + is image right), lifted by t. */
  const sk = (a, t = 0, ty = t) => {
    const r = (a * Math.PI) / 180;
    const s = Math.sin(r);
    const c = Math.cos(r);
    return [mx + (W + t) * Math.sign(s) * Math.abs(s) ** P, cY - (Hh + ty) * Math.sign(c) * Math.abs(c) ** P];
  };
  // Head silhouette: their own jaw, cheeks and chin, closed by the estimated skull.
  const yJoin = lerp(earTop, earBot, 0.75);
  const jawline = firm(raw, lerp(A.mouthL[1], noseBase, 0.3), chinY);
  const low = jawline.filter((p) => p[1] > yJoin);
  const right = low.filter((p) => p[0] >= A.chin[0]);
  const left = low.filter((p) => p[0] < A.chin[0]);
  const join = (s) => [lerp(sk(s * 84)[0], edge(yJoin, s), 0.55), lerp(sk(84)[1], yJoin, 0.5)];
  const skull = [];
  for (let a = -84; a <= 84; a += 7) skull.push(sk(a));
  const loop = curve([join(-1), ...skull, join(1), [edge(yJoin, 1), yJoin], ...right, ...left, [edge(yJoin, -1), yJoin], join(-1)], 3);
  const head = loop.slice(0, -1);
  const face = head.slice(head.findIndex((p) => p[0] > mx && p[1] >= yJoin - 0.5)).filter((p) => p[1] >= yJoin - 0.5);
  const neckHalf = clamp(Math.min(-edge(lerp(noseBase, chinY, 0.55), -1), edge(lerp(noseBase, chinY, 0.55), 1)) * 0.86, 25, 36);
  /** Outer edge of the drawn head at height y. */
  const headX = (y, s) => {
    let best = null;
    for (let i = 0; i < loop.length - 1; i++) {
      const [a, b] = [loop[i], loop[i + 1]];
      if ((a[1] <= y && b[1] > y) || (a[1] > y && b[1] <= y)) {
        const x = lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1]));
        if ((x - mx) * s > 0 && (best === null || x * s > best * s)) best = x;
      }
    }
    return best;
  };
  const top = topY - VIEW.headroom;
  const collarY = chinY + 20;
  return {
    A, raw, edge, headX, sk, mx, halfW, W, Hh, cY, hairY, chinY, len, browY, eyeY, topY, earTop, earBot, noseBase,
    mouthY: (A.mouthL[1] + A.mouthR[1]) / 2, head, face, neckHalf, collarY, top, bottom: top + VIEW.h,
    neckX: mx * 0.5 + A.chin[0] * 0.5,
  };
}

/** Front hairline, left sideburn to right sideburn, taken from the measured outline. */
export function hairline(g, burns = true) {
  const side = (s) => {
    const burnY = burns ? lerp(g.earTop, g.earBot, 0.36) : g.browY + 6;
    const e = (y, inset) => [g.edge(y, s) - s * (burns ? inset : 1), y];
    return [
      [g.edge(burnY, s) + s * 0.5, burnY],
      e(burnY - 2, 4),
      e(burns ? g.eyeY - 2 : g.browY + 3, 4.6),
      e(g.browY - 1, 3.5),
      e(lerp(g.hairY, g.browY, 0.5), 2),
      e(lerp(g.hairY, g.browY, 0.2), 1.5),
      e(lerp(g.hairY, g.browY, 0.07), 2),
    ];
  };
  const L = side(-1);
  const R = side(1);
  const top = [[g.mx, g.hairY + 0.5]];
  return { L, R, top, poly: [...L.slice(0, 2), ...curve([...L.slice(1), ...top, ...R.slice(1).reverse()], 4), R[0]] };
}

const ear = (g, s) => {
  const t = g.earTop - 3;
  const b = g.earBot + 1;
  const h = b - t;
  const xT = g.headX(t + h * 0.2, s) - s * 2;
  const xB = g.headX(b - h * 0.12, s) - s * 2;
  const o = s * 9.5;
  const shape = `M${xy([xT, t + h * 0.2])}C${xy([xT + o * 0.35, t - h * 0.06])} ${xy([xT + o * 1.35, t])} ${xy([xT + o * 1.1, t + h * 0.38])}C${xy([xT + o * 1, t + h * 0.62])} ${xy([xB + o * 0.9, t + h * 0.7])} ${xy([xB + o * 0.72, t + h * 0.88])}C${xy([xB + o * 0.55, b + 2])} ${xy([xB + o * 0.1, b])} ${xy([xB, b - h * 0.12])}`;
  const fold = `M${xy([xT + o * 0.45, t + h * 0.2])}Q${xy([xT + o * 1, t + h * 0.14])} ${xy([xT + o * 0.78, t + h * 0.42])}T${xy([xB + o * 0.5, t + h * 0.68])}`;
  return { shape, fold };
};

export function drawBust(g) {
  const { neckX: x, neckHalf: w, collarY: c, bottom } = g;
  const sh = Math.min(bottom + 6, c + 44);
  const cape = `M${xy([x - w - 7, c + 2])}C${xy([x - w - 14, c + 13])} ${xy([-84, c + 17])} ${xy([-112, sh])}V${n(bottom + 4)}H112V${n(sh)}C${xy([84, c + 17])} ${xy([x + w + 14, c + 13])} ${xy([x + w + 7, c + 2])}Z`;
  const folds = [[-1, 15, 34, 30], [1, 15, 34, 30], [-1, 2, 11, 40], [1, 5, 15, 36]]
    .map(([s, a, b, d]) => `M${xy([x + s * (w + a), c + 16 + a * 0.12])}Q${xy([x + s * (w + (a + b) / 2 - 2), c + 16 + d * 0.5])} ${xy([x + s * (w + b), Math.min(bottom - 2, c + 20 + d)])}`).join('');
  const band = `M${xy([x - w - 5, c - 5])}C${xy([x - w * 0.6, c + 11])} ${xy([x + w * 0.6, c + 11])} ${xy([x + w + 5, c - 5])}L${xy([x + w + 8, c + 5])}C${xy([x + w * 0.66, c + 24])} ${xy([x - w * 0.66, c + 24])} ${xy([x - w - 8, c + 5])}Z`;
  const topY = g.mouthY - 6;
  const neck = `M${xy([x - w, topY])}C${xy([x - w, c - 12])} ${xy([x - w - 1, c - 8])} ${xy([x - w - 5, c])}L${xy([x, c + 14])}L${xy([x + w + 5, c])}C${xy([x + w + 1, c - 8])} ${xy([x + w, c - 12])} ${xy([x + w, topY])}Z`;
  const sides = `M${xy([x - w, topY])}C${xy([x - w, c - 12])} ${xy([x - w - 1, c - 8])} ${xy([x - w - 4, c - 2])}M${xy([x + w, topY])}C${xy([x + w, c - 12])} ${xy([x + w + 1, c - 8])} ${xy([x + w + 4, c - 2])}`;
  // Shadow the chin casts on the neck.
  const yS = g.mouthY + 4;
  const shade = `M${xy([x - w, yS])}V${n(g.chinY - 1)}C${xy([x - w * 0.7, g.chinY + 8])} ${xy([x + w * 0.2, g.chinY + 17])} ${xy([x + w, g.chinY + 3])}V${n(yS)}Z`;
  const shoulder = `M${xy([x - w - 7, c + 2])}C${xy([x - w - 14, c + 13])} ${xy([-84, c + 17])} ${xy([-112, sh])}M${xy([x + w + 7, c + 2])}C${xy([x + w + 14, c + 13])} ${xy([84, c + 17])} ${xy([112, sh])}`;
  return {
    // Everything above the shoulder line: hair hanging behind the back is clipped to it.
    above: `M${xy([x - w - 7, c + 2])}C${xy([x - w - 14, c + 13])} ${xy([-84, c + 17])} ${xy([-112, sh])}V-400H112V${n(sh)}C${xy([84, c + 17])} ${xy([x + w + 14, c + 13])} ${xy([x + w + 7, c + 2])}Z`,
    cape: `<path d="${cape}" class="kt"/><path d="${shoulder}" class="l"/><path d="${folds}" class="l" stroke-width="1" opacity=".45"/>`,
    neck: `<path d="${neck}" class="s"/><path d="${shade}" class="sh"/><path d="${sides}" class="l"/>`,
    band: `<path d="${band}" class="s"/><path d="${band}" class="sh"/><path d="${band}" class="l" stroke-width="1.4"/>`,
  };
}

export function drawHead(g) {
  const pts = thin(g.head, 7);
  const e = [ear(g, -1), ear(g, 1)];
  return `<path d="${e[0].shape}${e[1].shape}" class="s lw"/><path d="${e[0].fold}${e[1].fold}" class="l" stroke-width="1" opacity=".6"/>` +
    `<path d="M${xy(pts[0])}${smoothTo(pts)}Z" class="s"/><path d="M${xy(pts[0])}${smoothTo(pts)}Z" class="l" stroke-width="1.7"/>`;
}

/** Brows, eyes, nose, mouth: placed on the measured anchors, drawn level and neutral. */
export function drawFace(g) {
  const A = g.A;
  const brow = (inn, mid, out) => {
    const d = Math.sign(out[0] - inn[0]) || 1;
    const top = Math.min(mid[1], inn[1] - 1.5);
    return `M${xy([inn[0], inn[1] + 1.6])}Q${xy([inn[0] - d * 0.4, inn[1] - 1.4])} ${xy([inn[0] + d * 2, inn[1] - 1.9])}Q${xy([mid[0], top - 1.8])} ${xy(out)}Q${xy([mid[0] + d * 1, top + 1.9])} ${xy([inn[0], inn[1] + 1.6])}Z`;
  };
  const ew = clamp(A.eyeWidth, 15, 26) / 2;
  const eye = (c) => {
    const q = Math.sign(c[0] - A.noseBase[0]) || 1;
    const lid = `M${xy([c[0] - q * ew, c[1] + 0.8])}C${xy([c[0] - q * ew * 0.45, c[1] - 4])} ${xy([c[0] + q * ew * 0.5, c[1] - 4.2])} ${xy([c[0] + q * ew, c[1] - 0.6])}`;
    return { lid, c };
  };
  const E = [eye(A.eyeL), eye(A.eyeR)];
  const nb = A.noseBase;
  const nw = clamp(A.noseWidth, 18, 34) / 2;
  const nose = `M${xy([nb[0] - nw, nb[1] - 5])}Q${xy([nb[0] - nw - 1.2, nb[1] + 0.2])} ${xy([nb[0] - nw * 0.55, nb[1] - 0.6])}Q${xy([nb[0], nb[1] + 3])} ${xy([nb[0] + nw * 0.55, nb[1] - 0.6])}Q${xy([nb[0] + nw + 1.2, nb[1] + 0.2])} ${xy([nb[0] + nw, nb[1] - 5])}`;
  const bridge = `M${xy([A.noseBridge[0] + nw * 0.42, lerp(A.noseBridge[1], nb[1], 0.2)])}Q${xy([A.noseBridge[0] + nw * 0.34, lerp(A.noseBridge[1], nb[1], 0.5)])} ${xy([nb[0] + nw * 0.55, lerp(A.noseBridge[1], nb[1], 0.72)])}`;
  const [ml, mr] = [A.mouthL, A.mouthR];
  const my = (ml[1] + mr[1]) / 2;
  const mc = (ml[0] + mr[0]) / 2;
  const mouth = `M${xy([ml[0], ml[1] - 0.9])}Q${xy([lerp(ml[0], mc, 0.55), my + 0.9])} ${xy([mc, my + 0.5])}Q${xy([lerp(mr[0], mc, 0.55), my + 0.9])} ${xy([mr[0], mr[1] - 0.9])}`;
  const lipY = Math.max(my + 4, A.lipBottom[1] + 0.5);
  const lip = `M${xy([mc - 7, lipY - 0.6])}Q${xy([mc, lipY + 1.8])} ${xy([mc + 7, lipY - 0.6])}`;
  return `<path d="${brow(A.browInnerL, A.browL, A.browOuterL)}${brow(A.browInnerR, A.browR, A.browOuterR)}" class="d"/>` +
    E.map((e) => `<circle cx="${n(e.c[0])}" cy="${n(e.c[1] - 0.2)}" r="3" class="d"/>`).join('') +
    `<path d="${E[0].lid}${E[1].lid}" class="l" stroke-width="2"/>` +
    `<path d="${nose}" class="l" stroke-width="1.5"/><path d="${bridge}" class="l" stroke-width="1.2" opacity=".45"/>` +
    `<path d="${mouth}" class="l" stroke-width="1.9"/><path d="${lip}" class="l" stroke-width="1.2" opacity=".5"/>`;
}
