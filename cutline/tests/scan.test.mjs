import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { makeHead, project, makeFrame } from './scan-head.mjs';
import { frontalise, fitRotation } from '../js/scan/geometry.js';
import { measure, outline, plausible, robust, combineHeads } from '../js/scan/measure.js';
import { NORMS, SHAPES, PROTOTYPES, classify, score, ranked } from '../js/scan/classify.js';
import { browLine, estimateHairline, findHairline, sameHeight } from '../js/scan/hairline.js';
import { PHOTO_CM, cameraDraft, photoDraft } from '../js/scan/views.js';
import { Crowd } from '../js/scan/crowd.js';
import { buildRaw, finalise, hairlineRange, stillMap } from '../js/scan/draft.js';
import { CaptureSteps, SteadyChecks } from '../js/scan/gates.js';
import { readExif, focalPixels } from '../js/scan/exif.js';

const W = 1280, H = 720;
const look = (points, view = {}, focal = null) => frontalise(project(points, view), view.w || W, view.h || H, focal);
const read = (head, hairline = estimateHairline(head.points)) => measure(head.points, hairline, { pitch: head.pose.pitch });
const KEYS = ['faceLength', 'foreheadWidth', 'jawWidth', 'chinWidth'];
const near = (a, b, tol, label) => assert.ok(Math.abs(a - b) <= tol, `${label}: ${a} vs ${b}`);
const draftOf = (z, n = 1, info = { source: 'photo', takenAt: 'x' }) => ({ raw: buildRaw(Array.from({ length: n }, () => makeFrame(makeHead(z))), [], info) });

test('measures do not depend on position, scale, frame shape or head turn', () => {
  const head = makeHead();
  const base = read(look(head));
  for (const v of [{ width: 90 }, { width: 600 }, { cx: 0.2, cy: 0.7 }, { w: 720, h: 1280 }, { roll: 25 }, { yaw: 20 }, { yaw: -20 }, { pitch: 12 }, { pitch: -12 }, { yaw: 15, pitch: 8, roll: -10 }]) {
    const head2 = look(head, v);
    const m = measure(head2.points, estimateHairline(head2.points)); // geometry only, no pitch trim
    for (const k of KEYS) near(m[k], base[k], 0.02, `${k} ${JSON.stringify(v)}`);
    near(m.jawAngleDeg, base.jawAngleDeg, 0.8, `angle ${JSON.stringify(v)}`);
  }
});

test('pose signs: nose to image right is positive yaw, face up is positive pitch, clockwise is positive roll', () => {
  const head = makeHead();
  const zero = look(head).pose;
  const nose = (v) => project(head, v)[1].x - project(head, v)[168].x;
  assert.ok(nose({ yaw: 20 }) > nose({}));
  near(look(head, { yaw: 20 }).pose.yaw - zero.yaw, 20, 1, 'yaw');
  near(look(head, { roll: 15 }).pose.roll - zero.roll, 15, 1, 'roll');
  const up = project(head, { pitch: 15 }), flat = project(head);
  assert.ok(up[1].y < flat[1].y, 'the nose rises when the face points up');
  near(look(head, { pitch: 15 }).pose.pitch - zero.pitch, 15, 1, 'pitch');
});

test('fitRotation recovers identity', () => {
  const pts = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0.5]];
  fitRotation(pts, pts).forEach((r, i) => r.forEach((v, j) => near(v, i === j ? 1 : 0, 1e-9, 'R')));
});

test('points project back onto the picture they came from', () => {
  const head = makeHead();
  for (const [v, focal] of [[{ yaw: 9, pitch: 4, roll: 6 }, null], [{ yaw: -7, cx: 0.4 }, 960]]) {
    const lm = project(head, v), g = frontalise(lm, W, H, focal);
    for (const i of [10, 152, 234, 454, 1, 172]) {
      const [x, y] = g.toImage(g.points[i]);
      near(x, lm[i].x * W, 0.5, `x${i}`);
      near(y, lm[i].y * H, 0.5, `y${i}`);
    }
  }
});

test('a close camera stretches the face and the correction takes most of it out', () => {
  const head = makeHead(), cm = 13.8, focal = 960;
  // True perspective picture of the same head at a given distance.
  const shot = (z) => head.map(([x, y, d]) => { const k = focal / (z + d * cm); return { x: 0.5 + x * cm * k / W, y: 0.5 + y * cm * k / H, z: d * cm * focal / z / W }; });
  const portrait = read(frontalise(shot(200), W, H)).faceLength;
  for (const z of [40, 55, 80]) {
    const raw = read(frontalise(shot(z), W, H)).faceLength, fixed = read(frontalise(shot(z), W, H, focal)).faceLength;
    assert.ok(raw > portrait * 1.02, `${z} cm stretches`);
    assert.ok(Math.abs(fixed - portrait) < 0.62 * Math.abs(raw - portrait), `${z} cm: ${raw} -> ${fixed}, want ${portrait}`);
  }
});

test('unusable landmarks are refused, not turned into numbers', () => {
  const lm = project(makeHead());
  assert.equal(frontalise(null, W, H), null);
  assert.equal(frontalise([], W, H), null);
  assert.equal(frontalise(lm, 0, H), null);
  assert.equal(frontalise(lm.map((p, i) => (i === 7 ? { ...p, y: NaN } : p)), W, H), null);
  assert.equal(frontalise(lm.map(() => ({ x: 0.5, y: 0.5, z: 0 })), W, H), null);
  assert.equal(plausible({ ...read(look(makeHead())), faceLength: NaN }), false);
  const broken = score({ faceLength: NaN, foreheadWidth: 1, jawWidth: 1, jawAngleDeg: 130, thirds: { upper: 0.3 } });
  near(Object.values(broken).reduce((a, b) => a + b), 1, 1e-9, 'sum');
});

const face = (o = {}) => ({ faceLength: 1.4, foreheadWidth: 0.863, jawWidth: 0.787, jawAngleDeg: 134.4, jawCurve: 0.5, thirds: { upper: 0.322, middle: 0.34, lower: 0.338 }, ...o });
const sweep = (key, from, to, n = 60) => Array.from({ length: n }, (_, i) => score(face({ [key]: from + (to - from) * i / (n - 1) })));
const rises = (list, s) => list.every((v, i) => !i || v[s] >= list[i - 1][s] - 1e-12);

test('the classifier is monotone in every direction that matters', () => {
  const longer = sweep('faceLength', 1.05, 1.85);
  assert.ok(rises(longer, 'oblong'), 'longer is never less oblong');
  assert.ok(rises(longer.slice().reverse(), 'round'), 'longer is never more round');
  const wideJaw = sweep('jawWidth', 0.68, 0.92);
  assert.ok(rises(wideJaw, 'triangle'));
  assert.ok(rises(wideJaw.slice().reverse(), 'diamond'));
  const softer = sweep('jawAngleDeg', 120, 148);
  assert.ok(rises(softer, 'heart'));
  assert.ok(rises(softer.slice().reverse(), 'square'));
  const wideForehead = sweep('foreheadWidth', 0.74, 0.97);
  assert.ok(rises(wideForehead, 'heart'));
  assert.ok(rises(wideForehead.slice().reverse(), 'triangle'));
});

test('every shape is reachable and each prototype is its own best match', () => {
  for (const s of SHAPES) {
    const draft = draftOf(Object.fromEntries(Object.entries(PROTOTYPES[s]).map(([k, v]) => [k, v * 1.3])));
    assert.equal(finalise(draft).classification.primary, s);
  }
});

test('scores are a distribution and confidence follows margin and spread', () => {
  const clear = face({ faceLength: 1.62 });
  const c = classify(clear, { faceLength: 0.008, foreheadWidth: 0.004, jawWidth: 0.004, jawAngleDeg: 0.5 });
  assert.equal(c.primary, 'oblong');
  assert.equal(c.confidence, 'high');
  near(Object.values(c.scores).reduce((a, b) => a + b), 1, 1e-9, 'sum');
  assert.deepEqual(Object.keys(c.scores), SHAPES);
  assert.ok(c.reasons.length >= 2 && c.reasons.length <= 4);
  assert.notEqual(classify(clear, { faceLength: 0.25, foreheadWidth: 0.1, jawWidth: 0.1, jawAngleDeg: 9 }).confidence, 'high');
  assert.notEqual(classify(clear, null, { jawTrust: 0.35 }).confidence, 'high');
  assert.equal(classify(face({ jawAngleDeg: 132 })).confidence, 'low', 'a face between shapes says so');
});

const maskAt = (y, columns = () => true) => (sx, sy) => (sy < y && columns(sx) ? 1 : 0);
test('hairline: found, covered, bald, patchy and cropped', () => {
  const p = makeHead(), brow = browLine(p), usual = estimateHairline(p);
  const real = findHairline(p, maskAt(usual - 0.03));
  assert.equal(real.source, 'detected');
  near(real.y, usual - 0.03, 0.01, 'y');
  assert.ok(real.confidence > 0.8);
  const noisy = findHairline(p, (x, y) => (y < usual || (Math.abs(y - (brow - 0.2)) < 0.01) ? 1 : 0));
  near(noisy.y, usual, 0.01, 'a stray strand is ignored');
  for (const sample of [maskAt(brow - 0.1), maskAt(-9), maskAt(usual - 0.3), maskAt(usual, (x) => x > 0.1), () => NaN, null]) {
    const h = findHairline(p, sample);
    assert.equal(h.source, 'estimated');
    assert.equal(h.y, usual);
    assert.ok(h.confidence < 0.4);
  }
});

test('hairline: a cap or a thin band of hair is found but not trusted', () => {
  const p = makeHead(), usual = estimateHairline(p);
  const cap = findHairline(p, (x, y) => (y < usual && (y > usual - 0.07 || Math.abs(x) < 0.1) ? 1 : 0));
  assert.equal(cap.source, 'detected');
  near(cap.y, usual, 0.01, 'y');
  assert.ok(cap.confidence <= 0.4);
});

test('finalise: dragging the hairline changes the length, never the widths', () => {
  const draft = draftOf({}, 5, { source: 'camera', takenAt: 'x' });
  const a = finalise(draft), b = finalise(draft, { hairlineY: a.hairline.y - 0.1 });
  near(b.measures.faceLength - a.measures.faceLength, 0.1, 1e-3, 'length');
  assert.equal(a.measures.jawWidth, b.measures.jawWidth);
  assert.equal(b.hairline.source, 'adjusted');
  assert.ok(b.classification.scores.oblong > a.classification.scores.oblong);
  const [top] = hairlineRange(draft);
  near(finalise(draft, { hairlineY: -50 }).hairline.y, top, 1e-3, 'clamped');
  assert.equal(finalise(draft, { hairlineY: NaN }).hairline.source, 'detected');
  const beard = finalise(draft, { beardHidesJaw: true });
  assert.ok(beard.quality.issues.some((i) => i.id === 'beard'));
  assert.deepEqual(finalise(draft), a, 'pure');
});

test('outline is closed, clockwise from the top centre, hairline to chin', () => {
  const p = makeHead(), y = estimateHairline(p), o = outline(p, y);
  assert.equal(o.length, 72);
  near(o[0][0], 0, 0.01, 'starts centred');
  near(Math.min(...o.map((q) => q[1])), y, 0.01, 'top');
  near(Math.max(...o.map((q) => q[1])), p[152][1], 0.01, 'chin');
  assert.ok(o[9][0] > 0.2);
  let area = 0;
  o.forEach(([x, yy], i) => { const [u, v] = o[(i + 1) % o.length]; area += x * v - u * yy; });
  assert.ok(area > 0, 'clockwise on a y-down screen');
});

test('the still map goes there and back', () => {
  const g = look(makeHead(), { yaw: 5, roll: 7, pitch: 3 });
  const map = stillMap(g.points, g.toImage, -0.7);
  for (const q of [[0, -0.7], [0.5, 0], [-0.4, 0.43], [0, 0.66]]) {
    const back = map.fromStill(...map.toStill(...q));
    near(back[0], q[0], 1e-9, 'x');
    near(back[1], q[1], 1e-9, 'y');
  }
  const [x, y] = map.toStill(...g.points[152]), want = g.toImage(g.points[152]);
  assert.ok(Math.hypot(x - want[0], y - want[1]) < 0.03 * 240, 'chin lands on the chin');
});

test('outlier frames do not move the result', () => {
  const r = robust([1, 1.01, 0.99, 1, 1.02, 0.98, 5, NaN]);
  near(r.value, 1, 0.01, 'trimmed');
  assert.ok(Number.isNaN(robust([]).value));
  const heads = Array.from({ length: 11 }, (_, i) => makeHead(i < 2 ? { length: 6 } : {}));
  near(combineHeads(heads)[152][1], makeHead()[152][1], 1e-3, 'chin');
});

// ---- gates and the guided capture ----
const good = { faces: 1, distanceCm: 55, widthPx: 240, widthShare: 0.19, centre: [0.5, 0.5], top: 0.1, bottom: 0.8, pose: { yaw: 0, pitch: -5, roll: 0 }, motion: 0, light: { mean: 0.5, clipped: 0, side: 0.1, sharp: 0.3 }, jawOpen: 0.01, smile: 0.05 };
const run = (steady, frame, n, from = 0) => { let v; for (let i = 0; i < n; i++) v = steady.update(frame, 'front', from + i * 33); return v; };

test('checks: each problem is named, and none is raised for a good frame', () => {
  assert.ok(run(new SteadyChecks(), good, 5).good);
  const cases = {
    face: { faces: 0 }, distance: { distanceCm: 25 }, light: { light: { ...good.light, mean: 0.03 } },
    centred: { centre: [0.9, 0.5] }, straight: { pose: { yaw: 25, pitch: -5, roll: 0 } }, neutral: { jawOpen: 0.5 },
  };
  for (const [id, change] of Object.entries(cases)) {
    const v = run(new SteadyChecks(), { ...good, ...change }, 5);
    assert.equal(v.checks[id].ok, false, id);
    assert.ok(v.checks[id].hint.endsWith('.'));
    assert.equal(v.good, false);
  }
  const back = run(new SteadyChecks(), { ...good, faces: 2 }, 5);
  assert.match(back.hint, /one person/);
});

test('checks do not flicker on a value that hovers around the limit', () => {
  const s = new SteadyChecks();
  run(s, good, 5);
  let flips = 0, last = true;
  const hints = new Set();
  for (let i = 0; i < 200; i++) {
    const v = s.update({ ...good, pose: { yaw: i % 2 ? 7.5 : 9.5, pitch: -5, roll: 0 } }, 'front', 200 + i * 33);
    if (v.checks.straight.ok !== last) { flips++; last = v.checks.straight.ok; }
    hints.add(v.hint);
  }
  assert.equal(flips, 0);
  assert.deepEqual([...hints], [null]);
});

test('guided capture: front, one way, the other way, done', () => {
  const c = new CaptureSteps();
  let now = 0;
  const feed = (yaw, n, ok = true) => { let o; for (let i = 0; i < n; i++) o = c.update({ good: ok, yaw, now: (now += 33) }); return o; };
  assert.equal(feed(0, 10, false).progress, 0, 'bad frames do not count');
  feed(0, 39);
  assert.equal(c.step, 'front');
  feed(0, 1);
  assert.equal(c.step, 'turnA');
  assert.equal(feed(0, 50).keep, null);
  assert.match(feed(55, 1).hint, /too far/);
  feed(-28, 8);
  assert.equal(c.step, 'turnB');
  feed(-28, 30);
  assert.equal(c.step, 'turnB', 'the same side twice does not finish it');
  const end = feed(28, 8);
  assert.equal(c.step, 'done');
  assert.equal(end.progress, 1);
  const short = new CaptureSteps();
  for (let i = 0; i < 40; i++) short.update({ good: true, yaw: 0, now: i * 33 });
  short.skipTurns();
  assert.equal(short.step, 'done');
});

test('side turns give a chin position; a single photo gives none', () => {
  const head = makeHead(), frames = Array.from({ length: 5 }, () => makeFrame(head));
  const turns = Array.from({ length: 8 }, (_, i) => makeFrame(head, { yaw: i % 2 ? 26 : -26 }));
  const r = finalise({ raw: buildRaw(frames, turns, { source: 'camera', takenAt: 'x' }) });
  near(r.measures.chinProjection, 0, 0.35, 'average head');
  const forward = head.map((p, i) => ([152, 199, 175, 200].includes(i) ? [p[0], p[1], p[2] - 0.04] : p));
  const f = finalise({ raw: buildRaw(frames, turns.map(() => makeFrame(forward, { yaw: 26 })), { source: 'camera', takenAt: 'x' }) });
  assert.ok(f.measures.chinProjection > r.measures.chinProjection + 0.3);
  assert.equal(finalise(draftOf({})).measures.chinProjection, null);
  assert.equal(finalise(draftOf({})).spread, null);
});

test('EXIF: focal length is read, and ignored after a crop or in junk', () => {
  const tiff = Buffer.alloc(8 + 2 + 12 + 4 + 2 + 36 + 4);
  tiff.write('II', 0); tiff.writeUInt16LE(42, 2); tiff.writeUInt32LE(8, 4);
  const entry = (at, tag, type, value) => { tiff.writeUInt16LE(tag, at); tiff.writeUInt16LE(type, at + 2); tiff.writeUInt32LE(1, at + 4); tiff.writeUInt32LE(value, at + 8); };
  tiff.writeUInt16LE(1, 8); entry(10, 0x8769, 4, 26);
  tiff.writeUInt16LE(3, 26); entry(28, 0xa002, 4, 4000); entry(40, 0xa003, 4, 3000); entry(52, 0xa405, 3, 26);
  const body = Buffer.concat([Buffer.from('Exif\0\0'), tiff]);
  const head = Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 4);
  const file = new Uint8Array(Buffer.concat([head, body]));
  const exif = readExif(file.buffer);
  assert.deepEqual(exif, { focal35: 26, width: 4000, height: 3000 });
  near(focalPixels(exif, 3000, 4000, 1200, 1600), 26 * 2000 / 43.27, 0.01, 'rotated original');
  assert.equal(focalPixels(exif, 2000, 2000, 1600, 1600), null);
  for (const junk of [new ArrayBuffer(0), new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0xff]).buffer, new Uint8Array(500).fill(255).buffer, file.slice(0, 40).buffer]) assert.equal(readExif(junk), null);
});

test('fixtures are complete scan results', () => {
  const dir = new URL('./fixtures/', import.meta.url);
  const files = readdirSync(dir).filter((f) => f.startsWith('scan-'));
  for (const s of [...SHAPES, 'lowconf']) assert.ok(files.includes(`scan-${s}.json`), s);
  for (const f of files) {
    const r = JSON.parse(readFileSync(new URL(f, dir)));
    const name = f.slice(5, -5);
    if (name !== 'lowconf') assert.equal(r.classification.primary, name);
    else assert.equal(r.classification.confidence, 'low');
    assert.equal(r.version, 1);
    assert.ok(plausible(r.measures));
    near(Object.values(r.measures.thirds).reduce((a, b) => a + b), 1, 2e-3, 'thirds');
    near(Object.values(r.classification.scores).reduce((a, b) => a + b), 1, 2e-3, 'scores');
    assert.equal(ranked(r.classification.scores)[0], r.classification.primary);
    assert.ok(r.outline.length >= 36 && r.outline.length <= 80);
    near(r.anchors.chin[1] - r.hairline.y, r.measures.faceLength, 0.02, 'length matches the drawing');
  }
});

// ---- regressions found by attacking the scanner ----

/** What a real camera sees at this distance: landmarks of a head photographed close up, without a recorded lens. */
const shotAt = (head, z, focal = 960) => head.map(([x, y, d]) => {
  const cm = 13.8, k = focal / (z + d * cm);
  return { x: 0.5 + x * cm * k / W, y: 0.55 + y * cm * k / H, z: d * cm * focal / z / W };
});
const photoOf = (lm, selfie, known = false) => {
  const flat = frontalise(lm, W, H);
  const heads = Object.fromEntries(Object.entries(PHOTO_CM).map(([k, cm]) => [k, frontalise(lm, W, H, cm && cm * flat.widthPx / 13.8)]));
  const mid = heads.unsure;
  const kept = { heads, canvas: null, known, expression: { jawOpen: 0, smile: 0 }, hairline: { y: estimateHairline(mid.points), source: 'detected', confidence: 0.9 } };
  return photoDraft([kept], kept, { source: 'photo', takenAt: 'x' }, selfie);
};

test('a photo of unknown distance asks, and is never more than a rough reading until answered', () => {
  const draft = photoOf(shotAt(makeHead({ length: 1.5 }), 45));
  assert.equal(draft.askSelfie, true);
  const unsure = finalise(draft);
  assert.equal(unsure.classification.confidence, 'low');
  assert.ok(unsure.quality.issues.some((i) => i.id === 'perspective'));
  for (const selfie of [true, false]) assert.ok(!finalise(draft, { selfie }).quality.issues.some((i) => i.id === 'perspective'));
  const known = photoOf(shotAt(makeHead(), 45), undefined, true);
  assert.equal(known.askSelfie, false);
  assert.ok(!finalise(known).quality.issues.some((i) => i.id === 'perspective'));
  assert.deepEqual(finalise(known, { selfie: true }), finalise(known, { selfie: false }), 'no question, no effect');
});

test('the selfie answer takes out the stretch, in both directions and as a starting answer', () => {
  const head = makeHead();
  const truth = finalise(photoOf(shotAt(head, 200), false)).measures.faceLength;
  const draft = photoOf(shotAt(head, 45));
  const no = finalise(draft, { selfie: false }), yes = finalise(draft, { selfie: true });
  assert.equal(no.classification.primary, 'oblong', 'uncorrected, an average head at 45 cm reads long');
  assert.ok(yes.classification.scores.oblong < no.classification.scores.oblong);
  assert.ok(Math.abs(yes.measures.faceLength - truth) < 0.5 * Math.abs(no.measures.faceLength - truth));
  assert.deepEqual(finalise(draft, { selfie: false }), no, 'switching back gives the same answer');
  assert.deepEqual(finalise(photoOf(shotAt(head, 45), true)), yes);
  assert.deepEqual(finalise(photoOf(shotAt(head, 45), true), { selfie: undefined }), yes);
});

test('outline and dragged hairline stay on the same pixels when the selfie answer changes', () => {
  const draft = photoOf(shotAt(makeHead(), 45));
  const seen = (r, p) => draft.toStill(...p);
  const a = finalise(draft, { selfie: false });
  const chinA = seen(a, a.anchors.chin), jawA = seen(a, a.anchors.jawL), topA = seen(a, [0, a.hairline.y]);
  const b = finalise(draft, { selfie: true });
  for (const [p, q] of [[chinA, b.anchors.chin], [jawA, b.anchors.jawL], [topA, [0, b.hairline.y]]]) {
    const now = seen(b, q);
    assert.ok(Math.hypot(now[0] - p[0], now[1] - p[1]) < 8, `${now} vs ${p}`); // the face is about 295 pixels wide
  }
  near(draft.hairline.y, b.hairline.y, 1e-3, 'draft.hairline follows');
  // Drag in one reading, then switch: the line stays where it was put, however often finalise runs.
  const y = draft.fromStill(topA[0], topA[1] - 30)[1];
  finalise(draft, { selfie: true, hairlineY: y });
  const spot = draft.toStill(0, y);
  const c = finalise(draft, { selfie: false, hairlineY: y });
  const moved = draft.toStill(0, c.hairline.y);
  assert.ok(Math.abs(moved[1] - spot[1]) < 6, `${moved[1]} vs ${spot[1]}`);
  assert.deepEqual(finalise(draft, { selfie: false, hairlineY: y }), c);
  const d = finalise(draft, { selfie: true, hairlineY: y });
  near(d.hairline.y, y, 1e-3, 'and back again');
});

test('sameHeight finds the same pixel in another reading, also on a tilted head', () => {
  const lm = project(makeHead(), { roll: 30, pitch: 5 });
  const p = frontalise(lm, W, H), q = frontalise(lm, W, H, 900);
  near(sameHeight(p.points, p.toImage, -0.7, p.points, p.toImage), -0.7, 1e-6, 'itself');
  const y = sameHeight(p.points, p.toImage, -0.7, q.points, q.toImage);
  near(sameHeight(q.points, q.toImage, y, p.points, p.toImage), -0.7, 1e-6, 'round trip');
});

test('a camera result that flips with the lens guess is not high confidence', () => {
  const capture = (z, feature) => {
    const lm = shotAt(makeHead({ length: z }), 45), from = frontalise(lm, W, H, 960);
    const entry = { points: from.points, pose: from.pose, distanceCm: 45, jawOpen: 0, smile: 0, hairline: { y: estimateHairline(from.points), source: 'detected', confidence: 0.9 } };
    const front = Array.from({ length: 5 }, () => entry);
    const range = [0.75, 1.33].map((k) => front.map(() => ({ head: frontalise(lm, W, H, 960 * k), from, entry })));
    return finalise(cameraDraft({ front, turned: [], range, best: { canvas: null, toImage: from.toImage } }, { source: 'camera', takenAt: 'x' }));
  };
  let checked = 0;
  for (let z = -2.5; z <= 3; z += 0.25) {
    const r = capture(z);
    const same = [0.75, 1.33].every((k) => {
      const lm = shotAt(makeHead({ length: z }), 45), h = frontalise(lm, W, H, 960 * k);
      return ranked(score(measure(h.points, estimateHairline(h.points), { pitch: h.pose.pitch })))[0] === r.classification.primary;
    });
    if (!same) { checked++; assert.notEqual(r.classification.confidence, 'high', `length ${z}`); }
  }
  assert.ok(checked > 3);
  assert.equal(capture(3).classification.confidence, 'high', 'a clearly long face still is');
});

test('an open mouth caps confidence and says why', () => {
  const at = (jawOpen) => finalise({ raw: buildRaw([makeFrame(makeHead({ length: 2.5 }), {}, { jawOpen })], [], { source: 'photo', takenAt: 'x', issues: jawOpen > 0.15 ? ['expression'] : [] }) });
  assert.equal(at(0.01).classification.confidence, 'high');
  assert.notEqual(at(0.2).classification.confidence, 'high');
  assert.equal(at(0.4).classification.confidence, 'low');
  assert.match(at(0.4).quality.issues.find((i) => i.id === 'expression').message, /mouth was open/);
});

test('a hairline dragged to an extreme is a rough reading', () => {
  for (const z of [{ length: 2 }, { length: -2 }, { jaw: 2, angle: -2 }]) {
    const draft = draftOf(z, 5, { source: 'camera', takenAt: 'x' });
    for (const y of hairlineRange(draft)) {
      const r = finalise(draft, { hairlineY: y });
      assert.equal(r.classification.confidence, 'low');
      assert.match(r.quality.issues.find((i) => i.id === 'hairline').message, /long way/);
    }
    const usual = estimateHairline(draft.raw.points);
    assert.ok(!finalise(draft, { hairlineY: usual - 0.03 }).quality.issues.length, 'a normal correction is fine');
  }
});

test('reasons are true of the numbers they print and do not argue against the result', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 6;
  const z = (v, k) => (v - NORMS[k].mean) / NORMS[k].sd;
  for (let i = 0; i < 3000; i++) {
    const m = face({ faceLength: 1.402 + rnd() * 0.071, foreheadWidth: 0.863 + rnd() * 0.0265, jawWidth: 0.795 + rnd() * 0.02, chinWidth: 0.314 + rnd() * 0.012, jawAngleDeg: 134.4 + rnd() * 3.3, jawCurve: rnd() / 6 + 0.5 });
    const c = classify(m), text = c.reasons.join(' ');
    assert.ok(c.reasons.length >= 2 && c.reasons.length <= 4);
    const lz = z(m.faceLength, 'length');
    assert.equal(/wide, longer than most/.test(text), lz > 0.6);
    assert.equal(/wide, shorter than most/.test(text), lz < -0.6);
    if (/jaw is \d+ percent[^.]*wide side/.test(text)) assert.ok(z(m.jawWidth, 'jaw') > 0.6);
    if (/forehead is \d+ percent[^.]*narrow side/.test(text)) assert.ok(z(m.foreheadWidth, 'forehead') < -0.6);
    if (/square set/.test(text)) assert.ok(c.primary === 'square' && m.jawWidth > NORMS.jaw.mean && z(m.jawAngleDeg, 'angle') < -0.6);
    if (c.primary === 'heart') assert.ok(!/jaw is[^.]*wide side/.test(c.reasons.slice(0, 2).join(' ')));
  }
});

test('diamond and triangle never claim high confidence; a full chin is not a sure heart', () => {
  for (const s of ['diamond', 'triangle']) {
    const c = classify(face({ foreheadWidth: 0.78, jawWidth: s === 'diamond' ? 0.72 : 0.87, chinWidth: 0.3 }), { faceLength: 0.001, foreheadWidth: 0.001, jawWidth: 0.001, jawAngleDeg: 0.1 });
    assert.equal(c.primary, s);
    assert.equal(c.confidence, 'medium');
  }
  const heart = { foreheadWidth: 0.9, jawWidth: 0.76, jawAngleDeg: 139 };
  const narrow = classify(face({ ...heart, chinWidth: 0.3 })), full = classify(face({ ...heart, chinWidth: 0.335 }));
  assert.ok(narrow.scores.heart > full.scores.heart + 0.1);
  assert.notEqual(full.confidence, 'high');
});

test('a level gaze passes the pose check', () => {
  for (const pitch of [-10, -5, 0, 4, 7]) assert.ok(run(new SteadyChecks(), { ...good, pose: { yaw: 0, pitch, roll: 0 } }, 5).good, `pitch ${pitch}`);
  assert.ok(!run(new SteadyChecks(), { ...good, pose: { yaw: 0, pitch: 14, roll: 0 } }, 5).good);
});

test('a different face, or a long absence, is noticed; the same one moving a little is not', () => {
  const at = (z, view, t, crowd, jitter = 0) => crowd.changed(look(makeHead(z).map((p, i) => p.map((v, k) => v + jitter * Math.sin(i * 7 + k * 3 + t))), view), t);
  const same = new Crowd();
  let now = 0, hits = 0;
  for (let i = 0; i < 200; i++) hits += at({}, { yaw: 6 * Math.sin(i / 9), pitch: 5 * Math.sin(i / 13), width: 240 + i / 5 }, now += 40, same, 0.004);
  assert.equal(hits, 0);
  for (let i = 0; i < 20; i++) hits += at({ length: 1.6, forehead: -1, jaw: 1.5, angle: -1 }, {}, now += 40, same, 0.004);
  assert.equal(hits, 1);
  assert.equal(at({}, {}, now += 1500, same), true, 'gone for over a second');
});
