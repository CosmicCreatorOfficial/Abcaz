// File -> upright canvas of a sensible size, plus the focal length when the file is an uncropped camera original.
import { ScanError } from './errors.js';
import { focalPixels, readExif } from './exif.js';

const MAX_SIDE = 1600;
const MAX_BYTES = 80 * 1024 * 1024;

async function decode(file) {
  if (globalThis.ImageBitmap && file instanceof ImageBitmap) return { image: file, w: file.width, h: file.height, done() {} };
  if (!(file instanceof Blob) || file.size === 0 || file.size > MAX_BYTES) throw new ScanError('decode', 'not a picture');
  if (file.type && !file.type.startsWith('image/') && file.type !== 'application/octet-stream') throw new ScanError('decode', file.type);
  try {
    const b = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { image: b, w: b.width, h: b.height, done: () => b.close() };
  } catch { /* fall through to <img>, which opens a few more formats (HEIC on Safari) and applies EXIF rotation too */ }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { image: img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw new ScanError('decode', String(err));
  }
}

export async function decodePhoto(file) {
  const { image, w, h, done } = await decode(file);
  try {
    if (!(w >= 32 && h >= 32)) throw new ScanError('too-small');
    const k = Math.min(1, MAX_SIDE / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * k));
    canvas.height = Math.max(1, Math.round(h * k));
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new ScanError('decode', 'no canvas');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    let focal = null;
    if (file instanceof Blob) {
      const exif = readExif(await file.slice(0, 256 * 1024).arrayBuffer());
      focal = focalPixels(exif, w, h, canvas.width, canvas.height);
    }
    return { canvas, focal };
  } finally {
    done();
  }
}
