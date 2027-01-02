// The courtroom for "Who Stole the Door?": set, five looks, costumes and props. Units are studs.
//
// LAYOUT (x, y, z). Room inside: x -15..15, y 0..16, z -14..14. Judge's end is -z and he faces +z. Door wall is +z.
// A camera looking at the Judge has +x on its right; a camera looking back at Max has +x on its LEFT.
//   Judge stands          (0, 2.6, -10.5) turn 0, on a platform whose top is y 2.6. Head centre about y 9.
//   Bench                 top y 6.4, x -4.6..4.6, z -9.5..-7.2. Front face z -7.5. Gavel block (-1.5, 6.62, -8.3) under his right hand.
//   Lower wings           top y 4.4, x 4.6..7.4 and -4.6..-7.4. Judge lands at (0, 0, -5.5) after the vault.
//   Max stands            (0, 0, 6.6) turn 180. chair: seat top y 1.75 at (0, _, 8.1).
//   Desk (a door)         top y 2.35, x -2.85..4.55, z 2.0..5.7. Hinge edge z 2.0 (Judge side), opening edge z 5.7 (Max side).
//   Knob                  (1.35, 2.35, 5.2), about .6 tall, beside Max's right hand.
//   Guard (-5, 0, 5)   Granny (-8.4, 0, 5.2) behind a rail, top y 3.5, front z 3.6; her box top is y 1.5   Builder (-11.6, 0, 5)   all turn 180
//   Speaking spot         (0, 0, -1.5): in front of the desk, doorway visible behind.
//   Doorway               opening x 1.35..5.05 (middle 3.2), y 0..7.4. Brick face z 14.0. Red frame front z 13.55. Builder works at (4.6, 0, 12.2).
//   Window space          middle (-4.6, 5.2), 3.7 wide, 4.44 tall, bricks always there, brick face z 13.78.
//   EXIT sign             pivot (3.2, 11.4, 13), sign middle y 9.55. Swing with rotation.z (sideways) or rotation.x.
//   Splat plane           z 13.85 for the wall, 14.0 inside the doorway.
// CAMERAS that work upright (at, look, fov)
//   Judge      [0, 6.4, 1], [0, 8.2, -10.5], 50          Max and doorway   [.7, 5.4, -2.2], [.9, 4.1, 7], 50
//   Witness    [-7.5, 4.6, -4.5], [-7.5, 3.3, 6], 50     Full doorway      [3.2, 4.2, 5], [3.2, 5.6, 14], 60
//   Knob       [1.3, 4.6, 2.6], [1.3, 2.6, 5.2], 30      Low under desk    [8.6, 1.5, 6.9], [1, 1.9, 4], 42
//   Hung window [-3, 5, 5.5], [-4.4, 5.3, 14], 42        From the bench keep z above -6.8, or the nameplate fills the lens
//
// NAMED PARTS. Names starting with _ are hidden unless the shot lists them in "show".
//   _bricks2, _bricks5, _bricksFull   whole stages, not layers: show one at a time.
//   _brickLoose   fills the one gap in _bricksFull, so show both together. Middle (3.2, 4.07, 14.25). Slide it along -z, up to about .9.
//   deskDoor      pivot on the hinge edge. rotation.x = -angle lifts Max's side: -.12 is a crack, -.2 lets the pizza out. Pencils and papers ride on it.
//   knob          pivot for turning: rotation.y. The keyhole on top makes the turn show.
//   _pizzaCorner  box corner sticking up out of the crack at Max's side, x 3.2. Needs deskDoor at -.2. Grow it with scale .01..1 as the door lifts.
//   _hungWindow   Granny's window on the window-space bricks. Its sash is set.parts.sash (position.y 0 shut, 1.55 open).
//   exitSign, pencils (child of deskDoor, hop with position.y), chair, grannyBox
//
// PROPS. Grip point is the origin. In a fist (rig "holds", palm inwards, k = 1 for handL and -1 for handR) the grip is at [-.2k, -.5, 0].
//   gavel, trowel   at [-.2k, -.5, 0]  turn [90, 0, 0]: the handle runs to the thumb side, so an arm held out forward has the tool upright.
//   phone           at [-.2k, -.55, .1] turn [90, 0, 0]: screen faces away along the fingers (shown to others). turn [90, 180, 0]: screen faces the holder.
//   caseFile        at [-.2k, -.6, .1] turn [90, 0, 0]: photo faces away along the fingers. parts.cover.rotation.y 0 shut, -2.7 open.
//   papers          at [-.2k, -.6, .1] turn [90, 0, 0]. parts.sheets: loose sheets to throw.
//   pizzaBox        grip is the middle of the near edge. at [0, -.7, 0] turn [90, 0, 0] with the arm forward. parts.lid opens with rotation.x.
//   window          grip is the middle of the bottom rail. Over Granny's head: put it on her root at [0, 4.42, .7], scale 1.3 (same size as _hungWindow), with
//                   shoulders [-168, 0, 8 / -8] and straight elbows. parts.sash slides up by position.y 0..1.55.
//   brick           1.8 x .7 x .5, origin in the middle. at [-.45k, -.5, 0] turn [0, 90, 0].
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './util.js';
import { mat, paint } from './rig.js';

const D = Math.PI / 180, RED = '#cf1f2d', RED2 = '#a91523', GREEN = '#12925a';
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const cache = {}, once = (k, f) => cache[k] ??= f();

// ---------- materials ----------
const env = () => once('env', () => { const t = paint(1024, 512, (c, w, h) => { // a painted room for shiny things to reflect
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff3d8'); g.addColorStop(.42, '#d9a66c'); g.addColorStop(.52, '#8a5530'); g.addColorStop(1, '#5d3a24'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#ffffff'; for (let i = 0; i < 6; i++) c.fillRect(60 + i * 170, 110, 62, 120); c.fillStyle = '#fffbe6'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(130 + i * 200, 60, 30, 0, 7); c.fill(); } });
  t.mapping = THREE.EquirectangularReflectionMapping; return t; });
const flat = (c, r = .7) => once('f' + c + r, () => mat(c, { roughness: r }));
const metal = (c = '#f2b62c', r = .24) => once('m' + c + r, () => mat(c, { roughness: r, metalness: .85, envMap: env(), envMapIntensity: 1.5 }));
const gloss = (c, r = .35, k = .35) => once('g' + c + r, () => mat(c, { roughness: r, envMap: env(), envMapIntensity: k }));
const glow = c => once('w' + c, () => new THREE.MeshBasicMaterial({ color: c }));
// Textured materials are laid on by world size: uv = [studs across, studs up, turn 90].
const tiled = (key, size, make, o = {}) => once('t' + key, () => { const t = make(); t.wrapS = t.wrapT = THREE.RepeatWrapping; const m = mat('#fff', { map: t, roughness: .6, ...o }); m.userData.uv = size; return m; });
const wood = (col, turn = false, seed = 3) => tiled('wood' + col + turn, [3.2, 6.4, turn], () => paint(512, 1024, (c, w, h) => {
  const r = rng(seed); c.fillStyle = col; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) { const x = r() * w, a = 3 + r() * 9, p = r() * 6.28; c.globalAlpha = .05 + r() * .13; c.strokeStyle = r() < .6 ? shade(col, .55) : shade(col, 1.45); c.lineWidth = .8 + r() * 4; for (const o of [-w, 0, w]) { c.beginPath(); for (let y = 0; y <= h; y += 32) c.lineTo(x + o + Math.sin(y / h * 6.283 + p) * a, y); c.stroke(); } } c.globalAlpha = 1;
}), { roughness: .48, envMap: env(), envMapIntensity: .22 });
const plaster = col => tiled('plaster' + col, [5, 5], () => paint(512, 512, (c, w, h) => { const r = rng(5); c.fillStyle = col; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { c.fillStyle = r() < .5 ? 'rgba(120,80,30,.035)' : 'rgba(255,255,255,.06)'; const s = 2 + r() * 8; c.fillRect(r() * w, r() * h, s, s * .7); } }), { roughness: .9 });
const floorM = () => tiled('floor', [6, 6], () => paint(1024, 1024, (c, w) => {
  const r = rng(9), s = w / 2; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { c.save(); c.beginPath(); c.rect(i * s, j * s, s, s); c.clip(); const A = (i + j) % 2; c.fillStyle = A ? '#c99a6b' : '#efe0c4'; c.fillRect(i * s, j * s, s, s);
    for (let n = 0; n < 22; n++) { c.globalAlpha = .1 + r() * .12; c.strokeStyle = A ? (r() < .5 ? '#8c5a30' : '#eab97f') : (r() < .5 ? '#cfa871' : '#fff'); c.lineWidth = 1 + r() * 5; let x = i * s + r() * s, y = j * s; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - .45) * 130; y += s / 6; c.lineTo(x, y); } c.stroke(); } c.globalAlpha = 1; c.restore(); }
  c.strokeStyle = '#8a5c36'; c.lineWidth = 6; for (let i = 0; i <= 2; i++) { c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, w); c.moveTo(0, i * s); c.lineTo(w, i * s); c.stroke(); } }), { roughness: .2, envMap: env(), envMapIntensity: .55 });
const BRICKS = ['#c9653f', '#b9552f', '#d4754c', '#c05c3a'], brickM = i => tiled('brick' + i, [2.2, 2.2], () => paint(256, 256, (c, w) => { const r = rng(20 + i); c.fillStyle = BRICKS[i]; c.fillRect(0, 0, w, w); for (let n = 0; n < 420; n++) { c.fillStyle = r() < .6 ? 'rgba(70,20,8,.16)' : 'rgba(255,215,180,.15)'; c.beginPath(); c.arc(r() * w, r() * w, .8 + r() * 3.4, 0, 7); c.fill(); } }), { roughness: .92 });
const picture = (key, w, h, draw, o = {}) => once('p' + key, () => mat('#fff', { map: paint(w, h, draw), roughness: .7, ...o }));

// ---------- geometry ----------
const rb = (w, h, d, r = .06, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const cy = (a, b, h, n = 28) => new THREE.CylinderGeometry(a, b, h, n);
const ball = (r, n = 22) => new THREE.SphereGeometry(r, n, Math.round(n * .7));
const ring = (R, r, n = 32) => new THREE.TorusGeometry(R, r, 12, n);
// Collects pieces and merges them into one mesh per material, so a detailed set stays quick to draw.
class Kit {
  constructor(g) { this.g = g; this.m = new Map(); this.frame = new THREE.Matrix4(); }
  at(x = 0, y = 0, z = 0, ry = 0) { this.frame.makeRotationY(ry * D).setPosition(x, y, z); return this; }
  add(geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    if (typeof m === 'string') m = flat(m); let q = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k);
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * D, ry * D, rz * D, 'YXZ')), new THREE.Vector3(sx, sy, sz)));
    if (m.userData.uv) { const [U, V, T] = m.userData.uv, p = q.attributes.position, n = q.attributes.normal, u = q.attributes.uv; // one direction per triangle, so nothing smears
      for (let i = 0; i < p.count; i += 3) { const a = [0, 0, 0]; for (let k = 0; k < 3; k++) { a[0] += n.getX(i + k); a[1] += n.getY(i + k); a[2] += n.getZ(i + k); } const [X, Y, Z] = a.map(Math.abs); for (let k = i; k < i + 3; k++) { let s, t; if (Y >= X && Y >= Z) { s = p.getX(k); t = p.getZ(k); } else if (X >= Z) { s = p.getZ(k); t = p.getY(k); } else { s = p.getX(k); t = p.getY(k); } T ? u.setXY(k, t / U, s / V) : u.setXY(k, s / U, t / V); } } }
    q.applyMatrix4(this.frame); if (!this.m.has(m)) this.m.set(m, []); this.m.get(m).push(q); return this;
  }
  done(cast = true) { for (const [m, L] of this.m) { const q = new THREE.Mesh(mergeGeometries(L), m); q.castShadow = cast && !m.isMeshBasicMaterial && !m.transparent; q.receiveShadow = !m.isMeshBasicMaterial; this.g.add(q); } this.m.clear(); return this.g; }
}
const group = (name, parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); if (name) g.name = name; g.position.set(x, y, z); parent?.add(g); return g; };
const squircle = (t, n) => { const a = t * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), k = (Math.abs(s) ** n + Math.abs(c) ** n) ** (-1 / n); return [s * k, c * k]; }; // evenly spaced, so corners stay full
function seamless(g, rows, S) { g.computeVertexNormals(); const n = g.attributes.normal, v = new THREE.Vector3(); for (let r = 0; r < rows; r++) { const a = r * S, b = a + S - 1; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g; } // no crease where a ring closes
// Stack of rounded-square rings [y, width, depth, x, z, n]. n: 2 round, 8 boxy.
function loft(rings, lid = true, seg = 40) {
  const pos = [], uv = [], idx = [], y0 = rings[0][0], y1 = rings.at(-1)[0], S = seg + 1;
  rings.forEach(([y, w, d, x = 0, z = 0, n = 5]) => { for (let i = 0; i <= seg; i++) { const [X, Z] = squircle(i / seg, n); pos.push(x + X * w / 2, y, z + Z * d / 2); uv.push(i / seg, (y - y0) / (y1 - y0 || 1)); } });
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * S + i, b = a + S; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  if (lid) for (const [r, flip] of [[0, 1], [rings.length - 1, 0]]) { const [y, , , x = 0, z = 0] = rings[r], c = pos.length / 3; pos.push(x, y, z); uv.push(.5, .5); for (let i = 0; i < seg; i++) { const a = r * S + i; flip ? idx.push(c, a + 1, a) : idx.push(c, a, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return seamless(g, rings.length, S);
}

// ---------- the door, its frame and its photo ----------
const DOOR = [7.4, 3.7]; // length, width
function doorPanels(k, top, down) { // six raised panels on a door lying flat, length along x
  for (const s of [top, -down]) for (const [x, l] of [[-2.72, 1.1], [-.72, 2.1], [2.05, 2.4]]) for (const z of [-.86, .86]) { const y = s > 0 ? s : s; k.add(rb(l + .24, .05, 1.34, .024), gloss(RED2, .5, .16), x, y + .005 * Math.sign(s), z); k.add(rb(l - .06, .09, 1.04, .04, 3), gloss(RED, .5, .16), x, y + .02 * Math.sign(s), z); }
}
function exitFace(c, w, h) { c.fillStyle = '#0f8f55'; c.fillRect(0, 0, w, h); c.strokeStyle = '#eafff2'; c.lineWidth = h * .05; c.beginPath(); c.roundRect(h * .09, h * .09, w - h * .18, h - h * .18, h * .1); c.stroke(); c.fillStyle = '#ffffff'; c.font = `900 ${h * .62}px "Arial Black",Arial,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EXIT', w / 2, h * .54, w * .8); }
function photo(c, w, h) { // the missing door, at home under its sign
  c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); c.save(); c.beginPath(); c.rect(w * .06, h * .05, w * .88, h * .8); c.clip(); c.fillStyle = '#f0dcb0'; c.fillRect(0, 0, w, h); c.fillStyle = '#a0602f'; c.fillRect(0, h * .52, w, h); c.fillStyle = '#7d4722'; c.fillRect(0, h * .51, w, h * .014); for (let i = 0; i < 9; i++) c.fillRect(i * w * .125, h * .53, 4, h * .3);
  const x = w * .29, W = w * .42, y = h * .285, H = h * .565; c.fillStyle = '#8e0f1b'; c.fillRect(x - w * .055, y - h * .04, W + w * .11, H + h); c.fillStyle = RED; c.fillRect(x - w * .04, y - h * .03, W + w * .08, H + h); c.fillStyle = '#5b0a12'; c.fillRect(x - 4, y - 4, W + 8, H + h); c.fillStyle = '#dd2735'; c.fillRect(x, y, W, H + h);
  for (const [a, b] of [[.05, .13], [.24, .28], [.6, .33]]) for (const i of [0, 1]) { const X = x + W * (.09 + i * .44), Y = y + H * a; c.fillStyle = '#9d1220'; c.fillRect(X, Y, W * .38, H * b); c.fillStyle = '#ec4350'; c.fillRect(X + W * .035, Y + W * .035, W * .31, H * b - W * .07); }
  c.fillStyle = '#7d5200'; c.beginPath(); c.arc(x + W * .08, y + H * .565, W * .085, 0, 7); c.fill(); c.fillStyle = '#ffd040'; c.beginPath(); c.arc(x + W * .075, y + H * .56, W * .07, 0, 7); c.fill(); c.fillStyle = '#fff6c9'; c.beginPath(); c.arc(x + W * .055, y + H * .548, W * .022, 0, 7); c.fill();
  c.strokeStyle = '#4a4038'; c.lineWidth = w * .009; c.beginPath(); c.moveTo(w * .37, h * .14); c.lineTo(w * .5, h * .055); c.lineTo(w * .63, h * .14); c.stroke(); c.translate(w * .32, h * .13); exitFace(c, w * .36, h * .095); c.restore();
  c.fillStyle = '#33302c'; c.font = `700 ${h * .062}px "Comic Sans MS","Segoe Print",Arial`; c.textAlign = 'center'; c.fillText('THE DOOR', w / 2, h * .935);
}

function brickwork(g, w, rows, { z = .25, d = .5, gap = null, y0 = 0, seed = 4 } = {}) { // rows .74 tall; bricks 1.85 long, half bricks on alternate ends
  const k = new Kit(g), r = rng(seed), H = .74, L = w / 2; k.add(new THREE.BoxGeometry(w, rows * H - .05, d * .8), flat('#e6d3b4', .95), 0, y0 + rows * H / 2 - .025, z + d * .08);
  for (let i = 0; i < rows; i++) for (const [x, l] of i % 2 ? [[-w / 2 + L / 4, L / 2], [0, L], [w / 2 - L / 4, L / 2]] : [[-L / 2, L], [L / 2, L]]) { const m = brickM(Math.floor(r() * 4)), jz = (r() - .5) * .07, t = (r() - .5) * 1.1; if (gap && gap[0] === i && x === gap[1]) { k.add(new THREE.BoxGeometry(l - .06, H - .06, .02), '#4a2a1c', x, y0 + (i + .5) * H, z - d * .325); continue; } k.add(rb(l - .09, H - .09, d, .055), m, x, y0 + (i + .5) * H, z + jz, 0, 0, t); }
  return k.done();
}

// ---------- props ----------
const withParts = (g, parts = {}) => { g.parts = parts; return g; };
export const PROPS = {
  gavel() { // handle up y, held near its end; head runs along x
    const g = new THREE.Group(), k = new Kit(g), w = gloss('#8a4a22', .3, .5), w2 = gloss('#5f2f14', .3, .5), b = metal();
    k.add(loft([[-.42, .2, .2, 0, 0, 2], [-.34, .3, .3, 0, 0, 2], [-.1, .24, .24, 0, 0, 2], [.5, .17, .17, 0, 0, 2], [1.35, .2, .2, 0, 0, 2]], true, 24), w);
    for (const s of [-1, 1]) { k.add(cy(.43, .43, .3, 36), w, s * .52, 1.6, 0, 0, 0, 90); k.add(cy(.39, .43, .07, 36), w2, s * .7, 1.6, 0, 0, 0, s * -90); k.add(cy(.45, .45, .09, 36), b, s * .33, 1.6, 0, 0, 0, 90); } k.add(cy(.36, .36, .6, 36), w, 0, 1.6, 0, 0, 0, 90); k.add(cy(.17, .17, .1, 24), b, 0, 1.24, 0);
    return withParts(k.done());
  },
  phone() {
    const g = new THREE.Group(), k = new Kit(g); k.add(rb(.84, 1.56, .13, .06, 3), gloss('#20242e', .25, .7), 0, .42, 0); k.add(rb(.26, .26, .05, .02), gloss('#3a4150', .2, .8), .2, .95, -.075); k.add(cy(.07, .07, .05, 20), '#0b0d12', .2, .95, -.1, 90);
    k.add(new THREE.PlaneGeometry(.74, 1.44), once('screen', () => new THREE.MeshBasicMaterial({ map: paint(384, 748, (c, w, h) => {
      const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fff3c4'); q.addColorStop(1, '#ffb13b'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#e0312b'; c.fillRect(0, 0, w, 130); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '900 84px "Arial Black",Arial'; c.fillText('PIZZA', w / 2, 98, w * .84);
      c.save(); c.translate(w / 2, 385); c.fillStyle = '#c9762c'; c.beginPath(); c.arc(0, 0, 158, 0, 7); c.fill(); c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(0, 0, 132, 0, 7); c.fill(); c.fillStyle = '#d83a2a'; for (const [x, y] of [[-60, -55], [45, -70], [75, 20], [-20, 15], [-75, 45], [20, 82]]) { c.beginPath(); c.arc(x, y, 25, 0, 7); c.fill(); } c.strokeStyle = '#b5601f'; c.lineWidth = 5; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(-132, 0); c.lineTo(132, 0); c.stroke(); } c.restore();
      c.fillStyle = '#2b1a10'; c.font = '900 50px Arial'; c.fillText('ON ITS WAY!', w / 2, 628, w * .86); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(40, 664, w - 80, 34, 17); c.fill(); c.fillStyle = '#21a75d'; c.beginPath(); c.roundRect(40, 664, (w - 80) * .8, 34, 17); c.fill(); }) })), 0, .42, .068);
    return withParts(k.done());
  },
  window() { // 3.3 wide, 4 tall. Top pane is fixed, the bottom sash slides up behind it
    const g = new THREE.Group(), k = new Kit(g), F = gloss('#3fa7b5', .45, .2), T = gloss('#fbf7ec', .45, .2), W = 3.3, H = 4;
    for (const s of [-1, 1]) k.add(rb(.3, H, .5, .05), F, s * (W / 2 - .15), H / 2, 0); k.add(rb(W + .24, .3, .62, .05), F, 0, .15, .02); k.add(rb(W + .16, .34, .58, .05), F, 0, H - .12, 0); k.add(rb(W - .5, .16, .16, .03), T, 0, H / 2 + .03, .13);
    for (const s of [-1, 1]) k.add(rb(.14, 1.75, .16, .03), T, s * 1.28, 2.95, .13); k.add(rb(W - .5, .14, .16, .03), T, 0, 3.76, .13); k.add(rb(.1, 1.7, .1, .02), T, 0, 2.95, .13); k.done();
    const glassM = once('glass', () => new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .08, envMap: env(), envMapIntensity: .25, map: paint(256, 256, (c, w) => { c.clearRect(0, 0, w, w); c.fillStyle = 'rgba(190,232,245,.24)'; c.fillRect(0, 0, w, w); c.fillStyle = 'rgba(255,255,255,.5)'; for (const [x, l] of [[60, 34], [112, 12]]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + l, 0); c.lineTo(x + l - 110, w); c.lineTo(x - 110, w); c.fill(); } }) }));
    const pane = (p, y, z) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 1.66), glassM); q.position.set(0, y, z); p.add(q); }; pane(g, 2.95, .13);
    const sash = new THREE.Group(); g.add(sash); const s = new Kit(sash); for (const x of [-1, 1]) s.add(rb(.16, 1.76, .16, .03), T, x * 1.26, 1.2, -.07); s.add(rb(2.68, .2, .18, .04), T, 0, .42, -.07); s.add(rb(2.68, .15, .18, .04), T, 0, 2.03, -.07); s.add(rb(.1, 1.6, .1, .02), T, 0, 1.2, -.07); s.add(rb(.5, .1, .12, .04), metal(), 0, .46, .06); s.done(); pane(sash, 1.2, -.07);
    return withParts(g, { sash });
  },
  trowel() {
    const g = new THREE.Group(), k = new Kit(g), S = metal('#cfd8e2', .28); k.add(loft([[-.42, .16, .16, 0, 0, 2], [-.34, .27, .27, 0, 0, 2], [0, .22, .22, 0, 0, 2], [.34, .26, .26, 0, 0, 2], [.42, .16, .16, 0, 0, 2]], true, 20), gloss('#e2662a', .35)); k.add(cy(.05, .05, .5, 12), S, 0, .6, -.03, -12); k.add(cy(.06, .05, .3, 12), S, 0, .86, -.03, 20);
    const s = new THREE.Shape(); s.moveTo(-.14, 0); s.lineTo(-.46, .34); s.quadraticCurveTo(-.5, .42, -.44, .55); s.lineTo(-.04, 1.4); s.quadraticCurveTo(0, 1.46, .04, 1.4); s.lineTo(.44, .55); s.quadraticCurveTo(.5, .42, .46, .34); s.lineTo(.14, 0); k.add(new THREE.ExtrudeGeometry(s, { depth: .03, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }), S, 0, .88, 0);
    for (const [x, y, r] of [[0, 1.5, .2], [-.12, 1.36, .15], [.13, 1.62, .14], [.02, 1.78, .12]]) k.add(ball(r, 14), flat('#d9d2c6', .95), x, y, .05, 0, 0, 0, 1, 1, .6); return withParts(k.done());
  },
  caseFile() {
    const g = new THREE.Group(), k = new Kit(g), M = flat('#e7bd6b', .8); k.add(rb(2, 2.5, .05, .02), M, 0, 1.05, -.03); k.add(rb(.7, .24, .05, .02), M, .55, 2.36, -.03); k.add(rb(1.8, 2.3, .03, .01), '#fffdf6', 0, 1.02, .012);
    k.add(new THREE.PlaneGeometry(1.66, 2.16), once('photo', () => mat('#fff', { map: paint(768, 1000, photo), roughness: .45 })), 0, 1.03, .034, 0, 0, -1.5); k.add(rb(.16, .42, .05, .02), metal('#c9ced6', .3), .1, 2.12, .045); k.done();
    const cover = group('', g, -1, 1.05, .05), c = new Kit(cover); c.add(rb(2, 2.5, .04, .018), M, 1, 0, 0); c.add(new THREE.PlaneGeometry(1.8, 2.25), picture('cover', 512, 640, (c, w, h) => { c.fillStyle = '#e7bd6b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#9a6a24'; c.lineWidth = 8; c.strokeRect(20, 20, w - 40, h - 40); c.textAlign = 'center'; c.fillStyle = '#4a2c0c'; c.font = '900 84px "Arial Black",Arial'; c.fillText('CASE', w / 2, 170); c.fillText('FILE', w / 2, 260); c.save(); c.translate(w / 2, 440); c.rotate(-.16); c.strokeStyle = c.fillStyle = '#c5202c'; c.lineWidth = 12; c.strokeRect(-190, -62, 380, 124); c.font = '900 76px "Arial Black",Arial'; c.fillText('STOLEN', 0, 28, 340); c.restore(); }), 1, 0, .024); c.done();
    return withParts(g, { cover });
  },
  papers() {
    const g = new THREE.Group(), r = rng(6), M = sheet(), sheets = [];
    for (let i = 0; i < 9; i++) { const q = new THREE.PlaneGeometry(1.25, 1.65, 6, 6), p = q.attributes.position; for (let n = 0; n < p.count; n++) p.setZ(n, .035 * Math.sin(p.getX(n) * 2.2 + 1) * Math.max(0, p.getY(n) + .2)); q.translate(0, .8, 0); q.computeVertexNormals(); const s = new THREE.Mesh(q, M); s.castShadow = s.receiveShadow = true; s.position.set((i - 4) * .02, 0, i * .012); s.rotation.z = (4 - i) * .085 + (r() - .5) * .05; g.add(s); sheets.push(s); } return withParts(g, { sheets });
  },
  pizzaBox() {
    const g = new THREE.Group(), k = new Kit(g), C = flat('#e9c48d', .85); k.add(rb(2.3, .22, 2.3, .03), C, 0, .11, 1.15); k.done(); for (const [x, z, a] of [[0, -.065, 180], [0, 2.335, 0], [-1.195, 1.15, -90], [1.195, 1.15, 90]]) k.add(new THREE.PlaneGeometry(2.24, .36), boxSide(), x, .19, z, 0, a); k.done(); const lid = group('', g, 0, .24, 2.28), l = new Kit(lid); l.add(rb(2.36, .14, 2.36, .03), flat('#fff4e0', .8), 0, .04, -1.15); l.add(new THREE.PlaneGeometry(2.24, 2.24), boxTop(), 0, .114, -1.15, -90); l.done(); return withParts(g, { lid });
  },
  brick() { const g = new THREE.Group(); new Kit(g).add(rb(1.76, .65, .5, .055), brickM(0)).done(); return withParts(g); },
};
const sheet = () => picture('sheet', 256, 340, (c, w, h) => { c.fillStyle = '#fffef8'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f3d5c'; c.fillRect(28, 28, 130, 18); c.fillStyle = '#a9b0bf'; for (let i = 0; i < 9; i++) c.fillRect(28, 70 + i * 26, 130 + (i * 53) % 70, 8); }, { side: THREE.DoubleSide });
const boxSide = () => picture('side', 768, 124, (c, w, h) => { c.fillStyle = '#fff4e0'; c.fillRect(0, 0, w, h); c.fillStyle = '#d6282b'; c.fillRect(0, 0, w, 10); c.fillRect(0, h - 10, w, 10); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 112px "Arial Black",Arial'; c.fillText('PIZZA', w / 2, h * .54); });
const boxTop = () => picture('box', 512, 512, (c, w) => { c.fillStyle = '#fff4e0'; c.fillRect(0, 0, w, w); c.strokeStyle = '#d6282b'; c.lineWidth = 26; c.strokeRect(26, 26, w - 52, w - 52); c.fillStyle = '#d6282b'; c.textAlign = 'center'; c.font = '900 128px "Arial Black",Arial'; c.fillText('PIZZA', w / 2, 190, 400); c.fillStyle = '#e39a3b'; c.beginPath(); c.moveTo(256, 440); c.lineTo(150, 240); c.quadraticCurveTo(256, 190, 362, 240); c.fill(); c.fillStyle = '#ffd24a'; c.beginPath(); c.moveTo(256, 418); c.lineTo(168, 258); c.quadraticCurveTo(256, 220, 344, 258); c.fill(); c.fillStyle = '#d6282b'; for (const [x, y] of [[222, 275], [290, 285], [255, 335]]) { c.beginPath(); c.arc(x, y, 21, 0, 7); c.fill(); } });

// ---------- the room ----------
function panels(k, L, y0, y1, n, m, dark) { // wood panelling in the current frame: wall face at z 0, sticks out .16
  const h = y1 - y0, c = L / n; k.add(new THREE.BoxGeometry(L, h, .1), dark, 0, (y0 + y1) / 2, .01);
  for (let i = 0; i < n; i++) k.add(rb(c - .74, h - .94, .16, .07, 2), m, -L / 2 + (i + .5) * c, (y0 + y1) / 2, .06);
  for (let i = 0; i <= n; i++) k.add(rb(.42, h, .2, .05), m, Math.min(L / 2 - .21, Math.max(-L / 2 + .21, -L / 2 + i * c)), (y0 + y1) / 2, .08);
  for (const y of [y0 + .25, y1 - .25]) k.add(rb(L, .5, .22, .05), m, 0, y, .085);
}
function sconce(k, x, y, z, out) { k.add(rb(.5, .9, .14, .05), metal(), x, y, z + out * .07); k.add(cy(.06, .06, .5, 10), metal(), x, y - .1, z + out * .3, 90); k.add(cy(.34, .2, .7, 20), glow('#ffeab8'), x, y + .35, z + out * .55); k.add(cy(.23, .23, .09, 20), metal(), x, y - .04, z + out * .55); }
function flag(g, x, z, turn) {
  const o = group('', g, x, 0, z), k = new Kit(o); o.rotation.y = turn * D; k.add(cy(.55, .65, .3, 28), metal(), 0, 2.75, 0); k.add(cy(.08, .08, 8.4, 14), metal('#d9a030', .3), 0, 6.9, 0); k.add(ball(.24), metal(), 0, 11.2, 0);
  const q = new THREE.PlaneGeometry(3.1, 4.4, 36, 18), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 3.1 + .5, v = .5 - p.getY(i) / 4.4, f = 1 - .5 * v; p.setXYZ(i, u * 2.1 * f + .05, 10.8 - v * 4.4 - u * 1.5 * (1 - v * .25), Math.sin(u * 15 + v * .8) * .2 * (.25 + v)); } q.computeVertexNormals();
  k.add(q, picture('flag', 512, 720, (c, w, h) => { c.fillStyle = '#1d4f9c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffce3d'; c.lineWidth = 34; c.strokeRect(0, 0, w, h); c.fillStyle = '#ffce3d'; c.translate(w / 2, h * .46); c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, R = i % 2 ? 62 : 150; c.lineTo(Math.cos(a) * R, Math.sin(a) * R); } c.fill(); }, { side: THREE.DoubleSide })); return k.done();
}
function scales(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = c.fillStyle = col; c.lineCap = c.lineJoin = 'round'; c.lineWidth = 15; c.beginPath(); c.moveTo(0, -120); c.lineTo(0, 120); c.moveTo(-62, 128); c.lineTo(62, 128); c.moveTo(-125, -74); c.quadraticCurveTo(0, -112, 125, -74); c.stroke(); c.beginPath(); c.arc(0, -126, 17, 0, 7); c.fill(); c.lineWidth = 6; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 125 - 48, 32); c.lineTo(k * 125, -74); c.lineTo(k * 125 + 48, 32); c.stroke(); c.beginPath(); c.arc(k * 125, 30, 56, 0, Math.PI); c.fill(); } c.restore(); }

export const SETS = {
  courtroom() {
    const g = new THREE.Group(), k = new Kit(g), W = wood('#935c36'), Wd = wood('#693f24', false, 7), Wh = wood('#a56a40', true, 5), WD = wood('#54301c', false, 8), CR = plaster('#f4dfb2'), TR = flat('#fbefd2', .6), G = metal();
    // shell: the walls never cast shadows, so light can come from outside
    k.add(new THREE.BoxGeometry(30, .4, 28), floorM(), 0, -.2, 0); k.add(new THREE.BoxGeometry(30.8, .4, 29), plaster('#fbeecb'), 0, 16.2, 0);
    k.add(new THREE.BoxGeometry(30, 16, .4), CR, 0, 8, -14.2); for (const s of [-1, 1]) k.add(new THREE.BoxGeometry(.4, 16, 28.8), CR, s * 15.2, 8, 0);
    k.add(new THREE.BoxGeometry(16.35, 16, .5), CR, -6.825, 8, 14.25); k.add(new THREE.BoxGeometry(9.95, 16, .5), CR, 10.025, 8, 14.25); k.add(new THREE.BoxGeometry(3.7, 8.6, .5), CR, 3.2, 11.7, 14.25);
    for (const z of [-9.5, -3.2, 3.2, 9.5]) k.add(rb(30, .7, .8, .06), Wh, 0, 15.75, z);
    k.at(0, 0, -14); panels(k, 30, .6, 5, 10, W, Wd); panels(k, 30, 5, 13.4, 10, W, Wd); k.add(rb(30, .7, .5, .1), WD, 0, 13.6, .2); k.add(rb(30, .6, .36, .06), WD, 0, .3, .12); for (const x of [-10.5, -4.5, 4.5, 10.5]) { k.add(rb(1, 13.2, .44, .08), Wh, x, 6.9, .2); k.add(rb(1.35, .6, .62, .08), WD, x, 13, .28); k.add(rb(1.35, .8, .6, .08), WD, x, .4, .28); }
    for (const s of [-1, 1]) { k.at(s * 15, 0, 0, -s * 90); panels(k, 28, .6, 4.4, 9, W, Wd); k.add(rb(28, .36, .44, .08), WD, 0, 4.5, .16); k.add(rb(28, .6, .36, .06), WD, 0, .3, .12); k.add(rb(28, .7, .5, .1), WD, 0, 13.9, .2);
      for (const x of [-7.5, 0, 7.5]) { k.add(new THREE.PlaneGeometry(3.2, 7), once('sky', () => new THREE.MeshBasicMaterial({ map: paint(64, 256, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#a9dcff'); q.addColorStop(.7, '#eaf7ff'); q.addColorStop(1, '#fff3cf'); c.fillStyle = q; c.fillRect(0, 0, w, h); }) })), x, 8.9, .05); for (const a of [-1, 1]) k.add(rb(.3, 7.4, .34, .05), TR, x + a * 1.7, 8.9, .12); for (const y of [5.35, 12.45]) k.add(rb(3.9, .34, .44, .05), TR, x, y, .14); k.add(rb(.16, 7, .16, .03), TR, x, 8.9, .1); for (const y of [7.1, 8.9, 10.7]) k.add(rb(3.2, .16, .16, .03), TR, x, y, .1);
        for (const a of [-1, 1]) { const q = loft([[5.6, .9, .34, 0, 0, 2.4], [7.6, .6, .3, a * .12, 0, 2.4], [8, .5, .26, a * .14, 0, 2.4], [8.4, .7, .3, a * .1, 0, 2.4], [12.8, 1.3, .4, -a * .12, 0, 2.4]], true, 24); k.add(q, flat('#1f7a6a', .8), x + a * 2, 0, .36); k.add(rb(.62, .18, .36, .05), G, x + a * 2.14, 8, .36); } k.add(cy(.09, .09, 5.6, 12), G, x, 12.85, .42, 0, 0, 90); } }
    // door wall: panelling in three pieces round the doorway and the window space
    k.at(0, 0, 14, 180); // local x = -world x
    for (const [a, b, n] of [[-15, -5.55, 3], [-.85, 2.3, 1], [6.9, 15, 3]]) { k.at(-(a + b) / 2, 0, 14, 180); panels(k, b - a, .6, 4.4, n, W, Wd); k.add(rb(b - a, .36, .44, .08), WD, 0, 4.5, .16); k.add(rb(b - a, .6, .36, .06), WD, 0, .3, .12); } k.at(4.6, 0, 14, 180); k.at(-4.6, 0, 14, 180); panels(k, 4.6, .6, 2.55, 1, W, Wd); k.add(rb(4.6, .6, .36, .06), WD, 0, .3, .12);
    k.at(0, 0, 14, 180); k.add(rb(30, .7, .5, .1), WD, 0, 13.9, .2); for (const x of [-9.3, 0, 9.6]) sconce(k, x, 7.6, 0, 1); k.at();
    for (const s of [-1, 1]) sconce(k, s * 4.5, 9.4, -13.58, 1);
    // doorway: red frame, empty hinges on one side, a strike plate on the other, and a hall behind
    const R = gloss(RED, .5, .16), R2 = gloss(RED2, .5, .16); for (const s of [-1, 1]) { k.add(rb(.62, 7.7, .5, .07), R, 3.2 + s * 2.1, 3.85, 13.8); k.add(rb(.28, 7.55, .28, .05), R2, 3.2 + s * 2.1, 3.77, 13.6); k.add(rb(.16, 7.4, .6, .03), R2, 3.2 + s * 1.81, 3.7, 14.1); k.add(rb(.78, .7, .6, .06), R, 3.2 + s * 2.1, .35, 13.76); } k.add(rb(5.2, .7, .54, .08), R, 3.2, 7.72, 13.78); k.add(rb(4.6, .28, .28, .05), R2, 3.2, 7.68, 13.56); k.add(rb(5.6, .24, .72, .07), R, 3.2, 8.14, 13.7); k.add(rb(3.6, .16, .6, .03), R2, 3.2, 7.35, 14.1);
    for (const y of [1.2, 3.7, 6.3]) { k.add(rb(.06, .8, .34, .02), G, 1.5, y, 13.85); k.add(cy(.075, .075, .8, 14), G, 1.52, y, 13.64); } k.add(rb(.05, .66, .26, .02), G, 4.92, 3.25, 13.95);
    k.add(new THREE.BoxGeometry(9, .2, 6), floorM(), 3.2, -.12, 17.5); k.add(new THREE.PlaneGeometry(9, 12), plaster('#a8d3c8'), 3.2, 6, 20, 0, 180); for (const s of [-1, 1]) k.add(new THREE.PlaneGeometry(6, 12), plaster('#a8d3c8'), 3.2 + s * 4.5, 6, 17.4, 0, -s * 90); k.add(rb(9, 1, .2, .04), TR, 3.2, .5, 19.9); k.add(new THREE.PlaneGeometry(9, 6), plaster('#fbeecb'), 3.2, 9, 17.4, 90);
    k.add(new THREE.PlaneGeometry(1.9, 2.5), glow('#fff6d2'), 3.3, 5.2, 19.86, 0, 180); for (const s of [-1, 1]) k.add(rb(.2, 2.8, .2, .03), TR, 3.3 + s * 1, 5.2, 19.8); for (const y of [-1.35, 0, 1.35]) k.add(rb(2.2, .18, .2, .03), TR, 3.3, 5.2 + y, 19.8);
    // window space
    for (const s of [-1, 1]) k.add(rb(.46, 5.1, .5, .06), TR, -4.6 + s * 2.06, 5.2, 13.78); k.add(rb(4.9, .46, .54, .06), TR, -4.6, 7.62, 13.76); k.add(rb(5.1, .4, .84, .07), TR, -4.6, 2.78, 13.66);
    // bench
    const B = wood('#8a4d2a'), Bd = wood('#5e331b', false, 9), Bh = wood('#a8622f', true, 11); k.add(rb(14.6, 2.6, 6.4, .06), WD, 0, 1.3, -10.85); k.at(0, 0, -7.7); panels(k, 9.2, .5, 5.9, 3, B, Bd); k.add(rb(9.5, .6, .7, .08), WD, 0, .3, .15); k.add(rb(9.2, .3, .5, .08), Bh, 0, 5.95, .16); k.add(new THREE.BoxGeometry(9.1, 3.5, .5), Bd, 0, 4.3, -.28); k.at();
    k.add(rb(9.8, .34, 2.5, .1, 3), Bh, 0, 6.23, -8.35); for (const s of [-1, 1]) { k.add(rb(.5, 3.6, 2, .06), B, s * 4.35, 4.3, -8.5); k.at(s * 6, 0, -8.1); panels(k, 2.9, .5, 3.9, 1, B, Bd); k.add(rb(3.1, .5, .6, .08), WD, 0, .25, .12); k.add(new THREE.BoxGeometry(2.86, 1.6, .5), Bd, 0, 3.3, -.28); k.at(); k.add(rb(3.2, .3, 2.1, .09, 3), Bh, s * 6, 4.25, -8.7); k.add(rb(.5, 1.6, 1.6, .05), B, s * 7.2, 3.4, -8.8); k.add(rb(.7, 6.5, .7, .1), Bh, s * 4.75, 3.25, -7.72); k.add(ball(.42, 26), G, s * 4.75, 6.85, -7.72); k.add(cy(.34, .4, .14), G, s * 4.75, 6.46, -7.72); }
    k.add(new THREE.CircleGeometry(1.06, 48), picture('plate', 512, 512, (c, w) => { c.fillStyle = '#4b2710'; c.fillRect(0, 0, w, w); scales(c, 256, 262, 1.2, '#ffcc45'); }), 0, 3.25, -7.52); k.add(ring(1.1, .09, 48), G, 0, 3.25, -7.52);
    k.add(rb(2.5, .52, .2, .05), G, 1.5, 6.68, -7.42, -14); k.add(new THREE.PlaneGeometry(2.28, .35), picture('judge', 640, 98, (c, w, h) => { c.fillStyle = '#2a1508'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffdc7a'; c.font = '900 76px "Arial Black",Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('THE JUDGE', w / 2, h * .55, w * .9); }), 1.5, 6.706, -7.313, -14);
    k.add(cy(.62, .7, .16, 36), WD, -1.5, 6.47, -8.3); k.add(cy(.5, .5, .08, 36), Bh, -1.5, 6.58, -8.3); // gavel block
    for (let i = 0; i < 5; i++) k.add(rb(1.1, .05, 1.4, .01), i % 2 ? '#efe7d2' : '#fffdf4', 2.35, 6.43 + i * .052, -8.55, 0, 6 - i * 5); for (const [i, c] of [[0, '#2c6e9b'], [1, '#c8553d'], [2, '#3d8b5f']]) { k.add(rb(1.5, .3, 1.05, .04), flat(c, .6), -3.35, 6.56 + i * .3, -8.6, 0, 8 - i * 9); k.add(rb(1.4, .22, 1.05, .02), '#fff6df', -3.33, 6.56 + i * .3, -8.57, 0, 8 - i * 9); }
    k.add(cy(.42, .5, .12), G, 3.7, 6.46, -8.6); k.add(cy(.05, .05, 1.2, 12), G, 3.7, 7.1, -8.6); k.add(new THREE.CylinderGeometry(.46, .46, 1.3, 28, 1, false, Math.PI / 2, Math.PI), once('shade', () => mat('#15915c', { roughness: .25, emissive: '#0a6a3c', emissiveIntensity: .6, side: THREE.DoubleSide, envMap: env(), envMapIntensity: .4 })), 3.7, 7.62, -8.6, 0, 0, 90); k.add(cy(.16, .16, 1.1, 14), glow('#fff3c4'), 3.7, 7.66, -8.6, 0, 0, 90);
    // judge's chair and the seal above it
    const L = gloss('#8c2231', .42, .3); k.add(rb(4, 6.4, .7, .25, 3), WD, 0, 6.9, -13.1); k.add(rb(3.3, 5.5, .5, .24, 3), L, 0, 6.9, -12.78); for (const x of [-.95, 0, .95]) for (const y of [5.6, 7, 8.4]) k.add(ball(.1, 12), G, x, y, -12.53); for (const s of [-1, 1]) k.add(ball(.3), G, s * 1.8, 10.2, -13.1); k.add(rb(3.2, 1.6, 1.7, .2, 3), L, 0, 3.4, -12.4);
    k.add(cy(1.95, 1.95, .24, 64), G, 0, 12.35, -13.38, 90); k.add(new THREE.CircleGeometry(1.74, 64), picture('seal', 768, 768, (c, w) => { c.fillStyle = '#124a73'; c.fillRect(0, 0, w, w); c.strokeStyle = '#ffcf4a'; c.lineWidth = 12; c.beginPath(); c.arc(384, 384, 262, 0, 7); c.stroke(); scales(c, 384, 388, 1.25, '#ffcf4a'); c.fillStyle = '#ffe28c'; c.font = '900 64px "Arial Black",Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [t, a0, dir] of [['THE COURT', -Math.PI / 2, 1], ['OF LAW', Math.PI / 2, -1]]) [...t].forEach((l, i) => { const a = a0 + dir * (i - (t.length - 1) / 2) * .2; c.save(); c.translate(384 + Math.cos(a) * 322, 384 + Math.sin(a) * 322); c.rotate(a + dir * Math.PI / 2); c.fillText(l, 0, 0); c.restore(); }); }), 0, 12.35, -13.25); k.add(ring(1.78, .1, 64), G, 0, 12.35, -13.25);
    flag(g, -6.9, -12.4, 0); flag(g, 5.2, -12.4, 0);
    // rug, under the desk and the speaking spot
    k.add(rb(13, .07, 15.5, .03), flat('#e2ab3c', .9), 1, .015, 1.2); k.add(rb(12.3, .07, 14.8, .03), flat('#176a72', .95), 1, .03, 1.2); k.add(rb(11.3, .07, 13.8, .03), flat('#e2ab3c', .9), 1, .036, 1.2); k.add(rb(11.1, .07, 13.6, .03), flat('#1d7f86', .95), 1, .045, 1.2);
    // crates and the desk tray. The tray top is black: the doorway to nowhere
    const C = wood('#d59a55', true, 13), Cd = wood('#9a6531', true, 14); for (const x of [-1.75, 3.45]) { k.add(rb(1.9, 1.7, 2.7, .03), flat('#6b4120', .9), x, .97, 3.85); for (const y of [.36, .97, 1.58]) { for (const s of [-1, 1]) { k.add(rb(2.06, .5, .1, .035), C, x, y, 3.85 + s * 1.37); k.add(rb(.1, .5, 2.8, .035), C, x + s * .97, y, 3.85); } } for (const a of [-1, 1]) for (const b of [-1, 1]) k.add(rb(.3, 1.76, .3, .04), Cd, x + a * .92, .96, 3.85 + b * 1.31); }
    k.add(rb(7.5, .3, 3.76, .06), WD, .85, 1.89, 3.85); k.add(new THREE.BoxGeometry(7.1, .02, 3.4), '#120b0a', .85, 2.045, 3.85);
    // witness rail
    k.at(-8.4, 0, 3.7, 180); panels(k, 3.7, .3, 3.2, 2, B, Bd); k.at(); k.add(rb(3.9, .34, .34, .06), WD, -8.4, .17, 3.68); k.add(rb(4, .28, .62, .1, 3), Bh, -8.4, 3.36, 3.72); for (const x of [-10.2, -6.6]) { k.add(rb(.42, 3.3, .42, .06), Bh, x, 1.65, 3.75); k.add(rb(.3, .24, 3, .07), Bh, x, 3.36, 5.3); k.add(rb(.38, 3.3, .38, .06), Bh, x, 1.65, 6.7); for (const z of [4.4, 5.05, 5.7]) k.add(loft([[.1, .2, .2, 0, 0, 2], [.5, .26, .26, 0, 0, 2], [1.6, .15, .15, 0, 0, 2], [2.7, .26, .26, 0, 0, 2], [3.3, .18, .18, 0, 0, 2]], true, 14), B, x, 0, z); k.add(rb(.24, .24, 3, .05), B, x, .3, 5.3); }
    k.add(rb(2, .46, .08, .03), G, -8.4, 2.95, 3.47); k.add(new THREE.PlaneGeometry(1.86, .34), picture('wit', 512, 94, (c, w, h) => { c.fillStyle = '#2a1508'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffdc7a'; c.font = '900 66px "Arial Black",Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('WITNESS', w / 2, h * .55, w * .9); }), -8.4, 2.95, 3.425, 0, 180);
    // public benches on the far side, hanging lamps
    for (const z of [6.2, 10]) { k.add(rb(5, .26, 1.5, .08), Bh, 11.2, 1.6, z); k.add(rb(5, 2, .24, .08), B, 11.2, 2.7, z + .75, 8); k.add(rb(5.1, .26, .4, .08), Bh, 11.2, 3.75, z + .9); for (const x of [8.6, 13.8]) k.add(rb(.26, 3, 1.9, .08), WD, x, 1.5, z + .1); }
    for (const x of [-7.5, 7.5]) for (const z of [-3, 6]) { k.add(cy(.05, .05, 3, 8), G, x, 14.4, z); k.add(ball(.85, 30), glow('#fff0c6'), x, 12.3, z); k.add(cy(.42, .6, .3), G, x, 13.05, z); k.add(ring(.87, .06, 40), G, x, 12.3, z, 90); }
    k.done(); g.children.forEach(o => { if (o.material === CR || o.material === floorM()) o.castShadow = false; });
    for (const o of [...g.children]) if (o.isMesh && o.material.userData.uv && [plaster('#fbeecb'), plaster('#a8d3c8')].includes(o.material)) o.castShadow = false;

    // ---- moving and hidden parts ----
    const win = group('', g, -4.6, 2.98, 14); brickwork(win, 3.7, 6, { z: .03, seed: 8 });
    for (const [n, rows] of [['_bricks2', 2], ['_bricks5', 5], ['_bricksFull', 10]]) { const b = group(n, g, 3.2, 0, 14); brickwork(b, 3.56, rows, { gap: rows === 10 ? [5, 0] : null }); if (rows < 10) { const q = new Kit(b); for (const [x, s] of [[-1.2, .34], [-.5, .28], [.3, .36], [1.1, .3]]) q.add(ball(1, 16), flat('#e6d3b4', .95), x, rows * .74 - .03, .25, 0, 0, 0, s * 1.3, .1, .2); q.done(); } b.visible = false; }
    const bw = group('_brickWide', g, 3.2, 0, 12.75), bk = new Kit(bw); const br = rng(12); bk.add(new THREE.BoxGeometry(8.9, 9.6, .4), flat('#e6d3b4', .95), 0, 4.8, .36); for (let i = 0; i < 13; i++) for (let j = 0; j < 5 + i % 2; j++) { const cut = i % 2 && (j === 0 || j === 5), l = cut ? .89 : 1.78, x = -4.45 + (i % 2 ? (j === 0 ? .445 : j === 5 ? 8.455 : j * 1.78) : (j + .5) * 1.78); bk.add(rb(l - .09, .65, .5, .055), brickM(Math.floor(br() * 4)), x, (i + .5) * .74, .3 + (br() - .5) * .06, 0, 0, (br() - .5)); } for (const s of [-1, 1]) { bk.add(rb(.5, 9.9, 1.1, .06), R, s * 4.7, 4.95, .5); bk.add(rb(.24, 9.7, .2, .04), flat(RED2, .5), s * 4.7, 4.85, -.1); } bk.add(rb(10.5, .6, 1.2, .07), R, 0, 9.95, .48); bk.add(rb(9.9, .24, .2, .04), flat(RED2, .5), 0, 9.95, -.16); bk.done(); bw.visible = false; // a wider doorway, for when everybody hits it at once
    const loose = group('_brickLoose', g, 3.2, 5.5 * .74, 14.25); new Kit(loose).add(rb(1.69, .65, .5, .055), brickM(2)).done(); loose.visible = false;

    const door = group('deskDoor', g, .85, 2.06, 2), d = new Kit(door); d.add(rb(DOOR[0], .29, DOOR[1], .05, 3), R, 0, .145, 1.85); d.at(0, 0, 1.85); doorPanels(d, .275, .0); d.at(); for (const x of [-2.5, .1, 2.6]) { d.add(cy(.1, .1, .7, 16), G, x, .2, -.06, 0, 0, 90); d.add(rb(.66, .03, .4, .012), G, x, .292, .18); } d.add(rb(.9, .03, .56, .012), G, .5, .292, 3.2); d.done();
    const knob = group('knob', door, .5, .3, 3.2), n = new Kit(knob), K = metal('#ffc22e', .16); n.add(cy(.25, .28, .07, 32), K, 0, .03, 0); n.add(cy(.12, .15, .2, 24), K, 0, .13, 0); n.add(loft([[.16, .24, .24, 0, 0, 2], [.2, .44, .44, 0, 0, 2], [.27, .6, .6, 0, 0, 2], [.36, .69, .69, 0, 0, 2], [.45, .7, .7, 0, 0, 2], [.54, .63, .63, 0, 0, 2], [.6, .52, .52, 0, 0, 2], [.625, .44, .44, 0, 0, 2], [.605, .4, .4, 0, 0, 2]], true, 40), K); n.add(cy(.25, .25, .03, 32), K, 0, .612, 0); n.add(cy(.1, .1, .03, 20), '#1d0f06', 0, .625, -.1); n.add(rb(.085, .03, .3, .005), '#1d0f06', 0, .625, .07); n.add(cy(.26, .26, .05, 32), K, 0, -.305, 0); n.done();
    const pencils = group('pencils', door, -2.85, .3, 1.1), q = new Kit(pencils); q.add(new THREE.CylinderGeometry(.34, .3, .76, 32, 1, true), once('cup', () => mat('#2f86c9', { side: THREE.DoubleSide, roughness: .4 })), 0, .38, 0); q.add(cy(.3, .3, .04, 32), '#1f5f92', 0, .03, 0); q.add(ring(.34, .03), flat('#4fa4e2', .4), 0, .76, 0, 90); [['#ffcf33', 10, 5], ['#37b36b', -12, -8], ['#f06a9b', 4, 14], ['#8a62d6', -6, -15]].forEach(([c, rx, rz], i) => { const M = new THREE.Matrix4(); q.add(cy(.055, .055, 1.15, 6), flat(c, .5), Math.sin(-rz * D) * .62, .66, Math.sin(rx * D) * .62, rx, 0, rz); q.add(cy(.008, .055, .16, 6), '#f3d2a0', -Math.sin(rz * D) * 1.27, .66 + .64, Math.sin(rx * D) * 1.27, rx, 0, rz); }); q.done();
    const desk = new Kit(door); for (const [x, z, a] of [[-1.3, 1.0, 12], [-1.15, 1.1, -5]]) desk.add(rb(1, .02, 1.3, .008), a > 0 ? '#eee6d3' : '#fffdf6', x, a > 0 ? .345 : .368, z, 0, a); desk.add(new THREE.PlaneGeometry(.96, 1.26), sheet(), -1.15, .38, 1.1, -90, 0, 185); desk.done();

    const sign = group('exitSign', g, 3.2, 11.4, 13), s = new Kit(sign), I = metal('#8b8f96', .35); k.add(rb(.5, .7, .14, .04), I, 3.2, 11.45, 13.93); k.add(rb(.14, .16, 1.1, .04), I, 3.2, 11.52, 13.45); k.done(); s.add(ring(.1, .035, 16), I, 0, -.03, 0, 0, 90);
    for (const a of [-1, 1]) for (let i = 0; i < 11; i++) { const t = (i + .5) / 11, q = new THREE.TorusGeometry(.06, .024, 8, 14).scale(1, 1.55, 1).rotateY(i % 2 ? 1.35 : .25); s.add(q, I, a * t * 1.25, -.1 - t * 1.1, 0, 0, 0, a * 48.5); } s.add(rb(3.5, 1.36, .34, .08, 3), gloss('#0b6b40', .4), 0, -1.86, 0); const f = once('exit', () => new THREE.MeshBasicMaterial({ map: paint(768, 288, exitFace) })); for (const a of [0, 180]) s.add(new THREE.PlaneGeometry(3.3, 1.2), f, 0, -1.86, a ? -.174 : .174, 0, a); s.done();
    const chair = group('chair', g, 0, 0, 8.1), h = new Kit(chair); h.add(rb(1.8, .22, 1.5, .08), Bh, 0, 1.64, 0); for (const a of [-1, 1]) { h.add(rb(.2, 1.6, .2, .04), B, a * .75, .8, -.58); h.add(rb(.2, 4, .2, .04), B, a * .75, 2, .62); } for (const y of [2.5, 3.1, 3.7]) h.add(rb(1.5, .32, .14, .05), Bh, 0, y, .62); h.done();
    const gb = group('grannyBox', g, -8.4, 0, 5.2), b = new Kit(gb); b.add(rb(1.9, 1.4, 1.5, .04), flat('#6b4120', .9), 0, .75, 0); for (const y of [.36, .75, 1.14]) for (const a of [-1, 1]) { b.add(rb(2, .34, .08, .03), C, 0, y, a * .76); b.add(rb(.08, .34, 1.56, .03), C, a * .98, y, 0); } b.add(rb(2.06, .12, 1.66, .04), C, 0, 1.44, 0); b.done();
    // a real corner only, cut where the tray hides the rest
    const pc = group('_pizzaCorner', g, 3.2, 1.75, 4.85), pk = new Kit(pc), tri = new THREE.Shape(); tri.moveTo(-1.3, 0); tri.lineTo(0, 1.3); tri.lineTo(1.3, 0); for (const [y, t, m] of [[0, .16, flat('#e9c48d', .85)], [.17, .1, flat('#fff4e0', .8)]]) pk.add(new THREE.ExtrudeGeometry(tri, { depth: t, bevelSize: .015, bevelThickness: .01, bevelSegments: 2 }), m, 0, 0, y); const red = new THREE.Shape(); for (const [x, y] of [[-1.05, .06], [0, 1.11], [1.05, .06], [.8, .06], [0, .86], [-.8, .06]]) red.lineTo(x, y); pk.add(new THREE.ShapeGeometry(red), '#d6282b', 0, 0, .288); pk.done(); pc.children.forEach(m => m.geometry.rotateX(-Math.PI / 2).rotateY(Math.PI).rotateX(-30 * D)); pc.visible = false;
    const hw = group('_hungWindow', g, -4.6, 3.16, 13.28), pw = PROPS.window(); pw.rotation.set(0, Math.PI, 2.2 * D); hw.add(pw); const nk = new Kit(hw); for (const [x, y] of [[-1.5, 3.8], [1.5, 3.75], [-1.48, .35], [1.48, .3]]) nk.add(cy(.09, .09, .1, 14), I, x, y, -.28, 90); nk.done(); hw.visible = false;

    // light: a warm key from high on one side, one soft fill for each facing, lamps
    g.add(new THREE.HemisphereLight('#fff8ec', '#dcb48a', 1.75)); const sun = new THREE.DirectionalLight('#ffeccb', 1.55); sun.userData.from = new THREE.Vector3(.62, 1, .12).normalize().multiplyScalar(30); sun.position.copy(sun.userData.from); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 }); sun.shadow.radius = 5; sun.shadow.normalBias = .04; g.add(sun, sun.target); g.userData.sun = sun;
    for (const [z, c, p] of [[1, '#fff3e2', 1.75], [-1, '#fff3e2', 1.75]]) { const l = new THREE.DirectionalLight(c, p); l.position.set(-.35 * 30, .45 * 30, z * 30); g.add(l, l.target); }
    for (const [x, y, z, c, p] of [[0, 11, -10.5, '#ffcf8a', 14], [-.5, 11, 9.5, '#ffd79a', 12]]) { const l = new THREE.PointLight(c, p, 16, 1.6); l.position.set(x, y, z); g.add(l); }
    return { group: g, sky: ['#9fd6ff', '#fff0cf'], fog: ['#f4dfb2', 60, 200], parts: { ...pw.parts, door, knob, sign } };
  },
};

// ---------- the cast ----------
export const LOOKS = {
  judge: { scale: 1.2, skin: '#f2b893', shirt: '#2b2733', sleeves: '#2b2733', pants: '#221f29', shoes: '#15131a', face: 'flat', size: { head: 1.3, torsoW: 2.1, torsoH: 2.25, torsoD: 1.35, leg: 2.5, arm: .82, armLen: .95, foreLen: 1.1, hand: 1.12 } },
  max: { scale: .84, skin: '#f8cda2', shirt: '#f57a1c', sleeves: '#f57a1c', pants: '#3c6fae', shoes: '#e9edf2', face: 'happy', size: { head: 1.42, torsoW: 1.65, torsoH: 1.7, torsoD: 1.1, leg: 2.1 } },
  guard: { scale: 1.08, skin: '#8f5b3c', shirt: '#2a5db8', sleeves: '#2a5db8', pants: '#1c3566', shoes: '#14161c', face: 'bored', size: { head: 1.4, torsoW: 3, torsoH: 2.3, torsoD: 1.95, leg: 1.55, arm: .95, armLen: .86, hand: 1.2 } },
  granny: { scale: .76, skin: '#f7d6bb', shirt: '#8b45bd', sleeves: '#a765d6', pants: '#e9dccb', shoes: '#6a2f8f', face: 'happy', size: { head: 1.45, torsoW: 1.5, torsoH: 1.35, torsoD: 1.1, leg: 1.45, arm: .6, armLen: .8, foreLen: 1, hand: .98 } },
  builder: { scale: 1.04, skin: '#cf9468', shirt: '#f4f0e6', sleeves: '#f4f0e6', pants: '#3a5f96', shoes: '#b87333', face: 'happy', size: { head: 1.2, torsoW: 1.2, torsoH: 2.05, torsoD: .85, leg: 2.9, arm: .52, armLen: 1, foreLen: 1.15, hand: 1 } },
};
const BASE = { head: 1.2, neck: .15, torsoW: 1.7, torsoH: 1.85, torsoD: 1.15, leg: 2.35, arm: .74, armLen: .82, foreLen: 1 };

// A hair shell or hat lining that always covers the head's square corners. low(front, side): how far it comes down, as part of the head.
function shell(H, { front = .14, side = .5, back = .85, rise = .26, fat = 1.14 } = {}, seg = 72) {
  const rows = [[0, 1.015], [0, fat], [.5, fat], [1, fat], [1.35, fat * .97], [1.7, fat * .86], [1.92, fat * .62], [2, .05]], pos = [], uv = [], idx = [], S = seg + 1;
  rows.forEach(([k, w], r) => { for (let i = 0; i <= seg; i++) { const [x, z] = squircle(i / seg, 9), t = THREE.MathUtils.smoothstep(z, .55, .95), b = THREE.MathUtils.smoothstep(-z, .1, .7), low = -H * ((side + (back - side) * b) * (1 - t) + front * t); pos.push(x * w * H / 2, k <= 1 ? low * (1 - k) : rise * (1 - (2 - k) ** 2), z * w * H / 2); uv.push(i / seg, r / 7); } });
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * S + i, b = a + S; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return seamless(g, rows.length, S);
}
function lock(len, w, bend = .5) { const R = []; for (let i = 0; i <= 6; i++) { const t = i / 6, s = Math.max(.05, Math.sin(Math.min(1, t * 1.6 + .5) * Math.PI / 2) * (1 - t ** 2.4)); R.push([t * len, w * s, w * .62 * s, 0, bend * t * t * len, 2.6]); } return loft(R, true, 14); } // a chunky tapered tuft growing up y, curling to +z
// A robe or dress below the waist that follows the legs when they walk, sit or run.
function gown(actor, S, material, rings) {
  const geo = loft(rings, false, 48), rest = geo.attributes.position.array.slice(), T = S.leg * .47, j = actor.joints, mesh = new THREE.Mesh(geo, material), v = new THREE.Vector3(), o = new THREE.Vector3(), sm = THREE.MathUtils.smoothstep; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; actor.hips.add(mesh);
  const legs = ['L', 'R'].map((s, i) => ({ h: j['hip' + s], k: j['knee' + s], x: (i ? -1 : 1) * S.torsoW * .26, p: new THREE.Vector3(), A: new THREE.Matrix4(), B: new THREE.Matrix4(), t: new THREE.Matrix4() })), W = S.torsoW * .5;
  const update = () => {
    for (const l of legs) { l.A.makeRotationFromQuaternion(l.h.quaternion).setPosition(l.x, 0, 0); l.B.copy(l.A).multiply(l.t.makeRotationFromQuaternion(l.k.quaternion).setPosition(0, -T, 0)); }
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2], kl = sm(x, -W, W), kt = sm(-y, -.05, T * .75), ks = sm(-y, T * .7, T * 1.35); o.set(x, y, z).multiplyScalar(1 - kt);
      if (kt) { legs.forEach(l => { l.p.set(x - l.x, y, z).applyMatrix4(l.A).multiplyScalar(1 - ks); l.p.addScaledVector(v.set(x - l.x, y + T, z).applyMatrix4(l.B), ks); }); const q = Math.exp(THREE.MathUtils.clamp((legs[0].p.z - legs[1].p.z) * z * 3, -5, 5)), a = kl * q / (kl * q + 1 - kl); o.addScaledVector(legs[0].p, kt * a).addScaledVector(legs[1].p, kt * (1 - a)); } // the leading knee carries the front of the cloth
      p.setXYZ(i, o.x, o.y, o.z); } p.needsUpdate = true; seamless(geo, rings.length, 49); };
  const shade = actor.shade; actor.shade = function () { shade?.call(actor); update(); }; update(); return mesh;
}
const coat = (S, m, { low = -.02, grow = .1, top = .1 } = {}) => loft([[low, S.torsoW * 1.03 + grow, S.torsoD * 1.06 + grow, 0, 0, 10], [S.torsoH * .5, S.torsoW * 1.03 + grow, S.torsoD * 1.06 + grow, 0, 0, 10], [S.torsoH - .1, S.torsoW * 1.03 + grow, S.torsoD * 1.06 + grow, 0, 0, 10], [S.torsoH + .03, S.torsoW * 1.0 + grow * .6, S.torsoD * 1.02 + grow * .6, 0, 0, 9], [S.torsoH + top, S.torsoW * .62, S.torsoD * .8, 0, 0, 5]], true, 56);

const COSTUME = {
  judge(a, S, j, top) {
    const M = flat('#2b2733', .62), T = flat('#4b3f63', .5), Wt = flat('#fdfbf4', .7), body = new Kit(j.torso), F = S.torsoD * .53 + .05, H = S.torsoH; body.add(coat(S, M, { low: -.1 }), M);
    body.add(loft([[-.1, S.torsoW * 1.03 + .2, S.torsoD * 1.06 + .2, 0, 0, 9], [.2, S.torsoW * 1.03 + .2, S.torsoD * 1.06 + .2, 0, 0, 9]], true, 56), T); body.add(rb(.5, .38, .1, .04), metal(), 0, .05, F + .07);
    for (const s of [-1, 1]) { body.add(rb(.2, H - .1, .07, .03), T, s * .36, H / 2 - .05, F + .012); body.add(loft([[H - .12, .8, .24, 0, 0, 3], [H + .06, .86, .3, 0, 0, 3], [H + .16, .5, .2, 0, 0, 3]], true, 20), M, s * .78, 0, 0, 0, 0, 0, 1, 1, 4.2); }
    body.add(loft([[H - .04, 1.24, 1.12, 0, .02, 4], [H + .14, 1.08, .98, 0, .02, 4]], true), Wt); for (const s of [-1, 1]) body.add(rb(.3, .86, .09, .04), Wt, s * .17, H - .42, F + .08, 0, 0, s * 7); body.add(rb(.34, .22, .16, .07), Wt, 0, H + .01, F + .08); body.done();
    const L = S.leg; a.parts.robe = gown(a, S, once('robe', () => mat('#fff', { roughness: .62, side: THREE.DoubleSide, map: paint(1024, 256, (c, w, h) => { c.fillStyle = '#2b2733'; c.fillRect(0, 0, w, h); c.fillStyle = '#4b3f63'; for (const u of [.066, .934]) c.fillRect(u * w - 13, 0, 26, h); c.fillRect(0, h - 16, w, 16); }) })), [[-L + .2, 2.9, 2.35, 0, -.02, 3], [-L * .75, 2.72, 2.15, 0, 0, 3.4], [-L * .5, 2.5, 1.9, 0, 0, 4.2], [-L * .25, 2.36, 1.68, 0, 0, 5.5], [-.1, S.torsoW * 1.03 + .12, S.torsoD * 1.06 + .12, 0, 0, 9], [.1, S.torsoW * 1.03 + .1, S.torsoD * 1.06 + .1, 0, 0, 10]]);
    for (const [s, k] of [['L', 1], ['R', -1]]) { const e = new Kit(j['elbow' + s]), A = S.arm; e.add(loft([[-.66, A * 1.95, A * 1.8, k * .14, 0, 2.8], [-.3, A * 1.55, A * 1.5, k * .08, 0, 3], [.12, A * 1.12, A * 1.14, 0, 0, 3], [.34, A * .8, A * .86, 0, 0, 3]], false, 30), once('bell', () => mat('#2b2733', { roughness: .62, side: THREE.DoubleSide }))); e.add(loft([[-.7, A * 2, A * 1.85, k * .145, 0, 2.8], [-.56, A * 1.9, A * 1.75, k * .13, 0, 2.8]], false, 30), once('bell2', () => mat('#4b3f63', { roughness: .5, side: THREE.DoubleSide }))); e.done(); }
    // the wig: a shell with rows of fat curls, and long rolls in front of the shoulders
    const wig = a.parts.wig = group('', top), w = new Kit(wig), A = flat('#fffdf6', .8), B = flat('#e3e2ec', .85), Hd = S.head, r = rng(4); w.add(shell(Hd, { front: .1, side: 1.02, back: 1.1, rise: .34, fat: 1.18 }), B); w.add(shell(Hd, { front: .04, side: .98, back: 1.06, rise: .24, fat: 1.06 }), once('lining', () => mat('#c4bfce', { roughness: 1, side: THREE.DoubleSide }))); // pale inside, so a hop shows hair and not a hole
    const curl = (x, y, z, ry, rx, s) => { const m = r() < .72 ? A : B; w.add(ring(.17, .105, 18), m, x, y, z, rx, ry, 0, s); w.add(ball(.13, 12), m, x, y, z, 0, 0, 0, s); };
    for (let row = 0; row < 7; row++) { const y = .16 - row * .27, e = Hd * .63 + (row > 3 ? (row - 3) * .05 : 0); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) curl(s * e, y + (i % 2) * .07, Hd * (.42 - i * .24), s * 90, 0, 1.12 + r() * .18); for (let i = 0; i < 6; i++) curl((i - 2.5) * Hd * .22, y + (i % 2) * .07, -Hd * .66, 180, 0, 1.12 + r() * .18); }
    for (let i = 0; i < 6; i++) curl((i - 2.5) * Hd * .225, .1 + (i % 2) * .05, Hd * .6, 0, -14, 1.02); for (let i = -1; i <= 1; i++) for (let n = -1; n <= 1; n++) curl(i * Hd * .24, .8 - Math.hypot(i, n) * .12, n * Hd * .24, Math.atan2(i, n) / D, -90 + Math.hypot(i, n) * 24, 1.35); for (let i = -2; i <= 2; i++) for (let n = -2; n <= 2; n++) { const q = Math.hypot(i, n) / 2.83; curl(i * Hd * .25, .5 - q * q * .28, n * Hd * .26, Math.atan2(i, n) / D, -90 + q * 48, 1.25 + r() * .2); }
    for (const s of [-1, 1]) for (let n = 0; n < 4; n++) w.add(new THREE.CapsuleGeometry(.19 - n * .012, .3, 6, 16), n % 2 ? B : A, s * Hd * (.62 + n * .012), -1.02 - n * .3, Hd * .5, 0, 0, 90 + s * 14); for (const s of [-1, 1]) for (let n = 0; n < 4; n++) for (const c of [-1, 1]) w.add(ring(.1, .05, 14), A, s * Hd * (.62 + n * .012) + c * .29, -1.02 - n * .3 + c * s * .075, Hd * .5, 0, 90); w.done();
  },
  guard(a, S, j, top) {
    const M = flat('#2a5db8', .7), N = flat('#1b3a78', .6), K = gloss('#15171d', .35, .4), G = metal(), t = new Kit(j.torso), H = S.torsoH, F = S.torsoD * .53 + .05; t.add(coat(S, M, { low: -.04 }), M);
    t.add(loft([[-.12, S.torsoW * 1.03 + .2, S.torsoD * 1.06 + .2, 0, 0, 10], [.24, S.torsoW * 1.03 + .2, S.torsoD * 1.06 + .2, 0, 0, 10]], true, 56), K); t.add(rb(.62, .46, .12, .05), G, 0, .06, F + .07); t.add(rb(.36, .22, .14, .03), K, 0, .06, F + .075);
    t.add(rb(.3, 1.15, .08, .03), N, 0, H - .72, F + .03); t.add(rb(.32, .24, .12, .05), N, 0, H - .08, F + .03); for (const s of [-1, 1]) { t.add(rb(.62, .22, .1, .03), M, s * .34, H + .0, F + .02, 0, 0, s * 20); t.add(rb(.72, .2, .08, .03), N, s * .86, H - .72, F + .03); t.add(rb(.76, .1, .62, .04), N, s * (S.torsoW / 2 - .1), H + .1, 0, 0, 0, -s * 7); t.add(ball(.07, 12), G, s * (S.torsoW / 2 - .34), H + .17, 0); } t.add(rb(.66, .62, .04, .02), M, -.86, H - 1.1, F + .01); for (const y of [1.3, 1.62]) t.add(ball(.05, 10), G, 0, H - y, F + .04);
    const sh = new THREE.Shape(); sh.moveTo(0, .34); sh.lineTo(.27, .24); sh.quadraticCurveTo(.3, -.16, 0, -.36); sh.quadraticCurveTo(-.3, -.16, -.27, .24); const ex = d => new THREE.ExtrudeGeometry(sh, { depth: d, bevelSize: .03, bevelThickness: .03, bevelSegments: 3 }); t.add(ex(.04), G, .88, H - 1.14, F + .05); t.add(ball(.11, 16), N, .88, H - 1.14, F + .12, 0, 0, 0, 1, 1, .35); t.add(rb(.34, .6, .26, .05), K, -S.torsoW * .36, -.16, F + .12); t.done();
    for (const s of 'LR') { const e = new Kit(j['elbow' + s]), A = S.arm; e.add(loft([[-.58, A * .96, A * 1.02, 0, 0, 3.4], [-.3, A * .98, A * 1.04, 0, 0, 3.4]], true, 30), N); e.done(); }
    const c = new Kit(top), Hd = S.head, hair = flat('#241812', .9); c.add(shell(Hd, { front: .04, side: .3, back: .55, rise: .05, fat: 1.1 }), hair); c.add(loft([[-.2, Hd * 1.13, Hd * 1.13, 0, 0, 9], [.14, Hd * 1.16, Hd * 1.16, 0, 0, 9]], true, 56), K); c.add(loft([[.1, Hd * 1.15, Hd * 1.15, 0, 0, 8], [.3, Hd * 1.36, Hd * 1.36, 0, .02, 6], [.46, Hd * 1.44, Hd * 1.44, 0, .03, 5], [.56, Hd * 1.36, Hd * 1.36, 0, .02, 5], [.6, Hd * 1.1, Hd * 1.1, 0, 0, 5]], true, 56), M); c.add(loft([[.42, Hd * 1.455, Hd * 1.455, 0, .03, 5], [.5, Hd * 1.455, Hd * 1.455, 0, .03, 5]], false, 56), N);
    const v = loft([[0, 1.5, 1.1, 0, .1, 3], [.07, 1.5, 1.1, 0, .1, 3]], true, 40); c.add(v, K, 0, -.16, Hd * .5, 16); c.add(rb(Hd * .98, .07, .06, .03), G, 0, -.02, Hd * .585); c.add(ex(.03), G, 0, .28, Hd * .66, -18, 0, 0, .62); c.done();
  },
  granny(a, S, j, top) {
    const M = flat('#8b45bd', .75), C = flat('#b583de', .85), Wt = flat('#fff8f0', .8), P = gloss('#fdf3e6', .2, .5), t = new Kit(j.torso), H = S.torsoH, F = S.torsoD * .53 + .05; t.add(coat(S, M, { low: -.04 }), M);
    for (const s of [-1, 1]) { t.add(rb(.5, H + .04, .1, .05), C, s * .55, H / 2, F + .02); for (const y of [.3, .75]) t.add(ball(.055, 10), P, s * .36, y, F + .09); } t.add(loft([[H - .05, S.torsoW * 1.02, S.torsoD * 1.16, 0, .02, 5], [H + .1, S.torsoW * .74, S.torsoD * .92, 0, .01, 5]], true), Wt); for (let i = 0; i < 9; i++) { const q = (i / 8 - .5) * 2; t.add(ball(.075, 12), P, q * .46, H + .02 - (1 - q * q) * .26, F + .1 - q * q * .09); } t.done();
    for (const s of 'LR') { const e = new Kit(j['elbow' + s]), A = S.arm; e.add(loft([[-.5, A * 1, A * 1.06, 0, 0, 3.2], [-.36, A * 1, A * 1.06, 0, 0, 3.2]], true, 26), Wt); e.done(); }
    const L = S.leg, sk = once('dress', () => mat('#fff', { side: THREE.DoubleSide, roughness: .8, map: paint(1024, 256, (c, w, h) => { c.fillStyle = '#8b45bd'; c.fillRect(0, 0, w, h); for (let y = 0; y < 5; y++) for (let x = 0; x < 20; x++) { const X = (x + (y % 2) / 2) * w / 20 + 12, Y = y * 46 + 20; c.fillStyle = '#f3d7ff'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(X + Math.cos(i * 1.256) * 6, Y + Math.sin(i * 1.256) * 6, 4.4, 0, 7); c.fill(); } c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(X, Y, 3.6, 0, 7); c.fill(); } c.fillStyle = '#fff8f0'; c.fillRect(0, h - 20, w, 20); }) }));
    a.parts.dress = gown(a, S, sk, [[-L + .24, 2.55, 2.3, 0, 0, 2.6], [-L * .55, 2.25, 1.95, 0, 0, 3], [-L * .25, 1.9, 1.55, 0, 0, 4], [-.06, S.torsoW * 1.03 + .13, S.torsoD * 1.06 + .13, 0, 0, 8], [.12, S.torsoW * 1.03 + .1, S.torsoD * 1.06 + .1, 0, 0, 10]]);
    const Hd = S.head, h = new Kit(top), G1 = flat('#c9cbd6', .85), G2 = flat('#a9acbb', .9); h.add(shell(Hd, { front: .1, side: .62, back: .88, rise: .24, fat: 1.13 }), G1); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) h.add(ball(1, 20), i % 2 ? G2 : G1, s * Hd * (.16 + i * .18), .0 - i * .045, Hd * .53, 0, 0, s * (16 + i * 14), .3, .15, .12); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) h.add(ring(.14, .085, 16), G1, s * Hd * .585, -.3 - i * .24, Hd * .2, 0, s * 90); for (let n = 0; n < 3; n++) for (let i = 0; i < 5; i++) { h.add(ring(.15, .09, 16), (i + n) % 3 ? G1 : G2, (i - 2) * Hd * .225, -.6 - n * .27, -Hd * .585, 0, 180); h.add(ball(.08, 10), G1, (i - 2) * Hd * .225, -.6 - n * .27, -Hd * .6); }
    h.add(loft([[.1, .7, .7, 0, -.08, 2], [.32, .8, .8, 0, -.08, 2]], true, 30), flat('#8b45bd', .7)); for (let i = 0; i < 4; i++) h.add(ring([.3, .34, .28, .15][i], [.17, .18, .17, .15][i], 30), i % 2 ? G2 : G1, 0, .42 + i * .18, -.08, 90); h.add(ball(.36), G1, 0, .72, -.08); for (const s of [-1, 1]) { h.add(cy(.035, .035, 1.7, 10), '#d98a2b', 0, .68, -.08, 0, 0, s * 58); h.add(ball(.1, 14), '#f0568f', -s * .72, .68 + .45, -.08); } h.done();
    const g = a.parts.glasses = group('', j.neck, 0, Hd * .575, Hd / 2 + .15), q = new Kit(g), Fm = gloss('#ffb200', .25, .5), R = Hd * .27, X = Hd * .29; for (const s of [-1, 1]) { q.add(ring(R, .055, 44), Fm, s * X, 0, 0); q.add(rb(.07, .09, Hd * .66, .03), Fm, s * (X + R + .01), .06, -Hd * .33); q.add(new THREE.CircleGeometry(R, 40), once('lens', () => new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .1, map: paint(128, 128, (c, w) => { c.clearRect(0, 0, w, w); c.fillStyle = 'rgba(200,235,255,.16)'; c.fillRect(0, 0, w, w); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.moveTo(20, 54); c.lineTo(52, 16); c.lineTo(64, 16); c.lineTo(24, 66); c.fill(); }) })), s * X, 0, -.01); } q.add(new THREE.TorusGeometry(.08, .045, 10, 16, Math.PI), Fm, 0, -.02, 0); q.done();
  },
  builder(a, S, j, top) {
    const V = flat('#b4e61d', .7), O = flat('#ff7a1a', .6), Si = flat('#f1f4f4', .35), t = new Kit(j.torso), H = S.torsoH, w = S.torsoW, d = S.torsoD, F = d / 2 + .075; t.add(coat(S, V, { low: .0, grow: .08, top: .05 }), V); // vest all round, with the shirt showing as a strip and V in front
    const T = flat('#f4f0e6', .8), v = new THREE.Shape(); v.moveTo(-.13, .02); v.lineTo(.13, .02); v.lineTo(.13, H * .55); v.lineTo(.36, H + .02); v.lineTo(-.36, H + .02); v.lineTo(-.13, H * .55); t.add(new THREE.ExtrudeGeometry(v, { depth: .03, bevelEnabled: false }), T, 0, 0, F - .01); for (const y of [.36, .98]) { const W = w * 1.03 + .12, P = d * 1.06 + .12; t.add(loft([[y, W, P, 0, 0, 10], [y + .32, W, P, 0, 0, 10]], true, 56), O); t.add(loft([[y + .08, W + .03, P + .03, 0, 0, 10], [y + .24, W + .03, P + .03, 0, 0, 10]], true, 56), Si); }
    for (const s of [-1, 1]) for (const z of [-1, 1]) { t.add(rb(.2, .72, .04, .015), O, s * .44, H - .36, z * (F + .01)); t.add(rb(.1, .72, .05, .015), Si, s * .44, H - .36, z * (F + .015)); } t.add(loft([[-.1, w * 1.03 + .15, d * 1.06 + .15, 0, 0, 10], [.1, w * 1.03 + .15, d * 1.06 + .15, 0, 0, 10]], true, 56), flat('#7a4a22', .6)); t.add(rb(.26, .22, .08, .03), metal(), 0, 0, F + .07); t.add(rb(.46, .5, .2, .05), flat('#7a4a22', .6), -w * .34, -.24, F + .04); t.add(rb(.07, .5, .07, .02), O, -w * .4, .06, F + .05); t.add(rb(.07, .4, .07, .02), metal('#cfd8e2', .28), -w * .24, .04, F + .05); t.done();
    for (const s of 'LR') { const e = new Kit(j['shoulder' + s]), A = S.arm; e.done(); }
    const Hd = S.head, c = new Kit(top), Y = gloss('#ffc60a', .28, .35), R = (y, k, n = 9, z = 0) => [y, Hd * k, Hd * k, 0, z, n]; c.add(shell(Hd, { front: .05, side: .46, back: .6, rise: .05, fat: 1.1 }), flat('#4a2a16', .9)); c.add(loft([[-.16, Hd * 1.42, Hd * 1.62, 0, .1, 4], [-.1, Hd * 1.46, Hd * 1.68, 0, .1, 4], [-.05, Hd * 1.24, Hd * 1.3, 0, .02, 6]], true, 56), Y); c.add(loft([R(-.1, 1.2), R(.1, 1.2, 8), R(.3, 1.14, 5), R(.5, .98, 3.6), R(.66, .7, 2.8), R(.73, .36, 2.4), R(.75, .05, 2)], true, 56), Y);
    for (const x of [-.24, 0, .24]) { const q = new THREE.TorusGeometry(1, .085, 10, 30, Math.PI); c.add(q, Y, x, .02, 0, 0, 90, 0, Hd * .585, x ? .68 : .76, 1); } c.add(new THREE.CircleGeometry(.17, 30), flat('#fff', .5), 0, .2, Hd * .615, -10); c.add(new THREE.CircleGeometry(.12, 30), O, 0, .2, Hd * .619, -10); c.done();
  },
  max(a, S, j, top) {
    const M = flat('#f57a1c', .85), Dk = flat('#d65f0c', .9), Wt = flat('#fff6ea', .8), t = new Kit(j.torso), H = S.torsoH, F = S.torsoD * .53 + .05, W = S.torsoW; t.add(coat(S, M, { low: -.04 }), M); t.add(loft([[-.1, W * 1.03 + .13, S.torsoD * 1.06 + .13, 0, 0, 10], [.13, W * 1.03 + .15, S.torsoD * 1.06 + .15, 0, 0, 10]], true, 56), Dk);
    const p = new THREE.Shape(); p.moveTo(-.62, .0); p.lineTo(.62, .0); p.lineTo(.62, .2); p.lineTo(.4, .62); p.lineTo(-.4, .62); p.lineTo(-.62, .2); t.add(new THREE.ExtrudeGeometry(p, { depth: .07, bevelSize: .03, bevelThickness: .03, bevelSegments: 3 }), Dk, 0, .22, F - .02);
    // hood: a fat roll round the neck that droops down the back
    t.add(ring(.62, .2, 40), M, 0, H + .06, -.02, 106, 0, 0, 1.12, 1.02, 1); t.add(ball(1, 28), M, 0, H - .22, -S.torsoD * .5 - .1, 0, 0, 0, .66, .56, .34); t.add(ball(1, 28), Dk, 0, H + .08, -S.torsoD * .46, -20, 0, 0, .46, .2, .24); for (const s of [-1, 1]) { t.add(cy(.035, .035, .6, 10), Wt, s * .24, H - .38, F + .08, 0, 0, s * 4); t.add(cy(.05, .05, .1, 10), Wt, s * .22, H - .7, F + .08); } t.done();
    for (const s of 'LR') { const e = new Kit(j['elbow' + s]), A = S.arm; e.add(loft([[-.58, A * .88, A * .94, 0, 0, 3.4], [-.4, A * .97, A * 1.03, 0, 0, 3.4]], true, 30), Dk); e.done(); }
    const Hd = S.head, h = new Kit(top), B = flat('#6b3c1c', .85), B2 = flat('#83502a', .85), r = rng(11); h.add(shell(Hd, { front: .07, side: .5, back: .8, rise: .24, fat: 1.12 }), B);
    const tuft = (x, y, z, rx, ry, len, w, m = B) => h.add(lock(len, w, .45), m, x, y, z, rx, ry, 0);
    for (let i = 0; i < 6; i++) tuft((i - 2.5) * Hd * .19, .17, Hd * .4, 96 + (i % 2) * 12, (i - 2.5) * 13 - 10, .5 + (i % 3) * .07, .42, i % 2 ? B2 : B); // fringe
    for (let i = 0; i < 13; i++) { const q = i / 13 * 6.283 + .2; tuft(Math.sin(q) * Hd * .33, .14, Math.cos(q) * Hd * .33, 42 + r() * 18, q / D, .66 + r() * .28, .5, i % 3 ? B : B2); } for (let i = 0; i < 6; i++) { const q = i * 1.05; tuft(Math.sin(q) * .2, .16, Math.cos(q) * .2, 12 + r() * 20, q / D + 20, .62 + r() * .22, .46, i % 2 ? B2 : B); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) tuft(s * Hd * .52, -.12 - i * .1, Hd * (.1 - i * .24), 150, s * 70, .5, .42, i % 2 ? B2 : B); for (let i = 0; i < 5; i++) tuft((i - 2) * Hd * .22, -.5 - (i % 2) * .14, -Hd * .52, 158, 180, .6, .44, i % 2 ? B2 : B); h.done();
  },
};
// Puts the costume on an actor made with makeActor(LOOKS[id]). Adds actor.parts: wig and robe, glasses and dress.
export function dress(actor, id) {
  const S = { ...BASE, ...LOOKS[id].size }, top = group('', actor.joints.neck, 0, S.head, 0); actor.parts ??= {}; COSTUME[id](actor, S, actor.joints, top); return actor;
}
