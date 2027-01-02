---
name: funny-video
description: Recreate or make a short comedy video and get the script and a test scene approved by the user before making the rest. Use for "recreate this video", "make it funny", "not sloppy", memes and Roblox-style skits.
---

# Funny video

Get the joke right on paper, with a real person laughing, before anything is animated.

1. **Study the source**, if there is one, with `bash video/blocky/study.sh video out/` and read the overview picture. Transcribe it with Whisper and count its words a second. No video attached: stop and ask for it.
2. **Script:** run `master-content-gen`. It gives three pitches, then a timed script in `video/scripts/`.
3. **The user approves the script.** Ask them to read it out loud and mark where they got bored. Do not go on without their yes. An agent's score is not a yes: one gave 7 out of 10 to a video the user found boring, because it only saw stills and never heard the voices.
4. **Voices:** ask for a phone recording by the user or a friend. Use a computer voice only as a stand-in, and say so.
5. **Make one 10-second scene** and send it. If it does not make them laugh, go back to step 2. Animation in Roblox Studio with Moon Animator looks better than `video/blocky/`, which moves in simple loops: offer a shot list for that.
6. Make the rest, run `quality-checker` for broken pictures and sound, send it.

What usually makes it funnier:
- Start as late as possible. The turn comes in the first 3 seconds or is clearly building.
- Hold still for half a second before the surprise, and hold the reaction after it.
- One joke, pushed further each time (three steps), then cut on the biggest moment. No outro.
- Commit: the character takes it completely seriously.
- Sound does half the work: silence before, one sharp hit on the turn.
- Cut every caption that explains the joke.
