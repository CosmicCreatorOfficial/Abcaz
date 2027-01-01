// Brightness and sharpness readings of the face, on two tiny canvases.
import { CROP, cropFrame, drawCrop } from './crop.js';

const SIZE = 96;
const EYES = { w: 160, h: 56, span: 0.9, top: -0.36 }; // the eye band: always has detail when in focus

const makeContext = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d', { willReadFrequently: true });
};

export class LightMeter {
  constructor() {
    this.face = makeContext(SIZE, SIZE);
    this.eyes = makeContext(EYES.w, EYES.h);
  }

  /** mean and clipped are 0..1, side is the left/right imbalance 0..1, sharp is edge strength relative to contrast. */
  read(source, lm, w, h) {
    drawCrop(this.face, source, lm, w, h);
    const d = this.face.getImageData(0, 0, SIZE, SIZE).data;
    const k = SIZE / CROP.side;
    let left = 0, right = 0, nl = 0, nr = 0, clipped = 0;
    for (let y = Math.round((-0.3 - CROP.top) * k); y < (0.45 - CROP.top) * k; y++) {
      for (let x = Math.round((-0.36 + CROP.side / 2) * k); x < (0.36 + CROP.side / 2) * k; x++) {
        const i = (y * SIZE + x) * 4;
        const l = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
        if (l > 0.97) clipped++;
        if (x < SIZE / 2) { left += l; nl++; } else { right += l; nr++; }
      }
    }
    left /= nl;
    right /= nr;
    return {
      mean: (left + right) / 2,
      clipped: clipped / (nl + nr),
      side: Math.abs(left - right) / Math.max(0.02, left + right),
      sharp: this.sharpness(source, lm, w, h),
    };
  }

  sharpness(source, lm, w, h) {
    const f = cropFrame(lm, w, h);
    const c = this.eyes, k = EYES.w / (EYES.span * f.unit);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.translate(EYES.w / 2, -EYES.top * f.unit * k);
    c.scale(k, k);
    c.rotate(-f.angle);
    c.translate(-f.cx, -f.cy);
    c.drawImage(source, 0, 0, w, h);
    const d = c.getImageData(0, 0, EYES.w, EYES.h).data;
    const n = EYES.w * EYES.h, l = new Float32Array(n);
    let mean = 0;
    for (let i = 0; i < n; i++) { l[i] = (d[i * 4] + 2 * d[i * 4 + 1] + d[i * 4 + 2]) / 1020; mean += l[i] / n; }
    let grad = 0, vari = 0;
    for (let y = 1; y < EYES.h - 1; y++) {
      for (let x = 1; x < EYES.w - 1; x++) {
        const i = y * EYES.w + x;
        grad += (l[i + 1] - l[i]) ** 2 + (l[i + EYES.w] - l[i]) ** 2;
        vari += (l[i] - mean) ** 2;
      }
    }
    return vari > 0 ? Math.sqrt(grad / vari) : 0;
  }
}
