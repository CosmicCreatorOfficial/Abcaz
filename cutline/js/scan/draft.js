// From kept frames to a draft, and from a draft to a ScanResult. Pure: no DOM, no models, cheap to re-run.
import { OVAL, clamp, median } from './geometry.js';
import { anchors, chinDepth, combineHeads, jawAngle, measure, outline, robust } from './measure.js';
import { browLine, estimateHairline, foreheadDepth, sameHeight } from './hairline.js';
import { classify } from './classify.js';

// Chin depth of a typical adult and its spread, as this mesh sees it (600 portraits).
const CHIN = { mean: -0.154, sd: 0.022 };

const ISSUES = {
  pose: 'Your head was slightly turned or tilted, so the widths are a little less certain.',
  light: 'The light was uneven, which makes edges harder to read.',
  blur: 'The picture was soft, so the measurements are less precise.',
  expression: 'You were smiling or your mouth was open, which changes the jaw a little. We allowed for it.',
  distance: 'Your face was small in the picture, so the measurements are less precise.',
  beard: 'Your beard covers the line of your jaw, so the jaw reading counts for less.',
  mouth: 'Your mouth was open, which drops the jaw and makes the face longer. A photo with your mouth closed will read better.',
  perspective: 'We don\'t know how far away the camera was. A selfie makes a face look longer than it is, so this is a rough reading.',
  place: 'The line is a long way from where hairlines usually sit, so this is a rough reading.',
  hairline: 'Your hairline is hidden, so its position is an estimate. Drag the line if it looks wrong.',
};
const COST = { pose: 0.2, light: 0.15, blur: 0.2, expression: 0.1, distance: 0.2, beard: 0.25, hairline: 0.15, perspective: 0.2 };

/**
 * @param frames [{ points, pose, distanceCm, jawOpen, smile, hairline|null }] front-facing heads
 * @param turns  [{ points, pose }] side turns
 * @param info   { source, takenAt, issues: string[] }
 * Every distance in the result belongs to one assumed camera distance; see `views` in index.js.
 */
export function buildRaw(frames, turns, { source, takenAt, issues = [] }) {
  const points = combineHeads(frames.map((f) => f.points));
  const med = (key) => median(frames.map((f) => f[key]));
  const expression = { jawOpen: med('jawOpen'), smile: med('smile'), pitch: median(frames.map((f) => f.pose.pitch)) };

  // Hairline readings are kept as a height above the brows, so a raised chin in one frame cannot shift the result.
  const seen = frames.filter((f) => f.hairline && f.hairline.source === 'detected');
  const tried = frames.filter((f) => f.hairline);
  const brow = browLine(points);
  let hairline;
  let gapSd = 0;
  if (seen.length && seen.length >= tried.length / 2) {
    const gap = robust(seen.map((f) => browLine(f.points) - f.hairline.y));
    gapSd = gap.sd;
    hairline = {
      y: brow - gap.value, source: 'detected',
      confidence: clamp(median(seen.map((f) => f.hairline.confidence)) - 3 * gap.sd, 0.2, 0.95),
    };
  } else {
    hairline = { y: estimateHairline(points), source: 'estimated', confidence: 0.2 };
    gapSd = 0.042;
  }

  let spread = null;
  if (frames.length > 1) {
    const each = frames.map((f) => measure(f.points, browLine(f.points) - 0.45, { jawOpen: f.jawOpen, smile: f.smile, pitch: f.pose.pitch }));
    const sd = (key) => robust(each.map((m) => m[key])).sd;
    spread = {
      faceLength: Math.hypot(sd('faceLength'), gapSd),
      foreheadWidth: sd('foreheadWidth'), jawWidth: sd('jawWidth'), jawAngleDeg: sd('jawAngleDeg'),
    };
  }

  let chinProjection = null, turnedAngle = null;
  if (turns.length >= 4) {
    chinProjection = clamp((median(turns.map((t) => chinDepth(t.points))) - CHIN.mean) / (2 * CHIN.sd), -1, 1);
    turnedAngle = median(turns.map((t) => jawAngle(t.points)));
  }
  return {
    source, takenAt, frames: frames.length, points, expression, spread, chinProjection, turnedAngle,
    hairline, gap: brow - hairline.y, issues, distanceCm: med('distanceCm') || null,
  };
}

const round = (v) => Math.round(v * 1e4) / 1e4;
const tidy = (v) => (typeof v === 'number' ? round(v)
  : Array.isArray(v) ? v.map(tidy)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidy(x)])) : v);

const current = (draft) => (draft.views ? draft.views[draft.view].raw : draft.raw);

/** How far the hairline may be dragged, in face units: [highest, lowest]. */
export function hairlineRange(draft) {
  const brow = browLine(current(draft).points);
  return [brow - 0.95, brow - 0.12];
}

/** Which reading of the picture to use: the answer given, else the starting answer, else the cautious middle. */
function viewOf(draft, selfie) {
  if (!draft.views) return null;
  if (!draft.askSelfie) return 'main';
  const answer = typeof selfie === 'boolean' ? selfie : draft.selfie;
  return answer === true ? 'selfie' : answer === false ? 'other' : 'unsure';
}

/**
 * Hairline heights come in the units of the picture as last drawn. When the answer about the distance changes those
 * units, the same spot on the still gets a new number. Remembering where the number came from keeps repeat calls stable.
 */
function translate(draft, key, hairlineY) {
  if (!key || !Number.isFinite(hairlineY)) return hairlineY;
  const known = draft.dragged?.y === hairlineY ? draft.dragged : { y: hairlineY, view: draft.view };
  draft.dragged = known;
  if (known.view === key) return hairlineY;
  return sameHeight(draft.views[known.view].raw.points, draft.heads[known.view], hairlineY, draft.views[key].raw.points, draft.heads[key]);
}

/**
 * CaptureDraft -> ScanResult.
 * `selfie` (photos with askSelfie only): true corrects for an arm's-length camera, false does not, undefined is unsure.
 * Afterwards draft.toStill and draft.fromStill match the returned outline and hairline.
 */
export function finalise(draft, { hairlineY, beardHidesJaw, selfie } = {}) {
  const key = viewOf(draft, selfie);
  const view = key ? draft.views[key] : { raw: draft.raw, others: [] };
  const { raw } = view;
  const wanted = translate(draft, key, hairlineY);
  if (key) draft.view = key;
  const moved = Number.isFinite(wanted) && Math.abs(wanted - raw.hairline.y) > 1e-4;
  const brow = browLine(raw.points);
  const y = clamp(moved ? wanted : raw.hairline.y, brow - 0.95, brow - 0.12);
  const hairline = { y, source: moved ? 'adjusted' : raw.hairline.source };
  const read = (r, height) => {
    const m = measure(r.points, height, r.expression);
    // The side turns see the jaw corner from another angle; they get a minor say.
    if (r.turnedAngle !== null) m.jawAngleDeg += 0.2 * clamp(r.turnedAngle - m.jawAngleDeg, -5, 5);
    return m;
  };
  const measures = { ...read(raw, y), chinProjection: raw.chinProjection };
  // The same face at the nearest and furthest distance the camera could have been.
  const gap = brow - y;
  const others = view.others.map((o) => read(o, browLine(o.points) - gap * (o.gap / raw.gap)));

  const beard = !!beardHidesJaw;
  const off = Math.abs(y - estimateHairline(raw.points));
  const ids = [...new Set([...raw.issues, ...(beard ? ['beard'] : []), ...(key === 'unsure' ? ['perspective'] : []),
    ...(hairline.source === 'estimated' || (moved && off > 0.17) ? ['hairline'] : [])])];
  const open = raw.expression.jawOpen;
  const say = (id) => (id === 'expression' && open > 0.15 ? ISSUES.mouth : id === 'hairline' && moved ? ISSUES.place : ISSUES[id]);
  const quality = {
    score: clamp(1 - ids.reduce((sum, id) => sum + COST[id], 0), 0.05, 1),
    issues: ids.map((id) => ({ id, message: say(id) })),
  };
  const ceiling = key === 'unsure' || open > 0.25 || (moved && off > 0.27) ? 'low'
    : open > 0.1 || (moved && off > 0.17) ? 'medium' : 'high';
  let { spread } = raw;
  if (spread && moved) spread = { ...spread, faceLength: Math.max(0.015, Math.min(spread.faceLength, 0.03)) };
  return tidy({
    version: 1,
    source: raw.source,
    takenAt: raw.takenAt,
    frames: raw.frames,
    measures,
    spread,
    hairline,
    outline: outline(raw.points, y),
    anchors: anchors(raw.points),
    quality,
    classification: classify(measures, spread, {
      jawTrust: beard ? 0.35 : 1,
      hairlineConfidence: moved ? 0.9 : raw.hairline.confidence,
      quality: quality.score,
      ceiling,
      others,
    }),
  });
}

/** Affine map between face units and still pixels, fitted to the frame the still came from. */
export function stillMap(points, toImage, hairlineY) {
  const from = [], to = [];
  for (const i of [...OVAL, 1, 2, 33, 263, 61, 291, 105, 334]) { from.push(points[i]); to.push(toImage(points[i])); }
  for (const x of [-0.3, -0.15, 0, 0.15, 0.3]) {
    const q = [x, hairlineY, foreheadDepth(points, x, hairlineY)];
    from.push(q);
    to.push(toImage(q));
  }
  const n = from.length;
  const mean = (list, k) => list.reduce((a, p) => a + p[k], 0) / n;
  const fx = mean(from, 0), fy = mean(from, 1), tx = mean(to, 0), ty = mean(to, 1);
  let xx = 0, xy = 0, yy = 0, xu = 0, yu = 0, xv = 0, yv = 0;
  for (let i = 0; i < n; i++) {
    const x = from[i][0] - fx, y = from[i][1] - fy, u = to[i][0] - tx, v = to[i][1] - ty;
    xx += x * x; xy += x * y; yy += y * y; xu += x * u; yu += y * u; xv += x * v; yv += y * v;
  }
  const det = xx * yy - xy * xy;
  const a = (xu * yy - yu * xy) / det, b = (yu * xx - xu * xy) / det;
  const c = (xv * yy - yv * xy) / det, d = (yv * xx - xv * xy) / det;
  const inv = a * d - b * c;
  return {
    toStill: (x, y) => [tx + a * (x - fx) + b * (y - fy), ty + c * (x - fx) + d * (y - fy)],
    fromStill: (px, py) => {
      const u = px - tx, v = py - ty;
      return [fx + (d * u - b * v) / inv, fy + (a * v - c * u) / inv];
    },
  };
}
