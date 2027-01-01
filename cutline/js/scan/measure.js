// Pure measurement of a frontal head (see geometry.js). Every length is in cheekbone widths.
import { OVAL, clamp, median, mid } from './geometry.js';
import { browLine } from './hairline.js';

// Contour landmarks from cheekbone to chin, image-left and image-right, in matching order.
const LEFT = [234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152];
const RIGHT = [454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152];
const PAIRS = [[103, 332], [54, 284], [21, 251], [127, 356], [93, 323], [132, 361], [58, 288], [172, 397], [136, 365],
  [150, 379], [149, 378], [176, 400], [70, 300], [105, 334], [107, 336], [33, 263], [133, 362], [129, 358], [61, 291]];
const DEG = 180 / Math.PI;

const xy = (p) => [p[0], p[1]];
const width = (p, a, b) => Math.abs(p[b][0] - p[a][0]);
function angleAt(a, v, b) {
  const ux = a[0] - v[0], uy = a[1] - v[1], wx = b[0] - v[0], wy = b[1] - v[1];
  const d = Math.hypot(ux, uy) * Math.hypot(wx, wy);
  return d > 0 ? Math.acos(clamp((ux * wx + uy * wy) / d, -1, 1)) * DEG : NaN;
}
const bothSides = (fn) => (fn(LEFT) + fn(RIGHT)) / 2;

/** Jaw angle from the front: cheekbone (234/454) - jaw corner (172/397) - chin (152). Smaller is squarer. */
export const jawAngle = (p) => bothSides((s) => angleAt(p[s[0]], p[s[4]], p[s[10]]));

/** How evenly the contour turns between cheekbone and chin. A hard corner puts most of the turn in one place. */
function jawCurve(p) {
  const sharpest = bothSides((s) => {
    const turn = [];
    for (let i = 1; i < s.length - 1; i++) turn.push(180 - angleAt(p[s[i - 1]], p[s[i]], p[s[i + 1]]));
    let top = 0;
    for (let i = 1; i < turn.length - 1; i++) top = Math.max(top, turn[i - 1] + turn[i] + turn[i + 1]);
    return top;
  });
  return clamp((44 - sharpest) / 16, 0, 1); // adults run from about 30 degrees (even) to 42 (one corner)
}

/** Chin position relative to the line down the forehead and nose base. Positive is further forward. */
export function chinDepth(p) {
  const top = p[9], base = p[2], chin = p[199] && p[152] ? mid(p[152], p[199]) : p[152];
  const slope = (base[2] - top[2]) / (base[1] - top[1]);
  return base[2] + slope * (chin[1] - base[1]) - chin[2];
}

function asymmetry(p) {
  let sum = 0;
  for (const [a, b] of PAIRS) sum += Math.hypot(p[a][0] + p[b][0], p[a][1] - p[b][1]);
  return clamp(sum / PAIRS.length / 0.12, 0, 1);
}

/**
 * All measures for a frontal head with a known hairline height.
 * `expression` undoes what an open mouth or a smile does to the outline (slopes fitted on portraits).
 */
export function measure(points, hairlineY, { jawOpen = 0, smile = 0, pitch = NEUTRAL_PITCH } = {}) {
  const p = points;
  const brow = browLine(p), base = p[2][1], open = clamp(jawOpen - 0.02, 0, 0.5), grin = clamp(smile, 0, 1);
  const tip = clamp((pitch - NEUTRAL_PITCH) / 10, -1.5, 1.5); // what the 3D correction leaves over, per 10 degrees
  const upper = brow - hairlineY;
  const middle = base - brow - 0.15 * open + 0.02 * grin;
  const lower = p[152][1] - base - 0.25 * open - 0.025 * grin;
  const faceLength = upper + middle + lower;
  return {
    faceLength,
    foreheadWidth: width(p, 54, 284) + 0.012 * grin + 0.021 * tip,
    cheekboneWidth: 1,
    jawWidth: width(p, 172, 397) + 0.11 * open - 0.019 * grin - 0.015 * tip,
    chinWidth: width(p, 176, 400) - 0.0036 * grin - 0.008 * tip,
    jawAngleDeg: jawAngle(p) + 1.0 * tip + grin - 40 * open,
    jawCurve: jawCurve(p),
    thirds: { upper: upper / faceLength, middle: middle / faceLength, lower: lower / faceLength },
    asymmetry: asymmetry(p),
  };
}

/** Pitch of a typical straight-on portrait in this coordinate system. */
export const NEUTRAL_PITCH = -5;
/** Pitch of a person told to look straight ahead (the middle of 1,500 ordinary photos); people pose with the chin lower. */
export const LEVEL_PITCH = -2;

/** Is every measure a usable number in a range a human head can have? */
export function plausible(m) {
  const flat = [m.faceLength, m.foreheadWidth, m.jawWidth, m.chinWidth, m.jawAngleDeg, m.jawCurve, m.thirds.upper, m.thirds.middle, m.thirds.lower];
  return flat.every(Number.isFinite) && m.faceLength > 0.8 && m.faceLength < 2.2
    && m.foreheadWidth > 0.5 && m.foreheadWidth < 1.3 && m.jawWidth > 0.5 && m.jawWidth < 1.3
    && m.thirds.upper > 0.05 && m.thirds.middle > 0.1 && m.thirds.lower > 0.1;
}

/** Closed outline from the hairline to the chin, clockwise from the top centre, 72 points. */
export function outline(points, hairlineY) {
  const brow = browLine(points);
  const meshTop = points[10][1];
  const stretch = (brow - hairlineY) / Math.max(0.02, brow - meshTop);
  const ring = OVAL.map((i) => {
    const [x, y] = points[i];
    return y < brow ? [x, brow + (y - brow) * stretch] : [x, y]; // lift the top of the mesh up to the real hairline
  });
  const n = ring.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = ring[(i + n - 1) % n], b = ring[i], c = ring[(i + 1) % n], d = ring[(i + 2) % n];
    out.push(b.slice());
    out.push([0, 1].map((k) => (9 * (b[k] + c[k]) - a[k] - d[k]) / 16)); // Catmull-Rom midpoint
  }
  return out;
}

export function anchors(p) {
  const avg = (...ids) => {
    const s = [0, 0];
    for (const i of ids) { s[0] += p[i][0] / ids.length; s[1] += p[i][1] / ids.length; }
    return s;
  };
  return {
    browL: avg(105, 52), browR: avg(334, 282),
    browInnerL: avg(107, 55), browInnerR: avg(336, 285),
    browOuterL: avg(70, 46), browOuterR: avg(300, 276),
    eyeL: avg(33, 133, 159, 145), eyeR: avg(263, 362, 386, 374),
    eyeWidth: (width(p, 33, 133) + width(p, 362, 263)) / 2,
    noseBridge: xy(p[168]), noseTip: xy(p[4]), noseBase: xy(p[2]),
    noseWidth: width(p, 129, 358),
    mouthL: xy(p[61]), mouthR: xy(p[291]), lipTop: xy(p[0]), lipBottom: xy(p[17]),
    chin: xy(p[152]), jawL: xy(p[172]), jawR: xy(p[397]), earL: xy(p[127]), earR: xy(p[356]),
  };
}

/** Median, then the mean of everything within 2.5 robust standard deviations of it. */
export function robust(values) {
  const v = values.filter(Number.isFinite);
  if (!v.length) return { value: NaN, sd: NaN };
  const m = median(v);
  const sd = 1.4826 * median(v.map((x) => Math.abs(x - m)));
  const keep = sd > 0 ? v.filter((x) => Math.abs(x - m) <= 2.5 * sd) : v.filter((x) => x === m);
  return { value: keep.reduce((a, b) => a + b, 0) / keep.length, sd };
}

/** One head from many frames: every coordinate of every point is combined robustly. */
export function combineHeads(heads) {
  if (heads.length === 1) return heads[0].map((p) => p.slice());
  return heads[0].map((_, i) => [0, 1, 2].map((k) => robust(heads.map((h) => h[i][k])).value));
}
