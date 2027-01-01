// Just enough EXIF to know how far away a selfie was taken: the 35 mm equivalent focal length. Pure.
// Returns { focal35, width, height } or null. Never throws.
export function readExif(buffer) {
  try {
    const v = new DataView(buffer);
    if (v.byteLength < 12 || v.getUint16(0) !== 0xffd8) return null;
    let o = 2;
    while (o + 4 < v.byteLength) {
      const marker = v.getUint16(o);
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return null;
      const size = v.getUint16(o + 2);
      if (marker === 0xffe1 && v.getUint32(o + 4) === 0x45786966) return readTiff(v, o + 10);
      o += 2 + size;
    }
  } catch { /* truncated or odd file: carry on without it */ }
  return null;
}

function readTiff(v, base) {
  const le = v.getUint16(base) === 0x4949;
  const u16 = (o) => v.getUint16(o, le), u32 = (o) => v.getUint32(o, le);
  const entries = (at, want) => {
    const out = {}, n = Math.min(u16(at), 200);
    for (let i = 0; i < n; i++) {
      const e = at + 2 + i * 12, tag = u16(e);
      if (want.includes(tag)) out[tag] = u16(e + 2) === 3 ? u16(e + 8) : u32(e + 8);
    }
    return out;
  };
  const main = entries(base + u32(base + 4), [0x8769]);
  if (!main[0x8769]) return null;
  const sub = entries(base + main[0x8769], [0xa405, 0xa002, 0xa003]);
  if (!(sub[0xa405] >= 10 && sub[0xa405] <= 300)) return null;
  return { focal35: sub[0xa405], width: sub[0xa002] || 0, height: sub[0xa003] || 0 };
}

/** Focal length in pixels for an image that is (a scaled copy of) the full camera frame, else null. */
export function focalPixels(exif, fullW, fullH, w, h) {
  if (!exif) return null;
  const a = Math.max(exif.width, exif.height), b = Math.min(exif.width, exif.height);
  const near = (x, y) => Math.abs(x - y) <= 0.02 * Math.max(x, y);
  // After a crop the stored frame size no longer matches, and the focal length would be wrong.
  if (!a || !near(a, Math.max(fullW, fullH)) || !near(b, Math.min(fullW, fullH))) return null;
  return exif.focal35 * Math.hypot(w, h) / 43.27;
}
