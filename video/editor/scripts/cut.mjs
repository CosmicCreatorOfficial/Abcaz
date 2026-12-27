// Step 2: remove every pause longer than a tenth of a second, plus any words you name.
//   node scripts/cut.mjs <edit-name> [--drop 12-19,40-44] [--threshold -42]
// --drop: word numbers from the transcript to remove (retakes, false starts).
// --threshold: the dB level that counts as silence, if the automatic one is wrong.
// Reads take.mp4 + take.json. Writes cut.mp4, draft.mp4, words.json and cut.json.
import path from "node:path";
import { FPS, die, editDir, envelope, ffmpeg, probe, readJson, speechRuns, voiceThreshold, writeJson } from "./lib.mjs";
import { transcribe } from "./transcribe.mjs";

const PAUSE = 100; // ms: longer silences are cut
const PAD = 40; // ms kept on each side, so words are not clipped
const [name, ...rest] = process.argv.slice(2);
const opt = (k) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : undefined);
const dir = editDir(name);
const take = path.join(dir, "take.mp4");
const words = readJson(path.join(dir, "take.json"));
const total = Number(probe(take).video.nb_read_packets);

const env = envelope(take);
const threshold = opt("--threshold") ? Number(opt("--threshold")) : voiceThreshold(env);
let keep = speechRuns(env, threshold, { maxGap: PAUSE }).map(([a, b]) => [a - PAD, b + PAD]);
if (!keep.length) die("No voice found. Listen to the clip, then try --threshold.");

for (const range of (opt("--drop") ?? "").split(",").filter(Boolean)) {
  const [a, b = a] = range.split("-").map(Number);
  if (!words[a] || !words[b] || b < a) die(`--drop ${range}: words are numbered 0 to ${words.length - 1}.`);
  const from = words[a].startMs;
  const to = words[b + 1]?.startMs ?? Infinity;
  keep = keep.flatMap(([s, e]) => [[s, Math.min(e, from)], [Math.max(s, to), e]].filter(([x, y]) => y - x > 30));
}

// Cut on whole frames, so picture and sound stay locked together.
const frames = [];
for (const [a, b] of keep) {
  const s = Math.max(0, Math.floor((a * FPS) / 1000));
  const e = Math.min(total, Math.ceil((b * FPS) / 1000));
  const last = frames.at(-1);
  if (last && s <= last[1]) last[1] = Math.max(last[1], e);
  else if (e > s) frames.push([s, e]);
}

const SPF = 48000 / FPS;
const graph = frames.flatMap(([s, e], i) => {
  const d = (e - s) / FPS;
  return [
    `[0:v]trim=start_frame=${s}:end_frame=${e},setpts=PTS-STARTPTS[v${i}]`,
    // 4 ms fades stop clicks at the joins
    `[0:a]atrim=start_sample=${s * SPF}:end_sample=${e * SPF},asetpts=PTS-STARTPTS,afade=t=in:d=0.004,afade=t=out:st=${(d - 0.004).toFixed(4)}:d=0.004[a${i}]`,
  ];
});
graph.push(`${frames.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${frames.length}:v=1:a=1[v][a]`);
const out = path.join(dir, "cut.mp4");
ffmpeg(["-i", take, "-filter_complex", graph.join(";"), "-map", "[v]", "-map", "[a]", "-r", String(FPS), "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", out]);

const kept = frames.reduce((n, [s, e]) => n + e - s, 0);
const got = Number(probe(out).video.nb_read_packets);
if (got !== kept) die(`cut.mp4 has ${got} frames, expected ${kept}.`);
// A small copy for quick storyboard clips.
ffmpeg(["-i", out, "-vf", "scale=432:-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-g", "15", "-c:a", "copy", path.join(dir, "draft.mp4")]);

// Time the captions from the cut itself: with the pauses gone, word timing is at its most exact.
const spoken = transcribe(out);
writeJson(path.join(dir, "words.json"), spoken);
writeJson(path.join(dir, "cut.json"), { frames: kept, segments: frames, threshold: Math.round(threshold) });
console.log(`Removed ${((total - kept) / FPS).toFixed(1)} s (${Math.round((100 * (total - kept)) / total)}%): ${(total / FPS).toFixed(1)} s -> ${(kept / FPS).toFixed(1)} s, ${frames.length - 1} joins, silence below ${Math.round(threshold)} dB`);
console.log(spoken.map((w, i) => `${i}:${w.text}`).join(" "));
