// Makes the soundtrack from scratch: no samples, nothing to license. Effects bring their own noises; scene.sounds adds the rest.
import { rng } from './util.js';
const SR = 48000, TAU = Math.PI * 2;
const lowpass = f => { let y = 0; return (x, F = f) => y += (1 - Math.exp(-TAU * F / SR)) * (x - y); };
const VOICES = {
  sip(d, r) { const a = lowpass(900), b = lowpass(300); return t => { const k = t / d, x = r() * 2 - 1, v = a(x, 900 + 2600 * k); return (v - b(v)) * Math.sin(Math.PI * k) ** .7 * (.65 + .35 * Math.sin(TAU * (26 + 16 * k) * t)) * 1.1; }; },
  gulp() { return t => { const p = t % .19, f = 210 - 700 * p; return t < .38 && p < .13 ? Math.sin(TAU * f * p) * Math.sin(Math.PI * p / .13) * .9 : 0; }; },
  whoosh(d, r) { const a = lowpass(400), b = lowpass(120); return t => { const k = t / d, v = a(r() * 2 - 1, 300 + 2400 * Math.sin(Math.PI * k)); return (v - b(v)) * Math.sin(Math.PI * k) ** 2 * 1.6; }; },
  thud(d, r) { const a = lowpass(500); return t => (Math.sin(TAU * (52 * t + 3.2 * (1 - Math.exp(-t * 26)))) + a(r() * 2 - 1) * .8 * Math.exp(-t * 50)) * Math.exp(-t * 11); },
  zap(d, r) { let h = 0, n = 0, f = 300; return t => { if (n-- <= 0) { n = 6 + r() * 60; h = r() * 2 - 1; } if (r() < .0006) f = 120 + r() * 2600; return (h * .6 + Math.sign(Math.sin(TAU * f * t)) * .35) * Math.min(1, (d - t) * 60) * .8; }; },
  warble(d) { return t => (Math.sin(TAU * (90 * t + 6 * Math.sin(TAU * 17 * t))) + .5 * Math.sign(Math.sin(TAU * 61 * t))) * .7 * Math.min(1, (d - t) * 60); },
  tick(d, r) { return t => (r() * 2 - 1) * Math.exp(-(t % .033) * 160) * .7; },
  drone(d, r) { const a = lowpass(500), n = lowpass(180); return t => { const k = t / d; let s = 0; for (const [f, g] of [[41, 1], [41.6, 1], [61.7, .6], [87.2, .45 * k]]) s += (((f * (1 + .12 * k * k) * t) % 1) * 2 - 1) * g; const pulse = .72 + .28 * Math.sin(TAU * (1.6 + 2.2 * k) * t); return Math.tanh(a(s, 220 + 1500 * k * k) * 1.5 * pulse + n(r() * 2 - 1) * 1.3) * Math.min(1, t * 14) * Math.min(1, (d - t) * 40); }; },
  riser(d, r) { const a = lowpass(400); return t => { const k = t / d; return (Math.sin(TAU * (120 * t + 260 * d * k ** 3)) * .5 + a(r() * 2 - 1, 300 + 6000 * k * k) * .9) * k ** 1.7; }; },
  boom(d, r) { const a = lowpass(900), b = lowpass(90); return t => Math.tanh((Math.sin(TAU * (34 * t + 5 * (1 - Math.exp(-t * 16)))) * 1.5 + a(r() * 2 - 1, 240 + 5200 * Math.exp(-t * 7)) * 1.7 + b(r() * 2 - 1) * 3) * 1.4) * Math.min(1, t * 400) * Math.min(1, (d - t) * 25); },
};
const AUTO = { bars: ['zap', .34], split: ['warble', .3], lines: ['tick', .22], shake: ['whoosh', .4], blast: ['boom', .95] };
export function soundtrack(S) {
  const mix = new Float32Array(Math.ceil(S.duration * SR)), all = [...S.sounds, ...(S.quietFx ? [] : S.fx.filter(f => AUTO[f.type]).map(f => ({ t: f.t, dur: f.dur, play: AUTO[f.type][0], level: AUTO[f.type][1] })))];
  all.forEach((s, i) => { if (!VOICES[s.play]) throw new Error(`Unknown sound "${s.play}". Known: ${Object.keys(VOICES).join(', ')}`); const d = s.dur ?? .5, v = VOICES[s.play](d, rng(i * 31 + 7)), at = Math.round(s.t * SR), n = Math.round(d * SR); for (let j = 0; j < n && at + j < mix.length; j++) mix[at + j] += v(j / SR) * (s.level ?? .5); });
  const pcm = Buffer.alloc(44 + mix.length * 2); pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + mix.length * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(mix.length * 2, 40);
  mix.forEach((v, i) => pcm.writeInt16LE(Math.round(Math.tanh(v) * 30000), 44 + i * 2)); return pcm;
}
