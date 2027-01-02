// The smooth-story camera: spring keys, hand-held drift, punches, hits, moves between shots, and the final picture pass.
import * as THREE from 'three';
import { spring, hash } from './motion.js';
import { EASE, clamp } from './util.js';

const D = Math.PI / 180, mix = (a, b, k) => a + (b - a) * k, vec = a => new THREE.Vector3(...a), F = ['at', 'look', 'fov', 'roll'];
const sway = (t, p) => Math.sin(t * .9 + p) * .5 + Math.sin(t * 2.17 + p * 2.3) * .3 + Math.sin(t * 4.3 + p * .7) * .12;
const list = x => x == null ? [] : Array.isArray(x) ? x.map(v => Array.isArray(v) ? v : typeof v === 'object' ? [v.t, v.by, v.hold] : [v]) : [[x.t ?? x, x.by, x.hold]];
const TRANS = { whip: .36, zoom: .4, slide: .4, match: .5 };

export function makeCamera(S) {
  const len = i => (S.shots[i + 1]?.t ?? S.duration) - S.shots[i].t;
  function base(i, u) { // where the camera stands in shot i, u seconds in
    const C = S.shots[i].cam, out = {}; let from = { at: C.at, look: C.look, fov: C.fov ?? 45, roll: C.roll ?? 0 };
    if (C.keys) { const K = C.keys; from = { ...from, ...K[0][1] }; for (const f of F) out[f] = from[f]; let p = from; for (const [t, v, o = {}] of K.slice(1)) { const q = { ...p, ...v }, k = o.over ? (x => x * x * x * (x * (6 * x - 15) + 10))(clamp((u - t) / o.over)) : (sp => o.antic ? (1 + o.antic) * spring(u - t - .15, sp, o.bounce ?? 0) - o.antic * spring(u - t, sp * 1.2, 0) : spring(u - t, sp, o.bounce ?? 0))((o.speed ?? 1) * .55); for (const f of F) out[f] = Array.isArray(out[f]) ? out[f].map((z, n) => z + (q[f][n] - p[f][n]) * k) : out[f] + (q[f] - p[f]) * k; p = q; } }
    else { const E = C.to ?? {}, k = EASE[C.ease ?? 'inOut'](clamp((u - (C.wait ?? 0)) / (C.over ?? len(i)))); for (const f of F) { const a = from[f], b = E[f] ?? a; out[f] = Array.isArray(a) ? a.map((v, n) => mix(v, b[n], k)) : mix(a, b, k); } }
    return out;
  }
  const local = s => { const a = vec(s.at), d = vec(s.look).sub(a), L = d.length(), z = d.clone().normalize(), x = z.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(); return { a, L, z, x, y: x.clone().cross(z), yaw: Math.atan2(-z.x, -z.z), pitch: Math.asin(z.y) }; };
  // Full state at film time t for shot i: position, direction (yaw, pitch, roll in radians) and lens.
  function state(i, t, carry = true) {
    const s = S.shots[i], u = t - s.t, b = base(i, u), L = local(b), ph = hash(i + s.set) % 97, hand = s.cam.hand ?? (s.cam.shake != null ? s.cam.shake / .012 * .35 : .35); let roll = b.roll * D, zoom = 0;
    L.a.addScaledVector(L.x, sway(t, ph) * .05 * hand).addScaledVector(L.y, sway(t, ph + 31) * .04 * hand); L.yaw += sway(t * .8, ph + 7) * .5 * hand * D; L.pitch += sway(t * .8, ph + 19) * .45 * hand * D; roll += sway(t * .6, ph + 3) * .35 * hand * D;
    for (const [t0, by, hold] of list(s.cam.punch)) { const k = spring(u - t0, 1.9, .42) - (hold ? spring(u - t0 - hold, .9, 0) : 0); zoom += k * -Math.log(1 - (by ?? .28)); }
    for (const [t0, p] of list(s.cam.shakeHit)) { const x = u - t0; if (x > 0 && x < 1.2) { const e = Math.exp(-x * 7.5) * (1 - Math.exp(-x * 45)) * (p ?? 1) * D; L.pitch += e * 3.4 * Math.sin(x * 62); L.yaw += e * 1.6 * Math.sin(x * 47 + 1); roll += e * 2 * Math.sin(x * 39 + .5); } }
    const M = s.in, N = S.shots[i + 1]?.in, aspect = S.size[0] / S.size[1], wide = f => 2 * Math.atan(Math.tan(f * D / 2) * aspect);
    const end = S.shots[i + 1]?.t ?? 1e9, turn = (o, k) => { const d = o.dir ?? 'right', A = (d === 'up' || d === 'down' ? b.fov * D : wide(b.fov)) * (o.by ?? 1.15) * k; if (d === 'up' || d === 'down') L.pitch += d === 'up' ? A : -A; else L.yaw += d === 'right' ? -A : A; };
    if (N && t < end) { const h = (N.dur ?? TRANS[N.type]) / 2, k = clamp((t - end + h) / h); if (N.type === 'whip') turn(N, k * k * k); if (N.type === 'zoom') zoom += k * k * k * (N.by ?? .95); }
    if (M) { const d = M.dur ?? TRANS[M.type], k = 1 - clamp(u / (d / 2)); if (M.type === 'whip') turn(M, -k * k * k); if (M.type === 'zoom') zoom -= k * k * k * (M.by ?? .95) * .75;
      if (carry && M.type === 'match' && i) { const h = .03, p = state(i - 1, s.t - 1e-4, false), q = state(i - 1, s.t - h, false), c = d * .5, e = -c * Math.exp(-u / c) / h, w = L.L / p.L, v = p.pos.clone().sub(q.pos); L.a.addScaledVector(L.x, v.dot(p.x) * e * w).addScaledVector(L.y, v.dot(p.y) * e * w).addScaledVector(L.z, v.dot(p.z) * e * w); L.yaw += (((p.yaw - q.yaw + 9.42478) % 6.28319) - 3.14159) * e; L.pitch += (p.pitch - q.pitch) * e; zoom += (p.zoom - q.zoom) * e; } }
    return { pos: L.a, yaw: L.yaw, pitch: L.pitch, roll, zoom, fov: 2 * Math.atan(Math.tan(b.fov * D / 2) * Math.exp(-zoom)) / D, L: L.L, x: L.x, y: L.y, z: L.z, look: vec(b.look) };
  }
  const E = new THREE.Euler(), put = (cam, s) => { cam.position.copy(s.pos); cam.quaternion.setFromEuler(E.set(s.pitch, s.yaw, s.roll, 'YXZ')); cam.fov = clamp(s.fov, 3, 120); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); return cam; };
  const c2 = new THREE.PerspectiveCamera(50, S.size[0] / S.size[1], .1, 2000);
  // How the picture of `cam` must slide, turn and grow to look as it did at time t. Gives the blur its direction.
  function drift(cam, i, t, L) { put(c2, state(i, t)); const p = (x, y) => { const d = new THREE.Vector3(x, y, .5).unproject(c2).sub(c2.position).normalize().multiplyScalar(L).add(c2.position).project(cam); return [d.x / 2 + .5, d.y / 2 + .5]; }, o = p(0, 0), a = p(0, .2), asp = S.size[0] / S.size[1], dx = (a[0] - o[0]) * asp, dy = a[1] - o[1]; return new THREE.Vector4(o[0] - .5, o[1] - .5, Math.atan2(dx, dy), .1 / Math.hypot(dx, dy)); }
  return { state, put, blur(cam, i, t, s) {
    const z = S.shots[i], n = S.shots[i + 1], near = (o, d) => o && (o.type === 'whip' || o.type === 'zoom') && d < (o.dur ?? TRANS[o.type]) / 2, h = near(n?.in, n?.t - t) || near(z.in, t - z.t) ? 1 / 75 : 1 / 240, lo = Math.max(t - h, z.t), hi = Math.min(t + h, (n?.t ?? 1e9) - 1e-5), A = drift(cam, i, lo, s.L), B = drift(cam, i, hi, s.L), m = Math.max(Math.hypot(A.x - B.x, A.y - B.y), Math.abs(Math.log(A.w / B.w)) * .5, Math.abs(A.z - B.z) * .4);
    const k = clamp((m - .004) / .006), I = new THREE.Vector4(0, 0, 0, 1); return [I.clone().lerp(A, k), I.clone().lerp(B, k), m];
  }, slide(t) { const i = S.shots.findLastIndex(s => s.t <= t + 1e-6), M = S.shots[i]?.in; if (M?.type !== 'slide' || i < 1) return null; const d = M.dur ?? TRANS.slide, x = (t - S.shots[i].t) / d; if (x >= 1) return null; const e = k => k * k * k * (k * (6 * k - 15) + 10), v = { left: [1, 0], right: [-1, 0], up: [0, -1], down: [0, 1] }[M.dir ?? 'left']; return { from: i - 1, k: e(x), v, speed: (e(Math.min(1, x + .01 / d)) - e(Math.max(0, x - .01 / d))) }; } };
}

// Final picture: camera blur, sliding shots, colour grade with a cheap glow, then the words on top, never blurred.
const SHADER = `varying vec2 v;uniform sampler2D pic,pic2,over,glow,glow2;uniform vec4 A,B;uniform vec3 slide,split;uniform vec2 px;uniform float asp,grade,soft,blurS,words;uniform int n;
  vec2 warp(vec2 p,vec4 m){p=p-.5;p.x*=asp;float s=sin(m.z),c=cos(m.z);p=mat2(c,-s,s,c)*p/m.w;p.x/=asp;return p+.5+m.xy;}
  vec3 srgb(vec3 c){c=clamp(c,0.,1.);vec3 a=sqrt(c),b=sqrt(a),d=sqrt(b);return max(.662002687*a+.68412206*b-.323583601*d-.022541147*c,0.);}
  vec2 fold(vec2 p){return 1.-abs(1.-mod(p,2.));}
  vec3 get(vec2 p){if(slide.z>.0){vec2 q=p-slide.xy*(1.-slide.z);if(all(greaterThanEqual(q,vec2(0.)))&&all(lessThan(q,vec2(1.))))return texture2D(pic,q).rgb;q=p+slide.xy*slide.z;return texture2D(pic2,fold(q)).rgb;}return texture2D(pic,fold(p)).rgb;}
  vec3 shine(vec2 p){if(slide.z>.0){vec2 q=p-slide.xy*(1.-slide.z);if(all(greaterThanEqual(q,vec2(0.)))&&all(lessThan(q,vec2(1.))))return texture2D(glow,q).rgb;return texture2D(glow2,fold(p+slide.xy*slide.z)).rgb;}return texture2D(glow,p).rgb;}
  vec3 one(vec2 p){if(split.x==0.)return srgb(get(p));return srgb(vec3(get(p-vec2(split.x,0.)).r,get(p).g,get(p+vec2(split.x,0.)).b));}
  void main(){vec3 c=vec3(0.);
    if(n<2&&split.x==0.){vec3 m=slide.z>.0?get(v):texture2D(pic,v).rgb;if(px.x>0.){vec3 a=slide.z>.0?get(v+px)+get(v-px):texture2D(pic,v+px).rgb+texture2D(pic,v-px).rgb;m=clamp(m+(m-a*.5)*.4,m*.6,m*1.5);}c=srgb(m);}else if(n<2)c=one(v);
    else{float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));for(int i=0;i<20;i++){if(i>=n)break;float k=(float(i)+j)/float(n),a=float(i)*2.4;vec2 q=warp(v+slide.xy*blurS*(k-.5)+soft*sqrt(k)*vec2(cos(a)/asp,sin(a)),mix(A,B,k));c+=split.x==0.?min(get(q),1.5):one(q);}c/=float(n);if(split.x==0.)c=srgb(c);}
    if(split.y>0.){float g=dot(c,vec3(.33));c=mix(c,mix(vec3(g),c,1.6)*.92,split.y);}
    if(grade>0.){vec3 b=shine(v)*12.;float g=dot(c,vec3(.3,.59,.11));vec2 q=v-.5;vec3 e=clamp(mix(vec3(g),c,1.16)+min(b,vec3(4.))*.07,0.,1.);e=mix(e,e*e*(3.-2.*e),.35)*(1.-dot(q,q)*.75);c=mix(c,e,grade);}
    if(words>0.){vec4 o=texture2D(over,v);c=mix(c,o.rgb,o.a);}gl_FragColor=vec4(c,1.);}`;
const GLOW = 'varying vec2 v;uniform sampler2D pic;uniform float asp;void main(){vec3 b=vec3(0.);for(int i=0;i<12;i++){float a=float(i)*2.4,d=.006+.0022*float(i);b+=clamp(texture2D(pic,v+d*vec2(cos(a)/asp,sin(a))).rgb-.8,0.,1.);}gl_FragColor=vec4(b/12.,1.);}';
const VERT = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function makeFilm(S, renderer, scene, cam, over, apply) {
  const [W, H] = S.size, q = S.quality ?? .75, rt = () => new THREE.WebGLRenderTarget(Math.round(W * q), Math.round(H * q), { samples: 4, type: THREE.HalfFloatType }), a = rt(), small = new THREE.WebGLRenderTarget(Math.round(W / 6), Math.round(H / 6), { type: THREE.HalfFloatType }), small2 = small.clone(); let b; const C = apply.camera, flat = new THREE.Camera(), u = v => ({ value: v });
  const U = { pic: u(a.texture), pic2: u(a.texture), over: u(over), glow: u(small.texture), glow2: u(small.texture), A: u(new THREE.Vector4()), B: u(new THREE.Vector4()), slide: u(new THREE.Vector3()), split: u(new THREE.Vector3()), px: u(new THREE.Vector2()), asp: u(W / H), grade: u(S.grade ?? 0), soft: u(0), blurS: u(0), words: u(0), n: u(1) };
  const quad = (fragmentShader, uniforms) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false }))); return s; }, last = quad(SHADER, U), glow = quad(GLOW, { pic: U.pic, asp: U.asp });
  const shot = (i, t, to) => { apply(t, cam, i); renderer.setRenderTarget(to); renderer.render(scene, cam); };
  return (t, { text = false, split = [0, 0, 0], soft = 0, shakeA, shakeB }) => {
    const s = C.slide(t), i = Math.max(0, S.shots.findLastIndex(z => z.t <= t + 1e-6)); if (s) { b ??= rt(); shot(s.from, t, b); U.pic2.value = b.texture; U.slide.value.set(...s.v, Math.max(1e-4, s.k)); U.blurS.value = s.speed * .5; } else { U.slide.value.set(0, 0, 0); U.blurS.value = 0; }
    shot(i, t, a); const [A, B, m] = C.blur(cam, i, t, apply.now), hit = shakeA && !(shakeA.every((v, k) => v === (k === 3 ? 1 : 0)) && shakeB.every((v, k) => v === (k === 3 ? 1 : 0)));
    if (hit) for (const [X, k] of [[A, shakeA], [B, shakeB]]) { X.x += k[0]; X.y += k[1]; X.z += k[2]; X.w *= k[3]; }
    U.A.value.copy(A); U.B.value.copy(B); const on = m > .004 || soft > 0 || hit || U.blurS.value > .003; U.n.value = on ? Math.round(clamp(m * 90, 8, 20)) : 1; U.split.value.set(...split); U.soft.value = soft; U.words.value = text ? 1 : 0; U.px.value.set(...(q < 1 ? [1 / (W * q), 1 / (H * q)] : [0, 0]));
    if (U.grade.value > 0) { renderer.setRenderTarget(small); renderer.render(glow, flat); if (s) { U.pic.value = b.texture; U.glow2.value = null; renderer.setRenderTarget(small2); renderer.render(glow, flat); U.pic.value = a.texture; U.glow2.value = small2.texture; } } renderer.setRenderTarget(null); renderer.render(last, flat);
  };
}
// A lighter soft shadow for software drawing: 4 blended samples in place of 17.
export function lightShadows() { const k = 'shadowmap_pars_fragment', c = THREE.ShaderChunk[k], a = c.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = c.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', a); if (a > 0 && b > 0) THREE.ShaderChunk[k] = c.slice(0, a) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
    vec2 uv=shadowCoord.xy*shadowMapSize-.5,f=fract(uv);uv=(floor(uv)+.5)/shadowMapSize;vec2 e=1./shadowMapSize;
    shadow=mix(mix(texture2DCompare(shadowMap,uv,shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(e.x,0.),shadowCoord.z),f.x),mix(texture2DCompare(shadowMap,uv+vec2(0.,e.y),shadowCoord.z),texture2DCompare(shadowMap,uv+e,shadowCoord.z),f.x),f.y);
  ` + c.slice(b); }
