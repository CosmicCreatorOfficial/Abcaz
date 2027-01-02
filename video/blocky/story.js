// Story mode: a list of shots, each with its own set, cast and camera. Used when a scene has "shots".
import * as THREE from 'three';
import { SETS } from './sets.js';
import { makeActor, mat, PROPS } from './rig.js';
import { rng, EASE, clamp } from './util.js';
import { makeMotion, turnHead, spring } from './motion.js';
import { makeFace } from './face.js';
import { makeCamera } from './camera.js';
import { makeExtras, addPart } from './extras.js';

const D = Math.PI / 180, mix = (a, b, k) => a + (b - a) * k, mixv = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
export const POSES = {
  stand: { shoulderL: [2, 0, 6], shoulderR: [2, 0, -6], elbowL: [-8, 0, 0], elbowR: [-8, 0, 0] },
  sit: { move: [0, -1.12, 0], hipL: [-88, 0, 0], hipR: [-88, 0, 0], kneeL: [86, 0, 0], kneeR: [86, 0, 0], shoulderL: [-48, 0, 4], shoulderR: [-48, 0, -4], elbowL: [-42, 0, 0], elbowR: [-42, 0, 0] },
  lie: { move: [0, -2.35, 0], turn: [-90, 0, 0], shoulderL: [-10, 0, 14], shoulderR: [-10, 0, -14] },
  lean: { torso: [-36, 0, 0], neck: [22, 0, 0], shoulderL: [-62, 0, 34], shoulderR: [-62, 0, -34], elbowL: [-20, 0, 0], elbowR: [-20, 0, 0] },
  show: { shoulderR: [-82, -14, 0], elbowR: [-34, 0, 0], wristR: [0, 0, 0], shoulderL: [2, 0, 8], elbowL: [-10, 0, 0] },
  hold2: { shoulderR: [-52, -22, 0], elbowR: [-48, 0, 0], shoulderL: [-52, 22, 0], elbowL: [-48, 0, 0] },
  loom: { torso: [16, 0, 0], neck: [6, 0, 0], shoulderL: [-58, 0, 16], elbowL: [-62, 0, 0], shoulderR: [-58, 0, -16], elbowR: [-62, 0, 0] },
  shocked: { torso: [-8, 0, 0], shoulderL: [-40, 0, 62], elbowL: [-86, 0, 0], shoulderR: [-40, 0, -62], elbowR: [-86, 0, 0] },
  star: { shoulderL: [0, 0, 82], shoulderR: [0, 0, -82], hipL: [0, 0, 26], hipR: [0, 0, -26] },
  flop: { shoulderL: [-150, 0, 30], shoulderR: [-150, 0, -30], hipL: [-24, 0, 18], hipR: [16, 0, -18] },
  sag: { torso: [24, 0, 0], neck: [18, 0, 0], shoulderL: [-14, 0, 4], shoulderR: [-14, 0, -4] },
};
const MOVES = { // small loops on top of a pose; t is seconds since the shot began
  walk(a, t, v = 1) { const s = Math.sin(t * 7 * v), j = a.joints; j.hipL.rotateX(-s * .62); j.hipR.rotateX(s * .62); j.kneeL.rotateX(Math.max(0, -Math.cos(t * 7 * v)) * .9); j.kneeR.rotateX(Math.max(0, Math.cos(t * 7 * v)) * .9); a.hips.position.y += Math.abs(Math.cos(t * 7 * v)) * .14; },
  arms(a, t) { const s = Math.sin(t * 7); a.joints.shoulderL.rotateX(s * .5); a.joints.shoulderR.rotateX(-s * .5); },
  spin(a, t, v = 1) { a.hips.rotateZ(-t * 9 * v); },
  wind(a, t, v = 1) { a.hips.rotateZ(-EASE.in(clamp(t / 1.1)) * 5 * v - Math.max(0, t - 1.1) * 13.6 * v); a.hips.position.y += Math.min(1, t * 1.6) * 1.9; },
  shake(a, t, v = 1) { const s = Math.sin(t * 38), u = Math.sin(t * 38 - .9); a.hips.position.x += s * .5 * v; a.hips.rotateZ(s * .42 * v); a.joints.neck.rotateZ(-u * .3 * v); a.joints.hipL.rotateZ(u * .5 * v); a.joints.hipR.rotateZ(u * .5 * v); a.joints.shoulderL.rotateZ(u * .7 * v); a.joints.shoulderR.rotateZ(u * .7 * v); },
  dance(a, t, v = 1) { const b = t * 2 * Math.PI, s = Math.sin(b), j = a.joints; a.hips.position.y += Math.abs(Math.sin(b)) * .3; a.hips.rotateY(s * .3); j.torso.rotateZ(s * .2 * v); j.neck.rotateZ(-s * .3); j.shoulderL.rotateX(-1.6 - s * 1.2 * v); j.shoulderR.rotateX(-1.6 + s * 1.2 * v); j.shoulderL.rotateZ(.5); j.shoulderR.rotateZ(-.5); j.elbowL.rotateX(-.6); j.elbowR.rotateX(-.6); j.hipL.rotateX(-Math.max(0, s) * .7); j.hipR.rotateX(-Math.max(0, -s) * .7); j.kneeL.rotateX(Math.max(0, s)); j.kneeR.rotateX(Math.max(0, -s)); },
  tremble(a, t) { a.hips.position.x += Math.sin(t * 60) * .03; }, breathe(a, t) { a.joints.torso.rotateX(Math.sin(t * 2.2) * .014); a.joints.neck.rotateX(-Math.sin(t * 2.2) * .02); },
  talk(a, t) { a.joints.neck.rotateX(Math.sin(t * 13) * .035); a.joints.neck.rotateZ(Math.sin(t * 5) * .03); },
};
function makeDog(o) {
  const root = new THREE.Group(), hips = new THREE.Group(), M = mat(o.color ?? '#c98d4a'), W = mat('#fff3dc'), K = mat('#1b1517'); root.add(hips); hips.position.y = 1.5;
  const b = (p, w, h, d, m, x, y, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = true; p.add(q); return q; }; b(hips, 1.5, 1.4, 2.8, M, 0, .1, 0); for (const x of [-.5, .5]) for (const z of [-1, 1]) b(hips, .42, 1.2, .42, W, x, -.95, z); const tail = b(hips, .3, 1.1, .3, M, 0, .9, -1.5); tail.rotation.x = -.6;
  const neck = new THREE.Group(); neck.position.set(0, .8, 1.5); hips.add(neck); b(neck, 1.4, 1.25, 1.2, M, 0, .4, .3); b(neck, .8, .55, .8, W, 0, .1, 1.15); b(neck, .34, .24, .16, K, 0, .32, 1.6); for (const s of [-1, 1]) { b(neck, .34, .9, .5, mat('#7d4f24'), s * .82, .45, .1); b(neck, .24, .32, .08, K, s * .36, .62, .92); b(neck, .09, .1, .1, mat('#fff'), s * .36 + .05, .7, .93); }
  const jaw = new THREE.Group(); jaw.position.set(0, -.2, 1.45); neck.add(jaw);
  return { root, hips, joints: { neck }, jaw, pose() { hips.position.set(0, 1.5, 0); hips.rotation.set(0, 0, 0); neck.rotation.set(0, 0, 0); }, face() {}, ground() {}, dog: true, tail };
}

// A thing with no joints, such as a flying ball.
function makeThing(o) { const root = new THREE.Group(), hips = new THREE.Group(); root.add(hips); hips.add(PROPS[o.prop](o)); root.traverse(m => { m.castShadow = true; }); return { root, hips, joints: {}, pose() { hips.rotation.set(0, 0, 0); }, face() {}, ground() {} }; }

// Smooth acting is on when any shot uses it (keys, path, lookAt, camera keys, moves between shots, mouth). Other scenes draw exactly as before.
export const isSmooth = S => S.smooth ?? !!(S.mouth || S.shots?.some(s => s.in || s.parts || s.props || s.cam.keys || s.cam.punch != null || s.cam.shakeHit || Object.values(s.cast ?? {}).some(c => c.keys || c.path || c.lookAt)));
export async function buildStory(S, scene, sky) {
  const court = S.shots.some(s => !SETS[s.set]) || Object.values(S.actors).some(o => o.look) ? await import('./courtroom.js').catch(() => ({})) : {}; Object.assign(SETS, court.SETS); Object.assign(PROPS, court.PROPS); // sets, props and costumes kept in their own file
  for (const o of Object.values(S.actors)) if (o.look) { const L = court.LOOKS?.[o.look]; if (!L) throw new Error('Unknown look: ' + o.look); for (const k in L) o[k] ??= L[k]; }
  const live = isSmooth(S), cameraman = live && makeCamera(S), acts = {}, faces = {}; if (live) for (const [id, o] of Object.entries(S.actors)) o.id = id;
  const sets = {}, actors = {}, inv = {}; for (const s of S.shots) if (!sets[s.set]) { sets[s.set] = SETS[s.set](); sets[s.set].group.visible = false; scene.add(sets[s.set].group); }
  for (const [id, o] of Object.entries(S.actors)) { const a = actors[id] = o.kind === 'dog' ? makeDog(o) : o.kind === 'prop' ? makeThing(o) : makeActor(o); if (o.look) court.dress(a, o.look); a.root.scale.setScalar(o.scale ?? 1); a.s = o.scale ?? 1; scene.add(a.root); }
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 8, 6), new THREE.MeshStandardMaterial({ color: '#8fd8ff', roughness: .15 }), 70); drops.frustumCulled = false; scene.add(drops); const O = new THREE.Object3D(), P = n => typeof n === 'string' ? POSES[n] : n ?? POSES.stand;
  scene.fog = new THREE.Fog('#fff', 1, 9); const extras = live && makeExtras(S, scene, sets, actors), HEADS = {};
  // Where somebody looks: another actor's face, "cam", or a point.
  const spot = (w, cam) => { if (w == null) return null; if (w === 'cam') return cam.position.clone(); if (Array.isArray(w)) return new THREE.Vector3(...w); const a = actors[w]; if (!a) throw new Error('lookAt: no actor ' + w); a.root.updateMatrixWorld(true); return a.dims ? a.joints.neck.localToWorld(new THREE.Vector3(0, a.dims.head * .6, 0)) : a.hips.getWorldPosition(new THREE.Vector3()); };
  function perform(s, i, u, t, len, cam) {
    const Z = s.still, cold = Z && u >= Z.from && u < Z.to, lost = !Z || u < Z.from ? 0 : cold ? u - Z.from : (Z.to - Z.from) * (1 - clamp((u - Z.to) / .5) ** 2 * (3 - 2 * clamp((u - Z.to) / .5))); // everybody freezes, then catches up
    for (const [id, a] of Object.entries(actors)) { const c = s.cast?.[id]; if (!c || !a.dims || a.still) continue; faces[id] ??= makeFace(a, S.actors[id], S); const m = acts[i + id] ??= makeMotion(a, S.actors[id], { ...c, len }, S); m.place(u - lost, t - lost); extras.hands(a, c, u); extras.costume(a, c, u - lost);
      if (!c.in) { if (a.root.parent !== scene) scene.add(a.root); a.root.scale.setScalar(a.s); if (c.parts?.root) addPart(a.root, c.parts.root, u - lost); } }
    for (const [id, a] of Object.entries(actors)) { const c = s.cast?.[id]; if (!c?.in || !a.dims) continue; const p = actors[c.in]; p.joints[c.hand ?? 'wristR'].add(a.root); a.root.position.set(...(c.at ?? [0, 0, 0])); a.root.rotation.set(...(c.rot ?? [0, 0, 0]).map(v => v * D), 'YXZ'); a.root.scale.setScalar(c.scale ?? a.s / p.s); if (c.parts?.root) addPart(a.root, c.parts.root, u - lost); }
    for (const [id, a] of Object.entries(actors)) {
      const c = s.cast?.[id]; if (!c || !a.dims) continue; const look = Array.isArray(c.lookAt?.[0]) ? c.lookAt : [[0, c.lookAt]], o = S.actors[id], own = cold && !Z.eyes?.includes(id) ? lost : 0, talk = faces[id].talk(t - own);
      const eyes = turnHead(a, look.map(([q, w, o]) => [q, spot(w, cam), o]), u - lost, [talk * 3.2 * Math.sin(t * 9.7 + a.s), talk * 2.5 * Math.sin(t * 4.3), talk * 2.2 * Math.sin(t * 5.9 + 1)]);
      extras.sweat(id, a, c, u); if (!o.doll && (c.face ?? o.face) !== 'none') faces[id].draw(t - own, u - own, [[-9, c.face ?? o.face ?? 'smile'], ...(c.faces ?? [])], eyes, c.blinks); else if (c.face) a.face(c.face);
    }
  }
  const apply = function (t, cam, pick) {
    const shown = pick ?? Math.max(0, S.shots.findLastIndex(s => s.t <= t + 1e-6)), film = t, V = S.shots[shown]; if (V.replay != null) t = V.replay + (t - V.t) * (V.rate ?? 1); // show an earlier moment again, through this shot's camera
    const i = V.replay != null ? S.shots.findLastIndex(s => s.t <= t + 1e-6) : shown, s = S.shots[i], u = t - s.t, len = (S.shots[i + 1]?.t ?? S.duration) - s.t, set = sets[s.set];
    for (const [n, x] of Object.entries(sets)) x.group.visible = n === s.set; set.tick?.(t);
    set.group.traverse(o => { if (o.name) o.visible = o.name[0] === '_' ? !!s.show?.includes(o.name) : !(s.hide ?? []).includes(o.name); });
    sky.material.uniforms.a.value.set(set.sky[0]); sky.material.uniforms.b.value.set(set.sky[1]); scene.fog.color.set(set.fog[0]); scene.fog.near = set.fog[1]; scene.fog.far = set.fog[2];
    if (live) cameraman.put(cam, apply.now = cameraman.state(shown, film)), perform(s, i, u, t, len, cam);
    for (const [id, a] of Object.entries(actors)) {
      const c = s.cast?.[id]; a.root.visible = !!c; if (!c) continue; const acted = live && !!a.dims;
      const to = c.to ?? {}, k = EASE[c.ease ?? 'inOut'](clamp((u - (c.wait ?? 0)) / (c.over ?? len))); if (acted) {} else a.root.position.set(...mixv(c.at ?? [0, 0, 0], to.at ?? c.at ?? [0, 0, 0], k)), a.root.rotation.set(0, mix(c.turn ?? 0, to.turn ?? c.turn ?? 0, k) * D, (c.roll ?? 0) * D), c.path && (acts[i + id] ??= makeMotion({ ...a, dims: DUMMY }, S.actors[id], { ...c, len }, S), a.root.position.set(...acts[i + id].R.pos(u).map(v => v * a.s)), a.root.rotation.set(0, acts[i + id].R.yaw(u) * D, 0));
      if (acted) {} else if (c.in) { scene.attach(a.root); const p = actors[c.in]; p.root.updateMatrixWorld(true); const h = p.dog ? p.jaw : p.joints[c.hand ?? 'wristR']; h.add(a.root); a.root.position.set(...(c.at ?? [0, 0, 0])); a.root.rotation.set(...(c.rot ?? [0, 0, 0]).map(v => v * D)); a.root.scale.setScalar(c.scale ?? a.s); } else if (a.root.parent !== scene) { scene.add(a.root); a.root.scale.setScalar(a.s); }
      if (!acted) { a.pose(P(c.pose), P(to.pose ?? c.pose), k); } let f = c.face; for (const [ft, name] of c.faces ?? []) if (u >= ft) f = name; if (f && !acted) a.face(f);
      for (const [p, [g]] of Object.entries(a.box ?? {})) if (p === 'ball') g.visible = !!c.ball;
      for (const m of c.do ?? []) { const [n, v, after = 0] = Array.isArray(m) ? m : [m]; if (acted && (n === 'breathe' || n === 'talk' || (n === 'walk' && (c.path || c.to?.at)))) continue; if (u >= after) { if (a.dog) { const q = Math.sin(u * 38); a.joints.neck.rotation.set(.1, q * .5, q * .35); a.hips.rotation.z = q * .06; a.tail.rotation.z = Math.sin(u * 22) * .6; } else MOVES[n](a, u - after, v); } }
      acted ? a.shade() : a.ground(); if (c.y != null && !acted) a.root.position.y = c.y; if (c.in || (c.at?.[1] ?? 0) > .4 || (acted && a.root.position.y > .4)) a.noBlob?.();
    }
    if (live) extras.draw(s, u);
    drops.visible = !!s.splash; if (s.splash) { const r = rng(6), [x, y, z] = s.splash.at; for (let n = 0; n < 70; n++) { const a0 = r() * 6.28, v = 4 + r() * 5, life = .5 + r() * .5, q = u - (s.splash.after ?? 0) - r() * .1, w = ((q % life) + life) % life, ang = a0 - Math.floor(q / life) * 2; O.position.set(x + Math.cos(ang) * (1.4 + v * w), y + Math.sin(ang) * (1.4 + v * w) - 9 * w * w, z + (r() - .5) * 3); O.scale.setScalar(q < 0 ? 0 : 1 - w / life * .6); O.updateMatrix(); drops.setMatrixAt(n, O.matrix); } drops.instanceMatrix.needsUpdate = true; }
    const L = set.group.userData.sun; if (live) { sky.position.copy(cam.position); aimSun(L, V.cam.keys ? apply.now.look : new THREE.Vector3(...V.cam.look), V.cam); return; }
    const C = s.cam, E = C.to ?? {}, k = EASE[C.ease ?? 'inOut'](clamp((u - (C.wait ?? 0)) / (C.over ?? len))), at = mixv(C.at, E.at ?? C.at, k), look = mixv(C.look, E.look ?? C.look, k), hh = C.shake ?? .012;
    cam.position.set(at[0] + Math.sin(t * 1.3) * hh * 3, at[1] + Math.sin(t * 1.7 + 1) * hh * 3, at[2]); cam.fov = mix(C.fov ?? 45, E.fov ?? C.fov ?? 45, k); cam.up.set(Math.sin((C.roll ?? 0) * D), Math.cos((C.roll ?? 0) * D), 0); cam.lookAt(...look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    L.target.position.set(...look); L.position.set(...look).add(L.userData.from);
  }; apply.camera = cameraman; apply.actors = actors; apply.acts = acts; return apply;
}
const DUMMY = { head: 1, neck: 0, torsoW: 1, torsoH: 1, torsoD: 1, leg: 1, arm: 1, armLen: 1, foreLen: 1, hand: 1 };
function aimSun(L, look, C) { // close shots get a smaller, sharper shadow map
  const c = L.shadow.camera, wide = L.userData.wide ??= c.right, a = C.keys?.[0][1].at ?? C.at, b = C.keys?.[0][1].look ?? C.look, near = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * Math.tan((C.fov ?? 45) * D / 2) * 1.3 + 3.2, r0 = Math.min(wide, Math.max(5, near));
  if (c.right !== r0) { c.left = c.bottom = -r0; c.right = c.top = r0; c.updateProjectionMatrix(); }
  // move the sun in whole shadow pixels, so shadow edges do not crawl when the camera moves
  const z = L.userData.from.clone().normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), q = (L.shadow.camera.right - L.shadow.camera.left) / L.shadow.mapSize.x, r = a => Math.round(look.dot(a) / q) * q, p = x.multiplyScalar(r(x)).add(y.multiplyScalar(r(y))).addScaledVector(z, look.dot(z)); L.target.position.copy(p); L.position.copy(p).add(L.userData.from);
}
// One word at a time, bold with a dark edge, with a small pop.
export function caption(ctx, W, H, t, words) {
  const i = words.findLastIndex(w => w.t <= t); if (i < 0) return; const w = words[i], end = Math.min(words[i + 1]?.t ?? 1e9, w.end + .25); if (t > end) return;
  const k = clamp((t - w.t) / .09), size = W * .105 * (.8 + .2 * EASE.back(k)); ctx.save(); ctx.translate(W / 2, H * (w.y ?? .7)); ctx.font = `900 ${size}px "Arial Black",Arial,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const f = Math.min(1, W * .9 / ctx.measureText(w.word).width); ctx.scale(f, f); ctx.lineJoin = 'round'; ctx.lineWidth = size * .24; ctx.strokeStyle = '#120a08'; ctx.strokeText(w.word, 0, 0); ctx.fillStyle = w.color ?? '#fff'; ctx.fillText(w.word, 0, 0); ctx.restore();
}
