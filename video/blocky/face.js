// A face drawn from numbers, so every look can melt into the next. Lips, blinks and eyes are all worked out from the time.
import { rng, clamp } from './util.js';
import { spring, hash } from './motion.js';
import { paint } from './rig.js';

// open: eyelids 0-1 (up to 1.25) | low: lower lid 0-1 | brow: height -1..1 | tilt: + worried, - angry | uneven: one brow up | smile -1..1 | mouth 0-1 open | wide: mouth width | skew: crooked mouth | wob: wavy mouth | arc: closed eyes curve up (1) or down (-1) | pupil: size | look: [x, y] where the eyes rest | hold: the mouth stays at least this open while talking
const N = { open: 1, low: 0, brow: 0, tilt: 0, uneven: 0, smile: .1, mouth: 0, wide: 1, skew: 0, wob: 0, arc: -1, pupil: 1, lx: 0, ly: 0, teeth: .5, hold: 0 }, KEYS = Object.keys(N);
export const MOODS = Object.fromEntries(Object.entries({
  flat: { smile: 0 }, smile: { smile: .7, brow: .1 }, happy: { smile: 1, brow: .3, low: .16, wide: 1.1 }, fine: { open: .72, smile: -.05, tilt: .15 }, bored: { open: .48, smile: -.15, brow: -.15, wide: .85 },
  worry: { tilt: .75, brow: .25, wob: 1, smile: -.3, wide: 1.1, pupil: .85 }, shock: { open: 1.25, brow: 1, mouth: .65, wide: .6, pupil: .6, smile: 0, teeth: 0 }, shout: { open: 1.1, tilt: .6, brow: .5, mouth: 1, wide: 1.15, smile: -.2 }, sleep: { open: 0, wide: .5, smile: 0, arc: -1 },
  glee: { open: 0, arc: 1, mouth: .8, smile: 1, wide: 1.25, brow: .6 }, evil: { open: .7, tilt: -.7, brow: -.3, smile: .9, skew: .5, wide: 1.25, low: .15 },
  smug: { open: .55, brow: .15, uneven: .8, smile: .55, skew: .9, wide: 1, low: .22 }, guilty: { open: .85, tilt: .8, brow: .1, smile: -.35, wide: .7, wob: .35, lx: .55, ly: .35 }, panic: { open: 1.25, tilt: .9, brow: .8, mouth: .5, wide: 1.35, smile: -.55, wob: .7, pupil: .5, teeth: 1 },
  angry: { open: .8, tilt: -1, brow: -.55, smile: -.7, wide: 1, low: .22 }, suspicious: { open: .46, tilt: -.35, brow: -.2, uneven: .7, smile: -.25, skew: -.4, wide: .75, low: .3 },
}).map(([k, v]) => [k, { ...N, ...v }]));
const at = (A, t) => { if (!A?.length || t <= A[0][0]) return A?.[0]?.[1] ?? 0; let i = A.length - 1; if (t >= A[i][0]) return A[i][1]; let lo = 0; while (i - lo > 1) { const m = (lo + i) >> 1; A[m][0] <= t ? lo = m : i = m; } const k = (t - A[lo][0]) / (A[i][0] - A[lo][0]); return A[lo][1] + (A[i][1] - A[lo][1]) * k * k * (3 - 2 * k); };

export function makeFace(a, o, S) {
  const r = rng(hash(o.id) + 7), blinks = [], hops = [], lips = S.mouth?.[o.id], ph = r() * 9; for (let t = .6 + r() * 2.4; t < S.duration + 4; t += r() < .14 ? .32 : 1.7 + r() * 3.6) blinks.push(t); for (let t = -1; t < S.duration + 4; t += .5 + r() * 1.7) hops.push([t, (r() - .5) * .3, (r() - .5) * .18]);
  let g, last = ''; const tex = paint(512, 512, c => { g = c; }), bc = o.brows ?? (o.hair?.color ? '#' + [1, 3, 5].map(i => Math.round(parseInt(o.hair.color.length === 7 ? o.hair.color.slice(i, i + 2) : '22', 16) * .6).toString(16).padStart(2, '0')).join('') : '#2a1c17');
  const talk = t => { let e = 0; for (let i = -4; i <= 4; i++) e += at(lips, t + i * .045); return clamp(e / 9 * 2.6); };
  return {
    talk: t => lips ? talk(t) : 0,
    draw(t, u, moods, eyes, extra = []) { // t film time, u shot time, moods [[u, name]], eyes [x, y] left over from the head turn
      const M = n => { const m = typeof n === 'string' ? MOODS[n] : { ...N, ...n }; if (!m) throw new Error('Unknown face: ' + n); return m; }, m0 = M(moods[0][1]), f = { ...m0 }; for (let i = 1; i < moods.length; i++) { const k = spring(u - moods[i][0], 1.7, .3); if (k) { const p = M(moods[i - 1][1]), q = M(moods[i][1]); for (const n of KEYS) f[n] += (q[n] - p[n]) * k; } }
      if (lips) { const e = talk(t), v = at(lips, t), w = Math.sin(t * 11.3 + ph) * .5 + Math.sin(t * 17.9 + ph * 2) * .5; f.mouth = f.mouth * (1 - e) + Math.max(v, f.mouth * v) * Math.min(1, e * 3); f.wide *= 1 + e * (.16 * w - .18 * v + .04); f.brow += e * .25 * Math.sin(t * 3.1 + ph); f.wob *= 1 - e * .7; } f.mouth = Math.max(f.mouth, f.hold);
      let lid = 1; for (const b of blinks) { const d = t - b; if (d > -.07 && d < .15) lid = Math.min(lid, d < 0 ? -d / .07 : d < .03 ? 0 : (d - .03) / .12); } for (const b of extra) { const d = u - b; if (d > -.07 && d < .15) lid = Math.min(lid, d < 0 ? -d / .07 : d < .03 ? 0 : (d - .03) / .12); } lid = lid * lid * (3 - 2 * lid);
      const i = hops.findLastIndex(h => h[0] <= t), h = hops[i], p = hops[i - 1] ?? h, k = clamp((t - h[0]) / .05), x = clamp(eyes[0] + f.lx * (1 - Math.abs(eyes[0])) + p[1] + (h[1] - p[1]) * k, -1, 1), y = clamp(eyes[1] + f.ly + p[2] + (h[2] - p[2]) * k, -1, 1), open = clamp(f.open, 0, 1.3) * lid;
      const q = [open, f.low * (.4 + .6 * lid), f.brow - (1 - lid) * .12, f.tilt, f.uneven, f.smile, f.mouth, f.wide, f.skew, f.wob, f.arc, f.pupil, x, y, f.teeth].map(v => Math.round(v * 60) / 60), key = q.join(); if (key !== last) { last = key; paintFace(g, 512, o.skin, bc, q); tex.needsUpdate = true; } a.faceM.map = tex;
    },
  };
}
function paintFace(c, w, skin, bc, [open, low, brow, tilt, uneven, smile, mouth, wide, skew, wob, arc, pupil, lx, ly, teeth]) {
  const K = '#1b1517'; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = skin; c.fillRect(0, 0, w, w); c.scale(w, w); c.lineCap = c.lineJoin = 'round';
  for (const s of [-1, 1]) {
    const x = .5 + s * .19, y = .44, rx = .115, ry = .135 * Math.max(1, open), o = Math.min(1, open), top = y + ry - 2 * ry * o, bot = y + ry - low * ry * .9, slope = tilt * .035 * o;
    c.strokeStyle = K; c.lineWidth = .026;
    if (o < .14) { c.beginPath(); c.moveTo(x - rx, y + .03); c.quadraticCurveTo(x, y + .03 - arc * .1, x + rx, y + .03); c.stroke(); }
    else {
      c.save(); c.beginPath(); c.moveTo(x - .2, top - s * slope * 1.7); c.lineTo(x + .2, top + s * slope * 1.7); c.lineTo(x + .2, bot); c.lineTo(x - .2, bot); c.clip(); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = '#fff'; c.fill(); c.clip();
      const px = x + lx * .052, py = y + ly * .06 + .004, pr = .074 * pupil; c.fillStyle = K; c.beginPath(); c.ellipse(px, py, pr, pr * 1.25, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(px + pr * .34, py - pr * .5, pr * .32, 0, 7); c.arc(px - pr * .32, py + pr * .5, pr * .16, 0, 7); c.fill(); c.restore();
      const edge = (Y, d) => { const k = Math.sqrt(Math.max(0, 1 - ((Y - y) / ry) ** 2)) * rx; c.beginPath(); if (k > .02) { c.moveTo(x - k, Y + d); c.lineTo(x + k, Y - d); c.stroke(); } };
      if (o < .97) edge(top, -s * slope); else { c.beginPath(); c.ellipse(x, y, rx, ry, 0, Math.PI * 1.12, Math.PI * 1.88); c.stroke(); } if (low > .08) { c.lineWidth = .012; c.globalAlpha = .55; edge(bot, 0); c.globalAlpha = 1; }
    }
    const by = y - .195 - brow * .05 - (s > 0 ? uneven * .06 : -uneven * .02) - Math.max(0, open - 1) * .1, d = tilt * .055; c.strokeStyle = bc; c.lineWidth = .042; c.beginPath(); c.moveTo(x - s * .085, by - d * .9); c.quadraticCurveTo(x + s * .01, by - .022, x + s * .095, by + d); c.stroke();
  }
  const W = .125 * wide, y = .755 - Math.min(1, mouth) * .03, cv = smile * .055, H = mouth * .17, yl = y - cv + skew * .028, yr = y - cv - skew * .028, wv = wob * .03 * (1 - mouth * .6), P = new Path2D(), upper = () => P.bezierCurveTo(.5 - W * .45, y + cv * .75 - H * .28 - wv, .5 + W * .45, y + cv * .75 - H * .28 + wv, .5 + W, yr);
  P.moveTo(.5 - W, yl); upper(); if (mouth > .03) { P.bezierCurveTo(.5 + W * .8, y + cv + H * 1.05 + wv * .5, .5 - W * .8, y + cv + H * 1.05 - wv * .5, .5 - W, yl); P.closePath(); c.fillStyle = '#4a1219'; c.fill(P); c.save(); c.clip(P);
    c.fillStyle = '#e0525c'; c.beginPath(); c.ellipse(.5, y + cv + H * .95, W * .68, H * .42, 0, 0, 7); c.fill(); if (teeth > .05) { c.fillStyle = '#fff'; c.fillRect(.5 - W, y - .12, 2 * W, .12 + cv * .6 - H * .22 + H * .3 * teeth + .004); if (teeth > .8) c.fillRect(.5 - W, y + cv + H * .55, 2 * W, .1); } c.restore(); }
  c.strokeStyle = K; c.lineWidth = .026; c.stroke(P);
}
