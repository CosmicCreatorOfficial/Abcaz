// Step 9: check the finished video against the plan. Exits with an error if anything is off.
//   node scripts/check.mjs <edit-name>
import fs from "node:fs";
import path from "node:path";
import { captionGroups, resolve } from "../src/timeline.mjs";
import { FPS, HEIGHT, WIDTH, die, editDir, envelope, loudness, outDir, probe, readJson, speechRuns } from "./lib.mjs";
import { transcribe } from "./transcribe.mjs";

const name = process.argv[2];
const dir = editDir(name);
const file = path.join(outDir(name), `${name}.mp4`);
if (!fs.existsSync(file)) die(`No finished video yet: ${file}`);
const load = (f) => readJson(path.join(dir, f));
const [edit, words, cut, measure, levels] = ["edit.json", "words.json", "cut.json", "measure.json", "levels.json"].map(load);
let bad = 0;
const row = (state, label, detail) => {
  if (state === "FAIL") bad++;
  console.log(`  ${state.padEnd(4)}  ${label}: ${detail}`);
};

// Frame count and format
const p = probe(file);
const got = Number(p.video.nb_read_packets);
row(got === cut.frames ? "ok" : "FAIL", "Frames", `${got} of ${cut.frames} (${(got / FPS).toFixed(1)} s)`);
const shape = `${p.video.width}x${p.video.height} at ${p.video.r_frame_rate}`;
row(shape === `${WIDTH}x${HEIGHT} at ${FPS}/1` && p.audio ? "ok" : "FAIL", "Format", `${shape}, ${p.audio ? "with" : "NO"} sound`);
const drift = Math.abs(Number(p.audio?.duration ?? 0) - Number(p.video.duration)) * 1000;
row(drift < 100 ? "ok" : "FAIL", "Picture and sound length", `${Math.round(drift)} ms apart`);

// Listen to the finished file again and compare every word with where its caption is.
const heard = transcribe(file);
const key = (w) => w.text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const pairs = [];
let j = 0;
for (const w of words) {
  const near = (h) => key(h) === key(w) && Math.abs(h.startMs - w.startMs) < 1500;
  const k = heard.findIndex((h, i) => i >= j && near(h));
  if (k >= 0) { pairs.push({ w, off: ((w.startMs - heard[k].startMs) * FPS) / 1000 }); j = k + 1; }
}
const matched = pairs.length / words.length;
row(matched >= 0.85 ? "ok" : "FAIL", "Words still clear", `${pairs.length} of ${words.length} heard again after the cuts`);
if (pairs.length) {
  const offs = pairs.map((x) => x.off).sort((a, b) => a - b);
  const mid = offs[Math.floor(offs.length / 2)];
  const size = offs.map(Math.abs).sort((a, b) => a - b);
  const p90 = size[Math.floor(size.length * 0.9)];
  row(Math.abs(mid) <= 2 ? "ok" : "FAIL", "Captions against the voice", `middle offset ${mid.toFixed(1)} frames, 9 in 10 within ${p90.toFixed(1)}`);
  const starts = new Set(captionGroups(words, cut.frames).map((g) => g.from));
  const late = pairs.filter((x) => Math.abs(x.off) > 6 && starts.has(Math.round((x.w.startMs * FPS) / 1000)));
  if (late.length) row("look", "Listen to these captions", late.map((x) => `"${x.w.text}" at ${(x.w.startMs / 1000).toFixed(1)} s (${x.off > 0 ? "late" : "early"} ${Math.abs(x.off).toFixed(0)} frames)`).join(", "));
}

// Any pause that survived the cut
const runs = speechRuns(envelope(path.join(dir, "cut.mp4")), cut.threshold - 4); // a little lower, so soft consonants do not count as pauses
const gaps = runs.slice(1).map((r, i) => [runs[i][1], r[0] - runs[i][1]]).filter(([, d]) => d > 160);
row(gaps.length ? "look" : "ok", "Pauses left", gaps.length ? gaps.map(([t, d]) => `${d} ms at ${(t / 1000).toFixed(1)} s`).join(", ") : "none");

// Loudness
const { lufs, peak } = loudness(file);
row(Math.abs(lufs + 14) <= 1 ? "ok" : "FAIL", "Loudness", `${lufs} LUFS (aim -14)`);
row(peak <= -1 ? "ok" : "FAIL", "Peak", `${peak} dB (limit -1)`);
if (edit.music) row(levels.musicUnderVoice >= 14 ? "ok" : "FAIL", "Music", `${levels.musicUnderVoice} dB under the voice`);

// Graphics against the face, using only the moments each graphic is up
let clash = [];
for (const g of resolve(edit, words, cut.frames).sections.flatMap((s) => s.graphics)) {
  if (g.zone === "full") continue;
  const z = measure.zones[g.zone];
  if (!z) { clash.push(`${g.type} at "${g.say}" has no free zone`); continue; }
  const hit = measure.samples.some((s) => s.frame >= g.from && s.frame < g.to && z.y < s.chin && z.y + z.h > s.headTop && z.x < s.right && z.x + z.w > s.left);
  if (hit) clash.push(`${g.type} at "${g.say}"`);
}
row(clash.length ? "FAIL" : measure.face ? "ok" : "look", "Graphics off the face", clash.join(", ") || (measure.face ? "yes" : "no face was found, so look at the frames"));
if (measure.face && !measure.zones.bottom) row("look", "Captions", "the chin is low in the frame, so captions may touch it");

console.log(bad ? `${bad} problem(s) to fix.` : "All checks passed.");
process.exit(bad ? 1 : 0);
