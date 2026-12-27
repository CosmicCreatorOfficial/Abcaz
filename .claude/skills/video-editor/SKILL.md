---
name: video-editor
description: Edit the person's own recordings into a finished vertical reel (1080x1920, 30 fps) - dead air cut, captions on the exact word, graphics that stay off the face, music under the voice, reviewed on a storyboard before the full render. Use for "edit these clips into a reel", "cut the dead air", "add my captions", "storyboard it", for notes on an edit ("the title appears too late", "the music is low", "when I say X, show Y"), for "set up my brand sheet", and for "add that to my editing skill".
---

# Video editor

Follow these steps on every edit, in this order. Run commands from `video/editor`. `<name>` is a short name for the edit, like `sleep-tips`.

First: `bash video/check.sh` from the repo root. If anything required says MISS, run `bash video/setup.sh`.
Then read `brand/BRAND.md` and **My rules** at the end of this file. My rules win over everything above them.

## 1. Convert, then transcribe

    node scripts/prep.mjs <name> "public/recordings/a.mov" "public/recordings/b.mov"
    node scripts/transcribe.mjs public/edits/<name>/take.mp4

Put attached clips in `public/recordings/` first (screen recordings in `public/screen-recordings/`). For wide footage, look at a frame and pass `--focus 0.0-1.0` for where the speaker stands, left to right.

## 2. Cut the dead air

    node scripts/cut.mjs <name> [--drop 12-19,40-44]

This removes every pause longer than a tenth of a second. Read the numbered transcript first: when a line is said twice, keep the last good take and `--drop` the word numbers of the others. Never drop anything else without asking. Tell the person how many seconds were removed.

Read the new transcript it prints. Fix misheard names and spelling in `public/edits/<name>/words.json` (change `text` only, never the times). Cutting again overwrites that file.

## 3. Measure the frame

    ~/.video-skill/bin/python scripts/measure.py <name>

Look at `measure.png`: red is the face, green is where graphics may go. If a zone is "none", do not put anything there. Never cover the face, unless the person asks for a full-screen graphic.

## 4. Captions

Automatic: two or three words at a time, each group on the frame its first word is said, plain, one size, no movement. They step aside while a `bottom` or `full` graphic is up.

## 5. Plan the sections and graphics

Write `public/edits/<name>/edit.json`. Time everything by the words said, never by the clock:

```json
{
  "music": { "file": "music pack/calm.mp3" },
  "sections": [
    { "id": "hook", "graphics": [
      { "type": "title", "text": "Sleep is a skill", "say": "sleep is", "until": "skill", "zone": "top" } ] },
    { "id": "proof", "say": "last year", "graphics": [
      { "type": "stat", "value": 10000, "label": "followers", "say": "ten thousand", "seconds": 2, "zone": "full" } ] }
  ],
  "sounds": [ { "file": "library/sfx/pop-1.wav", "say": "ten thousand" } ]
}
```

- `say` is copied from `words.json`. Add `"nth": 2` for the second time it is said. A section runs until the next one starts.
- `zone`: `top` (above the head), `bottom` (below the chin), `full` (covers everything). All stay inside Instagram's 4:5 preview.
- A graphic ends at `until`, after `seconds`, or with its section.
- Starter types are `title`, `stat` and `image` (`"file": "images/x.png"`). They are a base, not the finish: for most sections build a graphic that shows the idea itself, in `src/graphics/`, and register it in `src/graphics/index.tsx`. Draw it inside the `zone` it is given, and animate from `useCurrentFrame()` only. The `remotion-video`, `motion-art-direction` and `animation-principles` skills help. For 3D, shaders or hand-drawn looks, render the clip with HyperFrames and place it in Remotion.
- Every graphic needs a reason. If a section is stronger with only the speaker, leave it alone.
- Avoid: colour washes over the footage, stickers, glowing or bouncing captions, constant zooming.

## 6. Music and sound

Levels are measured on every render. Music sits 20 dB under the voice; set `"under": 17` for louder music and never go below 14. A sound's `"db": -4` makes it quieter.
Look in `public/music pack/` and `public/sound pack/` first, then `library/music/` and `library/sfx/` (free to use; moods and licences are in the `manifest.json` there). One track and a few sounds are enough. If a sound is missing, make it with ffmpeg and save it in `sound pack/`.

## 7. Storyboard first

    node scripts/render.mjs <name> storyboard

Look at `out/<name>/storyboard/sheet.png` and fix what is wrong: covered faces, clipped text, a graphic that says nothing. Use `node scripts/render.mjs <name> still <frame>` to see one frame in full quality.
Then send the person the short clips, one per section, with one line on each, and wait. **No full render before they say yes.**

## 8. Fix only what was asked

    node scripts/render.mjs <name> section <id>

Re-render only the changed section and send only that. When all are approved, render the whole video once:

    node scripts/render.mjs <name> full

## 9. Check before sending

    node scripts/check.mjs <name>

It checks the frame count, the captions against the voice, the loudness, the music and the face. Fix every FAIL. For a "look" line, look or listen, and say what you found. Then look at a few full-quality frames, and send `out/<name>/<name>.mp4` with the length and the seconds removed.
Never post or upload it.

## Brand sheet

If `brand/BRAND.md` says NOT SET UP, offer once to set it up from their website or a past video, and carry on with the plain default look if they would rather not. To set it up: collect the colours, fonts, caption style and title style; write them in `brand/BRAND.md` and `src/brand.ts`; put the font file in `public/fonts/`; send sample frames; and wait for their yes before changing the status to APPROVED.

## Teaching this skill

When the person says "add that to my editing skill", or gives the same correction twice, add one short rule under **My rules**. If it is about the look, change `brand/BRAND.md` and `src/brand.ts` too. Save it to git, or a cloud session forgets it.
This repo is public. Never commit recordings, music, images or finished videos.

## My rules

(none yet)
