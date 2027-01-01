// Scoring: how well one cut suits one head. Pure maths, no wording.

export const SHAPES = ['oval', 'round', 'square', 'oblong', 'heart', 'diamond', 'triangle'];
export const MENUS = ['barbershop', 'salon'];
/** Styles that hang on the root. They carry a traction risk, so sparse hair and sore scalps come first. */
export const TENSION = ['braids', 'locs', 'twists'];
const isSponge = (style) => /sponge/i.test(`${style?.id} ${style?.name}`);
export const LENGTHS = ['buzz', 'short', 'medium', 'long'];
export const EFFECTS = ['height', 'sideWidth', 'foreheadCover', 'jawSoftening', 'jawWidth', 'angularity'];
const LEVELS = ['low', 'medium', 'high'];

// The middle of what this scanner reads on real portraits (medians of 710), in cheekbone widths.
// To re-centre after a scanner change: copy the new NORMS means from js/scan/classify.js into NEUTRAL (taper is
// forehead minus jaw), and set each UNIT to about 1.25 standard deviations. engine.test.mjs fails when they drift apart.
// Everything personal is judged as a distance from this; UNIT is a bit more than one standard deviation.
export const NEUTRAL = {
  faceLength: 1.4, foreheadWidth: 0.865, cheekboneWidth: 1, jawWidth: 0.795, chinWidth: 0.315,
  jawAngleDeg: 134.4, jawCurve: 0.52, upper: 0.323, taper: 0.068,
};
const UNIT = { long: 0.09, upper: 0.022, taper: 0.045, angle: 3.6, curve: 0.2 };
const LIMITS = {
  faceLength: [0.9, 2.2], foreheadWidth: [0.5, 1.2], cheekboneWidth: [0.5, 1.5], jawWidth: [0.5, 1.2],
  chinWidth: [0.1, 0.9], jawAngleDeg: [90, 160], jawCurve: [0, 1],
};

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const num = (v, fallback) => (isNum(v) ? v : fallback);
const obj = (v) => (v && typeof v === 'object' ? v : {});
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);

/** Fill the gaps in the preferences so the rest of the engine can trust them. */
export function cleanPrefs(prefs) {
  const p = obj(prefs);
  const asked = Array.isArray(p.length) ? p.length : typeof p.length === 'string' ? [p.length] : [];
  const length = LENGTHS.filter((l) => asked.includes(l));
  return {
    texture: oneOf(p.texture, ['straight', 'wavy', 'curly', 'coily'], null),
    density: oneOf(p.density, ['fine', 'medium', 'thick'], null),
    hairline: oneOf(p.hairline, ['full', 'receding', 'thinning-crown', 'high-forehead'], null),
    length: length.length ? length : [...LENGTHS],
    upkeep: oneOf(p.upkeep, LEVELS, 'medium'),
    visits: isNum(Number(p.visits)) && Number(p.visits) > 0 ? clamp(Number(p.visits), 1, 26) : 4,
    facialHair: oneOf(p.facialHair, ['none', 'stubble', 'short-beard', 'full-beard', 'cannot-grow'], 'not-asked'),
    setting: oneOf(p.setting, ['conservative', 'expressive'], 'any'),
    glasses: p.glasses === true,
    menu: oneOf(p.menu, MENUS, 'either'),
  };
}

/** Turn a ScanResult into the handful of numbers the engine reasons with. */
export function readHead(scan, prefs) {
  const s = obj(scan);
  const m = obj(s.measures);
  const known = {};
  const measure = {};
  for (const [key, [lo, hi]] of Object.entries(LIMITS)) {
    known[key] = isNum(m[key]);
    measure[key] = clamp(num(m[key], NEUTRAL[key]), lo, hi);
  }
  const t = obj(m.thirds);
  known.upper = isNum(t.upper);
  measure.upper = clamp(num(t.upper, NEUTRAL.upper), 0.15, 0.55);
  measure.chinProjection = isNum(m.chinProjection) ? clamp(m.chinProjection, -1, 1) : null;
  const ratio = clamp(measure.faceLength / measure.cheekboneWidth, 0.9, 2.2);

  const c = obj(s.classification);
  const raw = obj(c.scores);
  let scores = {};
  let sum = 0;
  for (const k of SHAPES) { scores[k] = Math.max(0, num(raw[k], 0)); sum += scores[k]; }
  let confidence = oneOf(c.confidence, LEVELS, 'low');
  if (sum <= 0) {
    for (const k of SHAPES) scores[k] = SHAPES.includes(c.primary) ? (k === c.primary ? 0.64 : 0.06) : 1 / 7;
    if (!SHAPES.includes(c.primary)) confidence = 'low';
  } else {
    for (const k of SHAPES) scores[k] /= sum;
  }
  const order = [...SHAPES].sort((a, b) => scores[b] - scores[a] || (b === c.primary) - (a === c.primary));
  const primary = SHAPES.includes(c.primary) ? c.primary : order[0];

  // People are mixes. The surer the scan, the more the leading shape counts.
  const power = { high: 1.6, medium: 1.35, low: 1.1 }[confidence];
  const weights = {};
  let total = 0;
  for (const k of SHAPES) { weights[k] = scores[k] < 0.06 ? 0 : scores[k] ** power; total += weights[k]; }
  for (const k of SHAPES) weights[k] = total > 0 ? weights[k] / total : 1 / 7;
  const likely = order.filter((k) => scores[k] >= 0.15 || k === primary);

  // Personal signals, each roughly -2..2, 0 = nothing unusual. Shakier measures count for less.
  const issues = Array.isArray(obj(s.quality).issues) ? s.quality.issues.map((i) => obj(i).id) : [];
  // Under a beard the jaw is a guess, so nothing gets claimed about it.
  if (issues.includes('beard')) for (const k of ['jawWidth', 'jawAngleDeg', 'jawCurve', 'chinWidth']) known[k] = false;
  const spread = obj(s.spread);
  const steady = (key, unit) => 1 / (1 + (Math.max(0, num(spread[key], 0)) / unit) ** 2);
  const hairlineSource = oneOf(obj(s.hairline).source, ['detected', 'adjusted', 'estimated'], 'estimated');
  const hairlineTrust = hairlineSource === 'estimated' ? 0.55 : 1;
  const signal = {
    long: known.faceLength ? clamp((ratio - NEUTRAL.faceLength) / UNIT.long, -2, 2) * steady('faceLength', 0.08) * (0.5 + 0.5 * hairlineTrust) : 0,
    upper: (known.upper ? clamp((measure.upper - NEUTRAL.upper) / UNIT.upper, -2, 2) : 0) * hairlineTrust,
    taper: known.foreheadWidth && known.jawWidth
      ? clamp((measure.foreheadWidth - measure.jawWidth - NEUTRAL.taper) / UNIT.taper, -2, 2) * steady('jawWidth', 0.06) : 0,
    square: 0,
  };
  if (prefs && prefs.hairline === 'high-forehead') signal.upper = clamp(signal.upper + 0.9, -2, 2);
  // A hairline that has moved back never needs less cover.
  if (prefs && (prefs.hairline === 'receding' || prefs.hairline === 'high-forehead')) signal.upper = Math.max(0, signal.upper);
  const angle = known.jawAngleDeg ? clamp((NEUTRAL.jawAngleDeg - measure.jawAngleDeg) / UNIT.angle, -2, 2) : 0;
  const curve = known.jawCurve ? clamp((NEUTRAL.jawCurve - measure.jawCurve) / UNIT.curve, -2, 2) : 0;
  signal.square = (0.6 * angle + 0.4 * curve) * steady('jawAngleDeg', 6);
  // Narrow at the temples compared with the jaw, or compared with the cheekbones.
  const narrowTop = signal.taper <= -0.9 && measure.foreheadWidth <= 0.85;
  const wideCheeks = known.foreheadWidth && known.jawWidth && measure.foreheadWidth <= 0.835 && measure.jawWidth <= 0.775;
  const wideJaw = known.jawWidth && measure.jawWidth >= 0.825;

  return { measure, known, ratio, narrowTop, wideCheeks, wideJaw, scores, weights, order, primary, likely, confidence, signal, hairlineSource, issues, scanned: known.faceLength };
}

/** Read a style defensively: every number present and in range. */
export function cleanStyle(style) {
  const s = obj(style);
  const level = (group, key) => (key === null ? 2 : clamp(Math.round(num(obj(s[group])[key], 2)), 0, 3));
  const effects = {};
  for (const k of EFFECTS) effects[k] = clamp(num(obj(s.effects)[k], 0.35), 0, 1);
  const fit = {};
  for (const k of SHAPES) fit[k] = clamp(num(obj(s.fit)[k], 0), -3, 3);
  const a = obj(s.art);
  return {
    level, effects, fit,
    length: oneOf(s.length, LENGTHS, 'short'),
    upkeep: oneOf(s.upkeep, LEVELS, 'medium'),
    visitWeeks: clamp(num(s.visitWeeks, 5), 1, 26),
    setting: Array.isArray(s.setting) && s.setting.length ? s.setting : ['everyday'],
    menu: Array.isArray(s.menu) && s.menu.some((m) => MENUS.includes(m)) ? s.menu.filter((m) => MENUS.includes(m)) : MENUS,
    minutes: num(obj(s.styling).minutes, null),
    art: {
      topHeight: clamp(num(a.topHeight, 0.3), 0, 1), topLength: clamp(num(a.topLength, 0.4), 0, 1),
      sideBulk: clamp(num(a.sideBulk, 0.3), 0, 1), fringeLength: clamp(num(a.fringeLength, 0), 0, 1),
      curl: clamp(num(a.curl, 0), 0, 1), flow: a.flow || 'forward', sides: a.sides || 'short', fade: a.fade || 'none',
      fringe: a.fringe || 'none', part: a.part || 'none', backLength: a.backLength || 'short', special: a.special || 'none',
    },
  };
}

// Barber's units to 0..1. Steep through zero: "fights you" has to hurt more than "flatters you" helps.
// A 3 from the barber is a very good cut; the last stretch needs this face's own measures to agree as well.
const FIT_CURVE = [[-3, 0.05], [-2, 0.15], [-1, 0.31], [0, 0.6], [1, 0.76], [2, 0.86], [3, 0.925], [4, 0.96], [5.5, 1]];
function fitToFactor(units) {
  const u = clamp(units, -3, 5.5);
  for (let i = 1; i < FIT_CURVE.length; i++) {
    const [x1, y1] = FIT_CURVE[i];
    const [x0, y0] = FIT_CURVE[i - 1];
    if (u <= x1) return y0 + ((u - x0) / (x1 - x0)) * (y1 - y0);
  }
  return 1;
}

const TEXTURE = [0.06, 0.45, 0.86, 1];
const DENSITY = [0.1, 0.55, 0.9, 1];
const HAIRLINE = [0.08, 0.5, 0.88, 1];

/** Score one style on one head. Returns the match plus everything the wording needs. */
export function scoreStyle(style, head, prefs, shapes) {
  const c = cleanStyle(style);
  const { effects: e, art } = c;
  const { signal } = head;

  // 1. Shape: the barber's judgement, blended over the shapes this face is made of.
  let blend = 0;
  for (const k of SHAPES) blend += head.weights[k] * c.fit[k];
  let variance = 0;
  let worst = 3;
  for (const k of SHAPES) variance += head.weights[k] * (c.fit[k] - blend) ** 2;
  for (const k of head.likely) worst = Math.min(worst, c.fit[k]);
  const caution = { high: 0.08, medium: 0.25, low: 0.55 }[head.confidence];
  const risk = caution * Math.sqrt(variance) + (head.confidence === 'low' && worst < 0 ? 0.25 * -worst : 0);

  let goal = 0;
  for (const k of SHAPES) {
    const want = obj(obj(obj(shapes)[k]).goalEffects);
    for (const f of EFFECTS) goal += head.weights[k] * clamp(num(want[f], 0), -1, 1) * (e[f] - 0.35);
  }

  // 2. This face's own measures against what the cut does visually.
  const terms = {
    height: -signal.long * (e.height - 0.3) * 0.9 - Math.max(0, signal.upper) * (e.height - 0.4) * 0.25,
    sides: signal.long * (e.sideWidth - 0.35) * 0.6,
    cover: signal.upper > 0 ? signal.upper * (e.foreheadCover - 0.35) * 0.65
      : signal.upper * Math.max(0, e.foreheadCover - 0.35) * 0.8,
    lower: signal.taper > 0 ? signal.taper * (e.jawWidth - 0.3) * 0.4
      : -signal.taper * (e.jawSoftening - 0.3) * 0.35,
    jaw: signal.square > 0 ? signal.square * (e.jawSoftening - 0.3) * 0.3 : -signal.square * (e.angularity - 0.35) * 0.4,
  };
  const personal = clamp(Object.values(terms).reduce((a, b) => a + b, 0), -1.6, 1.2);
  // A cut that suits everybody says little about you; one that suits this shape more than most says a lot.
  const usual = SHAPES.reduce((a, k) => a + c.fit[k], 0) / SHAPES.length;
  const units = clamp(blend + 0.3 * (blend - usual) + clamp(goal * 0.45, -0.6, 0.6) + personal - risk, -3, 5.5);
  const shape = fitToFactor(units);

  // 3. Hair: a zero is a veto, a one is a struggle every morning.
  const t = c.level('textures', prefs.texture);
  const d = c.level('density', prefs.density);
  const h = c.level('hairline', prefs.hairline);
  const veto = t === 0 || d === 0 || h === 0;
  // A cut drawn for a much tighter or looser pattern than theirs will look like a different cut on them.
  const pattern = { straight: 0.05, wavy: 0.35, curly: 0.7, coily: 1 }[prefs.texture];
  const drift = t < 3 && c.length !== 'buzz' && pattern !== undefined ? 1 - Math.max(0, Math.abs(pattern - art.curl) - 0.25) * 0.4 : 1;
  const sponge = isSponge(style);
  const tension = TENSION.includes(art.special) && !sponge;
  const pull = tension && prefs.density === 'fine' ? 0.6 : 1;      // sparse roots shouldn't carry weight
  const hair = drift * pull * TEXTURE[t] * DENSITY[d] * HAIRLINE[h];

  // 4. Life: modifies, never decides.
  const gap = LEVELS.indexOf(c.upkeep) - LEVELS.indexOf(prefs.upkeep);
  const upkeep = gap >= 2 ? 0.3 : gap === 1 ? 0.66 : gap === -2 ? 0.95 : 1;
  const visitRatio = Math.min(1, c.visitWeeks / prefs.visits);
  const visits = 0.35 + 0.65 * visitRatio ** 0.8;
  const has = (x) => c.setting.includes(x);
  const setting = prefs.setting === 'conservative' ? (has('conservative') ? 1 : has('everyday') ? 0.68 : 0.25)
    : prefs.setting === 'expressive' ? (has('expressive') ? 1 : has('everyday') ? 0.84 : 0.7) : 1;
  const glasses = prefs.glasses
    ? 1 - (art.fringe === 'straight' && art.fringeLength > 0.65 ? 0.14 : 0) - (art.sideBulk > 0.75 && c.length !== 'long' ? 0.08 : 0) : 1;
  const lifestyle = clamp(upkeep * (0.4 + 0.6 * visits) * setting * glasses, 0.05, 1);

  const raw = clamp(97.5 * shape ** 0.8 * hair ** 0.6 * lifestyle ** 0.34, 1, 97.4);
  return {
    style, clean: c, family: kin(style), sponge, tension, raw, match: Math.round(raw), units, blend, personal, terms, veto, worst,
    levels: { t, d, h }, lifeParts: { gap, visitRatio, setting, glasses },
    factors: { shape: round2(shape), hair: round2(hair), lifestyle: round2(lifestyle) },
    shapeFactor: shape, hairFactor: hair, lifeFactor: lifestyle,
  };
}
const round2 = (v) => Math.round(v * 100) / 100;

const FAMILY = { up: 'lift', back: 'back', side: 'across', forward: 'fore', down: 'fore' };

// Cuts a client would call by the same name are relatives, whatever the silhouette numbers say.
const KIN = [/pixie|bixie/, /\bbob\b|\blob\b/, /crop|caesar/, /layers|layered|shag|wolf/, /buzz|shaved/, /quiff|pompadour|faux/, /locs|twists|braids|cornrows/, /flat top|high top/, /\bbun\b|top knot|half up/];
const kin = (style) => KIN.findIndex((k) => k.test(`${style?.name} ${style?.id}`.toLowerCase().replace(/-/g, ' ')));

/** 0 = the same haircut with another name, 1 = nothing in common. Judged by silhouette. */
export function distance(a, b) {
  const x = a.clean;
  const y = b.clean;
  const steps = Math.abs(LENGTHS.indexOf(x.length) - LENGTHS.indexOf(y.length));
  const diff = (k) => Math.min(1, Math.abs(x.art[k] - y.art[k]) * 1.6);
  const same = (p, q, w) => (p === q ? 0 : w);
  const { family } = a;
  return clamp((family >= 0 && family === b.family ? 0.6 : 1) * (
    [0, 0.2, 0.3, 0.34][steps]
    + diff('topHeight') * 0.14 + diff('topLength') * 0.08 + diff('sideBulk') * 0.08
    + same(FAMILY[x.art.flow], FAMILY[y.art.flow], 0.12)
    + same(x.art.fringe === 'none', y.art.fringe === 'none', 0.08) + same(x.art.fringe, y.art.fringe, 0.05)
    + same(x.art.sides === 'skin' || x.art.sides === 'faded', y.art.sides === 'skin' || y.art.sides === 'faded', 0.12)
    + same(x.art.special, y.art.special, 0.1)), 0, 1);
}
