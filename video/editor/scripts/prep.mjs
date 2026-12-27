// Step 1: turn any clips into one standard 1080x1920, 30 fps mp4.
//   node scripts/prep.mjs <edit-name> <clip> [more clips...] [--focus 0.5]
// --focus: for wide footage, where the speaker is from left (0) to right (1).
import fs from "node:fs";
import path from "node:path";
import { FPS, HEIGHT, WIDTH, die, editDir, ffmpeg, probe } from "./lib.mjs";

const args = process.argv.slice(2);
const fi = args.indexOf("--focus");
const focus = fi >= 0 ? Number(args.splice(fi, 2)[1]) : 0.5;
if (!(focus >= 0 && focus <= 1)) die("--focus must be between 0 and 1.");
const [name, ...clips] = args;
if (!name || !clips.length) die("Usage: node scripts/prep.mjs <edit-name> <clip> [more clips...] [--focus 0.5]");
const dir = editDir(name);
fs.mkdirSync(dir, { recursive: true });

const inputs = [];
const filters = [];
clips.forEach((clip, i) => {
  if (!fs.existsSync(clip)) die(`Not found: ${clip}`);
  const p = probe(clip);
  if (!p.video) die(`${clip} has no picture.`);
  if (!p.audio) die(`${clip} has no sound. This editor cuts and captions from the voice.`);
  inputs.push("-i", clip);
  // Phone HDR to normal colour: white at 203 nits, skin tones untouched, only highlights squeezed.
  const hdr = ["smpte2084", "arib-std-b67"].includes(p.video.color_transfer);
  const sdr = hdr ? "zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:param=0.6:desat=0,zscale=t=bt709:m=bt709:r=tv," : "";
  const seconds = Number(p.video.duration ?? p.format.duration);
  const frames = Math.floor(seconds * FPS);
  // Trim picture and sound to the same whole number of frames so clips never drift apart.
  filters.push(
    `[${i}:v:0]${sdr}fps=${FPS}:start_time=0,scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=increase:flags=lanczos,crop=${WIDTH}:${HEIGHT}:(iw-ow)*${focus}:(ih-oh)/2,setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=1,trim=end_frame=${frames},setpts=PTS-STARTPTS[v${i}]`,
    `[${i}:a:0]aresample=48000:async=1:first_pts=0,aformat=channel_layouts=stereo,apad,atrim=end_sample=${frames * (48000 / FPS)},asetpts=PTS-STARTPTS[a${i}]`,
  );
});
filters.push(`${clips.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${clips.length}:v=1:a=1[v][a]`);
const out = path.join(dir, "take.mp4");
ffmpeg([...inputs, "-filter_complex", filters.join(";"), "-map", "[v]", "-map", "[a]", "-r", String(FPS), "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", out]);
console.log(`${out}: ${(Number(probe(out).video.nb_read_packets) / FPS).toFixed(2)} s from ${clips.length} clip(s)`);
