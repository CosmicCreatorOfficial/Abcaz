// What Cutline remembers on this device: measurements and answers, never pictures.
// Storage can be missing, full, blocked or tampered with, so every read is checked and every write may fail quietly.

const KEY = 'cutline.v1';
const MAX_SCANS = 30;
export const SHAPES = ['oval', 'round', 'square', 'oblong', 'heart', 'diamond', 'triangle'];

export const PREF_VALUES = {
  menu: ['either', 'barbershop', 'salon'],
  texture: ['straight', 'wavy', 'curly', 'coily'],
  density: ['fine', 'medium', 'thick'],
  hairline: ['full', 'receding', 'thinning-crown', 'high-forehead'],
  upkeep: ['low', 'medium', 'high'],
  visits: [2, 4, 8, 12],
  facialHair: ['none', 'stubble', 'short-beard', 'full-beard', 'cannot-grow', 'not-asked'],
  setting: ['any', 'conservative', 'expressive'],
};
export const LENGTHS = ['buzz', 'short', 'medium', 'long'];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const point = (v) => Array.isArray(v) && v.length === 2 && num(v[0], -6, 6) && num(v[1], -6, 6);
const text = (v, max = 400) => (typeof v === 'string' ? v.slice(0, max) : '');

const POINT_ANCHORS = ['browL', 'browR', 'browInnerL', 'browInnerR', 'browOuterL', 'browOuterR', 'eyeL', 'eyeR',
  'noseBridge', 'noseTip', 'noseBase', 'mouthL', 'mouthR', 'lipTop', 'lipBottom', 'chin', 'jawL', 'jawR', 'earL', 'earR'];

/** The outline without repeated points, or null if what is left isn't the outline of a face. Repeats can't be drawn. */
function readOutline(v) {
  if (!Array.isArray(v) || v.length > 400 || !v.every(point)) return null;
  const near = (p, q) => Math.abs(p[0] - q[0]) < 1e-4 && Math.abs(p[1] - q[1]) < 1e-4;
  const out = v.filter((p, i) => i === 0 || !near(p, v[i - 1])).map(([x, y]) => [x, y]);
  while (out.length > 1 && near(out[0], out.at(-1))) out.pop();
  if (new Set(out.map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`)).size < 12) return null;
  const size = (axis) => Math.max(...out.map((p) => p[axis])) - Math.min(...out.map((p) => p[axis]));
  return num(size(0), 0.5, 3) && num(size(1), 0.5, 4) ? out : null;
}

/** Returns a clean copy of a stored scan, or null if it cannot be trusted. */
export function readScan(v) {
  if (!isObject(v) || v.version !== 1) return null;
  const m = v.measures;
  if (!isObject(m) || !isObject(m.thirds)) return null;
  if (!num(m.faceLength, 0.4, 4)) return null;
  for (const key of ['foreheadWidth', 'cheekboneWidth', 'jawWidth', 'chinWidth']) if (!num(m[key], 0.05, 3)) return null;
  if (!num(m.jawAngleDeg, 30, 220) || !num(m.jawCurve, -0.5, 1.5) || !num(m.asymmetry, 0, 5)) return null;
  for (const key of ['upper', 'middle', 'lower']) if (!num(m.thirds[key], 0, 1)) return null;
  if (m.chinProjection != null && !num(m.chinProjection, -5, 5)) return null;
  const outline = readOutline(v.outline);
  if (!outline) return null;
  const a = v.anchors;
  if (!isObject(a) || !POINT_ANCHORS.every((key) => point(a[key])) || !num(a.eyeWidth, 0, 2) || !num(a.noseWidth, 0, 2)) return null;
  const c = v.classification;
  if (!isObject(c) || !SHAPES.includes(c.primary) || !isObject(c.scores)) return null;
  if (!isObject(v.hairline) || !num(v.hairline.y, -6, 6)) return null;
  if (Number.isNaN(Date.parse(v.takenAt))) return null;

  const spread = isObject(v.spread)
    ? Object.fromEntries(['faceLength', 'foreheadWidth', 'jawWidth', 'jawAngleDeg'].map((k) => [k, num(v.spread[k], 0, 100) ? v.spread[k] : 0]))
    : null;
  const issues = Array.isArray(v.quality?.issues) ? v.quality.issues : [];
  return {
    version: 1,
    source: v.source === 'camera' ? 'camera' : 'photo',
    takenAt: new Date(v.takenAt).toISOString(),
    frames: num(v.frames, 1, 1e5) ? Math.round(v.frames) : 1,
    measures: {
      faceLength: m.faceLength, foreheadWidth: m.foreheadWidth, cheekboneWidth: m.cheekboneWidth, jawWidth: m.jawWidth,
      chinWidth: m.chinWidth, jawAngleDeg: m.jawAngleDeg, jawCurve: m.jawCurve, asymmetry: m.asymmetry,
      chinProjection: m.chinProjection ?? null,
      thirds: { upper: m.thirds.upper, middle: m.thirds.middle, lower: m.thirds.lower },
    },
    spread,
    hairline: { y: v.hairline.y, source: ['detected', 'adjusted', 'estimated'].includes(v.hairline.source) ? v.hairline.source : 'estimated' },
    outline,
    anchors: {
      ...Object.fromEntries(POINT_ANCHORS.map((key) => [key, [a[key][0], a[key][1]]])),
      eyeWidth: a.eyeWidth, noseWidth: a.noseWidth,
    },
    quality: {
      score: num(v.quality?.score, 0, 1) ? v.quality.score : 0.5,
      issues: issues.filter(isObject).slice(0, 10).map((i) => ({ id: text(i.id, 30), message: text(i.message) })),
    },
    classification: {
      primary: c.primary,
      secondary: SHAPES.includes(c.secondary) && c.secondary !== c.primary ? c.secondary : null,
      scores: Object.fromEntries(SHAPES.map((k) => [k, num(c.scores[k], 0, 1) ? c.scores[k] : 0])),
      confidence: ['high', 'medium', 'low'].includes(c.confidence) ? c.confidence : 'low',
      reasons: Array.isArray(c.reasons) ? c.reasons.slice(0, 6).map((r) => text(r)).filter(Boolean) : [],
    },
  };
}

/** Keeps only known answers with known values. Anything else counts as not answered. */
export function readPrefs(v) {
  const out = { length: [], unsure: [] };
  if (!isObject(v)) return out;
  for (const [key, allowed] of Object.entries(PREF_VALUES)) if (allowed.includes(v[key])) out[key] = v[key];
  if (Array.isArray(v.length)) out.length = LENGTHS.filter((l) => v.length.includes(l));
  if (typeof v.glasses === 'boolean') out.glasses = v.glasses;
  if (Array.isArray(v.unsure)) out.unsure = ['density', 'hairline', 'texture'].filter((k) => v.unsure.includes(k));
  return out;
}

/** The answers a consultation can't do without. The rest sharpen it and can wait. */
export const NEEDED = ['menu', 'length', 'texture', 'density', 'hairline', 'upkeep'];
export const answered = (p, key) => (key === 'length' ? p?.length?.length > 0 : p?.[key] != null);
export const prefsComplete = (p) => NEEDED.every((key) => answered(p, key));

// A clock that was once wrong leaves scans dated in the future. They must not stay "the latest" for ever, so they sort last.
const SLACK = 5 * 60_000;
function newestFirst(entries) {
  const limit = Date.now() + SLACK;
  const when = new Map(entries.map((e) => [e, Date.parse(e.scan.takenAt)]));
  const late = (e) => (when.get(e) > limit ? 1 : 0);
  return [...entries].sort((a, b) => late(a) - late(b) || when.get(b) - when.get(a));
}

function readAll() {
  const stored = localStorage.getItem(KEY);      // may throw: then there is nothing to trust but memory
  let raw = null;
  try {
    raw = JSON.parse(stored);
  } catch { /* unreadable: start clean */ }
  const scans = Array.isArray(raw?.scans) ? raw.scans : [];
  const seen = new Set();
  return {
    prefs: readPrefs(raw?.prefs),
    scans: newestFirst(scans
      .map((entry) => ({ id: typeof entry?.id === 'string' ? entry.id.slice(0, 40) : '', scan: readScan(entry?.scan) }))
      .filter((entry) => entry.id && entry.scan && !seen.has(entry.id) && seen.add(entry.id)))
      .slice(0, MAX_SCANS),
  };
}

export function createStore() {
  let memory = { prefs: readPrefs(null), scans: [] };
  let persistent = true;
  /** Another tab may have saved or deleted since: always start from what is stored, unless storing doesn't work. */
  const read = () => {
    if (!persistent) return;
    try {
      memory = readAll();
    } catch {
      persistent = false;
    }
  };
  read();
  const write = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ prefs: memory.prefs, scans: memory.scans }));
      persistent = true;
    } catch {
      persistent = false;
    }
  };
  return {
    /** False once a write has failed: results then last only until the page is closed. */
    get persistent() { return persistent; },
    get prefs() { return memory.prefs; },
    get scans() { return memory.scans; },
    savePrefs(prefs) { read(); memory.prefs = readPrefs(prefs); write(); },
    saveScan(id, scan) {
      const clean = readScan(scan);
      if (!clean) return;
      read();
      memory.scans = newestFirst([{ id, scan: clean }, ...memory.scans.filter((e) => e.id !== id)]).slice(0, MAX_SCANS);
      write();
    },
    restore(entries) {
      read();
      const have = new Set(memory.scans.map((e) => e.id));
      memory.scans = newestFirst([...memory.scans, ...entries.filter((e) => !have.has(e.id))]).slice(0, MAX_SCANS);
      write();
    },
    removeScan(id) { read(); memory.scans = memory.scans.filter((e) => e.id !== id); write(); },
    clear() {
      memory.scans = [];
      memory.prefs = readPrefs(null);
      try { localStorage.removeItem(KEY); } catch { /* nothing stored then */ }
    },
    /** Calls back after another tab has changed what is stored. */
    onOutsideChange(fn) {
      addEventListener('storage', (event) => {
        if (event.key !== KEY && event.key !== null) return;
        read();
        fn();
      });
    },
  };
}
