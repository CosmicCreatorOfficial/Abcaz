# Cutline: module contract

Cutline scans a face on-device, works out its shape, and gives the haircut consultation a very expensive
barber would give. Plain ES modules, no build step, no runtime network calls to other hosts.
Every path is relative, so the folder works from any sub-path (GitHub Pages, an artifact, localhost).

## Who owns what
| Area | Files | Owner |
|---|---|---|
| Scan (camera/photo -> ScanResult) | `js/scan/*`, `tests/scan*.test.mjs`, `tests/fixtures/scan-*.json` | scan engineer |
| Barber knowledge | `data/styles.json`, `data/shapes.json`, `data/beards.json`, `../.claude/skills/master-barber/**` | master barber |
| Recommendation engine | `js/barber/*`, `tests/engine*.test.mjs`, `tests/data.test.mjs` | engine |
| Haircut drawings | `js/draw/*`, `tests/draw*.test.mjs`, `tests/draw-sheet.html` | illustrator |
| Shell, screens, CSS, server | `index.html`, `css/*`, `js/ui/*`, `js/app.js`, `server.mjs`, `tests/e2e*.mjs` | UI |
`vendor/`, `models/`, `fonts/` are vendored and read-only.

## Face shapes (exact ids)
`oval` `round` `square` `oblong` `heart` `diamond` `triangle`

## ScanResult
Unit of length: **cheekbone (bizygomatic) width = 1**. Pose-corrected frontal view.
Origin: midpoint of the cheekbone line. x grows to the image right, **y grows downward**.
```js
{
  version: 1,
  source: 'camera' | 'photo',
  takenAt: ISOString,
  frames: 42,                     // good frames aggregated (1 per photo)
  measures: {                     // widths in cheekbone widths
    faceLength, foreheadWidth, cheekboneWidth /* =1 */, jawWidth, chinWidth,
    jawAngleDeg,                  // gonial angle seen from front, degrees: smaller = squarer
    jawCurve,                     // 0 angular .. 1 fully round lower-face contour
    thirds: { upper, middle, lower },   // sum 1. hairline-brow, brow-nosebase, nosebase-chin
    asymmetry,                    // 0..1, 0 symmetrical (never shown as a "flaw")
    chinProjection                // null if no side turn captured; else -1 recessed .. 0 neutral .. 1 strong
  },
  spread: { faceLength, foreheadWidth, jawWidth, jawAngleDeg },  // robust std-dev across frames/photos; null for 1 photo
  hairline: { y, source: 'detected' | 'adjusted' | 'estimated' },
  outline: [[x,y], ...],          // closed contour, hairline to chin, 36-80 pts, clockwise from top centre
  anchors: {                      // all [x,y] in the same units
    browL, browR, browInnerL, browInnerR, browOuterL, browOuterR, eyeL, eyeR, eyeWidth /* number */,
    noseBridge, noseTip, noseBase, noseWidth /* number */, mouthL, mouthR, lipTop, lipBottom,
    chin, jawL, jawR, earL /* approx top of ear attachment */, earR
  },
  quality: { score /*0..1*/, issues: [{ id, message }] },   // ids: pose, light, blur, expression, distance, beard, hairline
  classification: {
    primary: 'oval', secondary: 'oblong' | null,
    scores: { oval: 0.52, round: 0.1, ... all seven, sum 1 },
    confidence: 'high' | 'medium' | 'low',
    reasons: [ 'Your face is 1.38 times as long as it is wide.' , ...2-4 plain sentences about measurements ]
  }
}
```
`L`/`R` mean image-left / image-right.

### Scan module API (`js/scan/index.js`)
```js
export async function createScanner({ onProgress(fraction, label) }) // loads models -> Scanner
scanner.startCamera(videoEl) / scanner.stopCamera()
scanner.onFrame = (f) => {}   // every processed camera frame (live tracking)
//   f = { face: bool, landmarks: [[x,y]..478 normalised to video], contour: [[x,y]..] normalised face outline,
//         pose: {yaw,pitch,roll} deg, checks: { face, distance, light, centred, straight, neutral } each
//         { ok: bool, hint: string|null }, live: {primary, scores} | null,
//         step: 'front'|'turnA'|'turnB'|'done'|null, progress: 0..1 for the step, hint: string }
scanner.beginCapture({ turns: true }) // guided: front hold -> turn one way -> turn the other. Frames only count when all checks pass
scanner.skipTurns()
scanner.onCaptureDone = (CaptureDraft) => {}
scanner.scanPhotos(File[]|Blob[]|ImageBitmap[], { selfie?: bool }) -> Promise<CaptureDraft>  // throws ScanError {code, message}
//   codes: no-face, multiple-faces, too-small, turned, too-dark, decode, model-load, camera-denied, camera-missing, camera-busy, insecure
finalise(draft, { hairlineY?, beardHidesJaw?: bool, selfie?: bool }) -> ScanResult      // pure, cheap: re-run while the user drags the hairline
scanner.dispose()
```
`CaptureDraft = { still: HTMLCanvasElement|null, toStill(x,y)->[px,py], fromStill(px,py)->[x,y], hairline:{y,source,confidence}, ...raw }`
`still` is the best frame; `toStill` maps face units to still pixels so the UI can draw the outline and hairline on the picture.
`draft.askSelfie` is true when the camera distance cannot be known from the photo. A close camera stretches the face, so the UI asks who
took it and passes `selfie` to `finalise`. Left undefined, confidence is capped at low with a `perspective` issue.

Handedness: `still`, landmarks and results are UNMIRRORED; the UI mirrors the live preview with CSS only.

Pure maths lives in `js/scan/measure.js` and `js/scan/classify.js` (no DOM, node-testable).

## Preferences
```js
{ texture: 'straight'|'wavy'|'curly'|'coily', density: 'fine'|'medium'|'thick',
  hairline: 'full'|'receding'|'thinning-crown'|'high-forehead' ,
  length: ['buzz','short','medium','long'] /* subset user is open to, non-empty */,
  upkeep: 'low'|'medium'|'high',          // daily styling minutes: <2, ~5, 10+
  visits: 2|4|8|12,                       // max weeks they are happy to go between cuts
  facialHair: 'none'|'stubble'|'short-beard'|'full-beard'|'cannot-grow'|'not-asked',
  setting: 'any'|'conservative'|'expressive', glasses: bool,
  menu: 'either'|'barbershop'|'salon' }    // default 'either' (also when missing). UI question: "Which menu do you usually order from?" Barbershop cuts / Salon cuts / Show me both
```

## Style (`data/styles.json` = { version, styles: Style[] }), 45+ entries
```js
{
  id: 'mid-fade-textured-quiff', name: 'Textured quiff with a mid fade', aka: ['...'],
  length: 'buzz'|'short'|'medium'|'long',
  menu: ['barbershop'] | ['salon'] | ['barbershop','salon'],   // where this cut is normally ordered; about the cut, never the client
  textures: { straight: 0..3, wavy: 0..3, curly: 0..3, coily: 0..3 },   // 0 = don't, 3 = made for it
  density:  { fine: 0..3, medium: 0..3, thick: 0..3 },
  hairline: { full: 0..3, receding: 0..3, 'thinning-crown': 0..3, 'high-forehead': 0..3 },
  upkeep: 'low'|'medium'|'high', visitWeeks: 3, setting: ['conservative','everyday','expressive'],
  effects: { height: 0..1, sideWidth: 0..1, foreheadCover: 0..1, jawSoftening: 0..1, jawWidth: 0..1, angularity: 0..1 }, // what the cut does visually
  fit: { oval: -3..3, round:.., square:.., oblong:.., heart:.., diamond:.., triangle:.. },   // the barber's judgement, integers, must use the range
  why:    { <shape>: 'one sentence, why it works on this shape' }  // required where fit >= 2
  whyNot: { <shape>: 'one sentence, what goes wrong' }             // required where fit <= -1
  barberSays: 'two or three sentences in the master barber voice',
  ask: { summary: 'Say this at the shop', sides: '...', top: '...', back: '...', fringe: '...', finish: '...', avoid: 'what to tell them not to do' },
  guards: [ { zone:'sides'|'back'|'top'|'neckline', label:'0.5 to 2, mid fade', mm: [1.5, 6] } ],  // [] for scissor-only work
  styling: { product: '...', steps: ['...'], minutes: 5 }, growOut: '...',
  art: { topHeight: 0..1, topLength: 0..1, flow: 'up'|'back'|'forward'|'side'|'down', sides: 'skin'|'faded'|'short'|'medium'|'long',
         fade: 'none'|'low'|'mid'|'high', sideBulk: 0..1, fringe: 'none'|'straight'|'side'|'textured'|'curtain', fringeLength: 0..1,
         part: 'none'|'side'|'middle', backLength: 'short'|'nape'|'jaw'|'shoulder'|'long', curl: 0..1 /*0 straight .. 1 coily*/,
         special: 'none'|'mullet'|'bun'|'braids'|'locs'|'twists'|'afro'|'flat-top'|'waves'|'mohawk' }
}
```
`data/shapes.json`: `{ <shape>: { name, oneLiner, tell: 'how a barber spots it', goal: 'what the cut should do', goalEffects: {same keys as effects, -1..1 wanted direction}, rules: { do: [..3-5], dont: [..3-5] }, partnerNote } }`
`data/beards.json`: `{ beards: [ { id, name, fit:{shape:-3..3}, why:{}, whyNot:{}, how: '...', needs: 'stubble'|'short-beard'|'full-beard' } ] }`

## Engine (`js/barber/engine.js`, pure)
```js
recommend(scanResult, prefs, { styles, shapes, beards }) -> {
  best:  Pick[3], good: Pick[up to 8], avoid: Pick[3..5],   // best sorted by match desc, varied (not 3 near-identical cuts)
  beard: { pick, avoid } | null,
  goal:  { headline, points: [..] }, rules: {do, dont}, cautions: [string]   // e.g. low confidence, thinning crown honesty
}
Pick = { style, match: 0..100, why: string, whyNot: string|null, tweaks: [string] /* adjustments for THIS face's measures */,
         factors: { shape, hair, lifestyle } /* 0..1 each */ }
describeMatch(match) -> 'Made for you' | 'Strong' | 'Works' | 'Risky'
barberCard(pick, scanResult, prefs) -> { title, lines: [{label, text}], text /* plain text to copy */ }
```
## Drawing (`js/draw/hair.js`, pure string output + tiny DOM helper)
```js
renderLook(scanResult|null, style.art, { size, beard: id|null, showGuides: bool, title }) -> SVG string
// the person's OWN measured outline with the haircut drawn on it; null scan -> a neutral average head.
renderOutline(scanResult, { guides: bool }) -> SVG string   // bare outline with measurement lines and values
```
Colours only through CSS custom properties: `--draw-line`, `--draw-skin`, `--draw-hair`, `--draw-hair-light`, `--draw-guide`.

## Product principles
- Nothing leaves the device. Photos are never stored; only measurements may be kept (localStorage), with a delete button.
- We judge haircuts, never faces. No attractiveness scores, no "flaws", no "fix your face". Users may be teenagers.
- For every gender. Never assume gender from a face; never infer race, age or identity.
- Honest: show confidence, say what was estimated, never claim accuracy we have not measured.
- Plain, sentence-case words. No emoji icons. No all-caps labels, no "01/02/03", no arrows tacked on buttons.
