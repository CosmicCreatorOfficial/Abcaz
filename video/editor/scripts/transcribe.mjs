// Word-level transcript with whisper.cpp, on this computer.
//   node scripts/transcribe.mjs <video.mp4> [out.json]
// Writes [{ text, startMs, endMs }]. For other languages set WHISPER_MODEL to a multilingual model file and WHISPER_LANG.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, die, envelope, ffmpeg, run, speechRuns, voiceThreshold, writeJson } from "./lib.mjs";

const WHISPER = path.join(ROOT, "bin/whisper.cpp");
// whisper.cpp marks words a steady ~130 ms late. Measured against forced alignment on two clips.
const LATE = 130;

export function transcribe(file) {
  const bin = path.join(WHISPER, "build/bin/whisper-cli");
  const model = process.env.WHISPER_MODEL ?? path.join(WHISPER, "models/ggml-base.en.bin");
  if (!fs.existsSync(bin) || !fs.existsSync(model)) die("whisper.cpp is missing. Run: bash video/setup.sh");
  const preset = path.basename(model).replace(/^ggml-|(-q\d.*)?\.bin$/g, "").replace(/^large-(v\d)/, "large.$1").replace("-turbo", ".turbo");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "words-"));
  try {
    const wav = path.join(tmp, "a.wav");
    ffmpeg(["-i", file, "-vn", "-ac", "1", "-ar", "16000", wav]);
    const lang = process.env.WHISPER_LANG ?? "en";
    // Word alignment (-dtw) only works with flash attention off (-nfa).
    run(bin, ["-m", model, "-f", wav, "-l", lang, "-dtw", preset, "-nfa", "-ojf", "-of", path.join(tmp, "a"), "-t", String(Math.min(8, os.cpus().length))]);
    // One letter can be split over two tokens, so read bytes and join them before decoding.
    const json = JSON.parse(fs.readFileSync(path.join(tmp, "a.json"), "latin1"));
    const words = [];
    for (const { tokens } of json.transcription) {
      tokens.filter((t) => !t.text.startsWith("[_")).forEach((t, i) => {
        if (i === 0 || t.text.startsWith(" ") || !words.length) words.push({ raw: t.text, at: t.t_dtw * 10 });
        else words.at(-1).raw += t.text;
      });
    }
    const spoken = words
      .map((w) => ({ text: Buffer.from(w.raw, "latin1").toString("utf8").trim(), at: w.at }))
      .filter((w) => /[\p{L}\p{N}]/u.test(w.text) && !/^[[(].*[\])]$/.test(w.text)); // drops "-", [MUSIC], (laughs)
    return place(spoken, envelope(file));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** Put each word on the moment its sound starts. */
function place(words, env) {
  const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const rise = (i) => (i < 4 || i + 4 > env.length ? -99 : mean(env.slice(i, i + 4)) - mean(env.slice(i - 4, i)));
  const runs = speechRuns(env, voiceThreshold(env));
  const out = words.map(({ text, at }) => {
    const guess = Math.max(0, at - LATE);
    // After a pause the first sound is unmistakable. Otherwise take the sharpest rise close by, if there is one.
    const after = runs.find(([a]) => Math.abs(a - guess) <= 120);
    let startMs = after ? after[0] : guess;
    if (!after) {
      let best = 6;
      for (let i = Math.round(guess / 10) - 9; i <= Math.round(guess / 10) + 6; i++) {
        if (rise(i) > best) [best, startMs] = [rise(i), i * 10];
      }
    }
    return { text, startMs, endMs: 0 };
  });
  out.forEach((w, i) => {
    if (i && w.startMs < out[i - 1].startMs + 40) w.startMs = out[i - 1].startMs + 40;
  });
  out.forEach((w, i) => {
    const next = out[i + 1]?.startMs ?? env.length * 10;
    const quiet = runs.find(([, b]) => b > w.startMs + 40)?.[1] ?? next;
    w.endMs = Math.max(w.startMs + 40, Math.min(next, quiet));
  });
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [file, out] = process.argv.slice(2);
  if (!file) die("Usage: node scripts/transcribe.mjs <video.mp4> [out.json]");
  const words = transcribe(file);
  const target = out ?? file.replace(/\.\w+$/, ".json");
  writeJson(target, words);
  console.log(`${words.length} words -> ${target}`);
  console.log(words.map((w, i) => `${i}:${w.text}`).join(" "));
}
