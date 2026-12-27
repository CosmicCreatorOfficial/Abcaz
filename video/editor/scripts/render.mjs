// Steps 7 and 8: storyboard first, one section per fix, full render once.
//   node scripts/render.mjs <edit-name> storyboard            quick low-quality clip of every section
//   node scripts/render.mjs <edit-name> section <id> [<id>]   only those sections
//   node scripts/render.mjs <edit-name> still <frame> [...]   single full-quality frames
//   node scripts/render.mjs <edit-name> full                  the final video
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { resolve } from "../src/timeline.mjs";
import { FPS, LOUDNESS, PUBLIC, ROOT, die, editDir, ffmpeg, loudness, outDir, readJson, run, writeJson } from "./lib.mjs";

const [name, mode, ...rest] = process.argv.slice(2);
const dir = editDir(name);
if (!["storyboard", "section", "still", "full"].includes(mode)) die("Usage: node scripts/render.mjs <edit-name> storyboard | section <id> | still <frame> | full");
const out = outDir(name);
fs.mkdirSync(path.join(out, "storyboard"), { recursive: true });

const edit = readJson(path.join(dir, "edit.json"));
const words = readJson(path.join(dir, "words.json"));
const { frames } = readJson(path.join(dir, "cut.json"));
let plan;
try { plan = resolve(edit, words, frames); } catch (e) { die(e.message); }
const media = (f) => {
  const p = path.join(PUBLIC, f);
  if (!fs.existsSync(p)) die(`Not found: public/${f}`);
  return p;
};
for (const g of plan.sections.flatMap((s) => s.graphics)) if (g.file) media(String(g.file));

// Step 6: set music and sound levels from measurements, not by ear.
const voice = loudness(path.join(dir, "cut.mp4")).lufs;
const under = edit.music?.under ?? 20;
const round = (n) => Math.round(n * 10) / 10;
const levels = {
  voiceLufs: voice,
  musicUnderVoice: edit.music ? under : null,
  music: edit.music ? Math.min(0, round(voice - under - loudness(media(edit.music.file)).lufs)) : 0,
  // A sound effect's loudest moment sits just above the voice; "db" nudges it.
  sounds: plan.sounds.map((s) => Math.min(0, round(voice + 4 + (s.db ?? 0) - loudness(media(s.file)).peak))),
};
writeJson(path.join(dir, "levels.json"), levels);

const pick = mode === "section" ? rest.map((id) => plan.sections.find((s) => s.id === id) ?? die(`No section "${id}". Sections: ${plan.sections.map((s) => s.id).join(", ")}`)) : plan.sections;
if (mode === "section" && !pick.length) die("Name the section to render.");

// Remotion downloads its own browser, except on cloud machines that already have one.
const local = "/opt/pw-browsers/chromium_headless_shell";
const browserExecutable = process.env.REMOTION_BROWSER ?? (fs.existsSync(local) ? local : undefined);
const common = { browserExecutable, logLevel: "error", concurrency: Math.max(1, Math.floor(os.cpus().length * 0.75)) };
const serveUrl = await bundle({ entryPoint: path.join(ROOT, "src/index.ts"), publicDir: PUBLIC, symlinkPublicDir: true });
// Drafts use the small copy of the footage, which is far quicker to read.
const inputProps = { name, draft: mode === "storyboard" || mode === "section" };
try {
  const composition = await selectComposition({ serveUrl, id: "Reel", inputProps, browserExecutable, logLevel: "error" });
  const base = { ...common, serveUrl, composition, inputProps, overwrite: true };

  if (mode === "still") {
    for (const f of rest.map(Number)) {
      const output = path.join(out, `frame-${f}.png`);
      await renderStill({ ...base, frame: f, output });
      console.log(output);
    }
  } else if (mode === "full") {
    const raw = path.join(out, "raw.mp4");
    await renderMedia({ ...base, codec: "h264", crf: 18, audioCodec: "aac", audioBitrate: "320k", imageFormat: "jpeg", jpegQuality: 95, colorSpace: "bt709", outputLocation: raw });
    const final = path.join(out, `${name}.mp4`);
    run("python3", [LOUDNESS, raw, "-I", "-14", "--tp", "-1.5", "-o", final, "--overwrite"]);
    fs.rmSync(raw);
    console.log(`${final}\nNow run: node scripts/check.mjs ${name}`);
  } else {
    for (const s of pick) {
      const n = String(plan.sections.indexOf(s) + 1).padStart(2, "0");
      const file = path.join(out, "storyboard", `${n}-${s.id}.mp4`);
      await renderMedia({ ...base, codec: "h264", crf: 28, scale: 0.4, frameRange: [s.from, s.to - 1], outputLocation: file });
      console.log(`${file}  ${((s.to - s.from) / FPS).toFixed(1)} s`);
    }
    // One picture to look over before anyone sees the clips: four moments from each section.
    const clips = pick.map((s) => path.join(out, "storyboard", `${String(plan.sections.indexOf(s) + 1).padStart(2, "0")}-${s.id}.mp4`));
    const rows = pick.map((s, i) => {
      const every = Math.max(1, Math.floor((s.to - s.from) / 4));
      return `[${i}:v]select='not(mod(n-${Math.floor(every / 2)},${every}))',setpts=N/TB,scale=270:-2,tile=4x1:nb_frames=4[r${i}]`;
    });
    const stack = clips.length > 1 ? `;${clips.map((_, i) => `[r${i}]`).join("")}vstack=inputs=${clips.length}[o]` : "";
    const sheet = path.join(out, "storyboard", "sheet.png");
    ffmpeg([...clips.flatMap((c) => ["-i", c]), "-filter_complex", rows.join(";") + stack, "-map", stack ? "[o]" : "[r0]", "-frames:v", "1", "-update", "1", sheet]);
    console.log(sheet);
  }
} finally {
  fs.rmSync(serveUrl, { recursive: true, force: true });
}
