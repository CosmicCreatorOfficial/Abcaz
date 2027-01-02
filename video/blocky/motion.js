// Smooth acting. Every joint is a sum of damped-spring steps, one per key, so a pose never snaps and any time t can be drawn on its own.
import * as THREE from 'three';
import { JOINTS } from './rig.js';
import { rng, clamp } from './util.js';

const D = Math.PI / 180, mix = (a, b, k) => a + (b - a) * k, smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
export const hash = s => [...String(s)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

// ---- springs: 0 before, 1 long after, closed form. The target eases in over a few frames, so speed has no corner.
function area(t, w, z) { if (t <= 0) return 0; const d = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * t), s = Math.sin(d * t), y = 1 - e * (Math.cos(d * t) + z * w / d * s), v = w * w / d * e * s; return t - (v + 2 * z * w * y) / (w * w); }
export function spring(t, speed = 1, bounce = .3) { if (t <= 0) return 0; const w = 13.8 * speed, z = clamp(1 - .8 * bounce, .18, .995), r = .07 / speed; return (area(t, w, z) - area(t - r, w, z)) / r; }
function drop(t, speed = 1) { // falls faster and faster, lands, small bounce
  const T = .62 / speed, f = x => x <= 0 ? 0 : x < T ? (x / T) ** 2.3 : 1 - .07 * Math.exp(-(x - T) * 9) * Math.abs(Math.sin((x - T) * 13)); let s = 0; for (let i = 0; i < 9; i++) s += f(t - i * .007); return s / 9;
}

// ---- pose numbers: 14 joints x 3, move, turn, then these
const X = { swing: 48, look: 49, seat: 50, curlL: 51, indexL: 52, curlR: 53, indexR: 54, air: 55, pivot: 56, calm: 57 }, N = 58, at = (n, c = 0) => (n === 'move' ? 14 : n === 'turn' ? 15 : JOINTS.indexOf(n)) * 3 + c;
const LAGS = [0, .03, .06, .05, .09, .14, .2, .07], LAG = new Uint8Array(N); // hips and left leg, torso, head, shoulders, elbows, hands, right leg, left leg
for (const [n, g] of Object.entries({ torso: 1, neck: 2, shoulderL: 3, shoulderR: 3, elbowL: 4, elbowR: 4, wristL: 5, wristR: 5, hipR: 6, kneeR: 6, ankleR: 6, hipL: 7, kneeL: 7, ankleL: 7 })) for (let c = 0; c < 3; c++) LAG[at(n, c)] = g;
for (const n of ['curlL', 'indexL', 'curlR', 'indexR']) LAG[X[n]] = 4;

// reach: where the palm goes, measured from the middle of the waist of a default body: [x, y, z]. Chest front z .58, shoulders y 1.45, chin y 2, eyes y 2.7. poleL/poleR: where the elbow points.
const both = (x, y, z) => ({ L: [x, y, z], R: [-x, y, z] }), SIT = { hipL: [-86, 0, 4], hipR: [-86, 0, -4], kneeL: [84, 0, 0], kneeR: [84, 0, 0], ankleL: [2, 0, 0], ankleR: [2, 0, 0], seat: 1, swing: 0 };
const hands = (a, b = a) => ({ curlL: a, curlR: b });
export const ACT = {
  stand: { shoulderL: [2, 0, 7], shoulderR: [2, 0, -7], elbowL: [-12, 0, 0], elbowR: [-12, 0, 0] },
  point: { torso: [3, 12, 0], shoulderR: [-88, -14, 0], elbowR: [-6, 0, 0], curlR: 1, indexR: 1, shoulderL: [10, 0, 10], elbowL: [-26, 0, 0], swing: .3 },
  pointHard: { torso: [13, 24, 0], neck: [-6, 0, 0], shoulderR: [-102, -24, 0], elbowR: [-3, 0, 0], curlR: 1, indexR: 1, curlL: 1, shoulderL: [38, 0, 16], elbowL: [-60, 0, 0], hipL: [-34, 0, 3], kneeL: [38, 0, 0], ankleL: [-4, 0, 0], hipR: [18, 0, -5], kneeR: [14, 0, 0], ankleR: [-32, 0, 0], swing: 0, set: { antic: .22, bounce: .45, speed: 1.35 } },
  slamUp: { torso: [-13, 0, 0], neck: [-4, 0, 0], shoulderL: [-154, 0, 24], shoulderR: [-154, 0, -24], elbowL: [-44, 0, 0], elbowR: [-44, 0, 0], ...hands(1), hipL: [-8, 0, 3], hipR: [-8, 0, -3], kneeL: [8, 0, 0], kneeR: [8, 0, 0], swing: 0 },
  slamHit: { torso: [24, 0, 0], neck: [-20, 0, 0], reach: both(.72, 1, 1.5), desk: true, ...hands(1), hipL: [-16, 0, 6], hipR: [-16, 0, -6], kneeL: [16, 0, 0], kneeR: [16, 0, 0], swing: 0 },
  slam: { seq: [[0, 'slamUp', { speed: 1.25, bounce: .2 }], [.34, 'slamHit', { speed: 2.6, bounce: .22 }]] },
  armsCrossed: { torso: [-4, 0, 0], reach: { R: [.5, .62, 1.0], L: [-.5, 1.08, 1.06] }, poleL: [1, -.5, .2], poleR: [-1, -.6, .2], ...hands(.3), swing: 0 },
  shrug: { torso: [-3, 0, 0], neck: [4, 0, 11], reach: both(1.95, 1.2, .75), poleL: [.1, -1, -.5], poleR: [-.1, -1, -.5], wristL: [0, -60, 22], wristR: [0, 60, -22], ...hands(-.3), swing: 0, set: { bounce: .5 } },
  handsUp: { torso: [-6, 0, 0], reach: both(1.5, 2.95, .35), poleL: [1, -.3, 0], poleR: [-1, -.3, 0], ...hands(-.5), swing: 0, set: { speed: 1.4, bounce: .4 }, osc: [['wristL', 2, 7, 3.1, 0], ['wristR', 2, 7, 3.4, 1]] },
  panic: { torso: [4, 0, 0], reach: both(1.12, 2.66, .2), poleL: [1, 0, .5], poleR: [-1, 0, .5], ...hands(-.2), swing: 0, set: { speed: 1.5, bounce: .4 }, osc: [['torso', 1, 5, 2.3, 0], ['neck', 2, 4, 3.7, 0]] },
  faintSway: { torso: [-13, 0, 6], neck: [-20, 0, 8], turn: [0, 0, 0], reach: { R: [-.35, 3.0, .98] }, poleR: [-1, .1, .5], wristR: [0, 70, 0], curlR: -.2, shoulderL: [6, 0, 30], elbowL: [-14, 0, 0], hipL: [-8, 0, 2], hipR: [-8, 0, -2], kneeL: [16, 0, 0], kneeR: [16, 0, 0], swing: 0, look: 0, calm: 0 },
  faintDown: { turn: [-88, 0, 0], pivot: 1, torso: [-2, 0, 0], neck: [-4, 14, 0], shoulderL: [-4, 0, 66], shoulderR: [-4, 0, -72], elbowL: [-14, 0, 0], elbowR: [-20, 0, 0], ...hands(-.3), hipL: [0, 0, 9], hipR: [0, 0, -9], swing: 0, look: 0, calm: 0 },
  faint: { seq: [[0, 'faintSway', { speed: .9, bounce: .2 }], [.62, 'faintDown', { fall: true }]] },
  leanIn: { torso: [25, 0, 0], neck: [-17, 0, 0], move: [0, 0, -.3], hipL: [-6, 0, 2], hipR: [-6, 0, -2], kneeL: [10, 0, 0], kneeR: [10, 0, 0], shoulderL: [26, 0, 9], shoulderR: [26, 0, -9], elbowL: [-34, 0, 0], elbowR: [-34, 0, 0], swing: .5 },
  whisper: { torso: [12, 6, 8], neck: [-2, 0, 6], reach: { R: [-.72, 2.2, 1.0] }, poleR: [-1, -.7, .1], wristR: [0, 30, 0], curlR: -.3, shoulderL: [6, 0, 8], elbowL: [-20, 0, 0], swing: .2 },
  cover: { torso: [-5, 0, 0], neck: [3, 0, 0], reach: both(.5, .42, -1.02), poleL: [1, .1, -.5], poleR: [-1, .1, -.5], ...hands(.6), swing: 0 },
  block: { torso: [2, 0, 0], shoulderL: [-14, 0, 78], shoulderR: [-14, 0, -78], elbowL: [-10, 0, 0], elbowR: [-10, 0, 0], ...hands(-.4), hipL: [0, 0, 16], hipR: [0, 0, -16], ankleL: [0, 0, -16], ankleR: [0, 0, 16], swing: 0, set: { speed: 1.5, bounce: .5 } },
  think: { torso: [2, 0, 0], neck: [5, 6, 5], reach: { R: [-.16, 1.82, 1.08], L: [-.42, .7, 1.0] }, poleR: [-.6, -1, .4], poleL: [1, -.6, .1], curlR: .8, curlL: .3, swing: 0 },
  facepalm: { torso: [8, 0, 0], neck: [20, 0, 0], reach: { R: [.1, 2.34, 1.36] }, poleR: [-1, -.8, .2], wristR: [-24, 0, 0], curlR: -.3, shoulderL: [2, 0, 8], elbowL: [-16, 0, 0], look: .1, swing: .2 },
  cheer: { torso: [-6, 0, 0], neck: [-8, 0, 0], shoulderL: [-166, 0, 20], shoulderR: [-166, 0, -20], elbowL: [-22, 0, 0], elbowR: [-22, 0, 0], ...hands(1), air: .17, swing: 0, calm: 0, set: { speed: 1.5, bounce: .4 }, osc: [['air', 0, .17, 2.4, -Math.PI / 2], ['shoulderL', 0, 14, 2.4, 0], ['shoulderR', 0, 14, 2.4, .5]] },
  knockBack: { torso: [3, 8, 0], reach: { R: [-.8, 1.75, 1.0] }, poleR: [-.5, -1, 0], curlR: 1, swing: 0 }, knockHit: { torso: [6, 12, 0], reach: { R: [-.7, 1.7, 1.68] }, poleR: [-.5, -1, 0], curlR: 1, swing: 0 },
  knock: { seq: [[0, 'knockBack', { speed: 1.3 }], [.3, 'knockHit', { speed: 3 }], [.42, 'knockBack', { speed: 2.4 }], [.56, 'knockHit', { speed: 3 }], [.68, 'knockBack', { speed: 2.4 }], [.82, 'knockHit', { speed: 3 }], [.95, 'knockBack', { speed: 1.5 }]] },
  gavelUp: { torso: [-3, 0, 0], shoulderR: [-118, 0, -8], elbowR: [-62, 0, 0], curlR: 1, swing: 0 }, gavelHit: { torso: [9, 6, 0], reach: { R: [-.85, 1, 1.5] }, desk: true, curlR: 1, swing: 0 },
  gavel: { seq: [[0, 'gavelUp', { speed: 1.4 }], [.26, 'gavelHit', { speed: 3 }], [.44, 'gavelUp', { speed: 2.2 }], [.62, 'gavelHit', { speed: 3 }]] },
  handsOnHips: { torso: [-4, 0, 0], reach: both(1.0, .2, .42), poleL: [1, 0, -.5], poleR: [-1, 0, -.5], ...hands(.5), swing: 0 },
  walk: {}, run: { torso: [6, 0, 0], neck: [-4, 0, 0], ...hands(.9) },
  sneak: { torso: [24, 0, 0], neck: [-18, 0, 0], reach: both(.62, 1.15, 1.35), poleL: [1, -.6, -.3], poleR: [-1, -.6, -.3], wristL: [62, 0, 0], wristR: [62, 0, 0], hipL: [-40, 0, 3], hipR: [-40, 0, -3], kneeL: [62, 0, 0], kneeR: [62, 0, 0], ankleL: [-22, 0, 0], ankleR: [-22, 0, 0], move: [0, 0, -.2], swing: .25 },
  sit: { ...SIT, reach: both(.5, .42, 1.12), poleL: [1, -.4, -.4], poleR: [-1, -.4, -.4] },
};
ACT.lean = ACT.leanIn; ACT['lean-in'] = ACT.leanIn; ACT.shocked = { ...ACT.handsUp, reach: both(1.35, 1.9, .95), osc: null }; ACT.talk = { torso: [3, 0, 0], reach: { R: [-1.0, .95, 1.25], L: [1.05, .7, 1.05] }, poleL: [.6, -1, -.4], poleR: [-.6, -1, -.4], ...hands(0), swing: .3, osc: [['elbowR', 0, 9, 1.15, 0], ['elbowL', 0, 7, .83, 2], ['wristR', 2, 9, 1.15, 1]] };
// sit + any of these = the same acting on a chair: sitPoint, sitSlam, sitArmsCrossed ...
const sitting = n => { const u = n[3].toLowerCase() + n.slice(4), p = ACT[u]; if (!p) return; if (p.seq) return { seq: p.seq.map(([t, q, o]) => [t, 'sit' + q[0].toUpperCase() + q.slice(1), o]) }; const { move, turn, pivot, air, ...q } = p; return { ...q, ...SIT, osc: q.osc?.filter(o => o[0] !== 'air') }; };

const nearest = e => { const a = [e.x, e.y, e.z].map(v => v / D), b = [180 - a[0], a[1] + 180, a[2] + 180], wrap = v => ((v + 180) % 360 + 360) % 360 - 180, A = a.map(wrap), B = b.map(wrap), cost = v => Math.abs(v[0] + 40) * .6 + Math.abs(v[1]) + Math.abs(v[2]); return cost(A) <= cost(B) ? A : B; };
function solveArm(s, P, pole, S) { // two-bone reach, returned as shoulder and elbow angles
  const k = s === 'L' ? 1 : -1, up = P[1] > 1.9, hd = S.head / 1.2, y = up ? (P[1] - 2) * hd + S.torsoH + S.neck : P[1] * S.torsoH / 1.85, T = new THREE.Vector3(P[0] * (up ? hd : S.torsoW / 1.7), y, P[2] + Math.sign(P[2]) * (up ? (S.head - 1.2) / 2 * (Math.abs(P[2]) > .5) : (S.torsoD - 1.15) / 2)).sub(new THREE.Vector3(k * (S.torsoW / 2 + S.arm * .3), S.torsoH - .4, 0));
  const U = S.armLen, F = .62 * S.foreLen + .42 * S.hand, d = clamp(T.length(), Math.abs(U - F) + .05, U + F - .01), b = Math.PI - Math.acos(clamp((U * U + F * F - d * d) / (2 * U * F), -1, 1)), dir = T.clone().normalize();
  const h = new THREE.Vector3(0, -U - F * Math.cos(b), F * Math.sin(b)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(h, dir), flat = v => v.addScaledVector(dir, -v.dot(dir)).normalize();
  const e = flat(new THREE.Vector3(0, -U, 0).applyQuaternion(q)), w = flat(new THREE.Vector3(...(pole ?? [k * .5, -1, -.3]))), a = Math.atan2(new THREE.Vector3().crossVectors(e, w).dot(dir), e.dot(w));
  q.premultiply(new THREE.Quaternion().setFromAxisAngle(dir, a)); return [nearest(new THREE.Euler().setFromQuaternion(q, 'YXZ')), [-b / D, 0, 0]];
}
export const library = (n, own = {}) => own[n] ?? ACT[n] ?? (/^sit[A-Z]/.test(n) ? sitting(n) : undefined);
function numbers(p, S, own, mirror, c = {}, s = 1) { // pose object -> Float64Array
  if (p.like) { const { like, ...rest } = p; p = { ...(library(like, own) ?? {}), ...rest }; }
  const v = new Float64Array(N), q = { ...ACT.stand, swing: 1, look: 1, calm: 1, ...p }; 
  for (const k of 'LR') if (p.reach?.[k]) { const g = [...p.reach[k]]; if (p.desk) { const a = (q.torso?.[0] ?? 0) * D, hy = q.seat ? (c.seat != null ? c.seat / s + .4 : S.leg - 1.12) : S.leg - .03, y = (c.desk != null ? (c.desk - (c.y ?? c.path?.[0][1][1] ?? c.at?.[1] ?? 0)) / s : 2.9 / s) + .34 - hy + g[2] * Math.sin(a), yy = y / Math.cos(a); g[1] = yy > 1.9 * S.torsoH / 1.85 ? (yy - S.torsoH - S.neck) / S.head * 1.2 + 2 : yy * 1.85 / S.torsoH; } [q['shoulder' + k], q['elbow' + k]] = solveArm(k, g, p['pole' + k], S); } // desk: fists land on a desk this high
  for (const [n, a] of Object.entries(q)) { if (n in X) v[X[n]] = a; else if (Array.isArray(a) && (n === 'move' || n === 'turn' || JOINTS.includes(n))) a.forEach((x, c) => { v[at(n, c)] = x; }); }
  if (!mirror) return v; const m = v.slice(), flip = (a, b) => { m[at(b)] = v[at(a)]; m[at(b, 1)] = -v[at(a, 1)]; m[at(b, 2)] = -v[at(a, 2)]; };
  for (const j of JOINTS) flip(j, j.endsWith('L') ? j.slice(0, -1) + 'R' : j.endsWith('R') ? j.slice(0, -1) + 'L' : j); flip('turn', 'turn'); m[at('move')] = -v[at('move')]; m[X.curlL] = v[X.curlR]; m[X.curlR] = v[X.curlL]; m[X.indexL] = v[X.indexR]; m[X.indexR] = v[X.indexL]; return m;
}
function track(c, S, own) { // keys -> a flat list of spring steps
  const list = [], add = (t, p, o = {}) => {
    const d = typeof p === 'string' ? library(p, own) : p; if (!d) throw new Error('Unknown pose: ' + p); const O = { ...d.set, ...o };
    if (d.seq) { for (const [u, q, r] of d.seq) { const Q = { ...r, ...(o.mirror ? { mirror: true } : {}) }; Q.speed = (r?.speed ?? 1) * (o.speed ?? 1); add(t + u / (o.speed ?? 1), q, Q); } return; }
    list.push({ t, v: numbers(d, S, own, O.mirror, c, c.scale1), speed: O.speed ?? 1, bounce: O.bounce ?? .3, antic: O.antic ?? 0, fall: O.fall, osc: d.osc, mirror: O.mirror });
  };
  const K = c.keys ?? [[0, c.pose ?? 'stand'], ...(c.to?.pose ? [[c.wait ?? 0, c.to.pose, { speed: clamp(.5 / (c.over ?? .5), .3, 2) }]] : [])], first = K[0], seq = typeof first[1] === 'string' && library(first[1], own)?.seq;
  if (first[0] > .01 || (seq && first[0] >= 0)) add(-9, c.pose ?? 'stand'); for (const [t, p, o] of K) add(t, p, o);
  // the same arm angle can be written many ways: pick the one nearest the pose before, so arms take the short way round
  for (let i = 1; i < list.length; i++) for (const n of JOINTS) { const a = list[i - 1].v, b = list[i].v, k = at(n), A = [b[k], b[k + 1], b[k + 2]], fix = v => v.map((x, c) => x - Math.round((x - a[k + c]) / 360) * 360), far = v => v.reduce((s, x, c) => s + (x - a[k + c]) ** 2, 0), P = fix(A), R = fix([180 - A[0], A[1] + 180, A[2] + 180]), w = far(R) < far(P) ? R : P; b.set(w, k); }
  return list;
}
function sample(K, t, out = new Float64Array(N)) {
  out.set(K[0].v); const g = new Float64Array(8);
  for (let i = 0; i < K.length; i++) {
    const k = K[i]; if (i) { if (t <= k.t) break; const a = .13 / k.speed; for (let n = 0; n < 8; n++) { const u = t - k.t - LAGS[n] / k.speed, b = k.bounce + (n > 3 && n < 6 ? .1 : 0); g[n] = n > 5 && !k.fall ? spring(u, k.speed, .05) : k.fall ? drop(u + LAGS[n] * .6, k.speed) : k.antic ? (1 + k.antic) * spring(u - a, k.speed, b) - k.antic * spring(u, k.speed * 1.3, .1) : spring(u, k.speed, b); } for (let n = 0; n < N; n++) out[n] += (k.v[n] - K[i - 1].v[n]) * g[LAG[n]]; }
    if (k.osc) { const e = (i ? spring(t - k.t - .12, .9, 0) : 1) - (K[i + 1] ? spring(t - K[i + 1].t, 1.2, 0) : 0); if (e > 1e-4) for (let [n, c, a, f, p] of k.osc) { if (k.mirror) { n = n.replace(/[LR]$/, m => m === 'L' ? 'R' : 'L'); if (c) a = -a; } out[n in X ? X[n] : at(n, c)] += a * e * Math.sin(Math.max(0, t - k.t) * 6.2832 * f + p); } }
  }
  for (const s of 'LR') { const e = at('elbow' + s), n = at('knee' + s); out[e] = (out[e] - Math.sqrt(out[e] ** 2 + 16)) / 2; out[n] = (out[n] + Math.sqrt(out[n] ** 2 + 4)) / 2 - 1; } // elbows and knees never bend backwards
  return out;
}

// ---- getting around. Positions are points in time joined by straight lines, smoothed by sliding a soft window along them.
const ramp = x => x > 0 ? x * x * x / 6 : 0, soft = (t, w) => (ramp(t + w) - 2 * ramp(t) + ramp(t - w)) / (w * w);
function route(c, s, seed) {
  let P = c.path; if (!P) { const to = c.to ?? {}, a = c.at ?? [0, 0, 0], w = c.wait ?? 0; P = [[w, a, c.turn ?? 0]]; if (to.at || to.turn != null) P.push([w + (c.over ?? c.len), to.at ?? a, to.turn, c.turn != null && to.at && to.turn == null ? { face: c.turn } : {}]); }
  P = P.map(([t, p, turn, o = {}]) => ({ t, p: p.map(v => v / s), turn, o })); const legs = [], ev = [], move = []; let w = .24;
  for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], T = Math.max(.05, b.t - a.t), d = b.p.map((v, n) => v - a.p[n]), L = Math.hypot(d[0], d[2]); legs.push({ a: a.t, b: a.t + T, v: d.map(x => x / T), L, go: L > .04, yaw: Math.atan2(d[0], d[2]) / D, o: b.o }); if (L > .04) w = Math.min(w, T / 2); }
  const pos = t => P[0].p.map((v, n) => legs.reduce((x, g, i) => x + (g.v[n] - (legs[i - 1]?.v[n] ?? 0)) * soft(t - g.a, w) - (i === legs.length - 1 ? g.v[n] * soft(t - g.b, w) : 0), v));
  let h = P[0].turn ?? (legs[0]?.go ? legs[0].yaw : 0); const h0 = h, face = (t, a) => { const d = ((a - h + 180) % 360 + 360) % 360 - 180; if (Math.abs(d) > 1) { ev.push({ t, d }); h += d; } };
  legs.forEach((g, i) => { const b = P[i + 1]; if (g.go) { face(g.a - .16, g.o.face ?? g.yaw); if (b.turn != null && !legs[i + 1]?.go) face(g.b - .2, b.turn); } else if (b.turn != null) face(Math.max(g.a, g.b - .42), b.turn); });
  const yaw = t => ev.reduce((x, e) => x + e.d * spring(t - e.t, Math.abs(e.d) > 100 ? .8 : 1, .12), h0), lat = [1, -1];
  // footsteps: each foot lands where the body will be when the foot is under it, and stays put until it lifts again
  const spans = []; for (const g of legs) if (g.go) { const q = spans.at(-1); if (q && g.a - q.b < .3) { q.b = g.b; q.L += g.L; } else spans.push({ a: g.a, b: g.b, L: g.L }); }
  const turns = []; for (const e of ev) if (Math.abs(e.d) > 3) { const q = spans.find(q => e.t > q.a - .5 && e.t < q.b + .35); if (q) q.end = Math.max(q.end ?? 0, e.t + .3); else turns.push({ a: e.t + .1, b: e.t + .24, L: 0, lead: e.d > 0 ? 0 : 1 }); }
  const steps = [[], []]; spans.push(...turns); spans.sort((a, b) => a.a - b.a); let foot = seed & 1;
  for (const q of spans) {
    const v = q.L / (q.b - q.a), t0 = q.a - w * .5, t1 = Math.max(q.b + w * .7, q.end ?? 0), run = smooth((v - 5.5) / 3.5), T0 = q.L ? clamp(.5 - .026 * v, .2, .46) : .2, M = Math.max(2, Math.ceil((t1 - t0) / T0 + .5)), T = (t1 - t0) / (M - .5), e = mix(-.05, .25, run); if (q.lead != null) foot = q.lead;
    q.run = run; q.v = v; q.t0 = t0 + Math.min(0, -e * T); q.T = T;
    for (let k = 0; k < M; k++, foot ^= 1) { const last = k >= M - 2, tm = last ? t1 + .6 : t0 + (k + 1.5) * T; steps[foot].push({ a: t0 + (k - e) * T, b: t0 + (k + 1 + e) * T, p: pos(tm), yaw: yaw(tm), side: last ? 1 : mix(.72, .5, run), run }); q.t1 = t0 + (k + 1 + e) * T; }
  }
  const spot = (o, f, x) => { const r = o.yaw * D, k = lat[f] * x * o.side; return [o.p[0] + Math.cos(r) * k, o.p[1], o.p[2] - Math.sin(r) * k]; };
  function stride(f, t, x) { // foot f at time t: world place, heel lift angle, height
    const base = { p: pos(-99), yaw: h0, side: 1, b: -99 }, A = steps[f]; let i = A.findLastIndex(q => q.a <= t), cur = i < 0 ? base : A[i], prev = i > 0 ? A[i - 1] : base, next = A[i + 1], a = spot(cur, f, x), r = { p: a, yaw: cur.yaw, pitch: 0, up: 0 };
    const size = (m, n) => clamp(Math.hypot(...spot(m, f, x).map((z, j) => z - spot(n, f, x)[j])) / 1.6), peel = q => mix(30, 34, q.run ?? 0);
    if (next) { const d = Math.min(.18, Math.max(.03, (next.a - cur.b) * .8)), g = (t - next.a + d) / d; r.pitch += peel(next) * size(next, cur) * smooth(g) ** 1.5; }
    if (i >= 0 && t < cur.b) { const k = (t - cur.a) / (cur.b - cur.a), z = size(cur, prev), m = k * k * k * (k * (6 * k - 15) + 10), g = mix(smooth(k), m, .5), b = spot(prev, f, x); r.p = b.map((v, n) => mix(v, a[n], g)); r.yaw = mix(prev.yaw, cur.yaw, g); r.up = mix(.1 + .16 * z, .2 + .62 * z, cur.run) * Math.sin(Math.PI * k ** mix(.85, .8, cur.run)) ** 1.15; r.pitch += peel(cur) * z * (1 - smooth(k / .6)); r.swing = Math.sin(Math.PI * k); } else r.swing = 0;
    const land = i >= 0 ? Math.min(1, (t - cur.a) / (cur.b - cur.a)) : 0; if (i >= 0) r.pitch -= mix(15, 4, cur.run) * size(cur, prev) * smooth((land - .55) / .4) * (1 - smooth((t - cur.b) / .09)); return r;
  }
  const on = t => spans.reduce((m, q) => Math.max(m, smooth((t - q.t0 + .1) / .1) * (1 - smooth((t - q.t1) / .12))), 0), runs = t => spans.reduce((m, q) => m + q.run * smooth((t - q.a) / .25) * (1 - smooth((t - q.b + .1) / .25)), 0);
  const hop = t => spans.reduce((m, q) => m + (q.run ? q.run * Math.cos(2 * Math.PI * (t - q.t0 - (q.T * .25)) / q.T) * smooth((t - q.a) / .25) * (1 - smooth((t - q.b + .1) / .25)) : 0), 0);
  return { pos, yaw, stride, on, runs, hop, moves: spans.length > 0 };
}

// ---- putting it on a body
const ZZ = new THREE.Vector3(0, 0, 1), E = new THREE.Euler(), Q = () => new THREE.Quaternion(), q1 = Q(), q2 = Q(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), eul = (q, x, y, z) => q.setFromEuler(E.set(x * D, y * D, z * D, 'YXZ'));
export function makeMotion(a, o, c, S0) { // actor, its description, its cast entry, the scene
  const S = a.dims, s = a.s, seed = hash(o.id), r = rng(seed), f1 = .2 + r() * .09, ph = [r() * 6, r() * 6, r() * 6, r() * 6], side = S.torsoW * .26, K = track({ ...c, scale1: s }, S, S0.poses ?? {}), R = route(c, s, seed), T = S.leg * .47, C = S.leg - T - .28, j = a.joints, sole = [[-.4, -.28, -.42], [.4, -.28, -.42], [-.4, -.28, .78], [.4, -.28, .78]];
  const low = [...'LR'].flatMap(k => sole.map(p => [j['ankle' + k], p])).concat([[-1, 1], [1, 1], [-1, -1], [1, -1]].flatMap(([x, z]) => [[j.torso, [x * S.torsoW / 2, 0, z * S.torsoD / 2]], [j.torso, [x * S.torsoW / 2, S.torsoH, z * S.torsoD / 2]], [j.neck, [x * S.head / 2, .02, z * S.head / 2]], [j.neck, [x * S.head / 2, S.head, z * S.head / 2]]]), [...'LR'].flatMap(k => [[j['knee' + k], [0, 0, .3]], [j['elbow' + k], [0, 0, -.25]], [j['wrist' + k], [0, -.5, 0]]]));
  const v = new Float64Array(N), wave = (t, n, f) => Math.sin(t * f * 6.2832 + ph[n]) * .6 + Math.sin(t * f * 2.37 * 6.2832 + ph[(n + 1) & 3]) * .4;
  const up = (n, p) => { p.applyQuaternion(n.quaternion).add(n.position); return n.parent === a.hips ? p : up(n.parent, p); }; // joint space -> hips space
  const ankle = (v, f) => { const k = 'LR'[f], g = [0, 0, 0].map(() => Q()); ['hip', 'knee'].forEach((n, i) => eul(g[i], v[at(n + k)], v[at(n + k, 1)], v[at(n + k, 2)])); return V(0, -C).applyQuaternion(g[1]).add(V(0, -T)).applyQuaternion(g[0]).add(V(v[at('move')], 0, v[at('move', 2)])).setY(0); };
  const far = K.map((k, i) => i && !k.fall && !k.v[X.seat] && !K[i - 1].v[X.seat] && !K[i - 1].v[X.pivot] ? [0, 1].map(f => ankle(k.v, f).distanceTo(ankle(K[i - 1].v, f))) : [0, 0]);
  const bw = S.torsoW / 2, bd = S.torsoD / 2, hh = S.head / 2, hy = S.torsoH + S.neck;
  const poke = k => { let m = 0; for (const [n, y] of [['wrist', -.42], ['wrist', -.75], ['elbow', -.45]]) { const p = V(0, y, 0); let q = j[n + k]; while (q !== j.torso) { p.applyQuaternion(q.quaternion).add(q.position); q = q.parent; } const x = Math.abs(p.x), lo = v[X.seat] > .01 || o.skirt ? 0 : -1.1, e = .1; m = Math.max(m, Math.min(bw + e - x, p.y - lo, S.torsoH - p.y, bd + e - Math.abs(p.z)), Math.min(hh + e - x, p.y - hy, hy + S.head - p.y, hh + e - Math.abs(p.z))); } return m * m / (m + .1); };
  return { R, numbers: t => sample(K, t), place(t, T0) { // T0: time in the whole film, so breathing runs on across cuts
    sample(K, t, v); const g = R.moves ? R.on(t) : 0, run = R.moves ? R.runs(t) : 0, p = R.pos(t), yaw = R.yaw(t), life = v[X.calm] * (1 - g * .8), cy = Math.cos(yaw * D), sy = Math.sin(yaw * D), local = ([x, y, z]) => { const dx = x - p[0], dz = z - p[2]; return [dx * cy - dz * sy, y - p[1], dx * sy + dz * cy]; };
    const feet = g > 0 ? [0, 1].map(f => { const q = R.stride(f, t, side); q.p = local(q.p); return q; }) : null, add = (n, c2, x) => { v[at(n, c2)] += x; };
    // breathing and weight shift
    const br = Math.sin(T0 * f1 * 6.2832 + ph[0]), sh = wave(T0, 1, .11) * life * (1 - v[X.seat]), roll = sh * 1.3; add('torso', 0, br * .9); add('neck', 0, -br * .8 + wave(T0, 2, .23) * 1.1); add('neck', 1, wave(T0, 3, .17) * 1.8); add('shoulderL', 2, br * 1.1 + 1); add('shoulderR', 2, -br * 1.1 - 1); add('elbowL', 0, wave(T0, 0, .19) * 1.5); add('elbowR', 0, wave(T0, 2, .16) * 1.5); add('torso', 2, -sh * 1.1); add('neck', 2, sh * .8);
    const dx = sh * .09; for (const k of 'LR') { add('hip' + k, 2, -Math.asin(dx / S.leg) / D); add('ankle' + k, 2, Math.asin(dx / S.leg) / D); } let sway = 0, lean = 0;
    if (g > 0) { // body follows the feet
      const h = .03, q0 = R.pos(t - h), q2b = R.pos(t + h), vz = ((q2b[0] - q0[0]) * sy + (q2b[2] - q0[2]) * cy) / (2 * h), az = ((q2b[0] + q0[0] - 2 * p[0]) * sy + (q2b[2] + q0[2] - 2 * p[2]) * cy) / (h * h), m = (feet[0].p[2] - feet[1].p[2]) / 2, sw = clamp(m / .9, -1.3, 1.3) * v[X.swing] * g, amp = mix(30, 42, run);
      lean = clamp(vz * .9 + az * .35, -12, 20) * g; add('torso', 0, lean); add('neck', 0, -lean * .75); add('shoulderL', 0, sw * amp - run * 8 * v[X.swing]); add('shoulderR', 0, -sw * amp - run * 8 * v[X.swing]); add('elbowL', 0, (-8 - Math.max(0, -sw) * 16 - run * 62) * v[X.swing] * g); add('elbowR', 0, (-8 - Math.max(0, sw) * 16 - run * 62) * v[X.swing] * g); add('torso', 1, sw * 7); add('neck', 1, -sw * 6); add('hipL', 1, 0);
      sway = ((feet[1].swing ?? 0) - (feet[0].swing ?? 0)) * .05 * g; add('torso', 2, sway * 30); add('neck', 2, -sway * 22);
    }
    if (!a.skirt) for (let i = 1; i < K.length; i++) for (const f of [0, 1]) { const q = K[i], m = far[i][f]; if (m < .06 || t <= q.t || t > q.t + 1.2 / q.speed) continue; const k = 'LR'[f], x = (t - q.t) * q.speed / .38 - (f ? .34 : 0), b = Math.sin(Math.PI * clamp(x)) ** 1.1 * Math.min(58, m * 62 + 8) * (1 - g); add('knee' + k, 0, b); add('hip' + k, 0, -b / 2); add('ankle' + k, 0, -b / 2); } // a small step when a new pose moves the feet
    if (a.skirt) for (const k of 'LR') for (const n of ['hip', 'knee', 'ankle']) for (let i = 0; i < 3; i++) v[at(n + k, i)] *= .12;
    a.root.position.set(p[0] * s, p[1] * s, p[2] * s); a.root.rotation.set(0, yaw * D, (c.roll ?? 0) * D); if (c.y != null) a.root.position.y = c.y;
    for (const n of JOINTS) eul(j[n].quaternion, v[at(n)], v[at(n, 1)], v[at(n, 2)]); eul(a.hips.quaternion, v[at('turn')], v[at('turn', 1)], v[at('turn', 2)] + roll * .2);
    for (const k of 'LR') for (let n = 0; n < 8; n++) { const d = poke(k); if (d < 1e-3) break; j['shoulder' + k].quaternion.premultiply(q2.setFromAxisAngle(ZZ, (k === 'L' ? 1 : -1) * d * 16 * D)); } // arms swing round the body, not through it
    a.hips.position.set(v[at('move')] + dx + sway, 0, v[at('move', 2)] + Math.sin(v[at('turn')] * D) * S.leg * v[X.pivot]);
    // stand on whatever part of the body is lowest
    const ys = low.map(([n, [x, y, z]]) => up(n, V(x, y, z)).applyQuaternion(a.hips.quaternion).y), m0 = Math.min(...ys); let sw = 0, sy2 = 0; for (const y of ys) { const e = Math.exp(-(y - m0) * 40); sw += e; sy2 += e * y; }
    let y = -sy2 / sw + v[X.air]; const seat = c.seat != null ? c.seat / s + .4 : a.skirt ? S.leg - 1.12 : null; if (seat != null) y = mix(y, seat, v[X.seat]);
    if (g > 0) { // legs reach for the planted feet
      const goal = feet.map((q, f) => { const k = 'LR'[f], th = q.pitch * D, piv = th > 0 ? [-.28, .78] : [-.28, -.42], hy = -piv[0], hz = -piv[1], fk = up(j['ankle' + k], V()).applyQuaternion(a.hips.quaternion).add(a.hips.position); q.a = V(q.p[0] + (fk.x - (f ? -side : side)) * (1 - g), 0, q.p[2] + fk.z * (1 - g)); q.a.y = q.p[1] + q.up + hy * Math.cos(th) - hz * Math.sin(th); const s2 = piv[1] + hy * Math.sin(th) + hz * Math.cos(th), yr = (q.yaw - yaw) * D; q.a.x += Math.sin(yr) * s2; q.a.z += Math.cos(yr) * s2; q.yr = yr; q.th = th; return q; });
      const reach = (T + C) * .968, tops = goal.map((q, f) => { const h = V(f ? -side : side).applyQuaternion(a.hips.quaternion).add(a.hips.position), d = Math.hypot(q.a.x - h.x, q.a.z - h.z); return q.a.y + Math.sqrt(Math.max(.2, reach * reach - d * d)) - h.y + q.up * .6; }); let lim = tops.concat(y - run * .2), lo = Math.min(...lim), a1 = 0, a2 = 0; for (const z of lim) { const e = Math.exp(-(z - lo) * 16); a1 += e; a2 += e * z; }
      y = mix(y, a2 / a1 - .025 + R.hop(t) * .09, g); a.hips.position.y = y; const inv = q1.copy(a.hips.quaternion).invert().clone();
      goal.forEach((q, f) => { const k = 'LR'[f], h = V(f ? -side : side), d = q.a.clone().sub(a.hips.position).applyQuaternion(inv).sub(h), M = T + C, l0 = Math.max(.7, d.length()), L = l0 < M * .95 ? l0 : M * (.95 + .045 * (1 - Math.exp(-(l0 / M - .95) / .045))), b = Math.PI - Math.acos(clamp((T * T + C * C - L * L) / (2 * T * C), -1, 1)); d.setLength(L);
        d.applyAxisAngle(V(0, 1, 0), -q.yr * .6); const hy = -T - C * Math.cos(b), hz = -C * Math.sin(b), z = Math.asin(clamp(-d.x / hy, -1, 1)), y2 = hy * Math.cos(z); let x = Math.atan2(d.z, d.y) - Math.atan2(hz, y2); x = ((x + Math.PI) % 6.283185307 + 6.283185307) % 6.283185307 - Math.PI;
        const hq = Q().setFromEuler(E.set(x, 0, z, 'YXZ')).premultiply(q2.setFromAxisAngle(V(0, 1, 0), q.yr * .6)), kq = Q().setFromEuler(E.set(b, 0, 0)), fq = Q().setFromEuler(E.set(q.th, q.yr, 0, 'YXZ')), aq = a.hips.quaternion.clone().multiply(hq).multiply(kq).invert().multiply(fq);
        j['hip' + k].quaternion.slerp(hq, g); j['knee' + k].quaternion.slerp(kq, g); j['ankle' + k].quaternion.slerp(aq, g); });
    }
    a.hips.position.y = y;
    for (const k of 'LR') if (!o.holds?.['hand' + k]) { const sg = k === 'L' ? -1 : 1, cu = clamp(v[X['curl' + k]], -.4, 1.1), ix = clamp(v[X['index' + k]]), th = a.fingers[k][4], fist = Math.max(0, cu); for (let i = 0; i < 4; i++) { const f = a.fingers[k][i], x = i === 3 ? ix : 0; f.rotation.z = sg * mix(.45 + cu * 1.35, .04, x); f.scale.y = S.finger * (1 + x * .75); } th.rotation.set(-.5 + fist * .25, 0, sg * (.25 + fist * 1.1)); }
    a.look = v[X.look]; a.neckAt = [v[at('neck')], v[at('neck', 1)], v[at('neck', 2)]]; a.v = v;
  } };
}
const bend = (x, m) => m * Math.tanh(x / m);
// Turn the head toward the blended targets; returns what is left over for the eyes, in degrees.
export function turnHead(a, targets, t, nod = [0, 0, 0]) { // targets: [[time, THREE.Vector3 | null]]
  const n = a.joints.neck, [x, y, z] = a.neckAt; a.root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(a.joints.torso.matrixWorld).invert(), q0 = a.joints.torso.getWorldQuaternion(Q()).invert();
  const aim = p => { if (!p) return [0, 0, 0, 0, 0]; const eye = V().copy(n.position).add(V(0, a.dims.head * .55, 0)), d = p.clone().applyMatrix4(inv).sub(eye), h = Math.hypot(d.x, d.z), yw = Math.atan2(d.x, d.z) / D, pt = -Math.atan2(d.y, h) / D; return [bend(pt, 34), bend(yw, 66) * smooth((180 - Math.abs(yw)) / 45), 1, yw, pt]; };
  const A = targets.map(([u, p, o]) => [u, aim(p), o?.over]), six = k => { k = clamp(k); return k * k * k * (k * (6 * k - 15) + 10); }; let g = A.length ? A[0][1].slice(0, 3) : [0, 0, 0], e = A.length ? [...A[0][1]] : [0, 0, 0, 0, 0]; for (let i = 1; i < A.length; i++) { const V = A[i][2], k = V ? six((t - A[i][0]) / V) : spring(t - A[i][0] - .07, .95, .18), k2 = V ? six((t - A[i][0]) / V) : spring(t - A[i][0], 3.2, 0); g = g.map((v, c) => v + (A[i][1][c] - A[i - 1][1][c]) * k); e = [0, 1, 2, 3, 4].map(c => e[c] + ((A[i][1][c] ?? 0) - (A[i - 1][1][c] ?? 0)) * k2); }
  const w = g[2] * clamp(a.look), fin = [x * (1 - w * .55) + g[0] * clamp(a.look) * .9 + nod[0], y * (1 - w * .55) + g[1] * clamp(a.look) * .9 + nod[1], z - g[1] * clamp(a.look) * .07 + nod[2]]; eul(n.quaternion, ...fin); a.neckNow = fin;
  return [clamp((e[3] - fin[1]) / 32, -1, 1) * e[2], clamp((e[4] - fin[0]) / 26, -1, 1) * e[2]];
}
