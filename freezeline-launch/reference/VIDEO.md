---
videomd: 0.1
title: "Best AI SaaS Product Launch Video | WMP"
source:
  url: https://youtu.be/J6A7JcbkWvM
  author: ObiN Studio (https://www.youtube.com/@OBiNStudio)
  aspect: "16:9"
  frames_seen: 4            # official YouTube stills only: thumbnail + auto-frames at ~25 / 50 / 75 %
  sha256: null              # the video file itself could not be downloaded (YouTube blocks this server)
made_mix:
  code_render: 1.0          # motion graphics: rebuilt UI, gradient fields, kinetic type
confidence: medium          # high on "how it is made", low on exact timing, because only 4 frames were seen
readers: [agent]            # rea-video method applied by hand; the CLI needs the video file
---

# Reference breakdown: ObiN Studio, "Best AI SaaS Product Launch Video" (WMP / "Arlo")

**One-line verdict:** 100% code- or After Effects-style motion graphics. There's no live action and no AI-generated video. Every shot is a rebuilt product UI (glass prompt card, iOS lock screen, web dashboard) floating over a dark violet gradient field, with heavy depth-of-field blur, motion blur and huge kinetic type.

**What it is about:** a launch film for "Arlo", an AI assistant inside a waste-management SaaS ("WasteProtection"). The arc is problem → "Introducing" → the assistant answering a question → alerts reaching phones → the dashboard. There are no people or characters. The product UI is the cast.

## How the frames were obtained

YouTube refuses video downloads from this server ("confirm you're not a bot"), and I didn't try to get around that. I could get the four official stills YouTube publishes for every video (`i.ytimg.com/vi/<id>/maxres{default,1,2,3}.jpg`), which are the custom thumbnail and frames at about 25%, 50% and 75% of the runtime. The look, palette, materials and kinetic devices below are read from those frames. Cut points, BPM and exact durations are **not confirmed** (see Open questions).

## Narrative line (inferred from frame order)

| Position | Role | What the frame shows | Device |
|---|---|---|---|
| ~0% (thumbnail) | hook / tease | Glass prompt card "Ask Arlo · Add attachment", cropped off the right edge, sitting in a violet fog | Product UI as a hero object, half off-frame, so it reads as a camera that is moving |
| ~25% | reveal | "…ucing" in white geometric sans at roughly 450 px cap height. The word "Introducing" is so large only five letters fit | Extreme-close-up kinetic type: the camera tracks across a word that is wider than the frame |
| ~50% | demo | A large four-point sparkle (the brand mark, lilac to periwinkle gradient) flies in front of the prompt card while a question types out: "How [can I] measure waste reduction performance" | Brand mark as a physical object passing through depth; motion blur on the text behind it |
| ~75% | proof / reach | iPhone lock screen "Tuesday 21 March · 12:00" with three stacked iOS notifications ("MESSAGES · Route 3 Delayed · Estimated Time: 45 mins"). A white dashboard ("WasteProtection", lilac sidebar pills) slides up from the bottom and overlaps the phone | Device + notification stack, then a second surface enters from below, two UI layers in depth |

## Visual system (measured from the frames)

- **Background:** dark violet-black field (#000020 → #200040 → #400080). Soft gaussian light blobs (a grey-white blob bottom left in frames 0 and 25, a violet blob bottom right). No texture or grain to speak of.
- **Surfaces:** frosted glass cards with about 24 px radius, a thin 1 px light edge and about 70% dark fill. Text inside is about 40% white.
- **Type:** neutral geometric grotesk (Inter / SF Pro class), white, tight tracking at display size.
- **Depth:** constant shallow-focus look. Background blobs are heavily blurred, and foreground elements at mid-transition are motion-blurred.
- **Brand mark:** four-point sparkle, the only saturated gradient object in frame.

## Packaging

No subtitles, no presenter and no stickers. All text is part of the picture (rendered UI or display type), so per rea-video's rules it is not counted as an overlay.

## Sound (not measured: the audio wasn't available)

The genre convention for this style is a music-led edit (light electronic or tech-house, roughly 100–124 BPM) with whooshes on camera moves, soft UI clicks and a riser into the logo. **Unconfirmed for this video.**

## Remake plan (route: write code)

rea-video's `code-render.md` route applies: rebuild every shot as HTML/CSS/JS animation driven by one timeline and render it frame by frame to MP4. There's nothing to film and nothing to generate. What carries over to the FreezeLine film, and what doesn't:

| Keep (mechanism) | Change (expression) |
|---|---|
| Dark field with soft light blobs and shallow depth of field | Cold palette: ink black with ice-white and steel-blue light, not violet. FreezeLine's brand is black and white, so violet would be off-brand. |
| Kinetic type at extreme scale, tracked by the camera | The words come from FreezeLine's own copy ("Black ice is invisible.") |
| Brand mark as a physical object flying through depth | FreezeLine's pin-and-snowflake mark |
| Real product UI as the cast, in glass or device frames | Real FreezeLine screens: the Buffalo Dec 23, 2022 storm replay, driver and plow-crew panels |
| Phone with stacked notifications, then a second surface sliding up | Phone shows the storm story; the desktop panel slides up behind it |
| Problem → "Introducing" → demo → proof → logo | Same arc. The proof is the real 2022 storm, not invented metrics. |

## Material you must supply

None. Everything is rebuilt from FreezeLine's live site.

## Open questions

- Exact runtime, cut points and BPM: need the video file. If you download it yourself and drop it in `reference/`, `rea-video decompose` can fill in `video/rhythm.md` and `video/sound.md`.
- Whether the "Introducing" word moves left→right or the reverse (one frame can't show direction).

## Map

| Path | ~tokens | What it holds |
|---|---|---|
| `VIDEO.md` | 1.2k | This card and overview |
| `video/timeline.md` | 0.5k | One line per observed frame, `~` = inferred |
| `frames/f00_thumbnail.jpg` … `f75_phone_dashboard.jpg` | images | The four official stills |
