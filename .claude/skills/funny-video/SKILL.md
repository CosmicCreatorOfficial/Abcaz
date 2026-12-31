---
name: funny-video
description: Recreate or make a short comedy video and rework it with a comedy-judge agent until the joke lands. Use for "recreate this video", "make it funny", "not sloppy", memes and Roblox-style skits.
---

# Funny video

Fix the joke while it is still text and stills. Rendering comes last, because it is slow and cannot save a weak joke.

1. **Study the source** with `bash video/blocky/study.sh video out/` and read the one overview picture. No video attached: stop and ask for it. Check the audio too (Whisper), since the joke is often in the words or the beat.
2. **Write the joke down** in five lines: what we expect, what happens instead, the exact second it turns, the face or freeze after it, the last beat. If you cannot say why the original is funny, look again.
3. **Write it as a scene** (`video/blocky/` for blocky 3D, otherwise see `make-video`). Copy the timing, use your own characters and lines.
4. **Judge the stills.** Make 6 to 8 stills with `still.mjs`. Start one `general-purpose` agent as a comedy editor who has not seen your notes. Give it the stills with their times and the script. It answers in under 150 words: what is the joke, which second is the laugh, what is slow or confusing, a score from 1 to 10, and the one change that helps most. If it cannot name the joke, the video failed.
5. **Fix and repeat** until 8 or higher, at most three rounds, sending changes to the same agent. Then stop and tell the user the real score.
6. Render once, run `quality-checker`, send it.

What usually makes it funnier:
- Start as late as possible. The turn comes in the first 3 seconds or is clearly building.
- Hold still for half a second before the surprise, and hold the reaction after it.
- One joke, pushed further each time (three steps), then cut on the biggest moment. No outro.
- Commit: the character takes it completely seriously.
- Sound does half the work: silence before, one sharp hit on the turn.
- Cut every caption that explains the joke.
