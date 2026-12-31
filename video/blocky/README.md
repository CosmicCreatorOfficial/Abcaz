# Blocky video copier

Rebuilds a Roblox-style 3D animation from a short JSON file. No Roblox Studio, no Blender, no paid service.

Claude only writes the JSON. The camera, poses, 3D, effects and sound are worked out by code, so a copy costs a few small pictures and a page of text instead of a from-scratch build.

## Copy a video

```
bash study.sh original.mp4 out/                          # 1. one overview picture, cut times, length
node fit.mjs scenes/x.json scenes/x.points.json          # 2. finds the camera and poses from points on a frame
node still.mjs scenes/x.json check.png 1 3 5             # 3. quick look at any moments (about 3 s)
node render.mjs scenes/x.json x.mp4                      # 4. full video with sound (about 4 s per second of video)
bash compare.sh original.mp4 x.mp4 out/side              # 5. original beside the copy, and a likeness score
```

Start from `scenes/green-drink.json`. It is the test copy: an 11.7 second fan animation ("Sus drink", found on archive.org) with the same camera, timing, moves and effects, but its own clothes, shirt text, blast and sound.

Only copy videos you own or may reuse. For anything you publish, use your own characters and jokes: learn the camera and timing, not the brand.

## Points file

A list of things to find. Each point is `part:XYZ`, where X, Y, Z is the side of that part's box: `+`, `-` or `0` for the middle. X+ is the character's left, Y+ is up, Z+ is front. Values are pixels in the frame.

- Parts: `head torso armL foreL handL thighL shinL footL` (and `R`), plus each held prop by name.
- `{"find":"camera","pose":"stand","fov":70,"horizon":164,"points":{"head:+-+":[663,319]}}` 70 is Roblox's usual lens. Leave `fov` out to solve it too.
- `{"find":"pose","pose":"sip","start":{...},"points":{...}}` Give `start` a rough guess of the pose. Extras: `floor` (points that touch the ground), `upright` (props that stand straight), `near` (pairs of points that touch, such as a mug and a mouth), `free` (joints it may move), `weak` (0.1 follows the points, 1 stays near `start`).
- `{"find":"ground","points":[[390,540]]}` prints where those pixels are on the floor. Use it for `floor.at` and `floor.cell`.

It prints how many pixels each point is off. Under 10 on average looks right.

## Scene file

| Part | What it holds |
| --- | --- |
| `size fps duration` | the video |
| `world` | sky, checkered floor, fog, sun, fill and ambient light |
| `camera` | list of `{t, at, yaw, pitch, fov}`. A new entry is a cut; add `"glide": true` to move there instead |
| `actors` | skin, face (`smile shock none`), shirt, print, jacket, pants, shoes, hat, `size` of body parts, `holds` (`mug`, `keyboard`) |
| `poses` | joint angles in degrees, plus `move` and `turn` for the whole body |
| `timeline` | `{t, actor, pose, dur, ease}` or `{t, actor, face}`. Eases: `linear in out inOut back` |
| `fx` | `bars lines split soft shake flash blast`, each with `t` and `dur` |
| `sounds` | `sip gulp whoosh thud zap warble tick drone riser boom`. Effects add their own sounds unless `"quietFx": true` |

New props and faces go in `rig.js`, effects in `fx.js`, sounds in `sound.mjs`. Fast flashing can trigger seizures: say so before the video if you post one.

## Stories with many shots

Give the scene a `shots` list and it becomes a story: each shot has a `set`, a `cam` and a `cast`. Example: `scenes/doll-lady/` (38 shots, 59 seconds).

1. `script.json`: `[who, line, pause after]`. Write and fix the jokes here first.
2. `voice.py MODEL VOICES` speaks it on this machine with Kokoro (`kokoro-v1.0.int8.onnx` and `voices-v1.0.bin` from the kokoro-onnx releases) and writes `vo/lines.json`. Whisper with `--word_timestamps True` gives `vo/all.json` for the captions.
3. `make_scene.py 720x1280` turns the timing into `scene.json`, so a changed line moves every shot after it.
4. `WIDTH=230 COLS=9 node still.mjs scene.json sheet.png TIMES` shows every shot in one picture. Only then render.

- Sets (`sets.js`): `street classroom yard bedroom woods tower laundry tabletop`. Hide a named part with `hide`; parts starting with `_` stay hidden until `show`.
- Cast: `{at, turn, pose, face, faces, do, to, wait, over}`. Poses and moves (`walk spin wind shake dance talk`) are in `story.js`. `in` puts one actor in another's hand.
- Faces: `happy flat bored worry shout sleep evil glee fine`. Hair: `messy curly long beanie bun`. `doll: true` makes a burlap doll.
- Render time is about 6 to 10 minutes for a minute of 1080x1920. Run nothing heavy beside it.

## What it cannot do

Faces that talk, cloth, hair, realistic people, or a character whose exact look comes from a downloaded Roblox model. For those use Roblox Studio with Moon Animator 2, or Blender.
