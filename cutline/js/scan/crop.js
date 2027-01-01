// A square, roll-aligned crop around the face, used for hair segmentation and light readings.
// Crop coordinates: origin at the cheekbone midpoint, unit = apparent cheekbone width.
export const CROP = { side: 2.6, top: -1.5 }; // covers x -1.3..1.3, y -1.5..1.1

const px = (lm, i, w, h) => [lm[i].x * w, lm[i].y * h];

export function cropFrame(lm, w, h) {
  const l = px(lm, 234, w, h), r = px(lm, 454, w, h);
  const top = px(lm, 10, w, h), chin = px(lm, 152, w, h);
  const el = px(lm, 33, w, h), er = px(lm, 263, w, h);
  const width = Math.hypot(r[0] - l[0], r[1] - l[1]);
  const height = Math.hypot(top[0] - chin[0], top[1] - chin[1]);
  const unit = Math.max(width, height * 0.72); // a turned head looks narrower, its height does not change
  return {
    cx: (l[0] + r[0]) / 2, cy: (l[1] + r[1]) / 2, unit,
    angle: Math.atan2(er[1] - el[1], er[0] - el[0]),
  };
}

/** Draws the aligned crop into `ctx` (a square canvas). Returns the crop frame. */
export function drawCrop(ctx, source, lm, w, h) {
  const f = cropFrame(lm, w, h);
  const size = ctx.canvas.width;
  const k = size / (CROP.side * f.unit);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2, size * (-CROP.top / CROP.side));
  ctx.scale(k, k);
  ctx.rotate(-f.angle);
  ctx.translate(-f.cx, -f.cy);
  ctx.imageSmoothingQuality = 'medium';
  ctx.drawImage(source, 0, 0, w, h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return f;
}

/** Image pixels -> crop units. */
export function toCrop(f, x, y) {
  const dx = (x - f.cx) / f.unit, dy = (y - f.cy) / f.unit;
  const c = Math.cos(f.angle), s = Math.sin(f.angle);
  return [dx * c + dy * s, -dx * s + dy * c];
}
/** Crop units -> image pixels. */
export function fromCrop(f, u, v) {
  const c = Math.cos(f.angle), s = Math.sin(f.angle);
  return [f.cx + (u * c - v * s) * f.unit, f.cy + (u * s + v * c) * f.unit];
}
