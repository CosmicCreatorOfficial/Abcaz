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

## Smooth acting

Switches on by itself when a shot uses `keys`, `path`, `lookAt`, `in`, camera `keys`, `punch`, `shakeHit`, `parts` or `props`, or the scene has `mouth` (force it with `"smooth": true`). Old scenes draw exactly as before. All times are seconds from the start of the shot, except `mouth`, which is film time. Use `"fps": 60`.

```json
{ "fps": 60, "mouth": { "max": [[0.5, 0], [0.58, 0.9], [0.7, 0.2], [0.9, 0]] },
  "actors": { "max": { "look": "max" }, "gus": { "skin": "#e0a878", "shirt": "#6a4bb0", "pants": "#3d4657", "shoes": "#2b2b2f" } },
  "shots": [
  { "t": 0, "set": "courtroom",
    "cam": { "at": [0, 4, 13], "look": [0, 3, 0], "fov": 44, "hand": 0.35,
             "keys": [[0, {}], [0.9, { "at": [1, 4, 10] }, { "speed": 1, "bounce": 0 }], [2, { "fov": 38 }, { "over": 1.5 }]],
             "punch": [[1.2, 0.25, 0.6]], "shakeHit": [[1.72, 1]] },
    "cast": {
      "max": { "path": [[-0.3, [-6, 0, 2], 90], [1.1, [-1.5, 0, 4], 60]], "keys": [[0, "stand"], [1.3, "slam", { "speed": 1.1 }]],
               "desk": 2.9, "lookAt": [[0, "gus"], [1.5, "cam"]], "face": "happy", "faces": [[1.2, "angry"]], "blinks": [0.8] },
      "gus": { "at": [2, 0, 4], "turn": -60, "seat": 1.1, "keys": [[0, "sit"], [1, "sitPoint"]], "lookAt": "max" } } },
  { "t": 3, "in": { "type": "whip", "dur": 0.36, "dir": "right" }, "set": "courtroom", "cam": { "at": [0, 5, 9], "look": [0, 3, 0] }, "cast": {} } ] }
```

**Actors**
- `keys`: `[time, pose, {speed, bounce, antic, mirror}]`. The move starts at that time and is mostly there 0.25 s later. `speed` 1 is normal, `bounce` 0-1 (0.3), `antic` is a small move the other way first (0.2), `mirror` swaps left and right. A key at time 0 is already held; use a negative time to start in the middle of a move. A pose can also be joint angles, or `{"like": "point", "torso": [10,0,0]}`, or `{"reach": {"R": [x,y,z]}}` for where a palm goes.
- Poses: `stand point pointHard slam armsCrossed shrug handsUp panic faint leanIn whisper cover` (hands behind the back) `block` (body in the way) `think facepalm cheer knock gavel handsOnHips talk shocked sneak run walk`. Put `sit` in front for a chair: `sit sitPoint sitSlam sitGavel sitShrug sitArmsCrossed`... `slam` lands 0.46 s after its key, `gavel` at 0.38 and 0.73 s, `knock` at 0.41, 0.66 and 0.92 s, `faint` hits the floor at 1.25 s (divide by `speed`). Time sounds and `shakeHit` to these.
- `path`: `[time, [x,y,z], turn, {face}]`: be there at that time, facing `turn`. They face the way they walk, and steps, lean and arm swing follow the speed. Over about 7 studs a second it becomes a run. `face` holds one direction, for walking backwards. `run` and `sneak` as a pose change the style.
- `desk` is the height of the top that fists land on, `seat` the height of the chair (both in world units). `lookAt` is an actor, `"cam"` or a point, or a timed list. `look` on an actor picks a costume from `courtroom.js`.
- Blinks, small eye moves, breathing and weight shift are automatic and differ per actor.

**Faces** blend by themselves: `smile happy flat fine bored worry shock shout sleep glee evil smug guilty panic angry suspicious`, or numbers such as `{"open": 1, "smile": 0.5, "brow": 0.3, "tilt": -0.5, "mouth": 0.2, "wide": 1}`. `mouth` opens the lips from 0 to 1.

**Camera**: `keys` are springs, or an exact ease with `over`. `punch` is `[time, how close 0-1, seconds to hold]` (no hold = stays close). `shakeHit` is `[time, power]`. `hand` is the hand-held drift, 0 for none.

**Props and moving parts** (`extras.js`). One small format moves all of them, called a part below:

`{"keys": [[t, {"pos": [0,1,0], "rot": [0,90,0], "scale": 1}, {"speed": 1, "bounce": 0.3}]], "hop": [[t, height, seconds]], "arc": [[from, to, height]], "rattle": [[t, degrees, seconds, "z"]], "swing": [[t, degrees, "z", seconds per swing, how long it lasts]]}`

Numbers are measured from where the thing was built, and anything left out goes back to its place. Use `{"over": 0.5, "ease": "inOut linear in out"}` in a key for an exact length instead of a spring.

- Cast `hold`: `{"R": "gavel", "L": {"prop": "phone", "turn": [90,180,0], "show": [0.5, 9]}}`. Fists close by themselves. `show` is from and until.
- Cast `parts`: `root` (the whole body, from the feet), `hips`, any joint, and costume pieces such as `wig` and `glasses`.
- Cast `in` also works in smooth acting: one actor carried by another (`hand` is any joint, such as `torso`).
- Cast `sweat`: `[t]` or `[[t, 1]]`, one drop down one side of the head.
- Shot `parts`: named set pieces, `{"knob": {...}, "exitSign": {...}}`. Hidden ones (`_name`) also need `show`.
- Shot `props`: `[{"prop": "window", "at": [0,4,0], "turn": [0,0,0], "scale": 1, ...part}]`, in the room, or on somebody with `"in": "granny", "joint": "root"`. `parts` inside it moves its own pieces (`sash`, `cover`, `lid`). `papers` take `"throw": {"t": 1.2}`.
- Shot `still`: `{"from": 0, "to": 1, "eyes": ["max"]}` freezes everybody, except the faces named in `eyes`. Props and set parts still move.
- Shot `replay`: a film time. Shows that moment again through this shot's own camera; `rate` is its speed.
- `lookAt` entries take `{"over": 1}` for a slow head turn.

**Drawn on top** (in `fx`, all film times): `{"type": "timer", "t", "dur", "from": 50, "label": "PIZZA", "at": [0.18, 0.07]}` counts down in real time; `{"type": "icons", "t", "dur", "at", "list": [{"who": "max", "pop": 1, "cross": 5, "hot": 8}]}` shows the real heads, then crosses them out; `{"type": "ring", "t", "dur", "at": [x,y,z], "r": 0.6}` circles a place in the room. Set `"quietFx": true` if the sounds are placed by hand.

**Between shots**: `in` on the new shot, centred on its start: `whip` (`dir` left, right, up, down), `zoom`, `slide` (`dir` left, right, up, down), `match` (the last camera move carries on through the cut). No `in` is a clean cut.

`quality` (0.75) is how finely the 3D is drawn before it is enlarged; use 1 for a last, slower pass.

Code: `motion.js` bodies, `face.js` faces, `extras.js` props, moving parts and overlays, `camera.js` camera, moves between shots and the final picture.

## What it cannot do

Real speech shapes (lips only open and close), cloth, hair, realistic people, or a character whose exact look comes from a downloaded Roblox model. For those use Roblox Studio with Moon Animator 2, or Blender.
