// node fit.mjs scene.json points.json     finds the camera, then each pose, and saves them into scene.json
import fs from 'node:fs'; import { serve, open } from './lib.mjs';
const [scene, pts] = process.argv.slice(2), S = JSON.parse(fs.readFileSync(scene)), s = await serve(scene), { p, close } = await open(s.url, S.size);
for (const q of JSON.parse(fs.readFileSync(pts))) {
  if (q.find === 'ground') { console.log('ground', JSON.stringify(await p.evaluate(q => q.points.map(blocky.ground), q))); continue; }
  const { result, pixelsOff } = await p.evaluate(q => { const o = blocky.fit(q); if (q.find === 'camera') Object.assign(blocky.S.camera[0], o.result); else blocky.S.poses[q.pose] = o.result; return o; }, q);
  if (q.find === 'camera') Object.assign(S.camera[0], result); else S.poses[q.pose] = result;
  const v = Object.values(pixelsOff); console.log(q.find, q.pose ?? '', JSON.stringify(result), `\n  off by ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)} px on average, worst ${Math.max(...v)} px`, JSON.stringify(pixelsOff));
}
await close(); s.close();
fs.writeFileSync(scene, JSON.stringify(S, null, 1).replace(/\[[^\[\]{}]*\]/g, m => m.replace(/\s+/g, ' ').replace('[ ', '[').replace(' ]', ']')) + '\n');
