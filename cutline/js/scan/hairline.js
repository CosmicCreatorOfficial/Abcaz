// Finds where the forehead ends and the hair starts, from a hair probability mask. Pure, no DOM.
// The mesh's top point (10) is only the top of the mesh, usually well below the real hairline.
import { clamp, median } from './geometry.js';

const COLUMNS = [-0.18, -0.135, -0.09, -0.045, 0, 0.045, 0.09, 0.135, 0.18]; // across the middle of the forehead
const STEP = 0.0075;
const SUSTAIN = 0.05; // hair has to continue this far up, so stray strands and specular gaps do not count

/** Depth of the forehead surface at (x, y): follows the mesh, then curves back like a skull above it. */
export function foreheadDepth(points, x, y) {
  const p10 = points[10], p151 = points[151];
  const slope = clamp((p10[2] - p151[2]) / Math.max(0.02, p151[1] - p10[1]), -0.1, 0.6);
  const up = p10[1] - y;
  return p10[2] + slope * up + (up > 0 ? 0.8 * up * up : 0) + 0.7 * x * x;
}

/** The height `y` of one reading of a picture, as the height of the same pixel in another reading (other camera distance). */
export function sameHeight(points, toImage, y, otherPoints, otherToImage) {
  const spot = (p, map, v) => map([0, v, foreheadDepth(p, 0, v)]);
  const target = spot(points, toImage, y);
  const up = spot(otherPoints, otherToImage, -1.35), down = spot(otherPoints, otherToImage, 0.3);
  const axis = [down[0] - up[0], down[1] - up[1]]; // "down the face" on the picture, so a tilted head works too
  const along = (p) => p[0] * axis[0] + p[1] * axis[1];
  let lo = -1.35, hi = 0.3;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (along(spot(otherPoints, otherToImage, m)) < along(target)) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

/** Brow line used for the facial thirds: the middle of both brow bodies. */
export const browLine = (p) => (p[105][1] + p[334][1] + p[52][1] + p[282][1] + p[107][1] + p[336][1] + p[55][1] + p[285][1]) / 8;

/** Where the hairline usually sits for this face, from the parts that can be seen. Used when hair or a hat hides it. */
export function estimateHairline(p) {
  const brow = browLine(p);
  const lower = p[152][1] - brow;
  return brow - clamp(EST.a + EST.brow * (brow - p[10][1]) + EST.lower * lower, 0.36, 0.56);
}
// Least squares on 622 faces with a clean, fully visible hairline; the error has a spread of about 0.04 cheekbone widths.
const EST = { a: 0.182, brow: 0.64, lower: 0.117 };

/** Average hair probability in a wide band just above the hairline. Real hair fills it. */
function solidity(sample, y) {
  let sum = 0, n = 0;
  for (let x = -0.4; x <= 0.401; x += 0.05) {
    for (let up = 0.04; up <= 0.25; up += 0.03) {
      const v = sample(x, y - up);
      if (!Number.isNaN(v)) { sum += v; n++; }
    }
  }
  return n ? sum / n : 1;
}

/**
 * @param sample (x, y) in face units -> hair probability 0..1, or NaN outside the picture
 * @returns { y, source, confidence, reason }
 */
export function findHairline(points, sample) {
  const brow = browLine(points);
  const guess = estimateHairline(points);
  const give = (reason, confidence = 0.2) => ({ y: guess, source: 'estimated', confidence, reason });
  if (!sample) return give('no-segmenter');
  const start = brow - 0.06;
  const limit = brow - 1.0;
  const need = Math.round(SUSTAIN / STEP);
  const found = [];
  let outside = 0;
  for (const x of COLUMNS) {
    let run = 0, hit = null;
    for (let y = start; y > limit; y -= STEP) {
      const v = sample(x, y);
      if (Number.isNaN(v)) { outside++; break; }
      if (v > 0.5) { if (++run >= need) { hit = y + (need - 1) * STEP; break; } } else run = 0;
    }
    found.push(hit);
  }
  const hits = found.filter((v) => v !== null).sort((a, b) => a - b);
  if (hits.length < 5) return give(outside > 4 ? 'cropped' : 'no-hair');
  // Hair can only hang below the true hairline, never above it, so lean towards the higher columns.
  const y = hits[Math.floor((hits.length - 1) * 0.3)];
  const spread = hits[Math.floor((hits.length - 1) * 0.8)] - hits[Math.floor((hits.length - 1) * 0.1)];
  const gap = brow - y;
  if (gap < 0.74 * (brow - guess)) return give('covered'); // a fringe, not a hairline
  // Past this the "hairline" is the crown of a bald or thinning head. The forehead ends where it turns into scalp.
  if (gap > brow - guess + 0.17) return give('no-hair');
  let confidence = 0.95 - clamp((spread - 0.04) * 3, 0, 0.45);
  const off = Math.abs(y - guess);
  confidence -= clamp((off - 0.06) * 3, 0, 0.35);
  // A see-through fringe: some columns reach the scalp, most do not. The usual height is the better guess.
  if (confidence < 0.45 && y > guess) return give('covered', 0.3);
  // Cloth (a cap, scarf or hijab) and a balding crown look like hair only in patches. Ask the person to check the line.
  const solid = solidity(sample, y);
  if (solid < 0.6) confidence = Math.min(confidence, 0.35);
  return { y, source: 'detected', confidence: clamp(confidence, 0.2, 0.95), reason: null, columns: found, spread };
}
