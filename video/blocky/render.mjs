// node render.mjs scene.json out.mp4     the finished video, with sound
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { serve, open } from './lib.mjs'; import { soundtrack } from './sound.mjs';
const [scene, out] = process.argv.slice(2), S = JSON.parse(fs.readFileSync(scene)), N = Math.round(S.duration * S.fps), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'blocky-')), s = await serve(scene), t0 = Date.now();
S.fx ??= []; S.sounds ??= [];
try {
  fs.writeFileSync(`${tmp}/a.wav`, soundtrack(S)); let next = 0;
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, os.cpus().length - 1)) }, async () => {
    const { p, close } = await open(s.url, S.size);
    while (next < N) { const i = next++, d = await p.evaluate(t => { blocky.seek(t); return blocky.jpg(); }, i / S.fps); fs.writeFileSync(`${tmp}/${String(i).padStart(5, 0)}.jpg`, Buffer.from(d.split(',')[1], 'base64')); }
    await close();
  }));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(S.fps), '-i', `${tmp}/%05d.jpg`, '-i', `${tmp}/a.wav`, ...(S.voice ? ['-i', path.resolve(path.dirname(scene), S.voice)] : []), '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', ...(S.voice ? ['-filter_complex', '[2:a]aresample=48000,volume=1.5,asplit[v][k];[1:a]highpass=f=28,lowpass=f=15000[m];[m][k]sidechaincompress=threshold=0.03:ratio=5:attack=8:release=260[d];[d][v]amix=inputs=2:normalize=0,alimiter=limit=0.7:level=false[a]', '-map', '0:v', '-map', '[a]'] : ['-af', 'highpass=f=28,lowpass=f=15000,alimiter=limit=0.6:level=false:attack=2:release=60']), '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
} finally { s.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`${out}: ${N} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
