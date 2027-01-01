// A parametric face in ScanResult geometry. Used for the neutral average head (no scan yet)
// and for showing a style on each of the seven shapes.
import { curve, resample } from './geom.js';

export const AVERAGE = { faceLength: 1.38, foreheadWidth: 0.89, jawWidth: 0.79, chinWidth: 0.42, jawAngleDeg: 128, jawCurve: 0.55 };

export const SHAPES = {
  oval: { faceLength: 1.42, foreheadWidth: 0.88, jawWidth: 0.76, chinWidth: 0.4, jawAngleDeg: 130, jawCurve: 0.6 },
  round: { faceLength: 1.2, foreheadWidth: 0.87, jawWidth: 0.83, chinWidth: 0.47, jawAngleDeg: 134, jawCurve: 0.95 },
  square: { faceLength: 1.24, foreheadWidth: 0.93, jawWidth: 0.91, chinWidth: 0.52, jawAngleDeg: 114, jawCurve: 0.12 },
  oblong: { faceLength: 1.6, foreheadWidth: 0.92, jawWidth: 0.85, chinWidth: 0.44, jawAngleDeg: 124, jawCurve: 0.45 },
  heart: { faceLength: 1.38, foreheadWidth: 0.97, jawWidth: 0.68, chinWidth: 0.3, jawAngleDeg: 132, jawCurve: 0.4 },
  diamond: { faceLength: 1.42, foreheadWidth: 0.79, jawWidth: 0.7, chinWidth: 0.3, jawAngleDeg: 130, jawCurve: 0.3 },
  triangle: { faceLength: 1.3, foreheadWidth: 0.79, jawWidth: 0.94, chinWidth: 0.52, jawAngleDeg: 118, jawCurve: 0.35 },
};

/** Build a ScanResult-shaped object from widths and length (cheekbone width = 1). */
export function modelScan(params = {}) {
  const m = { ...AVERAGE, ...params };
  const chin = m.faceLength * 0.575;
  const top = chin - m.faceLength;
  const fh = m.foreheadWidth / 2;
  const jw = m.jawWidth / 2;
  const cw = m.chinWidth / 2;
  const jawY = chin * 0.56;
  const sq = 1 - m.jawCurve;
  const right = [
    [0, top],
    [fh * 0.52, top + 0.015 * m.faceLength],
    [fh * 0.86, top + 0.085 * m.faceLength],
    [fh, top + 0.22 * m.faceLength],
    [0.492, -0.09],
    [0.497, 0.08],
    [(0.49 + jw) / 2 + 0.008, jawY * 0.58],
    [jw, jawY],
    [jw - (jw - cw) * (0.42 - 0.14 * sq), jawY + (chin - jawY) * (0.44 + 0.1 * sq)],
    [cw, chin - (0.085 - 0.02 * sq) * 1.1],
    [cw * 0.5, chin - 0.016],
    [0, chin],
  ];
  const half = resample(curve(right, 0.02), 25);
  const r = (v) => Math.round(v * 1e4) / 1e4;
  const outline = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [r(x), r(y)]);
  const brow = top + m.faceLength * 0.345;
  const base = top + m.faceLength * 0.665;
  const eye = brow + 0.145;
  const mouth = base + (chin - base) * 0.34;
  return {
    version: 1,
    source: 'photo',
    takenAt: '2000-01-01T00:00:00.000Z',
    frames: 1,
    measures: { ...m, cheekboneWidth: 1, thirds: { upper: 0.345, middle: 0.32, lower: 0.335 }, asymmetry: 0, chinProjection: null },
    spread: { faceLength: null, foreheadWidth: null, jawWidth: null, jawAngleDeg: null },
    hairline: { y: top, source: 'estimated' },
    outline,
    anchors: {
      browL: [-0.235, brow - 0.03], browR: [0.235, brow - 0.03],
      browInnerL: [-0.1, brow + 0.005], browInnerR: [0.1, brow + 0.005],
      browOuterL: [-0.36, brow + 0.02], browOuterR: [0.36, brow + 0.02],
      eyeL: [-0.225, eye], eyeR: [0.225, eye], eyeWidth: 0.2,
      noseBridge: [0, eye - 0.01], noseTip: [0, base - 0.055], noseBase: [0, base], noseWidth: 0.25,
      mouthL: [-0.175, mouth], mouthR: [0.175, mouth], lipTop: [0, mouth - 0.045], lipBottom: [0, mouth + 0.065],
      chin: [0, chin], jawL: [-jw, jawY], jawR: [jw, jawY], earL: [-0.5, eye - 0.03], earR: [0.5, eye - 0.03],
    },
    quality: { score: 1, issues: [] },
    classification: { primary: null, secondary: null, scores: {}, confidence: 'low', reasons: [] },
  };
}

export const averageScan = () => modelScan();
export const shapeScan = (id) => modelScan(SHAPES[id] || AVERAGE);
