---
name: make-video
description: Make or edit any video in this project from a script, an idea, a raw clip, a long video or a link. Picks the right installed tool, runs it and delivers a checked MP4. Use for "make a video", "make a reel", "edit this clip", "turn this into shorts", "add captions".
---

# Make a video

1. Run `bash video/check.sh`. If anything required says MISS, run `bash video/setup.sh`.
2. Start every shell command that uses a video tool with `source video/env.sh`. It sets the paths and turns telemetry off. Do not send HyperFrames usage notes. `hf` is the HyperFrames command.
3. Pick one main skill and follow its SKILL.md:

| The person has | Use |
| --- | --- |
| A script or an idea | `hyperframes` (voice: `hf tts`, on device). Short product promo: `explainer-high-energy`. Product demo: `explainer-default` |
| A script to read in their own cloned voice | `bash video/voicestudio.sh setup`, then `start` in the background. `cli voices clone --engine cosyvoice --name N --audio A --ref-text "exact words"`, then `cli speak --engine cosyvoice --voice N -o out.wav "text"`. Slow without a GPU (about 15 times the clip length): one sentence at a time. Only the person's own voice or one with clear permission; never commit recordings |
| A raw clip of someone talking | `ghost-editor` (steps below). Only graphics on top: `motion-broll` or `talking-head-b-roll` |
| A long video to cut into clips | `shorts` (no GPU: `transcribe.py --model small.en`, or `small` if it is not English) |
| A simple cut, trim, caption or audio fix | `ffmpeg-skill` |
| Numbers or a CSV | `chart-animation` |
| 3D scenes | `threejs-*` inside a HyperFrames project |
| A link | `yt-dlp` first, then a row above. Only videos the person owns or may reuse |
| A video whose style they like | Study its frames and write an original video in that style with `hyperframes`. `reverse-any-video` needs a paid HyperFrames plan; MotionClone needs Windows and ChatGPT |
| Something none of these cover | Search `~/.video-tools/repos/awesome-list/data/skills.json`; ask before installing anything from it |

   Raw clip, in order: `bash ~/.claude/skills/ghost-editor/scripts/prep.sh clip.mov P`, then `bash video/listen.sh P en`. It replaces Ghost Editor's `transcribe.py` and `face_track.py`: plain Whisper hides false starts and repeated takes. Then pick takes, write `P/reel.json`, and run `approval_sheet.py`, `finals.py preview`, `finals.py render`, `finals.py qa`.
   Best input: vertical, one person, good light, one sentence at a time, a pause before repeating a line. The script helps if there is one.
4. Work in `video/projects/<name>/` (not saved to git).
5. Ask at most one round of questions, and only about what changes the result. Default: vertical 1080x1920, 30 fps, captions on when someone speaks.
6. Before delivering:
   - `python3 ~/.claude/skills/ffmpeg-skill/scripts/loudness.py in.mp4 -I -14 -o out.mp4`
   - `python3 ~/.claude/skills/ffmpeg-skill/scripts/check.py out.mp4 --platform reels`
   - Look at a contact sheet of frames. Fix cut-off or overlapping text and blank moments.
7. Send the MP4. Never post or schedule it without a clear yes.
