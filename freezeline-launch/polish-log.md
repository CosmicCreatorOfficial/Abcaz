# Polish log: FreezeLine launch film

Method: huashu-design `references/polish-loop.md`. For animation, "a screen" is a keyframe, so each round seeks the
film to fixed times (`window.__seek(t)`), screenshots at 1920×1080 (or 1080×1920), and looks at contact sheets.
Each round fixes only the three worst problems. Screenshots for every round are in `polish/`.

## Round 1: 22 keyframes, 16:9 (`polish/round-1/`)

Looked at t = 1.0, 3.6, 6.0, 7.6, 8.6, 10.5, 13.2, 14.8, 16.8, 20.6, 23.5, 26.0, 28.6, 32.5, 35.4, 38.0, 40.0, 43.5,
48.5, 52.6, 54.0, 58.5.

1. **43.5 s, plow scene, Drivers / Plow crews toggle**: the white highlight pill had swallowed both labels, leaving a
   white blob with no readable text. Cause: the CSS rule `#seg div` also matched the highlight itself, turning it into a
   padded, relatively positioned block. Scoped the rule to `#segA, #segB`.
2. **26.0 and 28.6 s, map scene, bottom edge**: the caption "Buffalo · Dec 23, 2022 · replayed…" ran into the
   scrubber's "4 AM" tick label. Moved the scrubber right. Rewrote the caption without the middle-dot chain, which is
   also on the anti-slop list: "Buffalo, December 23, 2022, replayed from real forecasts". The Act I kicker got the
   same rewrite.
3. **28.6 s, HUD vs scrubber**: the scrubber read 9:00 AM while the HUD still said 8:00 AM. The HUD switched at whole
   hours but the scrubber label rounds. The HUD now switches at the half hour, so the two always agree.

Also: frost texture opacity reduced from .95 to .72. At 7.6 s it read as cracked glass more than frost.

## Round 2: every 0.5 s, 120 frames, 16:9 (`polish/round-2/`)

1. **24.25 to 26.25 s**: the route's start pin (Downtown Buffalo) sat on top of the scrubber's first tick. Moved the
   scrubber further right (left edge 960 px) and lifted the map plate 54 px.
2. **29.75 to 30.25 s**: the route rewinds from 9 AM to 8 AM before the verdict, but the HUD kept showing 9 AM, 26°F.
   Added the rewind to the HUD roll, so it returns to 8:00 AM, 33°F, "Ice likely on 3.4 miles".
3. Nothing else was worth a change. The sparse frames (0.25 to 1.75 s opening, 41.25 s plow entrance, 50.25 s floor
   plate entrance) are deliberate breaths between beats, each under 0.6 s.

Considered and left alone: the "No account / No tracking" beat is plain type on dark. That is intentional, because it
is the honesty beat, and dressing it up would undercut it.

## Round 3: the 9:16 cut, every 1 s, 60 frames (`polish/round-3-vertical/`)

The vertical cut is generated from the master by `film/make_vertical.py`: same timeline, same audio, new layout.

1. **0 to 9 s and 18 to 22 s**: content sat in the top half and left the bottom 900 px empty. Moved Act I and the
   "Will your drive ice over?" block down 170 px and 120 px, so the composition centres around y ≈ 850, above the
   Reels/Shorts caption zone.
2. **46 to 50 s**: "A forecast, not a road sensor." broke as "…not a road / sensor." Set an explicit break:
   "A forecast, / not a road sensor." Also widened the FHWA source line so it no longer orphans "Program".
3. **All card scenes**: the temperature card, trip card, verdict panel, departure chips and treatment card ran to
   x = 1000. That is inside the Reels/Shorts right action rail (x 940 to 1080, y 700 to 1500). Narrowed them all to
   860 px. The scrubber now ends at x = 930.

## Round 4: the rendered files (`film/out/qc/`, `film/out/qc-vertical/`)

Checked the MP4s themselves, not the HTML. reels-shorts-studio `qc.py` gave specs, loudness, black and frozen
frames, and the safe-zone overlay. Full-resolution frames were pulled from the MP4 to look for compression damage.
There was none: text is crisp, and the grain hides banding in the dark gradients.

1. **9:16, frame 1 was black** (the 0.35 s fade-in). On Reels and Shorts the first frame is the thumbnail and the hook,
   so the vertical cut now opens with the kicker and the 36°F card already on screen. The 16:9 master keeps its short
   fade from black, which suits YouTube and the web.
2. **9:16, the scrubber and caption sat in the bottom UI zone** (y > 1500, where the caption and username go). Lifted
   "Every mile. Every hour.", the scrubber and the caption about 80 px. The departure chips moved up too. The map now
   sits right of centre, so the route no longer runs behind the headline. The replay caption leaves when the verdict
   panel arrives, because it collided with the 9:00 AM chip.
3. **9:16, an orphaned "AM"**: "…if you leave at 8 / AM" on the narrower verdict card. "8 AM" is now kept together.

Accepted QC warnings:
- "No motion" for 1.2 to 2.5 s at 3.9, 9.8, 19.0, 32.1, 48.5 and 57 s. These are reading holds on the temperature
  card, the 1,300+ stat, the trip card, the verdict, the honesty line and the end card. Each one is the time a
  viewer needs to read the line.
- "45 s without a strong visual change": the film moves between scenes with soft pushes and dissolves, not hard
  cuts, so the cut detector does not fire. This is a style choice taken from the reference.
- 16:9 resolution "error": the check assumes vertical. The 16:9 cut is meant for YouTube and the web.

Loudness after mastering: −13.9 LUFS integrated, −1.4 dBTP true peak, LRA 5 LU (both cuts).
