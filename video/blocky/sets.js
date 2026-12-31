// Places to film in. Each returns { group, sky, fog, tick? }. Units are studs; a kid is about 5.5 tall. Named children can be hidden per shot.
import * as THREE from 'three';
import { rng } from './util.js';
import { mat, paint } from './rig.js';

const box = (g, w, h, d, m, x, y, z, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'string' ? mat(m) : m); b.position.set(x, y, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; g.add(b); return b; };
const cyl = (g, a, b, h, m, x, y, z, n = 28) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, n), typeof m === 'string' ? mat(m) : m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; g.add(c); return c; };
const glow = c => new THREE.MeshBasicMaterial({ color: c });
const tex = (t, u, v) => { t = t.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(u, v); return new THREE.MeshStandardMaterial({ map: t, roughness: .85 }); };
const speckle = (c, w, h, r, n, a) => { for (let i = 0; i < n; i++) { c.fillStyle = r() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; const s = 1 + r() * 5; c.fillRect(r() * w, r() * h, s, s * .7); } };
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const T = {
  planks: (col, seed = 1) => paint(512, 512, (c, w, h) => { const r = rng(seed); for (let y = 0; y < 8; y++) { const cut = r() * w; for (const [x, l] of [[0, cut], [cut, w - cut]]) { c.fillStyle = shade(col, .8 + r() * .4); c.fillRect(x, y * 64, l, 64); c.strokeStyle = shade(col, .42); c.lineWidth = 4; c.strokeRect(x, y * 64, l, 64); } c.globalAlpha = .18; for (let i = 0; i < 16; i++) { c.fillStyle = shade(col, .45); c.fillRect(r() * w, y * 64 + r() * 64, 60 + r() * 160, 2); } c.globalAlpha = 1; } }),
  stone: (col, seed = 2) => paint(512, 512, (c, w, h) => { const r = rng(seed); c.fillStyle = shade(col, .5); c.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { c.fillStyle = shade(col, .75 + r() * .5); c.beginPath(); c.roundRect(x * 110 + (y % 2) * 55 + 4, y * 64 + 4, 102, 56, 12); c.fill(); } speckle(c, w, h, r, 1400, .05); }),
  cobble: (col, seed = 3) => paint(512, 512, (c, w, h) => { const r = rng(seed); c.fillStyle = shade(col, .42); c.fillRect(0, 0, w, h); for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { c.fillStyle = shade(col, .75 + r() * .5); c.beginPath(); c.ellipse(x * 47 + 23 + (y % 2) * 20 - 8, y * 47 + 23, 21, 19 + r() * 3, r(), 0, 7); c.fill(); } }),
  plaster: col => paint(512, 512, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); speckle(c, w, h, rng(5), 5000, .035); }),
  tiles: col => paint(256, 256, (c, w) => { c.fillStyle = shade(col, .8); c.fillRect(0, 0, w, w); c.fillStyle = col; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.fillRect(i * 64 + 3, j * 64 + 3, 58, 58); }),
};
const sign = (text, w, h, bg, fg, font = '700 90px Georgia,serif') => new THREE.MeshStandardMaterial({ map: paint(w, h, (c) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = fg; c.lineWidth = 8; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font; const L = text.split('\n'); L.forEach((l, i) => c.fillText(l, w / 2, h * (i + .5) / L.length, w - 60)); }), roughness: .8 });
function lights(g, { sky, ground, power, sun, from, color, points = [] }) {
  g.add(new THREE.HemisphereLight(sky, ground, power));
  const s = new THREE.DirectionalLight(color, sun); s.userData.from = new THREE.Vector3(...from).normalize().multiplyScalar(30); s.castShadow = true; s.shadow.mapSize.set(2048, 2048);
  Object.assign(s.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 }); s.shadow.radius = 6; s.shadow.normalBias = .04; g.add(s, s.target); g.userData.sun = s;
  for (const [x, y, z, c, p, d = 22] of points) { const l = new THREE.PointLight(c, p, d, 1.6); l.position.set(x, y, z); g.add(l); }
}
function lantern(g, x, y, z) { box(g, .7, 1, .7, glow('#ffd98a'), x, y, z).castShadow = false; box(g, .9, .15, .9, '#2a1c12', x, y + .56, z); box(g, .9, .15, .9, '#2a1c12', x, y - .56, z); }
function room(g, w, h, d, wall, floor, ceil) { box(g, w, .4, d, floor, 0, -.2, 0); box(g, w, h, .4, wall, 0, h / 2, -d / 2); box(g, .4, h, d, wall, -w / 2, h / 2, 0); box(g, .4, h, d, wall, w / 2, h / 2, 0); if (ceil) { const c = box(g, w, .4, d, ceil, 0, h + .2, 0); c.castShadow = false; } }
function house(g, x, z, w, h, col, roof, ry = 0) {
  const o = new THREE.Group(); o.position.set(x, 0, z); o.rotation.y = ry; g.add(o); const wood = mat('#3b2418');
  box(o, w, h, 6, tex(T.plaster(col), w / 8, h / 8), 0, h / 2, 0); for (const y of [.2, h * .5, h]) box(o, w + .3, .5, 6.3, wood, 0, y, 0); for (const k of [-.5, -.17, .17, .5]) box(o, .5, h, 6.3, wood, k * w, h / 2, 0);
  const r = new THREE.Mesh(new THREE.CylinderGeometry(.1, w * .74, h * .5, 4), mat(roof)); r.rotation.y = Math.PI / 4; r.position.y = h * 1.25; r.scale.z = .8; r.castShadow = true; o.add(r);
  for (const k of [-.33, 0, .33]) { box(o, w * .17, h * .22, .3, glow('#ffc766'), k * w, h * .74, 3.05); box(o, w * .17, .18, .4, wood, k * w, h * .74, 3.1); box(o, .16, h * .22, .4, wood, k * w, h * .74, 3.1); } return o;
}
const card = (seed, near) => paint(256, 300, (c, w, h) => { const r = rng(seed), num = Array.from({ length: 5 }, (_, x) => Array.from({ length: 15 }, (_, i) => 1 + x * 15 + i).filter(v => ![9, 22, 40, 54, 68].includes(v)).map(v => [r(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1])); c.fillStyle = '#fffdf4'; c.fillRect(0, 0, w, h); c.fillStyle = '#d6263c'; c.fillRect(0, 0, w, 56); c.fillStyle = '#fff'; c.font = '900 44px Arial'; c.textAlign = 'center'; [...'BINGO'].forEach((l, i) => c.fillText(l, i * 50 + 28, 44)); c.fillStyle = '#222'; c.font = '700 24px Arial'; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { const win = near && y === 2; if (win) { c.fillStyle = '#fff1b8'; c.fillRect(x * 50 + 4, y * 47 + 60, 48, 45); c.fillStyle = '#222'; } c.strokeRect(x * 50 + 4, y * 47 + 60, 48, 45); c.fillText(win ? [9, 22, 40, 54, 68][x] : num[x][y], x * 50 + 28, y * 47 + 91); if (win ? x !== 3 : r() < (near ? .15 : .3)) { c.fillStyle = '#2b6be088'; c.beginPath(); c.arc(x * 50 + 28, y * 47 + 83, 19, 0, 7); c.fill(); c.fillStyle = '#222'; } } });

export const SETS = {
  street() {
    const g = new THREE.Group(); box(g, 90, .4, 70, tex(T.cobble('#8f7a6c'), 14, 11), 0, -.2, 0);
    const wood = mat('#3b2418'); box(g, 17, 15, 5, tex(T.plaster('#ecd9b4'), 2, 2), 0, 7.5, -9); for (const x of [-8.4, 8.4, -2.9, 2.9]) box(g, .6, x * x > 20 ? 15 : 6, 5.3, wood, x, x * x > 20 ? 7.5 : 12, -9); for (const y of [9, 15]) box(g, 17.4, .6, 5.4, wood, 0, y, -9);
    box(g, 11.5, 6.3, .3, mat('#2b1a12'), 0, 4.6, -6.45); box(g, 13, 2.5, 2, tex(T.planks('#2f6b52'), 2, .5), 0, 1.25, -5.2); box(g, 13.4, .3, 2.5, '#a86a3a', 0, 2.6, -5.2);
    for (let i = 0; i < 12; i++) { const a = box(g, 1.15, .14, 3.6, i % 2 ? '#fff4e2' : '#7b2f86', -6.33 + i * 1.15, 8, -4.9); a.rotation.x = .42; const v = cyl(g, .57, .57, .14, i % 2 ? '#fff4e2' : '#7b2f86', -6.33 + i * 1.15, 7.27, -3.25, 20); v.rotation.x = Math.PI / 2; }
    box(g, 8.6, 1.8, .3, sign('DOLL LADY', 900, 190, '#4a2a18', '#ffe3a3', '700 120px Georgia,serif'), 0, 10.6, -6.2);
    for (let i = 0; i < 3; i++) for (const x of [-4.6, -3.2, 3.2, 4.6]) box(g, .8, 1, .5, ['#c94f4f', '#4f86c9', '#d9a441', '#6aa84f'][(i + Math.round(x)) & 3], x, 3.4 + i * 1.5, -6.2);
    house(g, -17, -11, 13, 13, '#e6cfa6', '#6b2f2a', .18); house(g, 18, -11, 13, 12, '#e2c08d', '#4b3350', -.18); house(g, -27, 4, 13, 12, '#d8bd92', '#5a2b28', 1.3); house(g, 27, 4, 13, 13, '#e6cfa6', '#6b2f2a', -1.3);
    const c = ['#e5484d', '#ffd166', '#3aa6a0', '#f4f1e8']; for (let i = 0; i < 26; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.1, 3), mat(c[i % 4])); f.scale.z = .1; f.rotation.x = Math.PI; f.position.set(-19 + i * 1.5, 12.6 - 1.6 * Math.sin(((i % 13) / 13) * Math.PI), -3); g.add(f); }
    lantern(g, -7.6, 6, -5.6); lantern(g, 7.6, 6, -5.6);
    lights(g, { sky: '#ffc9a0', ground: '#7a4a3a', power: 1.9, sun: 2.5, from: [.55, .8, .75], color: '#ffc58a', points: [[0, 5.5, -4.5, '#ffb85c', 20], [-7, 6, -4, '#ffb85c', 25]] });
    return { group: g, sky: ['#7a3d6b', '#ff9b54'], fog: ['#e8875a', 40, 120] };
  },
  classroom() {
    const g = new THREE.Group(), w = tex(T.plaster('#f0dfb8'), 3, 1.4); room(g, 24, 11, 22, w, tex(T.planks('#b9793f'), 4, 4), mat('#f3e8cf')); box(g, 24.1, 2.6, .5, '#7e4f2b', 0, 1.3, -10.75);
    box(g, 11, 5.2, .3, sign('9 x 7 = ?', 1000, 470, '#23543f', '#f2f5ea', '400 150px "Comic Sans MS","Segoe Print",cursive'), 0, 6.2, -10.7); box(g, 11.5, .3, .5, '#8a5a30', 0, 3.5, -10.6); box(g, 11.5, .3, .5, '#8a5a30', 0, 8.9, -10.6);
    for (const x of [-8.8, 8.8]) { box(g, 3.4, 4, .3, glow('#bfe4ff'), x, 6.4, -10.7); box(g, .2, 4, .4, '#fff', x, 6.4, -10.65); box(g, 3.4, .2, .4, '#fff', x, 6.4, -10.65); }
    for (const x of [-6, 0, 6]) for (const z of [-4, 2.4]) { box(g, 4, .3, 2.2, tex(T.planks('#d49a5a'), 1, .5), x, 2.75, z); for (const a of [-1.7, 1.7]) for (const b of [-.8, .8]) box(g, .2, 2.7, .2, '#3d3f45', x + a, 1.35, z + b); box(g, 1.9, .25, 1.6, '#4a72b0', x, 1.02, z - 2); box(g, 1.9, 1.7, .25, '#4a72b0', x, 2.4, z - 2.9); box(g, 1.2, .05, 1.5, '#fdfdf8', x + .5, 2.94, z); }
    lights(g, { sky: '#fff6e0', ground: '#c79a6a', power: 2.1, sun: 2, from: [.5, 1, .9], color: '#fff0d0' }); return { group: g, sky: ['#bfe4ff', '#eaf6ff'], fog: ['#eaf6ff', 60, 160] };
  },
  yard() {
    const g = new THREE.Group(); box(g, 80, .4, 60, tex(paint(256, 256, (c, w, h) => { c.fillStyle = '#5da647'; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 1800; i++) { c.fillStyle = r() < .5 ? '#4b9139' : '#76bf5a'; c.fillRect(r() * w, r() * h, 2, 6); } }), 14, 10), 0, -.2, 0);
    for (let i = -14; i < 15; i++) box(g, 1.1, 4.4, .3, i % 2 ? '#fbf6ea' : '#efe6d2', i * 1.35, 2.2, -8); box(g, 40, .5, .3, '#e2d8c2', 0, 3.2, -8.2); house(g, 4, -20, 16, 11, '#f1dcb4', '#b0483a'); box(g, 4, 3, 4.2, '#c0392b', -7, 1.5, -4.5, .3); const r = cyl(g, .1, 3.6, 2, '#7a2a20', -7, 4, -4.5, 4); r.rotation.y = Math.PI / 4 + .3;
    lights(g, { sky: '#dff1ff', ground: '#8fbf6f', power: 2, sun: 2.6, from: [.6, 1, .7], color: '#fff3d6' }); return { group: g, sky: ['#4fa8e8', '#cdeaff'], fog: ['#cdeaff', 50, 140] };
  },
  bedroom() {
    const g = new THREE.Group(); room(g, 22, 11, 20, tex(T.plaster('#6d86a8'), 3, 1.4), tex(T.planks('#8a5a35'), 4, 4), tex(T.planks('#5a3a24'), 3, 3));
    box(g, 5.6, 1.6, 9.5, '#6b3f22', -6.5, .8, -4.5); box(g, 5.2, .8, 9, '#f2efe6', -6.5, 1.9, -4.5); box(g, 5.6, 4.6, .5, '#6b3f22', -6.5, 2.3, -9.4); box(g, 3.6, .7, 1.8, '#ffffff', -6.5, 2.5, -8);
    box(g, 5.7, .5, 5.2, tex(paint(256, 256, (c, w) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#2f6fc0' : '#8fc0f2'; c.fillRect(i * 64, j * 64, 64, 64); } }), 1, 1), -6.5, 2.35, -2.3).name = 'blanket';
    box(g, 4.4, 4.8, .3, glow('#24407e'), 4.5, 6.4, -9.75); const m = new THREE.Mesh(new THREE.CircleGeometry(.8, 32), glow('#fff7d6')); m.position.set(5.2, 7.2, -9.55); g.add(m); for (const [w, h] of [[4.8, .3], [.25, 4.8]]) box(g, w, h, .4, '#e8e2d2', 4.5, 6.4, -9.6); box(g, 4.8, .35, .9, '#e8e2d2', 4.5, 3.9, -9.4);
    box(g, 5, .06, 7, '#b5483f', 1.5, .04, 0); box(g, 3, 3, 1.4, '#7a4a2a', 9.6, 1.5, -5); lantern(g, 9.6, 3.9, -5);
    lights(g, { sky: '#c9d6ff', ground: '#6a5560', power: 1.5, sun: 1.8, from: [.35, .9, .7], color: '#b9d0ff', points: [[9, 4.5, -4, '#ffb45a', 40], [4.5, 6, -7, '#8fb4ff', 30]] }); return { group: g, sky: ['#0d1a3d', '#24407e'], fog: ['#24407e', 60, 160] };
  },
  woods() {
    const g = new THREE.Group(), r = rng(12); box(g, 120, .4, 120, tex(T.plaster('#33503f'), 16, 16), 0, -.2, -20); box(g, 6, .1, 90, tex(T.cobble('#8a5a40'), 1.4, 20), 0, .05, -15);
    for (let i = 0; i < 90; i++) { const side = i % 2 ? 1 : -1, x = side * (5.5 + r() * 24), z = 14 - r() * 62, h = 9 + r() * 9; if (Math.abs(x) < 9 && z < -20) continue; cyl(g, .45, .6, h * .4, '#3a2618', x, h * .2, z, 8); for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(h * (.27 - k * .06), h * .42, 9), mat(['#1d4a3c', '#23573f', '#1a4038'][i % 3])); c.position.set(x, h * (.45 + k * .22), z); c.castShadow = true; g.add(c); } }
    const st = tex(T.stone('#75708a'), 4, 6), tw = new THREE.Group(); tw.position.set(0, 0, -34); tw.rotation.z = .07; g.add(tw); cyl(tw, 4.6, 5.8, 26, st, 0, 13, 0, 28); cyl(tw, 5.6, 4.8, 2.4, st, 0, 26, 0); const roof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 9, 28), mat('#4b2a5e')); roof.position.y = 31.6; tw.add(roof);
    for (const [x, y] of [[0, 20], [-2, 13.5]]) box(tw, 1.7, 2.6, .5, glow('#ffc85c'), x, y, 5); box(tw, 4.4, 6.4, .6, '#241510', 0, 3.2, 5.55); box(tw, 3.4, 5.8, .5, glow('#ffb347'), 0, 2.9, 5.75); const d = box(tw, 3.4, 5.8, .3, tex(T.planks('#8a2f2a'), 1, 1), -3.2, 2.9, 6.8, 1.1); d.name = 'door';
    const moon = new THREE.Mesh(new THREE.CircleGeometry(4.6, 40), new THREE.MeshBasicMaterial({ color: '#fff8de', fog: false })); moon.position.set(-15, 38, -70); g.add(moon);
    for (const z of [2, -10, -22]) { const s = z % 4 ? 1 : -1; box(g, .25, 4.4, .25, '#2a1c12', 4 * s, 2.2, z); lantern(g, 4 * s, 4.7, z); }
    lights(g, { sky: '#7f97e8', ground: '#2a3550', power: 1.5, sun: 2, from: [-.5, 1, .35], color: '#aebfff', points: [[4, 5, -10, '#ffb45a', 60], [-4, 5, 2, '#ffb45a', 60], [0, 5, -22, '#ffa040', 32, 30]] }); return { group: g, sky: ['#0b1236', '#3a3f86'], fog: ['#2b3170', 30, 110] };
  },
  tower() {
    const g = new THREE.Group(), R = 15, wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 24, 40, 1, true), Object.assign(tex(T.stone('#8d7fa6'), 9, 3), { side: THREE.BackSide })); wall.position.y = 12; wall.receiveShadow = true; g.add(wall); cyl(g, R, R, .4, tex(T.planks('#9a5f33'), 5, 5), 0, -.2, 0, 40);
    const wood = tex(T.planks('#6b3d20'), 2, .3); for (const y of [6.4, 12.4, 18.4]) for (let i = 0; i < 15; i++) { const a = Math.PI * (1.02 + i / 14 * .96); box(g, 3.2, .4, 3, wood, Math.cos(a) * 13, y, Math.sin(a) * 13, -a + Math.PI / 2); if (i % 2) box(g, .35, 6, 2.8, wood, Math.cos(a - .1) * 13.1, y + 3, Math.sin(a - .1) * 13.1, -a + Math.PI / 2); }
    cyl(g, .05, .05, 12, '#222', 0, 18, -1); lantern(g, 0, 12, -1);
    const party = new THREE.Group(); party.name = 'party'; g.add(party); box(party, 10.6, .4, 3.6, tex(T.planks('#a8683a'), 2, .5), 0, 2.75, -4.6); for (const x of [-5, 5]) box(party, .5, 2.7, 3, '#5a3218', x, 1.35, -4.6); box(party, 10, .25, 1.6, '#5a3218', 0, 1.02, -7);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.7), new THREE.MeshStandardMaterial({ map: card(20 + i, !i), side: THREE.DoubleSide })); c.position.set(-3.6 + i * 2.4, 2.5, -2.72); c.rotation.x = -.06; c.castShadow = true; party.add(c); if (!i) { const m = new THREE.Mesh(new THREE.CircleGeometry(.115, 28), new THREE.MeshBasicMaterial({ color: '#2b6be0', transparent: true, opacity: .6 })); m.name = '_win'; m.position.set((178 - 128) / 256 * 1.5, (150 - 177) / 300 * 1.7, .02); c.add(m); } }
    const b = box(party, 8.4, 1.9, .1, sign('BINGO NIGHT', 1200, 250, '#fff3cf', '#d6263c', '900 150px Arial'), 0, 10.6, -7.6); b.rotation.z = -.04; for (let i = 0; i < 20; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.32, 16, 12), mat(['#e5484d', '#ffd166', '#3aa6a0', '#8f5bd6'][i % 4])); s.position.set(-9.5 + i, 8.9 + Math.cos(i * .33) * .5, -7.4); party.add(s); }
    const cage = new THREE.Group(); cage.name = 'cage'; cage.position.set(4.6, 4, -4.6); party.add(cage); cage.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#e8c25a', wireframe: true }))); for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 10), mat(['#fff', '#ffd166', '#e5484d'][i % 3])); s.position.set(Math.sin(i * 2.4) * .55, -.4 + (i % 3) * .25, Math.cos(i * 2.4) * .55); cage.add(s); }
    lights(g, { sky: '#d9c0ff', ground: '#6b4530', power: 1.45, sun: 1.5, from: [.25, 1, .8], color: '#ffe2b8', points: [[0, 15, 2, '#ffb45a', 70, 40], [0, 6, 6, '#ff9d4a', 14]] }); return { group: g, sky: ['#120c22', '#2a1c3d'], fog: ['#2a1c3d', 40, 90], tick: t => { cage.rotation.x = t * 2.4; } };
  },
  laundry() {
    const g = new THREE.Group(); room(g, 24, 13, 16, tex(T.tiles('#bfe3e6'), 6, 3), tex(T.tiles('#f1ece0'), 5, 4)); box(g, 8.4, 9, 6, mat('#f7f8fa', { roughness: .35 }), 0, 4.5, -4); box(g, 8.4, 1.5, .2, '#dfe5ea', 0, 8.1, -.95); for (const x of [2.2, 3.4]) { const k = cyl(g, .4, .4, .3, '#8a96a3', x, 8.1, -.8); k.rotation.x = Math.PI / 2; } box(g, 2.6, .7, .1, sign('SPIN', 300, 90, '#10202b', '#5cff9a', '700 64px monospace'), -2.3, 8.1, -.82);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.95, .34, 18, 60), mat('#9fb0bd', { roughness: .25, metalness: .4 })); ring.position.set(0, 4.1, -.9); g.add(ring); const hole = new THREE.Mesh(new THREE.CircleGeometry(2.9, 48), mat('#31424f')); hole.position.set(0, 4.1, -.93); g.add(hole);
    const drum = new THREE.Group(); drum.name = 'drum'; drum.position.set(0, 4.1, -.85); g.add(drum); const wtr = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.8, 48, 1, 0, 4.2), new THREE.MeshBasicMaterial({ color: '#7fd0f2', transparent: true, opacity: .75 })); drum.add(wtr); const r = rng(3); for (let i = 0; i < 34; i++) { const a = r() * 6.3, d = 1.2 + r() * 1.5, s = new THREE.Mesh(new THREE.SphereGeometry(.12 + r() * .24, 12, 10), mat('#ffffff', { roughness: .3 })); s.position.set(Math.cos(a) * d, Math.sin(a) * d, .05); s.scale.z = .4; drum.add(s); }
    box(g, 3.6, 2.4, 3, '#e0b36a', 7.6, 1.2, -4); for (let i = 0; i < 5; i++) box(g, 1.6, .5, 1.6, ['#e5484d', '#4f86c9', '#fff', '#ffd166', '#8f5bd6'][i], 7 + (i % 3) * .6, 2.6 + i * .28, -4 + (i % 2) * .5, i);
    lights(g, { sky: '#ffffff', ground: '#a8c4c8', power: 2.2, sun: 1.8, from: [.4, .9, 1], color: '#fff6e6' }); return { group: g, sky: ['#bfe3e6', '#e8f6f7'], fog: ['#e8f6f7', 60, 160], tick: t => { drum.rotation.z = -t * 9; } };
  },
  tabletop() {
    const g = new THREE.Group(); box(g, 30, .4, 20, tex(T.planks('#a5642f'), 5, 3.4), 0, -.2, 0); const back = tex(T.planks('#4a2a18'), 4, 3); box(g, 34, 20, .4, back, 0, 8, -9);
    for (const [x, z, h] of [[-1.5, -2.2, 1.3], [1.75, -2.8, 2]]) { cyl(g, .42, .46, h, '#f3e2bd', x, h / 2, z, 20); const f = new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 12), glow('#ffd77a')); f.scale.y = 2; f.position.set(x, h + .32, z); g.add(f); } const th = cyl(g, .55, .55, .9, '#d6263c', 1.6, .5, -.7, 24); th.rotation.z = Math.PI / 2; th.rotation.y = .5; const p = new THREE.Mesh(new THREE.SphereGeometry(.65, 20, 14), mat('#e23b3b')); p.scale.y = .75; p.position.set(-1.5, .45, -.6); g.add(p);
    lights(g, { sky: '#ffd9a0', ground: '#5a3018', power: 1.5, sun: 2, from: [-.5, 1, .8], color: '#ffd08a', points: [[-1.5, 2.4, -1.4, '#ff9d3a', 9, 14], [1.75, 3, -2, '#ff9d3a', 14, 14]] }); return { group: g, sky: ['#1d0f08', '#3a1f10'], fog: ['#3a1f10', 40, 90] };
  },
};
