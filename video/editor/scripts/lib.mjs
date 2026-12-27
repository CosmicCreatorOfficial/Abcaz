// Shared helpers for the editing scripts.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const PUBLIC = path.join(ROOT, "public");
export const LOUDNESS = path.join(os.homedir(), ".claude/skills/ffmpeg-skill/scripts/loudness.py");

export const editDir = (name) => {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name ?? "")) die("Give the edit a short name, like my-first-reel (a-z, 0-9 and dashes).");
  return path.join(PUBLIC, "edits", name);
};
export const outDir = (name) => path.join(ROOT, "out", name);

export function die(msg) {
  console.error(msg);
  process.exit(1);
}

export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { maxBuffer: 1 << 30, ...opts });
  if (r.error) die(`${cmd}: ${r.error.message}`);
  if (r.status !== 0) die(`${cmd} failed:\n${String(r.stderr).trim().split("\n").slice(-12).join("\n")}`);
  return r;
}

export const ffmpeg = (args, opts) => run("ffmpeg", ["-hide_banner", "-nostdin", "-y", ...args], opts);

export function probe(file) {
  const r = run("ffprobe", ["-v", "error", "-count_packets", "-show_streams", "-show_format", "-of", "json", file]);
  const j = JSON.parse(r.stdout);
  return { ...j, video: j.streams.find((s) => s.codec_type === "video"), audio: j.streams.find((s) => s.codec_type === "audio") };
}

export const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
export const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + "\n");

/** Loudness in dBFS of every 10 ms of the file. */
export function envelope(file) {
  const { stdout } = run("ffmpeg", ["-v", "error", "-nostdin", "-i", file, "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"]);
  const pcm = new Int16Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + (stdout.length & ~1)));
  const out = [];
  for (let i = 0; i + 160 <= pcm.length; i += 160) {
    let sum = 0;
    for (let k = i; k < i + 160; k++) sum += pcm[k] * pcm[k];
    out.push(20 * Math.log10(Math.max(1, Math.sqrt(sum / 160)) / 32768));
  }
  return out;
}

/** The level that separates voice from room noise in this recording. */
export function voiceThreshold(env) {
  const s = env.filter((v) => v > -80).sort((a, b) => a - b);
  if (s.length < 20) return -50;
  // Split the levels into a quiet group and a loud group (Otsu's method).
  let sumAll = 0;
  for (const v of s) sumAll += v;
  let [best, cut, sum] = [-1, 1, 0];
  for (let i = 1; i < s.length; i++) {
    sum += s[i - 1];
    const gap = sum / i - (sumAll - sum) / (s.length - i);
    const score = i * (s.length - i) * gap * gap;
    if (score > best) [best, cut] = [score, i];
  }
  const noise = s[Math.floor(cut * 0.9)]; // the louder end of the room noise
  const voice = s[Math.floor(s.length * 0.9)];
  return Math.min(Math.max(noise + 4, voice - 30), voice - 18);
}

/** Stretches of sound in ms, ignoring gaps up to maxGap and clicks shorter than minLen. */
export function speechRuns(env, threshold, { maxGap = 100, minLen = 60 } = {}) {
  let runs = [];
  env.forEach((v, i) => {
    if (v <= threshold) return;
    const last = runs.at(-1);
    if (last && i * 10 - last[1] <= 10) last[1] = i * 10 + 10;
    else runs.push([i * 10, i * 10 + 10]);
  });
  const join = (gap) => {
    const m = [];
    for (const r of runs) {
      const last = m.at(-1);
      if (last && r[0] - last[1] <= gap) last[1] = r[1];
      else m.push([...r]);
    }
    runs = m;
  };
  join(30);
  runs = runs.filter(([a, b]) => b - a >= minLen);
  join(maxGap);
  return runs;
}

/** Integrated loudness (LUFS) and true peak (dBTP). */
export function loudness(file) {
  const { stderr } = ffmpeg(["-i", file, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"]);
  const tail = String(stderr).slice(String(stderr).lastIndexOf("Summary:"));
  const num = (re) => Number(tail.match(re)?.[1] ?? NaN);
  return { lufs: num(/I:\s+(-?[\d.]+) LUFS/), peak: num(/Peak:\s+(-?[\d.]+) dBFS/) };
}
