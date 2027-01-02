// Things a shot can move besides bodies: set parts, costume parts, props in hands or in the world, one sweat drop, and the timer, head icons and circle drawn on top.
import * as THREE from 'three';
import { PROPS, mat } from './rig.js';
import { spring } from './motion.js';
import { rng, clamp } from './util.js';

const D = Math.PI / 180, six = k => { k = clamp(k); return k * k * k * (k * (6 * k - 15) + 10); };
const CURVE = { inOut: six, linear: k => clamp(k), in: k => clamp(k) ** 2, out: k => 1 - (1 - clamp(k)) ** 2 }, AX = { x: 0, y: 1, z: 2 };
const wide = s => s == null ? undefined : Array.isArray(s) ? s : [s, s, s];

// P: { keys: [[t, {pos, rot, scale}, {speed, bounce} or {over, ease}]], hop: [[t, height, seconds]], arc: [[from, to, height]], rattle: [[t, degrees, seconds, axis]], swing: [[t, degrees, axis, seconds per swing, how long]] }
export function partAt(P, u) {
  const o = { pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1] }; let q = { ...o }; if (Array.isArray(P)) P = { keys: P };
  (P.keys ?? []).forEach(([t, v, h = {}], i) => { const n = { pos: v.pos ?? [0, 0, 0], rot: v.rot ?? [0, 0, 0], scale: wide(v.scale) ?? [1, 1, 1] }; if (!i && t <= 0 && !h.over) { for (const f in o) o[f] = [...n[f]]; } else { const k = h.over ? CURVE[h.ease ?? 'inOut']((u - t) / h.over) : spring(u - t, h.speed ?? 1, h.bounce ?? .3); for (const f in o) o[f] = o[f].map((x, c) => x + (n[f][c] - q[f][c]) * k); } q = n; });
  for (const [t, h = .3, d = .22] of P.hop ?? []) { const k = (u - t) / d; if (k > 0 && k < 1) o.pos[1] += 4 * h * k * (1 - k); }
  for (const [a, b, h] of P.arc ?? []) { const k = (u - a) / (b - a); if (k > 0 && k < 1) o.pos[1] += 4 * h * k * (1 - k); }
  for (const [t, g, d = .4, ax = 'z', f = 17] of P.rattle ?? []) { const x = u - t; if (x > 0 && x < d) o.rot[AX[ax]] += g * Math.sin(x * f * 6.283) * (1 - x / d); }
  for (const [t, g, ax = 'z', T = .9, life = 1.1] of P.swing ?? []) { const x = u - t; if (x > 0) o.rot[AX[ax]] += g * Math.sin(x / T * 6.283) * Math.exp(-x / life); }
  o.scale = o.scale.map(x => Math.max(.01, x)); return o; // a bouncing squash never turns inside out
}
const q1 = new THREE.Quaternion(), E = new THREE.Euler();
export function putPart(o, P, u) { // moves an object away from where it was built
  const r = o.userData.rest ??= { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() }; if (!P) { o.position.copy(r.p); o.quaternion.copy(r.q); o.scale.copy(r.s); return; }
  addPart(o, P, u, r);
}
export function addPart(o, P, u, r = { p: o.position, q: o.quaternion, s: o.scale }) { const a = partAt(P, u); o.position.set(r.p.x + a.pos[0], r.p.y + a.pos[1], r.p.z + a.pos[2]); o.quaternion.copy(r.q).multiply(q1.setFromEuler(E.set(...a.rot.map(v => v * D), 'YXZ'))); o.scale.set(r.s.x * a.scale[0], r.s.y * a.scale[1], r.s.z * a.scale[2]); }

// How each prop sits in a fist. k is 1 for the left hand, -1 for the right.
const GRIP = k => ({ gavel: [[-.2 * k, -.5, 0], [90, 0, 0]], trowel: [[-.2 * k, -.5, 0], [90, 0, 0]], phone: [[-.2 * k, -.55, .1], [90, 0, 0]], caseFile: [[-.2 * k, -.6, .1], [90, 0, 0]], papers: [[-.2 * k, -.6, .1], [90, 0, 0]], pizzaBox: [[0, -.7, 0], [90, 0, 0]], brick: [[-.45 * k, -.5, 0], [0, 90, 0]] });
export function makeExtras(S, scene, sets, actors) {
  const pool = {}, drops = {}, shots = S.shots, moving = {};
  for (const s of shots) for (const n in s.parts ?? {}) (moving[s.set] ??= new Set()).add(n);
  const find = (set, n) => set.parts?.[n] ?? set.group.getObjectByName(n);
  return {
    hands(a, c, u) { // fists close round whatever they hold
      for (const k of 'LR') { const h = c.hold?.[k]; if (!h) continue; const [f, t] = h.show ?? [-9, 1e9]; if (u < f || u > t || !a.fingers?.[k]) continue; const sg = k === 'L' ? -1 : 1, F = a.fingers[k]; for (let i = 0; i < 4; i++) { F[i].rotation.z = sg * 1.35; F[i].scale.y = a.dims.finger; } F[4].rotation.set(0, 0, sg * 1.25); }
    },
    costume(a, c, u) { for (const [n, o] of Object.entries(a.parts ?? {})) if (c.parts?.[n] || o.userData.rest) putPart(o, c.parts?.[n], u); for (const [n, P] of Object.entries(c.parts ?? {})) if (n === 'hips' || a.joints[n]) addPart(n === 'hips' ? a.hips : a.joints[n], P, u); },
    draw(s, u) {
      const set = sets[s.set]; for (const n of moving[s.set] ?? []) { const o = find(set, n); if (!o) throw new Error('No set part called ' + n); putPart(o, s.parts?.[n], u); }
      for (const L of Object.values(pool)) for (const g of L) g.visible = false; const used = {};
      const list = [...(s.props ?? [])]; for (const [id, c] of Object.entries(s.cast ?? {})) for (const k in c.hold ?? {}) { const h = typeof c.hold[k] === 'string' ? { prop: c.hold[k] } : c.hold[k], [at, turn] = GRIP(k === 'L' ? 1 : -1)[h.prop] ?? [[0, 0, 0], [0, 0, 0]]; list.push({ at, turn, ...h, in: id, joint: 'wrist' + k }); }
      for (const p of list) {
        if (!PROPS[p.prop]) throw new Error('Unknown prop: ' + p.prop); const n = used[p.prop] = (used[p.prop] ?? -1) + 1, L = pool[p.prop] ??= []; let g = L[n]; if (!g) { const inner = PROPS[p.prop](p); g = L[n] = new THREE.Group(); g.add(inner); g.parts = inner.parts ?? {}; g.traverse(m => { if (m.isMesh && !m.material.transparent) m.castShadow = true; }); }
        const [f, t] = p.show ?? [-9, 1e9]; g.visible = u >= f && u < t; const a = actors[p.in], home = p.in ? (p.joint && p.joint !== 'root' ? (p.joint === 'hips' ? a.hips : a.joints[p.joint]) : a.root) : scene; if (p.in && !a.root.visible) g.visible = false; if (g.parent !== home) home.add(g);
        g.position.set(...(p.at ?? [0, 0, 0])); g.rotation.set(...(p.turn ?? [0, 0, 0]).map(v => v * D), 'YXZ'); g.scale.set(...wide(p.scale ?? 1)); addPart(g, p, u); for (const [k, o] of Object.entries(g.parts)) if (o.isObject3D) putPart(o, p.parts?.[k], u);
        if (g.parts.sheets) { const r = rng(p.seed ?? 3), T = p.throw, x = T ? u - T.t : -1; g.parts.sheets.forEach((q, i) => { putPart(q, null); const v = [(r() - .5) * 11, 5 + r() * 7, (r() - .35) * 7], w = [r() * 7, r() * 5, r() * 6], ph = r() * 6; if (x <= 0) return; const e = 1 - Math.exp(-x * 1.7), by = T.power ?? 1; q.position.x += v[0] * e / 1.7 * by + Math.sin(x * 5 + ph) * .3 * e; q.position.y += v[1] * e / 1.7 * by - 2.6 * x * x * .9; q.position.z += v[2] * e / 1.7 * by; q.rotation.x += w[0] * e + Math.sin(x * 6 + ph) * .5 * e; q.rotation.y += w[1] * e; q.rotation.z += w[2] * e; }); }
      }
    },
    sweat(id, a, c, u) { // one drop sliding down the side of the head: "sweat": [time] or [[time, side]]
      const L = drops[id] ??= []; for (const g of L) if (g) g.visible = false; if (c.sweat == null) return;
      [].concat(c.sweat).forEach((w, i) => { const [t, side] = Array.isArray(w) ? w : [w, i % 2 ? -1 : 1], x = (u - t) / 1.25, H = a.dims.head; if (x <= 0 || x >= 1) return; let g = L[i]; if (!g) { const pts = []; for (let n = 0; n <= 16; n++) { const q = n / 16 * Math.PI; pts.push(new THREE.Vector2(Math.sin(q) * (.5 - .5 * Math.cos(q)) ** .5 * .5 + 1e-4, -Math.cos(Math.PI - q) * .62)); } g = L[i] = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p.x, p.y)), 20), mat('#59c6f7', { roughness: .1, emissive: '#1d7fc0', emissiveIntensity: .45 })); a.joints.neck.add(g); }
        g.visible = true; const k = x < .25 ? 0 : ((x - .25) / .75) ** 1.7, pop = Math.min(1, spring(u - t, 1.6, .4)); g.position.set(side * H * .4, H * (.86 - .74 * k), H * .5 + .07); g.scale.setScalar(H * .2 * pop); g.scale.y *= 1 + k * .25; });
    },
  };
}

// ---- drawn over the picture, in film time. o.time is seconds since it appeared.
const font = (c, px) => { c.font = `900 ${px}px "Arial Black",Arial,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; };
const text = (c, s, x, y, px, col, edge = '#1a0f0a') => { font(c, px); c.lineJoin = 'round'; c.lineWidth = px * .2; c.strokeStyle = edge; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
export const TOP = {
  // {"type":"timer","t":5.9,"dur":51,"from":50,"label":"PIZZA","at":[0.18,0.075]}  counts down in real time and stops at 0:00
  timer(c, w, h, k, o) {
    const T = o.time, left = Math.max(0, (o.from ?? 50) - T), n = Math.ceil(left - 1e-4), hot = n <= 10, zero = left <= 0, out = clamp((o.dur - T) / .25), f = left % 1, [X, Y] = o.at ?? [.2, .075], W = w * .31, H = W * .46;
    const drop = spring(T, 1.3, .55), bump = zero ? .16 * Math.exp(-(T - o.from) * 4) : n <= 5 ? .1 * Math.exp(-(1 - f) * 9) : 0, sh = zero ? Math.sin(T * 70) * w * .012 * Math.exp(-(T - o.from) * 5) : 0;
    c.save(); c.translate(X * w + sh, Y * h - (1 - drop) * h * .2 - (1 - out) * h * .2); c.scale(1 + bump, 1 + bump); c.rotate((1 - drop) * .3);
    c.fillStyle = '#0008'; c.beginPath(); c.roundRect(-W / 2 + w * .006, -H / 2 + w * .01, W, H, H * .2); c.fill(); c.fillStyle = hot ? '#e01f2b' : '#231815'; c.strokeStyle = '#fff'; c.lineWidth = w * .008; c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, H * .2); c.fill(); c.stroke();
    text(c, o.label ?? 'PIZZA', 0, -H * .25, H * .27, '#ffd23f', '#0000'); text(c, `${Math.floor(n / 60)}:${String(n % 60).padStart(2, 0)}`, 0, H * .17, H * .52, '#fff', '#0000'); c.restore();
  },
  // {"type":"icons","t":3.7,"dur":30,"at":[0.68,0.075],"list":[{"who":"max","pop":3.8,"cross":20.1,"hot":31}]}  pop, cross and hot are film times
  icons(c, w, h, k, o) {
    const n = o.list.filter(q => o.now >= q.pop).length; if (!n) return; const size = o.size ?? .115, gap = size * 1.14, [X, Y] = o.at ?? [.68, .075], out = clamp((o.dur - o.time) / .2), all = o.list.length;
    o.list.forEach((q, i) => { const u = o.now - q.pop; if (u < 0) return; const s = size * w * spring(u, 1.5, .6) * out, dead = q.cross != null ? o.now - q.cross : -1, hot = q.hot != null && o.now >= q.hot ? .5 + .5 * Math.sin((o.now - q.hot) * 11) : 0, img = o.heads?.[q.who]; if (s < 2) return;
      const later = o.list.slice(i + 1), wide = later.reduce((x, z) => x + spring(o.now - z.pop, 1.3, .2), 0), before = i; const x0 = o.grow === false ? (i - (all - 1) / 2) * gap : (before - (before + wide) / 2) * gap; c.save(); c.translate((X + x0) * w + (dead > 0 ? Math.sin(dead * 60) * w * .012 * Math.exp(-dead * 9) : 0), Y * h); c.scale(1 + hot * .1 + (dead > 0 ? .25 * Math.exp(-dead * 10) : 0), 1 + hot * .1 + (dead > 0 ? .25 * Math.exp(-dead * 10) : 0));
      c.fillStyle = '#0008'; c.beginPath(); c.roundRect(-s / 2 + w * .005, -s / 2 + w * .009, s, s, s * .2); c.fill(); c.save(); c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, s * .2); c.fillStyle = q.color ?? '#7fd0ff'; c.fill(); c.clip(); if (img) c.drawImage(dead > .05 ? img.grey : img.color, -s / 2, -s / 2, s, s); c.restore(); c.lineWidth = w * .008; c.strokeStyle = hot ? '#ff2a36' : '#fff'; c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, s * .2); c.stroke();
      if (dead > 0) { c.lineCap = 'round'; const a = s * .4; for (const [p, sx] of [[0, 1], [.09, -1]]) { const z = clamp((dead - p) / .09); if (z <= 0) continue; for (const [lw, col] of [[.28, '#5b0008'], [.18, '#ff2736']]) { c.lineWidth = s * lw; c.strokeStyle = col; c.beginPath(); c.moveTo(-a * sx, -a); c.lineTo(-a * sx + 2 * a * sx * z, -a + 2 * a * z); c.stroke(); } } } c.restore(); });
  },
  // {"type":"ring","t":58.8,"dur":0.17,"at":[1.35,2.7,5.2],"r":0.7}  a marker circle round a point in the room
  ring(c, w, h, k, o) { const [x, y] = o.project(o.at), e = o.project([o.at[0], o.at[1] + (o.r ?? .6), o.at[2]]), r = Math.hypot(e[0] - x, e[1] - y), z = o.draw === false ? 1 : clamp(o.time / (o.over ?? .1)); c.lineCap = 'round'; for (const [lw, col] of [[.034, '#fff'], [.021, '#ff1f2e']]) { c.lineWidth = w * lw; c.strokeStyle = col; c.beginPath(); for (let i = 0; i <= 40 * z; i++) { const a = -2 + i / 40 * 6.9, q = r * (1 + .05 * Math.sin(a * 1.3) + .04 * i / 40); c.lineTo(x + Math.cos(a) * q * 1.08, y + Math.sin(a) * q); } c.stroke(); } },
};
// Small pictures of each head for the icons, taken from the real characters.
export function headShots(S, renderer, scene, sky, apply, ids) {
  const [W, H] = S.size, out = {}, cam = new THREE.PerspectiveCamera(20, W / H, .1, 50), main = new THREE.PerspectiveCamera(50, W / H, .1, 100), old = renderer.getClearColor(new THREE.Color()); renderer.setClearColor('#8fd3f4');
  for (const { who, at, color } of ids) { const i = S.shots.findIndex(s => s.cast?.[who]), t = at ?? S.shots[i].t + .25; apply(t, main); const a = apply.actors[who], h = a.dims.head, d = 9; renderer.setClearColor(color ?? '#8fd3f4'); for (const o of Object.values(apply.actors)) o.root.visible = o === a; sky.visible = false;
    a.joints.neck.rotation.set(0, 0, 0); a.root.updateMatrixWorld(true); const n = a.joints.neck, c0 = n.localToWorld(new THREE.Vector3(0, h * .56, 0)), p = n.localToWorld(new THREE.Vector3(h * .5, h * .7, d)), s = a.s; cam.position.copy(p); cam.up.copy(n.localToWorld(new THREE.Vector3(0, h * 5, 0)).sub(c0).normalize()); cam.lookAt(c0); const L = p.distanceTo(c0), view = h * s * 1.95 * (H / W); cam.fov = 2 * Math.atan(view / 2 / L) / D; cam.near = L - h * s * 1.4; cam.far = L + h * s * .8; cam.updateProjectionMatrix(); renderer.setRenderTarget(null); renderer.render(scene, cam);
    const mk = f => { const q = document.createElement('canvas'); q.width = q.height = 256; const x = q.getContext('2d'); x.filter = f; x.drawImage(renderer.domElement, 0, (H - W) / 2, W, W, 0, 0, 256, 256); return q; }; out[who] = { color: mk('saturate(1.15)'), grey: mk('grayscale(1) brightness(.75)') }; for (const o of Object.values(apply.actors)) o.root.visible = true; }
  sky.visible = true; renderer.setClearColor(old); return out;
}
