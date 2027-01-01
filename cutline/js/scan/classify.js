// Face shape from measures. Pure and small on purpose: five numbers, seven prototypes, one weight per number.
//
// score(shape) = sum over features of  weight * (prototype * z - prototype^2 / 2),  then a softmax.
// That is a distance to each prototype, and because it is linear in every feature it is monotone:
// make a face longer and "oblong" can only rise while "round" can only fall.
//
// Oval, round, square, oblong and heart prototypes are class means of human-labelled portraits (training half only).
// No labelled diamond or triangle sets exist, so those two follow the textbook definition. See ACCURACY.md.
import { clamp } from './geometry.js';

const LEVELS = ['low', 'medium', 'high'];

export const SHAPES = ['oval', 'round', 'square', 'oblong', 'heart', 'diamond', 'triangle'];

// Typical adult value and spread of each feature, as measured by this scanner.
export const NORMS = {
  length: { mean: 1.402, sd: 0.071 }, // half hairline-to-chin, half brow-to-chin (scaled to the same size)
  forehead: { mean: 0.863, sd: 0.0265 },
  jaw: { mean: 0.795, sd: 0.0206 },
  angle: { mean: 134.4, sd: 3.3 },
  chin: { mean: 0.314, sd: 0.012 },
};
const WEIGHT = { length: 2.1, forehead: 0.6, jaw: 0.7, angle: 1.3, chin: 1 };
const BROW_TO_FULL = 1.402 / 0.95;

// In standard deviations from the typical face. Chin counts where a shape needs a narrow one
// (heart and diamond by definition, round in the labelled faces). Without it, longer and broader chins (more common in dark-skinned faces in every set we checked)
// raised the jaw angle and were misread as heart.
export const PROTOTYPES = {
  oval: { length: 0.1, forehead: 0.05, jaw: -0.25, angle: 0.25 },
  round: { length: -0.9, forehead: -0.05, jaw: -0.1, angle: -0.25, chin: -0.3 },
  square: { length: -0.5, forehead: -0.1, jaw: 0.85, angle: -1.1 },
  oblong: { length: 1.25, forehead: -0.1, jaw: 0.25, angle: 0.35 },
  heart: { length: 0.05, forehead: 0.6, jaw: -0.7, angle: 0.7, chin: -0.5 },
  diamond: { length: 0.1, forehead: -1.4, jaw: -1.2, angle: 0, chin: -0.25 },
  triangle: { length: -0.05, forehead: -1.9, jaw: 1.9, angle: 0.1 },
};

// Head start for oval: it is the middle of the range, so a face with no strong trait belongs there.
const HEAD_START = { oval: 0.25 };

// How much a single photo of the same person typically wanders; used when there is no spread to measure.
const SINGLE_PHOTO_SD = { faceLength: 0.035, foreheadWidth: 0.014, jawWidth: 0.014, jawAngleDeg: 2.2 };

export function features(m) {
  const browToChin = m.faceLength * (1 - m.thirds.upper);
  return {
    length: 0.5 * m.faceLength + 0.5 * browToChin * BROW_TO_FULL,
    forehead: m.foreheadWidth,
    jaw: m.jawWidth,
    angle: m.jawAngleDeg,
    chin: m.chinWidth ?? NORMS.chin.mean,
  };
}

/** All seven shapes, summing to 1. `jawTrust` (0..1) pulls jaw readings towards average when a beard hides them. */
export function score(m, { jawTrust = 1 } = {}) {
  const f = features(m);
  const z = {};
  for (const k of Object.keys(NORMS)) {
    if (!Number.isFinite(f[k])) return Object.fromEntries(SHAPES.map((s) => [s, 1 / SHAPES.length]));
    z[k] = clamp((f[k] - NORMS[k].mean) / NORMS[k].sd, -4, 4);
  }
  z.jaw *= jawTrust;
  z.angle *= jawTrust;
  z.chin *= jawTrust;
  const raw = SHAPES.map((s) => Object.keys(NORMS).reduce((sum, k) => {
    const p = PROTOTYPES[s][k] ?? 0;
    return sum + WEIGHT[k] * (p * z[k] - p * p / 2);
  }, HEAD_START[s] || 0));
  const top = Math.max(...raw);
  const e = raw.map((v) => Math.exp(v - top));
  const total = e.reduce((a, b) => a + b, 0);
  return Object.fromEntries(SHAPES.map((s, i) => [s, e[i] / total]));
}

export const ranked = (scores) => SHAPES.slice().sort((a, b) => scores[b] - scores[a]);

/** Share of plausible re-measurements (one standard deviation either way, each measure in turn) that keep the same shape. */
function stability(m, spread, jawTrust, primary) {
  const sd = { ...SINGLE_PHOTO_SD };
  if (spread) for (const k of Object.keys(sd)) if (Number.isFinite(spread[k])) sd[k] = Math.max(spread[k], sd[k] * 0.35);
  let same = 0, n = 0;
  for (const k of Object.keys(sd)) {
    for (const dir of [-1, 1]) {
      n++;
      if (ranked(score({ ...m, [k]: m[k] + dir * sd[k] }, { jawTrust }))[0] === primary) same++;
    }
  }
  return same / n;
}

const times = (v) => v.toFixed(2);
const pct = (v) => `${Math.round(v * 100)} percent`;

function reasonsFor(m, primary, secondary, opts) {
  const f = features(m);
  const z = Object.fromEntries(Object.keys(NORMS).map((k) => [k, (f[k] - NORMS[k].mean) / NORMS[k].sd]));
  const size = (v, low, mid, high) => (v < -0.6 ? low : v > 0.6 ? high : mid);
  const share = (what, v, zed) => `Your ${what} is ${pct(v)} of your cheekbone width, ${size(zed, 'on the narrow side', 'about average', 'on the wide side')}.`;

  // Each sentence is judged by the very number it prints, never by the blend that is scored.
  const lengthZ = (m.faceLength - NORMS.length.mean) / NORMS.length.sd;
  const lowerZ = (m.faceLength * (1 - m.thirds.upper) * BROW_TO_FULL - NORMS.length.mean) / NORMS.length.sd;
  let length = `Your face is ${times(m.faceLength)} times as long as it is wide, ${size(lengthZ, 'shorter than most', 'close to average', 'longer than most')}.`;
  if (primary === 'oblong' && lengthZ <= 0.6 && lowerZ > 0.6) length += ' From brows to chin it is longer than most.';
  if (primary === 'round' && lengthZ >= -0.6 && lowerZ < -0.6) length += ' From brows to chin it is shorter than most.';

  const cornered = m.jawCurve < 0.35;
  const angle = size(
    z.angle,
    primary === 'square' && z.jaw > 0 ? 'Your jaw is square set, with low, wide corners.' : 'Your jaw turns in to the chin at a tighter angle than most.',
    cornered ? 'The corners of your jaw are easy to see.' : 'Your jaw turns neither sharply nor very softly.',
    cornered ? 'Your jaw narrows steadily from a clear corner down to the chin.' : 'Your jaw slopes smoothly to the chin, without a hard corner.',
  );
  const lines = {
    jaw: share('jaw', m.jawWidth, z.jaw), forehead: share('forehead', m.foreheadWidth, z.forehead),
    chin: share('chin', f.chin, z.chin), angle,
  };
  const order = Object.keys(lines)
    .map((k) => [k, WEIGHT[k] * (PROTOTYPES[primary][k] ?? 0) * z[k]])
    .filter(([k]) => opts.jawTrust === 1 || k === 'forehead')
    .sort((a, b) => b[1] - a[1])
    .filter(([, v], i) => i === 0 || v > -0.1) // leave out what argues against the answer
    .map(([k]) => k);
  const out = [length, ...order.slice(0, 2).map((k) => lines[k])];
  if (secondary) out.push(`Your measurements also sit close to ${secondary}, so it is fair to read you as a blend of ${primary} and ${secondary}.`);
  return out;
}

/**
 * @param m       measures (see CONTRACT.md)
 * @param spread  robust deviations across frames or photos, or null for a single photo
 * @param opts    { jawTrust, hairlineConfidence, quality, ceiling, others }
 *   ceiling: the highest confidence this picture can support; others: the same face measured under other plausible
 *   camera distances, for when the distance is a guess
 */
export function classify(m, spread = null, { jawTrust = 1, hairlineConfidence = 1, quality = 1, ceiling = 'high', others = [] } = {}) {
  const scores = score(m, { jawTrust });
  const order = ranked(scores);
  const [primary, next] = order;
  const margin = scores[primary] - scores[next];
  const steady = stability(m, spread, jawTrust, primary);
  const secondary = scores[next] >= 0.2 || (scores[next] >= 0.15 && margin < 0.15) ? next : null;
  let level = 0; // 0 low, 1 medium, 2 high
  if (scores[primary] >= 0.4 && margin >= 0.1 && steady >= 0.75) level = 1;
  if (scores[primary] >= 0.55 && margin >= 0.25 && steady === 1) level = 2;
  if (level === 2 && (jawTrust < 1 || hairlineConfidence < 0.4 || quality < 0.6)) level = 1;
  if (quality < 0.35) level = 0;
  // No labelled diamond or triangle faces exist to check these two against.
  if (primary === 'triangle' || primary === 'diamond') level = Math.min(level, 1);
  // A heart narrows to the chin; one with a fuller chin than average is not a sure heart.
  if (primary === 'heart' && features(m).chin > NORMS.chin.mean) level = Math.min(level, 1);
  for (const other of others) {
    const [first, second] = ranked(score(other, { jawTrust }));
    if (first !== primary) level = Math.min(level, second === primary || first === secondary ? 1 : 0);
  }
  level = Math.min(level, LEVELS.indexOf(ceiling));
  return {
    primary,
    secondary,
    scores,
    confidence: LEVELS[level],
    reasons: reasonsFor(m, primary, secondary, { jawTrust }),
  };
}
