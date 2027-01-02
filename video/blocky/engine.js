// Builds a scene from JSON and draws any moment of it: seek(t). See README.md for the format.
import * as THREE from 'three';
import { makeActor, JOINTS } from './rig.js';
import { OVERLAYS, POST } from './fx.js';
import { rng, EASE, clamp } from './util.js';
import { buildStory, caption, isSmooth } from './story.js';
import { makeFilm, lightShadows } from './camera.js';
import { TOP, headShots } from './extras.js'; Object.assign(OVERLAYS, TOP);

const D = Math.PI / 180, lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

function baseplate(f) { // checkered studio floor: thick lines round each tile, thin lines round each cell. at: any tile corner
  const c = document.createElement('canvas'), N = c.width = c.height = 2048, g = c.getContext('2d'), T = N / 2, C = T / f.cells;
  g.fillStyle = f.dark; g.fillRect(0, 0, N, N); g.fillStyle = f.light; g.fillRect(0, 0, T, T); g.fillRect(T, T, T, T);
  g.fillStyle = f.line; g.globalAlpha = .85; const thin = N * .004;
  for (let i = 1; i < f.cells * 2; i++) { g.fillRect(i * C - thin / 2, 0, thin, N); g.fillRect(0, i * C - thin / 2, N, thin); }
  g.globalAlpha = 1; const fat = N * .013; for (const p of [0, T, N]) { g.fillRect(p - fat / 2, 0, fat, N); g.fillRect(0, p - fat / 2, N, fat); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  const rep = 900, size = rep * f.cell * f.cells * 2; t.repeat.set(rep, rep);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: t, roughness: .95 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  const g2 = new THREE.Group(); g2.add(m); g2.rotation.y = (f.turn ?? 0) * D; g2.position.set(f.at?.[0] ?? 0, 0, f.at?.[1] ?? 0); return g2;
}

export async function load(S) {
  const [W, H] = S.size, live = !!S.shots && isSmooth(S), renderer = new THREE.WebGLRenderer({ antialias: !live, preserveDrawingBuffer: true });
  renderer.setSize(W, H); document.body.appendChild(renderer.domElement);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (live) lightShadows(); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, W / H, .1, 2000), story = !!S.shots, w = S.world ?? { sky: { top: '#fff', horizon: '#fff', spread: 32 } };
  S.fx ??= []; S.sounds ??= [];
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(w.sky.top) }, b: { value: new THREE.Color(w.sky.horizon) }, k: { value: Math.sin(w.sky.spread * D) } },
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;uniform vec3 a,b;uniform float k;void main(){gl_FragColor=vec4(mix(b,a,clamp(normalize(p).y/k,0.,1.)),1.);\n#include <colorspace_fragment>\n}' }));
  scene.add(sky); const actors = {}; let apply;
  if (story) apply = await buildStory(S, scene, sky); else {
  scene.add(baseplate(w.floor)); scene.fog = new THREE.Fog(w.fog.color, w.fog.from, w.fog.to);
  const sun = new THREE.DirectionalLight(w.sun.color, w.sun.power); sun.position.set(...w.sun.from).multiplyScalar(20); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 }); sun.shadow.radius = w.sun.soft ?? 5; sun.shadow.normalBias = .03;
  scene.add(sun, new THREE.HemisphereLight(w.ambient.sky, w.ambient.ground, w.ambient.power));
  if (w.fill) { const l = new THREE.DirectionalLight(w.fill.color, w.fill.power); l.position.set(...w.fill.from); scene.add(l); }
  for (const [id, o] of Object.entries(S.actors)) { const a = actors[id] = makeActor(o); a.root.position.set(...(o.at ?? [0, 0, 0])); a.root.rotation.y = (o.facing ?? 0) * D; scene.add(a.root); }
  }

  // post pass
  const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType }), wide = rt.clone(), ov = document.createElement('canvas'); ov.width = W; ov.height = H;
  wide.setSize(Math.round(W * 1.6), Math.round(H * 1.6)); // while shaking, film a wider picture so its edges never show
  const ctx = ov.getContext('2d'), ovT = new THREE.CanvasTexture(ov); ovT.premultiplyAlpha = false;
  const U = { pic: { value: rt.texture }, over: { value: ovT }, A: { value: new THREE.Vector4() }, B: { value: new THREE.Vector4() }, split: { value: new THREE.Vector3() }, asp: { value: W / H }, grade: { value: S.grade ?? 0 }, margin: { value: 1 }, soft: { value: 0 } };
  const post = new THREE.Scene(); post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, ...POST, depthTest: false }))); const flat = new THREE.Camera();

  if (live) { ovT.generateMipmaps = false; ovT.minFilter = THREE.LinearFilter; } if (live) scene.traverse(l => { if (l.isDirectionalLight) l.shadow.mapSize.set(1024, 1024); }); const film = live && makeFilm(S, renderer, scene, cam, ovT, apply);
  const icons = S.fx.filter(f => f.type === 'icons'), heads = live && icons.length ? headShots(S, renderer, scene, sky, apply, icons.flatMap(f => f.list)) : {}, eye = new THREE.PerspectiveCamera(50, W / H, .1, 2000);
  const poseOf = p => typeof p === 'string' ? S.poses[p] ?? {} : p;
  function setCamera(c) { cam.position.set(...c.at); cam.fov = c.fov; cam.rotation.set(c.pitch * D, c.yaw * D, (c.roll ?? 0) * D, 'YXZ'); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); }
  const mixCam = (a, b, k) => ({ at: lerp(a.at, b.at, k), ...Object.fromEntries(['fov', 'pitch', 'yaw', 'roll'].map(n => [n, (a[n] ?? 0) + ((b[n] ?? 0) - (a[n] ?? 0)) * k])) });
  const active = t => S.fx.filter(f => t >= f.t - 1e-6 && t < f.t + f.dur - 1e-6);
  // Shake is a pure function of time, so its speed gives the motion blur.
  function shake(t) {
    const m = [0, 0, 0, 1];
    for (const f of S.fx) if (f.type === 'shake' && t >= f.t && t < f.t + f.dur) {
      const k = (t - f.t) / f.dur, env = f.fade === 'in' ? k : f.fade === 'out' ? 1 - k : Math.sin(Math.PI * clamp(k)) ** .5, u = (t - f.t) * (f.rate ?? 9), i = Math.floor(u), s = u - i, e = s * s * (3 - 2 * s);
      const at = n => { const r = rng((f.seed ?? 1) * 1000 + n * 77); r(); return [r() - .5, r() - .5, r() - .5, r()]; }, a = at(i), b = at(i + 1), v = lerp(a, b, e), p = (f.power ?? 1) * env;
      m[0] += v[0] * .08 * p; m[1] += v[1] * .1 * p; m[2] += v[2] * .3 * p; m[3] += v[3] * .12 * p;
    }
    return m;
  }
  function seek(t) {
    if (live) {} else if (story) { apply(t, cam); sky.position.copy(cam.position); } else {
    const cut = S.camera.filter(k => k.t <= t + 1e-6).at(-1), next = S.camera.find(k => k.t > t + 1e-6);
    setCamera(next?.glide ? mixCam(cut, next, EASE[next.ease ?? 'inOut']((t - cut.t) / (next.t - cut.t))) : cut);
    for (const [id, a] of Object.entries(actors)) {
      let from = {}, to = {}, k = 1;
      for (const s of S.timeline.filter(s => s.actor === id && s.t <= t + 1e-6)) { if (s.pose) { from = to; to = poseOf(s.pose); k = s.dur ? EASE[s.ease ?? 'inOut'](clamp((t - s.t) / s.dur)) : 1; } if (s.face) a.face(s.face); }
      a.pose(from, to, k); a.ground();
      if (S.actors[id].breathe) { const b = Math.sin(t * 2.2) * S.actors[id].breathe; a.joints.torso.rotateX(b * .012); a.joints.neck.rotateX(-b * .014); }
    }
    }
    const frame = Math.round(t * S.fps); ctx.clearRect(0, 0, W, H); const on = active(t); let split = 0, tint = 0, soft = 0;
    for (const f of on) {
      const k = (t - f.t) / f.dur;
      if (OVERLAYS[f.type]) OVERLAYS[f.type](ctx, W, H, k, { ...f, frame, heads, now: t, time: t - f.t, project: p => { const c = live ? apply.camera.put(eye, apply.camera.state(Math.max(0, S.shots.findLastIndex(s => s.t <= t + 1e-6)), t)) : cam, v = new THREE.Vector3(...p).project(c); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; } });
      if (f.type === 'split') { split += (f.by ?? .02) * (f.steady ? 1 : [.5, 1.5, .95][frame % 3]); tint = f.tint ?? .5; } if (f.type === 'soft') soft = f.by ?? .006;
    }
    if (S.words) caption(ctx, W, H, t, S.words);
    if (live) { const words = S.words?.some(w => t >= w.t && t <= w.end + .3), marks = on.some(f => OVERLAYS[f.type]); if (words || marks) ovT.needsUpdate = true; return film(t, { text: words || marks, split: [split, tint, 0], soft, shakeA: shake(t - .5 / S.fps), shakeB: shake(t + .5 / S.fps) }); }
    ovT.needsUpdate = true;    U.split.value.set(split, tint, 0); U.soft.value = soft;
    U.A.value.set(...shake(t - .5 / S.fps)); U.B.value.set(...shake(t + .5 / S.fps));
    const M = S.fx.some(f => f.type === 'shake' && t > f.t - .1 && t < f.t + f.dur + .1) ? 1.7 : 1, buf = M > 1 ? wide : rt;
    if (M > 1) { cam.fov = 2 * Math.atan(Math.tan(cam.fov * D / 2) * M) / D; cam.updateProjectionMatrix(); }
    U.margin.value = M; U.pic.value = buf.texture; renderer.setRenderTarget(buf); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(post, flat);
  }

  // Find the camera or a pose from points read off a frame: {find:"camera"|"pose", actor, pose, points:{"head:+-+":[x,y]}, floor:["footL:0-0"], horizon:y, upright:["mug"], near:[["mug:0+0","head:0-+"]]}
  function fit(q) {
    const a = actors[q.actor ?? Object.keys(actors)[0]], [iw, ih] = q.image ?? [W, H]; let x, set, weak;
    if (q.find === 'camera') {
      const c = { ...S.camera[0], ...q.start }; x = [...c.at, c.yaw / 20, c.pitch / 20]; if (!q.fov) x.push(c.fov / 20); weak = .002; const lens = v => q.fov ?? v[5] * 20; set = v => setCamera({ at: v.slice(0, 3), yaw: v[3] * 20, pitch: v[4] * 20, fov: lens(v) }); set.lens = lens; a.pose(poseOf(q.pose ?? {}));
    } else {
      const p = q.start ?? poseOf(q.pose), free = q.free ?? ['move', 'turn', ...JOINTS]; setCamera(S.camera[0]); weak = q.weak ?? .6;
      x = free.flatMap(n => (p[n] ?? [0, 0, 0]).map(v => n === 'move' ? v : v / 40));
      const toPose = v => Object.assign({ ...p }, Object.fromEntries(free.map((n, i) => [n, v.slice(i * 3, i * 3 + 3).map(z => n === 'move' ? z : z * 40)])));
      set = v => a.pose(toPose(v)); set.out = toPose;
    }
    const x0 = [...x], v3 = new THREE.Vector3(), res = v => {
      set(v); const r = [];
      for (const [id, [px, py]] of Object.entries(q.points)) { v3.copy(a.landmark(id)).project(cam); r.push(((v3.x + 1) / 2 - px / iw) * 100 * iw / ih, ((1 - v3.y) / 2 - py / ih) * 100); }
      for (const id of q.floor ?? []) r.push(a.landmark(id).y * 12);
      for (const [m, n] of q.near ?? []) { const u = a.landmark(m), l = a.landmark(n); r.push((u.x - l.x) * 12, (u.y - l.y) * 12, (u.z - l.z) * 12); }
      for (const id of q.upright ?? []) { const u = a.landmark(id + ':0+0'), l = a.landmark(id + ':0-0'); r.push((u.x - l.x) * 40, (u.z - l.z) * 40, u.y < l.y ? 40 : 0); }
      if (q.horizon != null) { v3.set(cam.position.x - Math.sin(cam.rotation.y) * 1e5, 0, cam.position.z - Math.cos(cam.rotation.y) * 1e5).project(cam); r.push(((1 - v3.y) / 2 - q.horizon / ih) * 200); }
      v.forEach((z, i) => r.push((z - x0[i]) * weak)); return r;
    };
    const cost = r => r.reduce((s, z) => s + z * z, 0); let r = res(x), lam = 1;
    for (let it = 0; it < (q.steps ?? 150); it++) { // Levenberg-Marquardt with numeric slopes
      const n = x.length, J = x.map((_, i) => { const y = [...x]; y[i] += 1e-4; return res(y).map((z, m) => (z - r[m]) / 1e-4); });
      const M = J.map((a, i) => [...J.map((b, k) => a.reduce((s, z, m) => s + z * b[m], 0) * (i === k ? 1 + lam : 1) + (i === k ? 1e-9 : 0)), -a.reduce((s, z, m) => s + z * r[m], 0)]);
      for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let m = i; m <= n; m++) M[k][m] -= f * M[i][m]; } }
      const y = x.map((z, i) => z + M[i][n] / M[i][i]), ry = res(y);
      if (cost(ry) < cost(r)) { x = y; r = ry; lam *= .4; } else if ((lam *= 4) > 1e9) break;
    }
    set(x); const px = {}; for (const [id, [u, v]] of Object.entries(q.points)) { v3.copy(a.landmark(id)).project(cam); px[id] = +Math.hypot((v3.x + 1) / 2 * iw - u, (1 - v3.y) / 2 * ih - v).toFixed(1); }
    const R = z => +z.toFixed(2), out = q.find === 'camera' ? { at: x.slice(0, 3).map(z => +z.toFixed(3)), yaw: R(x[3] * 20), pitch: R(x[4] * 20), fov: R(set.lens(x)) }
      : Object.fromEntries(Object.entries(set.out(x)).map(([k, v]) => [k, v.map(R)]).filter(([, v]) => v.some(z => Math.abs(z) > .05)));
    return { result: out, pixelsOff: px };
  }
  // Where on the floor is this pixel? Use it to line up floor tiles and place things.
  function ground([px, py]) { setCamera(S.camera[0]); const d = new THREE.Vector3(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(cam).sub(cam.position), k = -cam.position.y / d.y; return [cam.position.x + d.x * k, cam.position.z + d.z * k].map(z => +z.toFixed(2)); }
  return { seek, fit, ground, S, apply, cam, renderer, png: () => renderer.domElement.toDataURL('image/png'), jpg: () => renderer.domElement.toDataURL('image/jpeg', .97) };
}
