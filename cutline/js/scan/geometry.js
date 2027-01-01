// Pure 3D geometry: turns raw face-mesh landmarks into a frontal, perspective-free head.
// Input landmarks are normalised image coordinates: x by width, y by height, z by width (towards the camera is negative).
// Face frame: origin at the cheekbone midpoint, x to the image right, y down, z away from the camera.

// The mesh's face outline, clockwise on screen from the top centre.
export const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377,
  152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];

export const CHEEK_L = 234, CHEEK_R = 454, TOP = 10, CHIN = 152;
export const IRIS_L = [469, 470, 471, 472], IRIS_R = [474, 475, 476, 477];

// Reference head for pose fitting, in centimetres, same axes as the face frame. It is the median of about 1,100 fitted
// faces rather than the model's own canonical head, whose chin sits further forward and biases pitch by about 7 degrees.
// Only parts that stay put when the mouth moves: temples, brows, eyes, nose.
const TEMPLATE = {
  10: [0.00, -7.22, -7.58], 151: [0.00, -5.64, -7.86], 9: [0.00, -3.93, -8.04], 8: [0.00, -3.04, -7.87],
  168: [0.00, -2.17, -7.82], 6: [0.00, -1.34, -8.23], 197: [0.00, -0.63, -8.72], 195: [0.00, -0.02, -9.23],
  5: [0.00, 0.64, -9.76], 4: [0.00, 1.44, -9.99], 1: [0.00, 2.07, -9.77], 2: [0.00, 2.70, -8.13],
  33: [-4.45, -1.90, -5.54], 263: [4.45, -1.90, -5.54], 133: [-1.69, -1.63, -6.10], 362: [1.69, -1.63, -6.10],
  159: [-3.35, -2.46, -6.37], 386: [3.35, -2.46, -6.37], 145: [-3.16, -1.53, -6.25], 374: [3.16, -1.53, -6.25],
  70: [-5.81, -3.50, -5.50], 300: [5.81, -3.50, -5.50], 105: [-4.27, -4.36, -7.04], 334: [4.27, -4.36, -7.04],
  107: [-1.53, -4.02, -7.96], 336: [1.53, -4.02, -7.96], 54: [-5.91, -5.42, -4.28], 284: [5.91, -5.42, -4.28],
  21: [-6.52, -4.28, -3.00], 251: [6.52, -4.28, -3.00], 162: [-6.84, -3.00, -1.64], 389: [6.84, -3.00, -1.64],
  127: [-6.96, -1.45, -0.54], 356: [6.96, -1.45, -0.54], 98: [-1.65, 2.44, -7.33], 327: [1.65, 2.44, -7.33],
  129: [-2.02, 1.80, -6.99], 358: [2.02, 1.80, -6.99], 50: [-4.98, 1.32, -6.02], 280: [4.98, 1.32, -6.02],
  116: [-6.32, -0.24, -4.21], 345: [6.32, -0.24, -4.21],
};

export const MEAN_WIDTH_CM = 13.8; // tragus-level face width, adult average
const IRIS_CM = 1.17;
const REFERENCE_CM = 200; // results are "as seen from two metres", roughly a portrait photo
const EYE_DEPTH_CM = 6.3; // the irises sit this far in front of the cheekbone points
// Two corrections fitted on portraits re-projected to 35-90 cm and run through the detector again (see ACCURACY.md):
// the mesh has already absorbed part of the perspective, and close up its cheekbone points slide out onto the cheeks.
const PERSPECTIVE = 0.8;
const SILHOUETTE_CM = 1.1;
const PITCH_CM = 205;
const DEG = 180 / Math.PI;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const dist3 = (a, b) => len(sub(a, b));
export const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
export const median = (values) => {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return NaN;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Largest-eigenvalue eigenvector of a symmetric 4x4 matrix (Jacobi). */
function topEigenvector(m) {
  const a = m.map((r) => r.slice());
  const v = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 30; sweep++) {
    let off = 0;
    for (let p = 0; p < 3; p++) for (let q = p + 1; q < 4; q++) off += a[p][q] ** 2;
    if (off < 1e-18) break;
    for (let p = 0; p < 3; p++) {
      for (let q = p + 1; q < 4; q++) {
        if (Math.abs(a[p][q]) < 1e-15) continue;
        const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < 4; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
        for (let k = 0; k < 4; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
        for (let k = 0; k < 4; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
      }
    }
  }
  let best = 0;
  for (let i = 1; i < 4; i++) if (a[i][i] > a[best][best]) best = i;
  return v.map((row) => row[best]);
}

/** Rotation R (rows) that best maps the template onto the points: p ~ s * R * q + t (Horn's method). */
export function fitRotation(points, template) {
  const n = points.length;
  const cp = [0, 0, 0], cq = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { cp[k] += points[i][k] / n; cq[k] += template[i][k] / n; }
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) {
    S[j][k] += (template[i][j] - cq[j]) * (points[i][k] - cp[k]);
  }
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S;
  const [w, x, y, z] = topEigenvector([
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, -xx + yy - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, -xx - yy + zz],
  ]);
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
  ];
}

const TEMPLATE_IDS = Object.keys(TEMPLATE).map(Number);
const TEMPLATE_POINTS = TEMPLATE_IDS.map((i) => TEMPLATE[i]);

const mul = (R, p) => R.map((r) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);
const mulT = (R, p) => [0, 1, 2].map((k) => R[0][k] * p[0] + R[1][k] * p[1] + R[2][k] * p[2]);

/** yaw > 0: the nose points to the image right. pitch > 0: the face points up. roll > 0: the head leans clockwise on screen. */
export function eulerDegrees(R) {
  const fwd = [-R[0][2], -R[1][2], -R[2][2]]; // where the nose points, image frame
  return {
    yaw: Math.atan2(fwd[0], -fwd[2]) * DEG,
    pitch: Math.atan2(-fwd[1], Math.hypot(fwd[0], fwd[2])) * DEG,
    roll: Math.atan2(R[1][0], R[0][0]) * DEG,
  };
}

const irisDiameter = (P, ids) => Math.max(dist3(P[ids[0]], P[ids[2]]), dist3(P[ids[1]], P[ids[3]]));

/**
 * @param lm      478 landmarks as {x,y,z} or [x,y,z]
 * @param w,h     image size in pixels
 * @param focal   focal length in pixels, or null when unknown (then no perspective correction is made)
 * @returns null for unusable input, else { points (face frame, cheek width = 1), pose, widthPx, distanceCm, toImage }
 */
export function frontalise(lm, w, h, focal = null) {
  if (!lm || lm.length < 468 || !(w > 0) || !(h > 0)) return null;
  const P = new Array(lm.length);
  for (let i = 0; i < lm.length; i++) {
    const p = lm[i];
    const x = p.x ?? p[0], y = p.y ?? p[1], z = p.z ?? p[2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
    P[i] = [(x - 0.5) * w, (y - 0.5) * h, z * w];
  }
  const widthPx = dist3(P[CHEEK_L], P[CHEEK_R]);
  if (!(widthPx > 4) || !(Math.abs(P[TOP][1] - P[CHIN][1]) + Math.abs(P[TOP][0] - P[CHIN][0]) > 4)) return null;

  let cmPerPx = MEAN_WIDTH_CM / widthPx;
  let distanceCm = null, viewCm = null;
  if (focal > 0) {
    // Two rulers of known size: face width and iris. Their geometric mean is steadier than either alone.
    let size = focal * MEAN_WIDTH_CM / widthPx;
    if (P.length >= 478) {
      const iris = (irisDiameter(P, IRIS_L) + irisDiameter(P, IRIS_R)) / 2;
      const byIris = focal * IRIS_CM / iris + EYE_DEPTH_CM;
      if (iris > 2 && byIris / size > 0.7 && byIris / size < 1.4) size = Math.sqrt(size * byIris);
    }
    distanceCm = clamp(size, 15, 400);
    viewCm = distanceCm / PERSPECTIVE;
    cmPerPx = viewCm / (focal / PERSPECTIVE);
  }
  const z0 = (P[CHEEK_L][2] + P[CHEEK_R][2]) / 2;
  const X = P.map(([x, y, z]) => {
    const depth = (z - z0) * cmPerPx; // + away from the camera
    const k = viewCm ? Math.max(0.3, (viewCm + depth) / viewCm) : 1;
    return [x * cmPerPx * k, y * cmPerPx * k, depth];
  });
  const R = fitRotation(TEMPLATE_IDS.map((i) => X[i]), TEMPLATE_POINTS);
  const c = mid(X[CHEEK_L], X[CHEEK_R]);
  const view = (q) => (viewCm ? REFERENCE_CM / (REFERENCE_CM + q[2]) : 1);
  const Q = X.map((p) => mulT(R, sub(p, c)));
  const unit = Math.abs(Q[CHEEK_R][0] - Q[CHEEK_L][0]) * (distanceCm ? 1 - SILHOUETTE_CM / distanceCm : 1);
  if (!(unit > 0)) return null;
  const points = Q.map((q) => { const k = view(q) / unit; return [q[0] * k, q[1] * k, q[2] / unit]; });

  /** Face units (with depth) -> image pixels. */
  const toImage = ([x, y, z = 0]) => {
    const q = [x * unit, y * unit, z * unit];
    const k = view(q);
    const p = mul(R, [q[0] / k, q[1] / k, q[2]]).map((v, i) => v + c[i]);
    const s = viewCm ? viewCm / (viewCm + p[2]) : 1;
    return [p[0] * s / cmPerPx + w / 2, p[1] * s / cmPerPx + h / 2];
  };
  const pose = eulerDegrees(R);
  if (distanceCm) pose.pitch += PITCH_CM / distanceCm; // close up, perspective alone reads as a lowered chin
  return { points, pose, widthPx, distanceCm, toImage };
}
