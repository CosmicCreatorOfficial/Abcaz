// node still.mjs scene.json out.png 1.0 5.0 ...     draws those moments, fast, side by side (WIDTH=200 COLS=9 for a big sheet)
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { serve, open } from './lib.mjs';
const [scene, out, ...times] = process.argv.slice(2), S = JSON.parse(fs.readFileSync(scene)), s = await serve(scene), { p, close } = await open(s.url, S.size);
const tmp = fs.mkdtempSync(out + '.'); let i = 0;
for (const t of times) { const d = await p.evaluate(t => { blocky.seek(t); return blocky.png(); }, +t); fs.writeFileSync(`${tmp}/${String(i++).padStart(3, 0)}.png`, Buffer.from(d.split(',')[1], 'base64')); }
await close(); s.close(); const cols = +(process.env.COLS ?? Math.min(i, i > 6 ? 4 : i > 3 ? 3 : 2));
if (i === 1) fs.renameSync(`${tmp}/000.png`, out); else execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${tmp}/%03d.png`, '-vf', `scale=${process.env.WIDTH ?? (i > 2 ? 640 : 960)}:-2,tile=${cols}x${Math.ceil(i / cols)}`, '-frames:v', '1', out]);
fs.rmSync(tmp, { recursive: true }); console.log(out);
