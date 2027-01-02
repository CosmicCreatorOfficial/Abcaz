// The blocky character: parts, joints, clothes, hats and props. Units are studs. Faces +z, its left is +x.
import * as THREE from 'three';
import { rng } from './util.js';

const D = Math.PI / 180;
export const JOINTS = ['torso', 'neck', 'shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR', 'hipL', 'kneeL', 'ankleL', 'hipR', 'kneeR', 'ankleR'];

export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o });
export function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// Skin a stack of rounded-square rings [y, width, depth, xShift, zShift] into one smooth solid. n: 2 = round, 8 = boxy.
function loft(rings, material, n = 5, seg = 40, lid = true) {
  const pos = [], uv = [], idx = [], y0 = rings[0][0], y1 = rings.at(-1)[0], sg = v => Math.sign(v) * Math.abs(v) ** (2 / n);
  rings.forEach(([y, w, d, x = 0, z = 0]) => {
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2;
      pos.push(x + sg(Math.sin(a)) * w / 2, y, z + sg(Math.cos(a)) * d / 2); uv.push(i / seg, (y - y0) / (y1 - y0));
    }
  });
  const S = seg + 1;
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * S + i, b = a + S; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  if (lid) for (const [r, flip] of [[0, 1], [rings.length - 1, 0]]) {
    const [y, , , x = 0, z = 0] = rings[r], c = pos.length / 3; pos.push(x, y, z); uv.push(.5, r ? 1 : 0);
    for (let i = 0; i < seg; i++) { const a = r * S + i; flip ? idx.push(c, a + 1, a) : idx.push(c, a, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

const cloth = (base, dark, light, seed = 1) => (c, w, h) => { // woven, washed-out fabric
  const r = rng(seed); c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    const x = r() * w, y = r() * h, R = (0.05 + r() * .16) * w, g = c.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, r() < .5 ? light : dark); g.addColorStop(1, 'transparent'); c.globalAlpha = .16; c.fillStyle = g; c.fillRect(x - R, y - R, 2 * R, 2 * R);
  }
  c.globalAlpha = .13;
  for (let i = 0; i < w * 3; i++) { c.fillStyle = r() < .5 ? light : dark; c.fillRect(r() * w, r() * h, 1, 4 + r() * 22); c.fillRect(r() * w, r() * h, 3 + r() * 14, 1); }
  c.globalAlpha = 1;
};

const FACES = {
  smile(c, w) { // eyes and a lopsided grin
    c.fillStyle = c.strokeStyle = '#17181c'; c.lineCap = 'round';
    for (const x of [.36, .64]) { c.beginPath(); c.ellipse(x * w, .42 * w, .035 * w, .075 * w, 0, 0, 7); c.fill(); }
    c.lineWidth = .026 * w; c.beginPath(); c.moveTo(.33 * w, .62 * w); c.bezierCurveTo(.4 * w, .82 * w, .6 * w, .84 * w, .68 * w, .62 * w); c.stroke();
    c.beginPath(); c.moveTo(.56 * w, .765 * w); c.quadraticCurveTo(.64 * w, .8 * w, .655 * w, .7 * w); c.lineTo(.68 * w, .64 * w); c.fill();
  },
  shock(c, w) {
    c.fillStyle = '#17181c'; for (const x of [.34, .66]) { c.beginPath(); c.arc(x * w, .42 * w, .06 * w, 0, 7); c.fill(); }
    c.beginPath(); c.ellipse(.5 * w, .74 * w, .08 * w, .11 * w, 0, 0, 7); c.fill();
  },
  none() {},
  // Big glossy story eyes: [eyelid 0-1, brow tilt, mouth]
  ...Object.fromEntries(Object.entries({ happy: [0, 0, 'grin'], flat: [0, 0, 'line'], bored: [.52, 0, 'line'], worry: [0, .5, 'wobble'], shout: [0, .6, 'open'], sleep: [1, 0, 'small'], evil: [.18, -.6, 'smirk'], glee: [1, .2, 'open'], fine: [.3, .15, 'line'] }).map(([n, [lid, brow, mouth]]) => [n, (c, w) => {
    const K = '#1b1517'; c.lineCap = 'round'; c.strokeStyle = c.fillStyle = K;
    for (const s of [-1, 1]) {
      const x = (.5 + s * .19) * w, y = .42 * w; c.lineWidth = .03 * w;
      if (lid === 1) { c.beginPath(); c.arc(x, y - .02 * w, .075 * w, n === 'glee' ? Math.PI : 0, n === 'glee' ? 0 : Math.PI); c.stroke(); } else {
        c.save(); c.beginPath(); c.rect(x - .2 * w, y - .12 * w + lid * .24 * w, .4 * w, .5 * w); c.clip(); c.fillStyle = K; c.beginPath(); c.ellipse(x, y, .068 * w, .115 * w, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + .022 * w, y - .045 * w, .026 * w, 0, 7); c.arc(x - .02 * w, y + .05 * w, .013 * w, 0, 7); c.fill(); c.restore(); c.fillStyle = K;
        if (lid) { c.beginPath(); c.moveTo(x - .095 * w, y - .12 * w + lid * .24 * w); c.lineTo(x + .095 * w, y - .12 * w + lid * .24 * w); c.stroke(); }
      }
      if (brow) { c.lineWidth = .034 * w; c.beginPath(); c.moveTo(x - s * .08 * w, y - (.19 + brow * .05) * w); c.lineTo(x + s * .09 * w, y - (.19 - brow * .05) * w); c.stroke(); }
    }
    c.lineWidth = .03 * w; c.beginPath();
    if (mouth === 'grin') { c.arc(.5 * w, .63 * w, .13 * w, .25, Math.PI - .25); c.stroke(); } if (mouth === 'line') { c.moveTo(.41 * w, .73 * w); c.lineTo(.59 * w, .73 * w); c.stroke(); } if (mouth === 'small') { c.moveTo(.46 * w, .72 * w); c.lineTo(.54 * w, .72 * w); c.stroke(); }
    if (mouth === 'wobble') { c.moveTo(.38 * w, .76 * w); c.quadraticCurveTo(.44 * w, .68 * w, .5 * w, .74 * w); c.quadraticCurveTo(.56 * w, .8 * w, .62 * w, .72 * w); c.stroke(); } if (mouth === 'smirk') { c.moveTo(.34 * w, .68 * w); c.quadraticCurveTo(.52 * w, .84 * w, .7 * w, .63 * w); c.stroke(); }
    if (mouth === 'open') { c.ellipse(.5 * w, .755 * w, .1 * w, .115 * w, 0, 0, 7); c.fill(); c.fillStyle = '#d8404a'; c.beginPath(); c.ellipse(.5 * w, .81 * w, .07 * w, .05 * w, 0, 0, 7); c.fill(); }
  }])),
  doll(c, w) { // a button eye, a cross-stitch eye, a sewn mouth
    c.strokeStyle = '#231510'; c.lineCap = 'round'; c.lineWidth = .035 * w; const X = (x, y, s) => { c.beginPath(); c.moveTo(x - s, y - s); c.lineTo(x + s, y + s); c.moveTo(x + s, y - s); c.lineTo(x - s, y + s); c.stroke(); };
    c.fillStyle = '#2b2430'; c.beginPath(); c.arc(.32 * w, .42 * w, .12 * w, 0, 7); c.fill(); c.strokeStyle = '#6e6478'; c.lineWidth = .015 * w; c.beginPath(); c.arc(.32 * w, .42 * w, .09 * w, 0, 7); c.stroke(); c.fillStyle = '#cbbfa6'; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.arc((.32 + a * .03) * w, (.42 + b * .03) * w, .014 * w, 0, 7); c.fill(); }
    c.strokeStyle = '#231510'; c.lineWidth = .035 * w; X(.68 * w, .42 * w, .07 * w); c.lineWidth = .025 * w; c.beginPath(); c.moveTo(.26 * w, .7 * w); c.quadraticCurveTo(.5 * w, .82 * w, .74 * w, .7 * w); c.stroke(); for (let i = 0; i < 7; i++) { const k = i / 6, x = .28 + .44 * k, y = .7 + .12 * 2 * k * (1 - k); c.beginPath(); c.moveTo(x * w, (y - .045) * w); c.lineTo(x * w, (y + .045) * w); c.stroke(); }
  },
};

function torso(o, dim) {
  const [w, h, d] = dim, skin = o.skin, J = o.jacket, tee = o.shirt ?? '#ffffff';
  const fabric = J && cloth(J.color, J.dark, J.light, 3);
  const bands = (c, W, H, n) => { if (!o.stripes) return; c.fillStyle = o.stripes; for (let i = 0; i < n; i++) c.fillRect(0, (i + .5) * H / n, W, H / n / 2); };
  const front = paint(512, 512, (c, W, H) => {
    c.fillStyle = tee; c.fillRect(0, 0, W, H); bands(c, W, H, 5);
    if (!J) { print(c, W, H, 0); return; }
    const jk = document.createElement('canvas'); jk.width = W; jk.height = H; const k = jk.getContext('2d'); fabric(k, W, H);
    k.strokeStyle = J.seam; k.lineWidth = 5; k.beginPath(); k.moveTo(0, .55 * H); k.lineTo(.3 * W, .6 * H); k.moveTo(W, .55 * H); k.lineTo(.8 * W, .64 * H); k.lineTo(.62 * W, .6 * H); k.stroke();
    k.globalAlpha = .6; k.strokeStyle = J.light; k.lineWidth = 3; k.strokeRect(.7 * W, .2 * H, .22 * W, .2 * H); k.strokeRect(-9, .9 * H, W + 18, 90); k.globalAlpha = 1;
    k.globalCompositeOperation = 'destination-out'; k.beginPath(); k.moveTo(.24 * W, -5); k.lineTo(.3 * W, H + 5); k.lineTo(.64 * W, H + 5); k.lineTo(.62 * W, .2 * H); k.lineTo(.66 * W, -5); k.fill();
    c.shadowColor = '#23436a88'; c.shadowBlur = 14; c.drawImage(jk, 0, 0); c.shadowBlur = 0;
    c.fillStyle = '#e9c21c'; c.beginPath(); c.arc(.9 * W, .12 * H, 17, 0, 7); c.fill();
    print(c, W, H, 1);
  });
  function print(c, W, H) {
    if (!o.print) return; c.save(); c.fillStyle = o.printColor ?? '#23262d'; c.translate(.5 * W, .17 * H); c.textAlign = 'center';
    c.font = '700 86px "Arial Narrow","Liberation Sans Narrow",Impact,sans-serif'; o.print.forEach((l, i) => { c.save(); c.translate((i * .16) * W, (i * .27 + .06) * H); c.scale(.72, 1.15); c.fillText(l, 0, 0); c.restore(); }); c.restore();
  }
  const side = J ? mat('#fff', { map: paint(256, 256, (c, W, H) => { fabric(c, W, H); c.strokeStyle = J.seam; c.lineWidth = 3; c.strokeRect(-5, .56 * H, W + 10, 4); }) }) : o.stripes ? mat('#fff', { map: paint(256, 256, (c, W, H) => { c.fillStyle = tee; c.fillRect(0, 0, W, H); bands(c, W, H, 5); }) }) : mat(tee);
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, J ? side : mat(tee), side, mat('#fff', { map: front }), side]);
  m.position.y = h / 2; g.add(m);
  const collar = loft([[h - .02, .95, .78], [h + .12, .84, .74], [h + .2, .7, .62]], mat(skin), 3); g.add(collar);
  return g;
}

function hat(o, s) { // cowboy hat, woven straw with a beaded band. Origin: top of the head.
  const g = new THREE.Group(), r = rng(8);
  const straw = paint(1024, 512, (c, w, h) => {
    c.fillStyle = o.color; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { // round straw beads on a loose grid
      const x = (i % 50 + r() * .55 + (Math.floor(i / 50) % 2) * .5) * w / 50, y = (Math.floor(i / 50) + r() * .5) * h / 28, n = Math.sin(x * .013 + Math.sin(y * .02) * 2) * Math.cos(y * .017); c.fillStyle = n > .15 ? o.spots[0] : r() < .5 ? o.spots[1] : o.spots[2];
      c.beginPath(); c.ellipse(x, y, 7 + r() * 2.6, 6.4 + r() * 2.2, r() * 3, 0, 7); c.fill();
    }
  });
  const M = mat('#fff', { map: straw, side: THREE.DoubleSide, roughness: .9 }), W = s * 1.06, L = s * 1.18;
  const weave = straw.clone(); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(1.6, .8); M.map = weave; const flat = new THREE.MeshStandardMaterial({ map: straw, side: THREE.DoubleSide, roughness: .9 });
  const crown = loft([[0, W, L], [.25, W * .97, L * .98], [.6, W * .9, L * .94], [.84, W * .82, L * .88], [.93, W * .72, L * .8]], M, 3, 56, false), lid = loft([[.93, W * .72, L * .8], [.92, W * .52, L * .64], [.76, W * .16, L * .5]], flat, 3, 56);
  for (let p = lid.geometry.attributes.position, u = lid.geometry.attributes.uv, i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * .4, p.getZ(i) * .8); // straight weave on top
  g.add(lid);
  g.add(crown);
  const p = [], uv = [], ix = [], A = 72, R = 9; // brim: flat ring whose sides curl up and whose front and back dip
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
    const a = i / A * Math.PI * 2, k = j / R, sx = Math.sin(a), cz = Math.cos(a), rx = W / 2 * .97 + k * .46, rz = L / 2 * .97 + k * (cz > 0 ? .78 : .55);
    p.push(sx * rx, .02 + k ** 1.8 * (sx * sx * .4 - cz * cz * .13), cz * rz); uv.push(i / A * 2, k * .6);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.setIndex(ix); bg.computeVertexNormals();
  straw.wrapS = straw.wrapT = THREE.RepeatWrapping;
  const top = new THREE.Mesh(bg, mat('#fff', { map: straw, roughness: .9, side: THREE.FrontSide })), under = new THREE.Mesh(bg, mat(o.under, { side: THREE.BackSide, roughness: 1 }));
  g.add(top, under);
  const beads = paint(1024, 64, (c, w, h) => { c.fillStyle = '#20303a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = o.beads[i % o.beads.length]; c.beginPath(); c.roundRect(i * 25.6 + 2, 3, 21, 17, 6); c.fill(); c.beginPath(); c.roundRect(i * 25.6 + 2, 46, 21, 16, 6); c.fill(); c.fillStyle = i % 2 ? '#b9d7ea' : '#8fb9d8'; c.beginPath(); c.ellipse(i * 25.6 + 12, 33, 14, 12, 0, 0, 7); c.fill(); } });
  g.add(loft([[.04, W * 1.03, L * 1.03], [.24, W * 1.0, L * 1.01]], mat('#fff', { map: beads }), 3, 56));
  g.rotation.set(...(o.tilt ?? [0, 0, 0]).map(v => v * D)); g.position.y = o.y ?? -.2;
  return g;
}

// Hair, hats that are not the straw hat, glasses. Origin: top of the head; s is the head size.
function top(o, s) {
  const g = new THREE.Group(), r = rng(o.seed ?? 5), M = mat(o.color, { roughness: .9 }), M2 = mat('#' + new THREE.Color(o.color).multiplyScalar(.72).getHexString(), { roughness: .9 });
  const lump = (x, y, z, a, b, c, m = M, rz = 0) => { const q = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), m); q.scale.set(a, b, c); q.position.set(x, y, z); q.rotation.z = rz; g.add(q); };
  const cap = (m, h = .3, low = -.24) => g.add(loft([[low, s * 1.1, s * 1.1, 0, -.01], [.03, s * 1.11, s * 1.11, 0, -.01], [h * .7, s * .97, s * .97, 0, -.03], [h, s * .6, s * .6, 0, -.03]], m, 9));
  if (o.style !== 'curly') cap(M, o.style === 'beanie' ? .55 : .3, o.style === 'beanie' ? -.36 : -.16);
  if (o.style === 'messy') { for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = .3 + r() * .38, k = new THREE.Mesh(new THREE.ConeGeometry(.16, .62, 6), i % 3 ? M : M2); k.position.set(Math.sin(a) * d * s, .08 + r() * .2 - d * .2, Math.cos(a) * d * s - .06); k.rotation.set(Math.cos(a) * (1.2 + r() * .8), 0, -Math.sin(a) * (1.2 + r() * .8)); g.add(k); } g.add(loft([[-.92, s * .8, .16, 0, -s * .5], [-.7, s * 1.02, .24, 0, -s * .5], [0, s * 1.06, .26, 0, -s * .5]], M, 6)); for (let i = 0; i < 9; i++) { const k = new THREE.Mesh(new THREE.ConeGeometry(.15, .5, 6), i % 2 ? M : M2); k.position.set((i / 8 - .5) * s * .92, -.72 - (i % 3) * .1, -s * .56); k.rotation.x = Math.PI + .3; g.add(k); } }
  if (o.style === 'curly') for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .62, low = d > .5 && Math.cos(a) < .35; lump(Math.sin(a) * d * s, .22 - d * .35 - (low ? r() * .75 : 0), Math.cos(a) * d * s, .17 + r() * .07, .17, .17, i % 3 ? M : M2); }
  if (o.style === 'long') { lump(0, -.75, -s * .48, s * .58, 1.15, .24); for (const k of [-1, 1]) lump(k * s * .55, -.6, -.08, .15, .95, .34, M2); lump(0, -.03, s * .47, s * .5, .17, .12, M2); }
  if (o.style === 'beanie') { g.add(loft([[-.42, s * 1.15, s * 1.15], [-.1, s * 1.17, s * 1.17]], M2, 12)); lump(0, .66, 0, .22, .22, .22, mat('#fff')); }
  if (o.style === 'bun') { lump(0, -.45, -s * .46, s * .56, .6, .2, M2); lump(0, .72, -.12, .56, .5, .56); lump(0, .72, -.12, .6, .16, .6, M2); for (const k of [-1, 1]) { const n = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 2.3, 8), mat('#c98a3a')); n.position.set(0, .78, -.12); n.rotation.z = k * 1.05; g.add(n); const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 10), mat('#e5484d')); b.position.set(-k * Math.sin(1.05) * 1.15, .78 + Math.cos(1.05) * 1.15, -.12); g.add(b); } }
  if (o.glasses) for (const k of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.2, .035, 10, 28), mat(o.glasses, { roughness: .3 })); t.position.set(k * .235, -s * .42, s * .53); g.add(t); const w = new THREE.Mesh(new THREE.ConeGeometry(.08, .3, 4), mat(o.glasses)); w.position.set(k * .47, -s * .3, s * .53); w.rotation.z = -k * .9; g.add(w); }
  return g;
}

export const PROPS = {
  ball: o => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(.42, 24, 18), mat('#fff', { roughness: .3, map: paint(256, 128, (c, w, h) => { c.fillStyle = '#ffd13b'; c.fillRect(0, 0, w, h); for (const x of [64, 192]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, 64, 34, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = '900 38px Arial'; c.textAlign = 'center'; c.fillText(o.text ?? 'B9', x, 78); } }) }))); return g; },
  mug: o => {
    const g = new THREE.Group(), c = mat(o.color ?? '#f4f6f8', { side: THREE.DoubleSide, roughness: .4 });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(.3, .28, .62, 40, 1, true), c), base = new THREE.Mesh(new THREE.CircleGeometry(.28, 40), c); base.rotation.x = Math.PI / 2; base.position.y = -.31;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.29, .018, 10, 40), c); rim.rotation.x = Math.PI / 2; rim.position.y = .31;
    const drink = new THREE.Mesh(new THREE.CircleGeometry(.285, 40), new THREE.MeshBasicMaterial({ color: o.drink ?? '#08c22f' })); drink.rotation.x = -Math.PI / 2; drink.position.y = .235;
    g.add(wall, base, rim, drink); return g;
  },
  keyboard: () => { // slab with keys, worn on the back
    const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(.85, 2.7, .12), mat('#dfe3e8')); g.add(b);
    const dark = mat('#4a4f59'); for (const x of [-.27, 0, .27]) { const s = new THREE.Mesh(new THREE.BoxGeometry(.1, 2.3, .05), dark); s.position.set(x, 0, -.08); g.add(s); }
    const e = new THREE.Mesh(new THREE.BoxGeometry(.87, .5, .17), mat('#f3f5f7')); e.position.y = -1.1; g.add(e); return g;
  },
};

export function makeActor(o) {
  const S = { head: 1.2, neck: .15, torsoW: 1.7, torsoH: 1.85, torsoD: 1.15, leg: 2.35, arm: .74, armLen: .82, foreLen: 1, hand: 1.08, finger: 1, ...o.size };
  const weave = (c, w) => { for (let i = 0; i < w; i += 9) { c.fillStyle = i % 18 ? '#6b421a26' : '#fff2cf30'; c.fillRect(i, 0, 5, w); c.fillRect(0, i, w, 5); } };
  const skin = o.doll ? mat('#fff', { roughness: 1, map: paint(256, 256, (c, w) => { c.fillStyle = o.skin; c.fillRect(0, 0, w, w); weave(c, w); }) }) : mat(o.skin, { roughness: .6 }), J = o.jacket;
  const sleeve = J ? mat('#fff', { map: paint(512, 256, cloth(J.color, J.dark, J.light, 5)) }) : o.stripes ? mat('#fff', { map: paint(64, 256, (c, w, h) => { c.fillStyle = o.shirt; c.fillRect(0, 0, w, h); c.fillStyle = o.stripes; for (let i = 0; i < 3; i++) c.fillRect(0, i * h / 3 + 20, w, h / 6); }) }) : mat(o.sleeves ?? o.shirt ?? o.skin);
  const jeans = mat('#fff', { map: paint(512, 512, cloth(o.pants, '#050506', '#4a4c52', 11)) });
  const shoe = mat(o.shoes, { roughness: .45 }), sole = mat('#e8ecee');
  const node = (parent, name, x, y, z) => { const n = new THREE.Group(); n.name = name; n.position.set(x, y, z); parent.add(n); return n; };
  const root = new THREE.Group(), hips = node(root, 'root', 0, S.leg, 0), box = {}, j = {}, fingers = {};
  j.torso = node(hips, 'torso', 0, 0, 0); j.torso.add(torso(o, [S.torsoW, S.torsoH, S.torsoD])); box.torso = [j.torso, [0, S.torsoH / 2, 0], [S.torsoW, S.torsoH, S.torsoD]];
  j.neck = node(j.torso, 'neck', 0, S.torsoH + S.neck, 0);
  const H = S.head, faceTex = Object.fromEntries(Object.entries(FACES).map(([k, f]) => [k, paint(512, 512, (c, w) => { c.fillStyle = o.skin; c.fillRect(0, 0, w, w); if (o.doll) weave(c, w); f(c, w); })]));
  const faceM = mat('#fff', { map: faceTex[o.face ?? 'smile'], roughness: .6 }), hh = o.hat ? H - .26 : H, head = new THREE.Mesh(new THREE.BoxGeometry(H, hh, H), [skin, skin, skin, skin, faceM, skin]);
  for (let u = head.geometry.attributes.uv, i = 0; i < u.count; i++) u.setY(i, u.getY(i) * hh / H); // corners stay under the hat
  head.position.y = hh / 2; j.neck.add(head); box.head = [j.neck, [0, H / 2, 0], [H, H, H]];
  if (o.hair) { const h = top(o.hair, H); h.position.y += H; j.neck.add(h); }
  if (o.skirt) { const s = loft([[-S.leg + .12, S.torsoW * 1.7, S.torsoW * 1.6], [-S.leg * .5, S.torsoW * 1.25, S.torsoD * 1.5], [.12, S.torsoW * 1.02, S.torsoD * 1.06]], mat(o.skirt), 2.8); hips.add(s); }
  if (o.pocket) { const p = loft([[.1, 1.25, .3, 0, .7], [.2, 1.36, .4, 0, .7], [.78, 1.3, .44, 0, .7], [.8, 1.1, .3, 0, .7]], mat(o.pocket), 6); j.torso.add(p); }
  if (o.hat) { const h = hat(o.hat, H); h.position.y += H; j.neck.add(h); }
  const a = S.arm, L = S.armLen;
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    const sh = j['shoulder' + s] = node(j.torso, 'shoulder' + s, k * (S.torsoW / 2 + a * .3), S.torsoH - .4, 0);
    sh.add(loft([[-L - .12, a * .84, a * .9], [-L * .6, a * .96, a * 1.02], [-.15, a * 1.0, a * 1.06], [.08, a * .92, a * 1.0, -k * .05], [.24, a * .66, a * .78, -k * .13], [.31, a * .3, a * .36, -k * .2]], sleeve, 3));
    const el = j['elbow' + s] = node(sh, 'elbow' + s, 0, -L, 0);
    const F = S.foreLen, cuff = loft([[-.5, a * .84, a * .9], [-.46, a * .92, a * .98], [-.2, a * .9, a * .96], [.12, a * .84, a * .9], [.3, a * .5, a * .55]], sleeve, 3.4), arm2 = loft([[-.72, a * .62, a * .66], [-.4, a * .74, a * .8]], skin, 3); cuff.scale.y = arm2.scale.y = F; el.add(cuff, arm2);
    const wr = j['wrist' + s] = node(el, 'wrist' + s, 0, -.62 * S.foreLen, 0); wr.scale.setScalar(S.hand);
    wr.add(loft([[-.62, a * .3, a * .6, k * .02, .02], [-.5, a * .5, a * .92], [-.2, a * .62, a * 1.02], [.02, a * .6, a * .7]], skin, 3));
    for (let i = 0; i < 4; i++) { const f = loft([[-.32, .13, .17, 0, .01], [-.27, .18, .22], [0, .2, .24]], skin, 2.4, 18); f.position.set(-k * .04, -.52, -.3 + i * .195); f.rotation.z = -k * (o.holds?.['hand' + s] ? 1.35 : .45); f.scale.y = S.finger; wr.add(f); (fingers[s] ??= []).push(f); }
    const th = loft([[-.42, .12, .13], [-.34, .17, .18], [0, .2, .22]], skin, 2.4, 18); const grip = o.holds?.['hand' + s]; th.position.set(-k * .05, grip ? .15 : -.14, grip ? .12 : .33); th.rotation.set(grip ? 0 : -.5, 0, -k * (grip ? 1.25 : .25)); wr.add(th); fingers[s].push(th);
    box['hand' + s] = [wr, [0, -.4, 0], [.5, .8, .85]]; box['arm' + s] = [sh, [0, -L / 2, 0], [a, L, a]]; box['fore' + s] = [el, [0, -.33, 0], [a, .66, a]];
    const T = S.leg * .47, lw = S.torsoW / 2 - .06;
    const hp = j['hip' + s] = node(hips, 'hip' + s, k * S.torsoW * .26, 0, 0);
    hp.add(loft([[-T - .15, lw * .8, lw * .84], [-T * .6, lw * .86, lw * .9], [0, lw * .98, .95], [.1, lw * .8, .8]], jeans, 4));
    const kn = j['knee' + s] = node(hp, 'knee' + s, 0, -T, 0), C = S.leg - T - .28;
    kn.add(loft([[-C - .06, lw * .8, lw * .92], [-C * .5, lw * .78, lw * .84], [.05, lw * .8, lw * .84], [.22, lw * .5, lw * .55]], jeans, 4));
    const an = j['ankle' + s] = node(kn, 'ankle' + s, 0, -C, 0);
    an.add(loft([[-.28, .74, 1.16, 0, .19], [-.2, .8, 1.24, 0, .19], [-.15, .8, 1.24, 0, .19]], sole, 2.8), loft([[-.16, .77, 1.19, 0, .18], [-.02, .76, 1.06, 0, .12], [.12, .72, .86, 0, .02], [.2, .66, .72, 0, -.01]], shoe, 2.8));
    box['foot' + s] = [an, [0, -.13, .19], [.8, .3, 1.24]]; box['shin' + s] = [kn, [0, -C / 2, 0], [lw * .8, C, lw * .84]]; box['thigh' + s] = [hp, [0, -T / 2, 0], [lw * .9, T, lw * .9]];
  }
  for (const [where, p] of Object.entries(o.holds ?? {})) {
    const g = PROPS[p.prop](p); g.position.set(...(p.at ?? [0, 0, 0])); g.rotation.set(...(p.turn ?? [0, 0, 0]).map(v => v * D)); g.scale.setScalar(p.scale ?? 1);
    ({ handL: j.wristL, handR: j.wristR, back: j.torso, head: j.neck })[where].add(g); box[p.prop] = [g, [0, 0, 0], [.6, .62, .6]];
  }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: paint(128, 128, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#111a32e6'); g.addColorStop(.45, '#111a329a'); g.addColorStop(1, '#131c3300'); c.fillStyle = g; c.fillRect(0, 0, w, w); }) }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = .012;
  root.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  root.add(blob);
  const e = new THREE.Euler(), quat = v => new THREE.Quaternion().setFromEuler(e.set(...v.map(x => x * D), 'YXZ'));
  return {
    root, joints: j, box, dims: S, fingers, blob, faceM, skirt: !!o.skirt, // the last few are for motion.js and face.js
    ground() { if (o.skirt) for (const s of 'LR') { j['hip' + s].quaternion.slerp(new THREE.Quaternion(), .88); j['knee' + s].quaternion.slerp(new THREE.Quaternion(), .88); } // legs stay inside the skirt
      this.shade(); },
    shade() {
      // soft contact shadow under whatever part of the body is low
      root.updateMatrixWorld(true); const lo = [9, 9], hi = [-9, -9], v = new THREE.Vector3();
      for (const p of ['footL', 'footR', 'shinL', 'shinR', 'handL', 'handR']) { box[p][0].getWorldPosition(v); root.worldToLocal(v); if (v.y < 1) { lo[0] = Math.min(lo[0], v.x); hi[0] = Math.max(hi[0], v.x); lo[1] = Math.min(lo[1], v.z); hi[1] = Math.max(hi[1], v.z); } }
      blob.visible = hi[0] >= lo[0]; blob.position.x = (lo[0] + hi[0]) / 2; blob.position.z = (lo[1] + hi[1]) / 2; blob.scale.set(hi[0] - lo[0] + 1.7, hi[1] - lo[1] + 1.9, 1);
    },
    noBlob() { blob.visible = false; },
    face(name) { faceM.map = faceTex[name]; }, hips,
    // Blend pose a into b by k. A pose: {move:[x,y,z], turn:[deg], <joint>:[deg]}. Anything left out is at rest.
    pose(a, b = a, k = 0) {
      const v = (p, n) => p[n] ?? [0, 0, 0], ma = v(a, 'move'), mb = v(b, 'move');
      hips.position.set(ma[0] + (mb[0] - ma[0]) * k, S.leg + ma[1] + (mb[1] - ma[1]) * k, ma[2] + (mb[2] - ma[2]) * k);
      hips.quaternion.copy(quat(v(a, 'turn'))).slerp(quat(v(b, 'turn')), k);
      for (const n of JOINTS) j[n].quaternion.copy(quat(v(a, n))).slerp(quat(v(b, n)), k);
    },
    // World position of a landmark such as "head:+-+": part, then the x, y, z side of its box (0 = middle).
    landmark(id) {
      const [part, s] = id.split(':'), [n, c, d] = box[part], k = [...s].map(ch => ch === '+' ? .5 : ch === '-' ? -.5 : 0);
      root.updateMatrixWorld(true); return n.localToWorld(new THREE.Vector3(c[0] + k[0] * d[0], c[1] + k[1] * d[1], c[2] + k[2] * d[2]));
    },
  };
}
