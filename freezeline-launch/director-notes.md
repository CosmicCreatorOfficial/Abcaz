# FreezeLine launch film: director's notes (导演稿)

Direction 1 · Black Ice · 60.0 s · 1920×1080 · 120 BPM grid (one beat = 0.5 s, one bar = 2.0 s; every even second is a bar line).

---

## Part I · Director's statement

**What this film is not.** It isn't a feature tour, a tutorial or a scare film. Nobody crashes, nothing skids, and there's no dashcam footage. Fear is cheap and FreezeLine is calm: a black-and-white tool that only uses colour when colour means ice. The film behaves the same way.

**The one line.** *Black ice is invisible. FreezeLine shows you where and when it will form on your drive, before you leave.* If a viewer remembers a single image, it should be the real Buffalo route turning from orange to red, hour by hour, while the temperature card ticks from 36°F to 26°F.

**Who it talks to.**
- *Primary: drivers in snow states.* The promise is one sentence they can act on: "Best time to leave: by 7 AM."
- *Secondary: plow-crew leads and municipal road teams.* The promise is a treatment order, bridges first.
- *Outer: anyone who shares a link with a parent who drives at dawn.* The promise is that it's honest: no account, no tracking, and it says it's a forecast estimate.

**References I'm talking to.**
1. ObiN Studio, *Best AI SaaS Product Launch Video (WMP)*, the user's reference. Borrowed: product UI as the cast, type so big the camera tracks across it, a mark flying through depth, a phone with stacked notifications, a second surface sliding up from below.
2. Apple product films (the "Shot on iPhone" era of dark-field reveals). Borrowed: patience, one move per shot, and black that is never pure #000.
3. Weather-desk graphics. Borrowed: the timeline scrubber as the verb of the story.
4. Kenya Hara's "White", inverted: the subject (ice) is defined by being unseen, so the frame stays mostly empty.

**Rhythm philosophy.** Three acts on the music's phrases. Act I builds over seven quiet bars (0–14 s). The drop lands on "Introducing" (14.0 s). Act II is the demo, one hero move per four bars. The emotional peak isn't the logo. It's 52.0 s, when "See it coming." lands over the route, and the logo then resolves in the decay.

**Anti-slop (things this film doesn't do):** no violet gradient (the reference's palette is not FreezeLine's), no emoji, no fake metrics, testimonials, user counts or "#1 app" claims, no "free" claim, no lens-flare stock, no 3D chrome logo, no left-border accent cards, no all-caps kicker above every headline, no progress bar or timecode chrome, no bounce or overshoot easing, no camera moves under 1.25× except the opening establish.

---

## Part II · Visual system

### Palette

| Name | Hex | Role | Max share of frame |
|---|---|---|---|
| ink | #05070a | base field | 70% |
| field-2 | #0b0e13 | lower field gradient | 30% |
| glass | rgba(17,19,22,.74) | cards (product card black) | 25% |
| line | rgba(255,255,255,.10) | 1 px card edges | hairlines |
| text | #eef3f8 | primary type | — |
| muted | #a3a8af | secondary type (product dark-theme muted) | — |
| faint | #7c828a | captions, sources | — |
| steel | #547aa0 | far light field (streetlight on ice) | 12% as blur |
| ice | #d8e6f2 | sheen line, near light field | 6% |
| low | #34a853 | risk: Low (product dark l0) | data only |
| watch | #f29436 | risk: Watch for ice (product dark l1) | data only |
| likely | #f2564a | risk: Ice likely (product dark l2) | data only |
| blue | #8ab4f8 | the one action button (product dark --blue) | one element |

Rule: **colour only when it means ice.** Risk colours appear only on the route, status dots, legend and departure chips.

### Type (Public Sans variable, the product's own font)

| Level | Size / weight / tracking | Use |
|---|---|---|
| XXL kinetic | 380 px / 820 / −0.045em | "Introducing", "Black ice is invisible." tracked by camera |
| Hero number | 300 px / 760 / −0.04em | temperature on the cold-open card |
| L headline | 112 px / 780 / −0.035em, lh .98 | scene claims |
| M | 64 px / 700 / −0.02em | second lines, end tagline |
| Title | 40 px / 650 | card titles (app scale ×1.5) |
| Body | 28 px / 420, muted | card body |
| Label | 22 px / 560 | chips, legend, captions |

### Grid

1920×1080, outer margin 120 px, safe area 8% (154/86 px). Headline column x=120…900; product column x=900…1800. The golden anchor for hero objects is (1186, 412).

### Motion system

- Ease A, enter: `cubic-bezier(.16,1,.3,1)` (the product's own `--ease`), 0.7–1.1 s.
- Ease B, camera: `cubic-bezier(.65,0,.35,1)`, duration from huashu's log rule (`0.55 × |ln(z2/z1)|/ln2`) for pushes, long holds for drifts.
- Ease C, follow: `cubic-bezier(.33,0,.15,1)`.
- Exits: 0.35–0.5 s, ease-in quad, always overlapping the next entrance (cross-fade, never a black gap except deliberate cuts at 9.0 and 12.0).
- Stagger: 60–90 ms per line or chip.
- Depth: entering cards travel from z −400 with 14 px blur to 0, never with a scale bounce.
- Camera rule: at most one camera move per shot, at least 2.6 s apart. Text stays sharp because camera zoom uses CSS `zoom` on text layers and `scale` only on bitmaps.

### Chrome

None that persists. The only recurring element is a small caption, bottom left, during the replay scenes: "Buffalo · Dec 23, 2022 · replayed from real forecasts" (22 px, faint). It's there for honesty, not decoration.

### Audio system

- **Music:** "Glass Horizon" (huashu-design `bgm-tech.mp3`, Suno-made), entering at 18.0 s of the track so its drop (track 32.0 s) lands on film 14.0 s. Fade in over 0–1.5 s, fade out 57.0–60.0 s.
- **Bed:** synthesized cold wind (filtered pink noise) under Act I only, −30 dB, gone by 14.5 s.
- **SFX (huashu library and the reels-shorts-studio kit):** see the cue sheet in Part V. Density is about 6 per 10 s in Act II and sparse in Acts I and III.
- **Loudness:** −14 LUFS integrated, −1 dBTP.

### Anti-slop self-check (per shot)

1. Is every number on screen from the product or FHWA? 2. Does colour appear only as risk? 3. Is there one camera move or none? 4. Does every entrance overlap the last exit? 5. Are type sizes from the table? 6. Is any text under 22 px? 7. Is any card fake (lorem, bars)? 8. Would a pause here make a good still? 9. Is anything bouncing? 10. Is the frame at least 40% empty?

---

## Part III · Story arc

```
energy
 ^                                         peak 52.0
 |                          ____/\____     /\
 |              drop 14.0  /          \___/  \__
 |             /\_________/                    \__ logo hold
 |        ____/
 |  _____/
 +----------------------------------------------------> t
 0     5     9  12 14      22    30    36  41 46 50 55 60
   I: SETUP            II: ESCALATION            III: PAYOFF
```

- **Act I · Setup (0–14):** It's 4 AM in Buffalo and raining at 36°F. Then the number falls. A national fact makes it everyone's problem. "Black ice is invisible."
- **Act II · Escalation (14–46):** Introducing FreezeLine. You ask "will your drive ice over?", the real route answers hour by hour, then the verdict ("Best time to leave: by 7 AM"), the same story on a phone, then the plow crews' view.
- **Act III · Payoff (46–60):** Honesty (no account, no tracking, a forecast not a sensor), the peak line "See it coming.", the mark and the URL.

---

## Part IV · Shot-by-shot storyboard

### SHOT 01 · WET, NOT FROZEN
[TIMECODE] 0.00–5.00 (5.0 s)
[FUNCTION] Establish place, time and a falsely calm state.
[VISUAL] Ink field with a steel light pool top right and an ice pool bottom left. The temperature card (product's black card, ×2.2) sits at the golden anchor: "36°F", "4:00 AM · Fri Dec 23, 2022", orange dot "Watch for ice the whole way". Left column: kicker "Buffalo, NY" then headline "Rain at 36°F." / "Wet, not frozen." A thin sheen line crosses the field at 1.2 s.
[CAMERA] Establishing 1.06× centre push easing out to 1.0 over 3.0 s, then still. Motive: the camera is alive before anything happens.
[TYPE] Kicker 22/560 faint. Headline 112/780.
[ANIM] Kicker in 0.4 s; card rises from z −400 with blur 14→0 over 0.6–1.7 s; headline line 1 at 2.0 s, line 2 at 3.0 s (on the bar), 0.9 s Ease A.
[AUDIO] Wind bed fades in; music fades in from 0. Soft focus click at 1.0 s.
[CHROME] none
[ANTI-SLOP] Copy is the product's own chapter title. The card is the app's own card, rebuilt at scale.
[WHY] It sets the numbers the next shot will break.

### SHOT 02 · THE DROP IN TEMPERATURE
[TIMECODE] 5.00–9.00 (4.0 s)
[FUNCTION] The turn: the same card, the clock runs, the temperature falls.
[VISUAL] Headline is replaced by "11° colder" / "in two hours." The card's clock rolls 4:00 → 7:00 → 8:00 → 9:00 AM. Temperature steps 36 → 37 → 33 → 26°F. The dot goes orange → red, status "Ice likely the whole way". Frost crystals creep in from the frame edges.
[CAMERA] One push 1.0 → 1.3× onto the card (0.42 s rule → stretched to 3.2 s as a slow creep: it's a feeling, not a reveal).
[TYPE] Headline 112/780; card numbers tabular.
[ANIM] Each clock step on a beat (5.5, 6.5, 7.5, 8.0). Digits roll vertically with 120 ms masks. Frost mask radius grows 0 → 38% over 5.0–9.0.
[AUDIO] Clock ticks on each step; wind rises 3 dB.
[ANTI-SLOP] Temperatures are the app's own readouts at those hours.
[WHY] It sets up the cost of not knowing.

### SHOT 03 · THE COST
[TIMECODE] 9.00–12.00 (3.0 s)
[FUNCTION] Scale the problem with one sourced number.
[VISUAL] Hard cut to near-black. Centred: "1,300+" at 260/800, then "people are killed each year in U.S. crashes on snowy, slushy or icy roads." at 40/500 muted. Source line: "Federal Highway Administration" 22 faint.
[CAMERA] Static. It's a statement.
[ANIM] Number in on the cut (opacity and 12 px rise), sentence 0.35 s later, source 0.7 s later.
[AUDIO] Low drop-thud on 9.0, wind continues.
[ANTI-SLOP] Exact FHWA figure, no rounding up.
[WHY] It earns the right to the next line.

### SHOT 04 · INVISIBLE
[TIMECODE] 12.00–14.00 (2.0 s)
[FUNCTION] The thesis, in the reference's signature device.
[VISUAL] "Black ice is invisible." set at 380/820, wider than the frame (about 3 600 px). The camera tracks across it. As the ice-sheen line passes each letter of "invisible.", the letter's fill drops to 0 and leaves only a faint outline. The word literally disappears.
[CAMERA] Horizontal track from x=0 to x=−1 700 px over 2.0 s (Ease B). Motive: reading speed.
[AUDIO] whoosh-fast on 12.0; riser 12.5 → 14.0.
[WHY] The disappearance is a vacuum the drop fills.

### SHOT 05 · INTRODUCING
[TIMECODE] 14.00–18.00 (4.0 s)
[FUNCTION] The reveal on the music's drop.
[VISUAL] 14.0–15.4: "Introducing" at 380/820, extreme close-up, camera tracking "…ucing" (direct homage to the reference's 25% frame). 15.4: the pin-and-snowflake mark flies out of depth (z −1600 → 0), passes through blur, and the snowflake turns 60° and locks at 16.0. "FreezeLine" (120/760) slides out from behind the pin. 16.6: "See it coming." 48/500 muted.
[CAMERA] Track, then still for the lock-up.
[AUDIO] Music drop at 14.0 with a logo-reveal hit. Brand-stamp at 16.0.
[ANTI-SLOP] The mark is the product's real icon path.
[WHY] It's the answer to "invisible".

### SHOT 06 · WILL YOUR DRIVE ICE OVER?
[TIMECODE] 18.00–22.00 (4.0 s)
[FUNCTION] Show the user's single action.
[VISUAL] Left: "Will your drive" / "ice over?" (112/780; the product's tagline). Right: the "Check a drive" card rebuilt from the product (From "Downtown Buffalo", To typed "UB North", blue "Check for ice" button). A cursor clicks at 21.0.
[CAMERA] Still, so the user can read.
[ANIM] Card enters 18.2 (Ease A). Typing 19.0–20.2 at 9 chars/s. Cursor glides in on an arc (Ease C) 20.2–20.9, presses at 21.0 (button scales .97), ripple.
[AUDIO] modal-open 18.2, type-fast 19.0, click 21.0.
[WHY] The click is the cut into the map.

### SHOT 07 · THE ROUTE, HOUR BY HOUR (hero)
[TIMECODE] 22.00–30.00 (8.0 s)
[FUNCTION] The product's core idea in one image.
[VISUAL] The real dark map plate (MapLibre, OpenFreeMap) on a card tilted rotateX 34°, rotateZ −12°, rising out of the click. The real route (OSRM, 28 segments) draws from Downtown Buffalo to UB North in white 22.6–24.4. Bottom: an hour scrubber 4 AM … 9 AM. As the playhead moves (24.6–29.2), every segment recolours to its real level at that hour (4 AM all orange → 7 AM part green → 8 AM red on Kensington → 9 AM red all the way). The temperature card at top left updates in sync. Right column: "Every mile." (25.0) / "Every hour." (26.0), then a small line "For the next 36 hours." (27.0). Legend chips at the bottom right.
[CAMERA] One slow drift for the whole shot: rotateZ −12° → −8°, push 1.0 → 1.12 (a drift, not a zoom).
[AUDIO] whoosh 22.0; a soft tick on each hour change; music full.
[CHROME] Caption "Buffalo · Dec 23, 2022 · replayed from real forecasts".
[ANTI-SLOP] Every colour on the road is the product's real score for that hour.
[WHY] Pause anywhere in this shot and it's a poster.

### SHOT 08 · THE VERDICT
[TIMECODE] 30.00–36.00 (6.0 s)
[FUNCTION] Turn data into a decision.
[VISUAL] The map stays behind, dimmed to 45%. The product's verdict panel slides up from below (reference mechanism): red alert icon, "Ice likely on 3.4 miles", "Mostly on Kensington Expressway if you leave at 8 AM". 32.0: green reco row "✓ Best time to leave: by 7 AM". Left: "Know when" / "to leave." Then at 34.0, 34.5 and 35.0 three departure chips stack beside the panel like notifications: "7:00 AM · Watch 5.9 mi" (orange dot), "8:00 AM · Ice 3.4 mi" (red), "9:00 AM · Ice all 11 mi" (red).
[CAMERA] Panel-led; camera still.
[AUDIO] slide-in 30.4; success chime 32.0; notification pops 34.0, 34.5, 35.0.
[ANTI-SLOP] All copy is verbatim product output for 8 AM.
[WHY] The decision moment, before we show it's in your pocket.

### SHOT 09 · IN YOUR POCKET
[TIMECODE] 36.00–41.00 (5.0 s)
[FUNCTION] The same thing on the device people actually check at dawn.
[VISUAL] A phone (rebuilt frame, no brand) rises right of centre with the real mobile capture: "FreezeLine sees it coming", then at 38.5 a cross-dissolve to the drive chapter with the car on the route. Left: "The road ahead shows" / "the ice when you get there." (product copy, 72/720).
[CAMERA] Phone rotateY −16° → −6° over 5 s (follow ease).
[AUDIO] whoosh 36.0; card-flip 38.5.
[WHY] It hands off to the other audience.

### SHOT 10 · PLOW CREWS
[TIMECODE] 41.00–46.00 (5.0 s)
[FUNCTION] The second audience in one move.
[VISUAL] Segmented control "Drivers | Plow crews" toggles at 41.2. The real metro plate with 7 corridors at 8 AM. Treatment card: "Treat Buffalo Skyway (NY 5) first", "Pre-treat it by 6 AM", rows 1–4 with the "Bridge" tag on row 1. Left: "Bridges freeze first." / "Treat them first."
[CAMERA] Still. The toggle is the motion.
[AUDIO] toggle-on 41.2; card-snap 42.0.
[ANTI-SLOP] Order and times are the product's real plow output.
[WHY] Act II ends on breadth.

### SHOT 11 · HONEST BY DESIGN
[TIMECODE] 46.00–50.00 (4.0 s)
[FUNCTION] Earn trust; lower the energy before the peak.
[VISUAL] Ink field. Three short lines appear one per bar, centred-left: "No account." / "No tracking." / "A forecast, not a road sensor." A small line under them: "Open-Meteo · OSRM · OpenStreetMap".
[CAMERA] Still.
[AUDIO] dissolve 46.0. Music thins (as it does).
[WHY] The quiet makes the peak land.

### SHOT 12 · SEE IT COMING (peak)
[TIMECODE] 50.00–55.00 (5.0 s)
[FUNCTION] The emotional climax.
[VISUAL] "Black ice is invisible." returns at 112/780 in muted grey, top. At 52.0 "See it coming." lands at 200/820 in white while the real route (8 AM colours) sweeps across the lower third as a glowing line, the sheen running along it.
[CAMERA] One push 1.0 → 1.25 from 50.0 to 55.0.
[AUDIO] whoosh 50.0; impact 52.0.
[WHY] Thesis, answered.

### SHOT 13 · MARK
[TIMECODE] 55.00–60.00 (5.0 s)
[FUNCTION] Resolution and the call to action.
[VISUAL] The app icon tile (black rounded square, white pin) centred, "FreezeLine" beneath, then "will your drive ice over?" muted, then the URL "freezeline-three.vercel.app" in blue. Tiny bottom line: "Forecast estimate from hourly weather-model data. Check your state's 511 before you go."
[CAMERA] Pull 1.04 → 1.0 and hold still from 57.4 (full-frame static ending, per huashu's camera rule).
[AUDIO] logo sting 55.0; music fades out 57–60.
[WHY] It ends on the thing they'll type.

---

## Part V · Production manifest

- **Source:** `film/freezeline-launch.html`. It's a deterministic `render(t)`: `?t=NN` freezes a frame, `window.__seek(t)` is used by the renderer.
- **Assets:** `film/assets/fonts/PublicSans-normal.woff2` (OFL), `film/assets/map/plate_*_dark.jpg` (3840×2160 captures of the product map, route layers hidden), `film/assets/map/route_data.js` (projected route plus real per-hour levels, 22:00 Dec 22 → 16:00 Dec 23), `film/assets/ui/*.png` (real mobile captures), `film/assets/freezeline-icon.svg`.
- **Map attribution:** © OpenStreetMap contributors, OpenFreeMap / OpenMapTiles (in the end card's small print).
- **Render:** Playwright seek renderer, 1920×1080, 30 fps (60 fps if the render is fast enough), JPEG frames to ffmpeg, H.264 high, CRF 17, yuv420p, bt709 tags.
- **Audio mix:** ffmpeg `adelay` per cue, `amix`, `loudnorm=I=-14:TP=-1:LRA=11`, AAC 192 k.
- **Keyframe checks:** t = 1.0, 3.6, 7.6, 10.5, 13.2, 14.8, 16.8, 20.6, 23.5, 26.0, 28.6, 32.5, 35.4, 38.0, 40.0, 43.5, 48.5, 52.6, 58.5.
- **Deliverables:** `out/freezeline-launch-16x9.mp4`, `out/freezeline-launch-9x16.mp4`, `out/poster.jpg`, `out/freezeline-launch-16x9-silent.mp4`, `package.md`.

### SFX cue sheet (film seconds)

| t | cue | file | gain |
|---|---|---|---|
| 0.0–14.5 | wind bed | synthesized | −30 dB |
| 1.0 | focus | huashu ui/focus | −14 |
| 5.5, 6.5, 7.5, 8.0 | clock ticks | huashu progress/loading-tick | −12 |
| 9.0 | drop thud | huashu impact/drop-thud | −8 |
| 12.0 | whoosh fast | huashu transition/whoosh-fast | −10 |
| 12.5 | riser | reels kit riser.wav | −12 |
| 14.0 | logo reveal hit | huashu impact/logo-reveal | −6 |
| 16.0 | brand stamp | huashu impact/brand-stamp | −10 |
| 18.2 | modal open | huashu container/modal-open | −14 |
| 19.0 | typing | huashu keyboard/type-fast | −16 |
| 21.0 | click | huashu ui/click | −10 |
| 22.0 | whoosh | huashu transition/whoosh | −12 |
| 24.6 … 29.2 | hour ticks (6) | huashu ui/hover-subtle | −18 |
| 30.4 | slide in | huashu transition/slide-in | −12 |
| 32.0 | success | huashu feedback/success-chime | −12 |
| 34.0, 34.5, 35.0 | pops | huashu feedback/notification-pop | −14 |
| 36.0 | whoosh | huashu transition/whoosh | −14 |
| 38.5 | card flip | huashu container/card-flip | −16 |
| 41.2 | toggle | huashu ui/toggle-on | −12 |
| 42.0 | card snap | huashu container/card-snap | −14 |
| 46.0 | dissolve | huashu transition/dissolve | −14 |
| 50.0 | whoosh | huashu transition/whoosh | −12 |
| 52.0 | hit | reels kit hit.wav | −8 |
| 55.0 | logo sting | huashu impact/logo-reveal-v2 | −8 |
