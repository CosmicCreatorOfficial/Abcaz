/* Keeps the garden on this device. Nothing here ever makes a request.

   The page works with the plain state from SPEC.md. Three fields are added for bookkeeping; the page leaves them alone:
     plan   a random name for this garden, so that a copy from another device is recognised as the same one
     since  when this garden became the current one on this device (seconds)
     at     { path: seconds } when something was last changed, or taken away. Paths: start, minutes, remind, order, seen/<flag>,
            seed/<id>, day/<date>/<id> (the action's text) and done/<date>/<id> (the tick). A path that isn't listed was never
            changed since it was made, and any real change wins over it.
   Two copies are combined path by path and the newest change wins, so the order in which tabs or devices meet doesn't matter. */

const KEY = 'seeds', KEPT = 'seeds-kept-', BEFORE = 'seeds-before';
export const LIMITS = { text: 120, why: 300, t: 200, w: 160, seeds: 60, active: 3, days: 4000, link: 60000 };
const PLANTS = ['sunflower', 'tomato', 'cherry', 'lavender', 'cactus', 'oak'];

/* ---------- days ---------- */
const two = n => String(n).padStart(2, '0');
export const today = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/* whole days since 1970, counted in UTC so that daylight saving can't add or drop an hour; NaN when it isn't a real day */
const num = s => { const m = /^(2[01]\d\d)-(\d\d)-(\d\d)$/.exec(s); if (!m) return NaN; const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3] ? d / 864e5 : NaN; };
const isDay = s => typeof s === 'string' && !Number.isNaN(num(s));
const day = n => { const d = new Date(n * 864e5); return `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}`; };
const real = s => { const n = num(s); if (Number.isNaN(n)) throw new RangeError('Not a day: ' + s); return n; };
export const addDays = (d, n) => day(real(d) + n);
export const daysBetween = (a, b) => real(b) - real(a); // from a to b; negative when b is earlier

/* ---------- checking ---------- */
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), own = (o, k) => Object.hasOwn(o, k) ? o[k] : undefined;
const ID = /^[a-z0-9][a-z0-9-]{0,23}$/i, isId = s => typeof s === 'string' && ID.test(s) && !(s in {}); // "constructor" and friends are not names
const isTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s), isFlag = k => /^[a-z]{1,20}$/i.test(k) && !(k in {});
const PATH = /^(start|minutes|remind|order|seen\/[a-z]{1,20}|seed\/[a-z0-9-]{1,24}|(day|done)\/\d{4}-\d\d-\d\d\/[a-z0-9-]{1,24})$/i;
const words = (s, max) => typeof s !== 'string' ? '' : [...s.slice(0, max * 2 + 200).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202d\u202e]+/g, ' ').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').trim()].slice(0, max).join('').trim();
const now = () => Math.floor(Date.now() / 1000);
const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b & 31]).join('');

/* Builds a state from anything, using only known fields. `lost` names what couldn't be used. null: nothing usable at all. */
function clean(raw) {
  if (!obj(raw)) return null;
  const lost = [], get = k => own(raw, k), plan = isId(get('plan')) ? raw.plan : '', since = Number.isSafeInteger(get('since')) && raw.since > 0 ? raw.since : 0;
  if (get('empty') === true && plan) return { state: { v: 1, plan, since, empty: true }, lost };
  const minutes = [5, 10, 20].includes(get('minutes')) ? raw.minutes : 10, days = {}, found = new Set();
  if (get('days') !== undefined && !obj(raw.days)) lost.push('days');
  const keys = obj(get('days')) ? Object.keys(raw.days).filter(d => isDay(d) || !lost.push('days ' + d)).sort() : [];
  if (keys.length > LIMITS.days) lost.push('days over the limit');
  for (const d of keys.slice(-LIMITS.days)) {
    const from = raw.days[d], to = {}; if (!obj(from)) { lost.push('days ' + d); continue; }
    for (const id of Object.keys(from).slice(0, LIMITS.seeds)) {
      const e = from[id]; if (!isId(id) || !obj(e) || (typeof own(e, 't') !== 'string' && own(e, 'done') !== true)) { lost.push('days ' + d + ' ' + id); continue; }
      const m = Math.round(own(e, 'm')), s = Math.round(own(e, 's')), w = words(own(e, 'w'), LIMITS.w);
      to[id] = { t: words(own(e, 't'), LIMITS.t), m: m >= 1 && m <= 600 ? m : minutes, by: own(e, 'by') === 'idea' ? 'idea' : 'you', done: own(e, 'done') === true };
      if (w) to[id].w = w; if (s > 0) to[id].s = Math.min(s, 99); found.add(id);
    }
    if (Object.keys(to).length) days[d] = to;
  }
  const start = isDay(get('start')) ? raw.start : (Object.keys(days)[0] || today()), ids = new Set(); let seeds = [];
  if (get('start') !== undefined && !isDay(raw.start)) lost.push('start');
  const add = (id, s) => { ids.add(id); const ended = own(s, 'ended'); seeds.push({ id, text: words(own(s, 'text'), LIMITS.text) || 'My goal', plant: PLANTS.includes(own(s, 'plant')) ? s.plant : PLANTS[seeds.length % 6], why: words(own(s, 'why'), LIMITS.why), start: isDay(own(s, 'start')) ? s.start : start, ended: isDay(ended) ? ended : null, ...(isDay(ended) && own(s, 'won') === true ? { won: true } : {}) }); }; // won: they reached it
  if (Array.isArray(get('seeds'))) {
    for (const s of raw.seeds.slice(0, 500)) {
      if (!obj(s) || !isId(own(s, 'id')) || ids.has(s.id)) { lost.push('a goal without a name of its own'); continue; }
      if (!words(own(s, 'text'), 9)) lost.push('the text of goal ' + s.id); if (!PLANTS.includes(own(s, 'plant'))) lost.push('the plant of goal ' + s.id);
      if (own(s, 'ended') != null && !isDay(s.ended)) lost.push('the end of goal ' + s.id); add(s.id, s);
    }
  } else { if (!found.size) return null; lost.push('seeds'); for (const id of [...found].slice(0, 3)) add(id, {}); } // the goals are gone but the days are there
  const seen = {}; if (obj(get('seen'))) for (const k of Object.keys(raw.seen).slice(0, 50)) if (isFlag(k) && raw.seen[k] === true) seen[k] = true;
  const at = {}; if (obj(get('at'))) for (const p of Object.keys(raw.at).slice(0, 50000)) if (PATH.test(p) && Number.isSafeInteger(raw.at[p]) && raw.at[p] > 1 && raw.at[p] < 1e12) at[p] = raw.at[p];
  return { state: { v: 1, start, minutes, remind: isTime(get('remind')) ? raw.remind : null, seeds: fit(seeds), days, seen, plan: plan || 'from-' + start, since, at }, lost };
}
/* At most three goals grow at once. Two devices that each planted a new one can make four: the last ones move to the finished goals, with their days. */
function fit(seeds) {
  let n = 0; seeds = seeds.map(s => s.ended === null && ++n > LIMITS.active ? { ...s, ended: s.start } : s);
  while (seeds.length > LIMITS.seeds) seeds.splice(seeds.findIndex(s => s.ended !== null), 1);
  return seeds;
}

/* ---------- combining ---------- */
/* a state as a list of path → text, and back */
const flats = new WeakMap();
function flat(s) {
  if (flats.has(s)) return flats.get(s);
  const f = new Map(); flats.set(s, f); if (s.empty) return f;
  f.set('start', s.start); f.set('minutes', String(s.minutes)); if (s.remind) f.set('remind', s.remind); f.set('order', s.seeds.map(x => x.id).join());
  for (const k of Object.keys(s.seen)) f.set('seen/' + k, '1'); for (const x of s.seeds) f.set('seed/' + x.id, JSON.stringify(x));
  for (const d of Object.keys(s.days)) for (const [id, { done, ...e }] of Object.entries(s.days[d])) { f.set(`day/${d}/${id}`, JSON.stringify(e)); if (done) f.set(`done/${d}/${id}`, '1'); }
  return f;
}
function build(f, at, { plan, since }) {
  const byId = new Map(), days = {}, seen = {};
  for (const p of [...f.keys()].sort()) { const [kind, a, b] = p.split('/'); if (kind === 'seed') byId.set(a, JSON.parse(f.get(p))); else if (kind === 'seen') seen[a] = true; else if (kind === 'day') { const { t, m, by, ...more } = JSON.parse(f.get(p)); (days[a] ||= {})[b] = { t, m, by, done: f.has(`done/${a}/${b}`), ...more }; } }
  const order = (f.get('order') || '').split(',').filter(id => byId.has(id)), seeds = [...new Set([...order, ...byId.keys()])].map(id => byId.get(id));
  return { v: 1, start: f.get('start'), minutes: +f.get('minutes'), remind: f.get('remind') || null, seeds: fit(seeds), days, seen, plan, since, at };
}
const stamp = (s, p, v) => s.at?.[p] || (v === undefined ? 0 : 1);
function merge(a, b) {
  if (a === b) return b; if (a.plan !== b.plan) return a.since > b.since || (a.since === b.since && a.plan > b.plan) ? a : b; // another garden: the one planted here last
  const A = flat(a), B = flat(b), out = new Map(), at = {}; let sameA = a.since >= b.since, sameB = b.since >= a.since;
  for (const p of new Set([...A.keys(), ...B.keys(), ...Object.keys(a.at || {}), ...Object.keys(b.at || {})])) {
    const va = A.get(p), vb = B.get(p), ta = stamp(a, p, va), tb = stamp(b, p, vb), la = (va || '').length, lb = (vb || '').length;
    const first = ta !== tb ? ta > tb : la !== lb ? la > lb : va > vb, v = first ? va : vb, t = Math.max(ta, tb); // at the same moment: whichever says more, so that every device picks the same
    if (v !== undefined) out.set(p, v); if (t > 1) at[p] = t;
    sameA &&= v === va && t === ta; sameB &&= v === vb && t === tb;
  }
  return sameB ? b : sameA ? a : build(out, at, { plan: a.plan, since: Math.max(a.since, b.since) });
}
/* `next` is a changed copy of `cur`: notes what changed, and when */
function apply(cur, next) {
  const f = flat(cur), N = flat(next), at = { ...cur.at }, t = now(); let changed = false;
  for (const p of new Set([...f.keys(), ...N.keys()])) {
    const v = N.get(p), had = f.get(p); if (v === had) continue; changed = true;
    const was = stamp(cur, p, had); // 0 when it's new
    if (was || !p.startsWith('day/') || !v.includes('"by":"idea"') || v.includes('"s":')) at[p] = Math.max(t, was + 1); // a suggestion that was only shown never beats something a person did elsewhere. +1: the clock may have been set back
  }
  for (const p of N.keys()) if (p.startsWith('done/') && !f.has(p)) { const d = p.replace('done', 'day'); at[d] = Math.max(t, at[d] || 2); } // a tick is for these words, so they go with it
  return changed ? build(N, at, cur) : cur;
}

/* ---------- this device ---------- */
let mine = null;      // the newest state this tab knows; never changed in place
let pending = false;  // `mine` holds something that isn't saved yet
let hold = null;      // why nothing may be written right now
let note = null, failed = null, last = {};
let shown = null;    // the garden the page is showing

const write = (k, v) => { try { localStorage.setItem(k, v); return null; } catch (e) { return e?.name === 'QuotaExceededError' || e?.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e?.code === 22 ? 'full' : 'blocked'; } };
const keep = raw => { let h = 5381; for (let i = 0; i < raw.length; i++) h = (h * 33 ^ raw.charCodeAt(i)) >>> 0; const k = KEPT + h.toString(36) + raw.length.toString(36); return localStorage.getItem(k) === raw || !write(k, raw); };
function parse(raw) {
  let j; try { j = JSON.parse(raw); } catch {}
  if (obj(j) && j.v > 1) return { raw, state: null, hold: 'newer' };
  const c = clean(j), bad = !c ? 'unreadable' : c.lost.length ? 'repaired' : null, lose = !!bad && !keep(raw); // no room for a copy of the damaged text: then it must stay where it is
  return { raw: lose ? null : raw, state: c?.state || null, hold: lose ? 'full' : null, note: bad };
}
/* what is saved, together with what this tab knows */
function current() {
  hold = null; let raw; try { raw = localStorage.getItem(KEY); } catch { hold = 'blocked'; return mine; }
  if (raw === null) return pending ? mine : mine = null; // cleared in the browser's settings
  if (raw !== last.raw) { last = parse(raw); note = last.note || note; }
  hold = last.hold; if (last.state) mine = mine ? merge(mine, last.state) : last.state;
  return mine;
}
function put(s) {
  mine = s; if (!hold) { const raw = JSON.stringify(s), no = write(KEY, raw); pending = !!no; if (no) return no; last = { raw, state: s, hold: null }; return null; }
  pending = true; return hold;
}
/* saves again what another tab overwrote in the same instant, or what didn't fit before */
const heal = () => { const s = current(); return s && !hold && (pending || (last.state && s !== last.state) || (!last.state && last.raw)) ? put(s) : hold; };
const view = s => { shown = s?.plan; return !s || s.empty ? null : JSON.parse(JSON.stringify(s)); };
const answer = (why, extra) => { failed = why; return { state: view(mine), ok: !why, why, ...extra }; };
/* takes the page's copy apart; throws rather than let a mistake in the page look like "delete this" */
const checked = next => { const c = clean(next); if (!c?.state.seeds || c.lost.length) throw new TypeError('store: cannot save this garden: ' + (c?.lost.join(', ') || 'not a garden')); return c.state; };
const planted = s => ({ ...s, plan: s.plan.startsWith('from-') ? random(10) : s.plan, since: Math.max(now(), (mine?.since || 0) + 1) });
const before = () => { try { const l = JSON.parse(localStorage.getItem(BEFORE)); return Array.isArray(l) ? l.map(x => clean(x)?.state).filter(x => x && !x.empty) : []; } catch { return []; } };
/* another garden takes the place of this one; the last three are kept if there is room */
function swap(cur, s) {
  const there = cur && !cur.empty; if (there && !hold) for (let l = [cur, ...before()].slice(0, 3); l.length && write(BEFORE, JSON.stringify(l)); l.pop());
  return put(there && cur.plan === s.plan ? apply(cur, s) : planted(s));
}

/** The garden, or null when there is none to show. problem() says whether something is wrong. */
export const load = () => { failed = heal(); return view(mine); };
/** What is wrong, if anything. Nothing is ever lost because of these:
    'blocked'    the browser won't store anything; changes live in this tab only
    'full'       there's no room; changes live in this tab, and each later change tries again
    'newer'      saved by a newer version of the site, which is left alone: reload the page
    'unreadable' the saved garden is damaged beyond repair, load() gives null; the original stays under "seeds-kept-…"
    'repaired'   parts were damaged and left out; the original stays there too
    'gone', 'replaced'   this tab tried to change a garden that another tab erased or replaced */
export const problem = () => failed || note;
/** The way to change anything. fn gets a fresh copy with the changes of all tabs; whatever it changes, adds or deletes is saved at once.
    → { state, ok, why }. ok is false when it isn't on disk (why, see problem()); `state` has the change all the same and later updates build on it.
    Only for 'gone' and 'replaced' fn isn't called: its garden isn't there any more, and `state` is what is there now. */
export function update(fn) {
  const was = shown, cur = current(); if (!cur || cur.empty) return answer('gone'); if (was && was !== cur.plan) return answer('replaced');
  const draft = view(cur), out = fn(draft); if (typeof out?.then === 'function') throw new TypeError('store: update() needs a plain function, not an async one');
  const to = apply(cur, checked(obj(out) ? out : draft)); return answer(to === last.state && !pending && !hold ? null : put(to));
}
/** A new garden, a restored backup or a moved one takes the place of what is here, in every tab. The old one stays available from previous(). → like update() */
export const replace = state => { const s = checked(state); return answer(swap(current(), s)); };
/** For a garden from another device: a copy of this same garden is combined with it, so that neither device's days are lost; a different one replaces it. → like update(), and how: 'new' | 'combined' | 'replaced' */
export function bring(state) {
  const s = checked(state), cur = current(), how = !cur || cur.empty ? 'new' : cur.plan === s.plan ? 'combined' : 'replaced';
  return answer(how === 'combined' ? put(merge(cur, s)) : swap(cur, s), { how });
}
/** The garden that was last replaced here, or null. replace(previous()) undoes it. */
export const previous = () => JSON.parse(JSON.stringify(before()[0] || null));
/** Erases the garden from this device for good, kept copies too, and from other open tabs. Only an empty marker stays, so that an old tab can't bring it back. */
export function clear() {
  const since = Math.max(now(), (current()?.since || 0) + 1); hold = note = null;
  try { for (const k of Object.keys(localStorage)) if (k === BEFORE || k.startsWith(KEPT)) localStorage.removeItem(k); localStorage.removeItem(KEY); } catch {}
  return answer(put({ v: 1, plan: random(10), since, empty: true })).ok;
}
/** Calls fn(state) when another tab changed something, also when this page comes back from the background. → a function that stops it */
export function onChange(fn) {
  const tell = () => { failed = heal(); fn(view(mine)); };
  const saved = e => { if (e.key === KEY || e.key === null) tell(); }, back = () => { if (document.visibilityState === 'hidden') return; const was = mine; current(); if (mine !== was) tell(); else if (pending) failed = heal(); };
  addEventListener('storage', saved); addEventListener('pageshow', back); addEventListener('focus', back); document.addEventListener('visibilitychange', back);
  return () => { removeEventListener('storage', saved); removeEventListener('pageshow', back); removeEventListener('focus', back); document.removeEventListener('visibilitychange', back); };
}
/** Asks the browser not to clear the garden when space runs low. Call it after planting. Firefox asks the visitor. → true when promised */
export const persist = async () => { try { return await navigator.storage.persisted() || await navigator.storage.persist(); } catch { return false; } };

/* ---------- reading the garden ---------- */
/** On how many days a goal's action was done. */
export const count = (state, id) => { let n = 0; for (const d of Object.values(state?.days || {})) if (Object.hasOwn(d, id) && d[id].done) n++; return n; };
/** Days in a row with at least one action, up to today or yesterday. */
export function streak(state, date = today()) {
  const any = d => Object.values(state?.days?.[d] || {}).some(e => e.done); let d = addDays(date, 1), n = 0; // tomorrow counts after flying west over the date line
  if (!any(d)) d = date; if (!any(d)) d = addDays(d, -1); while (any(d)) { n++; d = addDays(d, -1); } return n;
}

/* ---------- copies and moving ---------- */
const fail = (code, text) => Object.assign(new Error(text), { code });
/* from outside: known fields only (clean), and no dates of change from the future, which would win for ever */
function outside(j, what) {
  if (!obj(j)) throw fail('foreign', `That isn't a Three Seeds ${what}.`);
  if (j.v > 1) throw fail('newer', `This ${what} was made by a newer version of Three Seeds. Reload this page and try again.`);
  const s = clean(j)?.state; if (!s?.seeds?.length) throw fail('empty', `There are no goals in this ${what}.`);
  const t = now(); for (const p of Object.keys(s.at)) if (s.at[p] > t) s.at[p] = t; s.since = 0; return s;
}
/** The whole garden as the text of a backup file. Suggested name: three-seeds-<today>.json */
export const backup = state => JSON.stringify({ app: 'three-seeds', saved: today(), state }, null, 1);
/** The garden from a backup's text; nothing is saved until replace() or bring(). Throws an Error with a sentence to show. */
export function restore(text) {
  if (typeof text !== 'string' || !text.trim()) throw fail('blank', 'That file is empty.');
  if (text.length > 2e7) throw fail('foreign', "That file is too big to be a Three Seeds backup.");
  let j; try { j = JSON.parse(text.replace(/^\ufeff/, '')); } catch { throw fail('damaged', text.includes('"three-seeds"') ? 'This backup is damaged or only part of it arrived. Try another copy.' : "That isn't a Three Seeds backup."); }
  if (!obj(j) || own(j, 'app') !== 'three-seeds') throw fail('foreign', "That isn't a Three Seeds backup.");
  return outside(own(j, 'state'), 'backup');
}

const pump = async (bytes, by, max) => {
  const out = [], r = new Blob([bytes]).stream().pipeThrough(by).getReader(); let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > max) { r.cancel().catch(() => {}); throw new Error('too long'); } out.push(value); }
  return new Uint8Array(await new Blob(out).arrayBuffer());
};
const squeeze = async s => { const b = await pump(new TextEncoder().encode(JSON.stringify(s)), new CompressionStream('gzip'), Infinity); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
/** A link that carries the whole garden after #move=, which browsers never send to a server. null when this browser can't, or when the garden is too big for a link. */
export async function moveLink(state) {
  try {
    let t = await squeeze(state);
    if (t.length > LIMITS.link) { const s = JSON.parse(JSON.stringify(state)), old = addDays(today(), -14); for (const d of Object.keys(s.days)) if (d < old) for (const e of Object.values(s.days[d])) delete e.w; t = await squeeze(s); } // the friendly reasons under old actions can stay behind
    return t.length > LIMITS.link ? null : location.origin + location.pathname + '#move=' + t;
  } catch { return null; }
}
/** The garden from location.hash or a whole link, for bring() or replace(). null when it isn't such a link, or when it's cut off, changed or from a newer version. */
export async function readLink(hash) {
  try {
    const t = /#move=([\w-]+)/.exec(String(hash))[1]; if (t.length > LIMITS.link) return null;
    return outside(JSON.parse(new TextDecoder().decode(await pump(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), new DecompressionStream('gzip'), 8e6))), 'link');
  } catch { return null; }
}

/* ---------- calendar ---------- */
const escape = s => String(s).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
function fold(line) { const size = new TextEncoder(), out = ['']; let n = 0; for (const c of line) { const b = size.encode(c).length; if (n + b > (out.length > 1 ? 74 : 75)) { out.push(''); n = 0; } out[out.length - 1] += c; n += b; } return out.join('\r\n '); }
/** An .ics file (type text/calendar) with a reminder every day at `time`, by the clock wherever they are, until December 31 of the year they planted.
    `state` defaults to the saved garden. A garden that already had its New Year gets reminders until the end of this year. */
/** The year a garden planted on this day is for: in December, the next one. */
export const gardenYear = d => d.slice(5, 7) === '12' ? String(+d.slice(0, 4) + 1) : d.slice(0, 4);
export function calendarFile({ time = '08:00', state = load(), title = 'Water your three seeds', text = 'Do one small action for each goal.' } = {}) {
  if (!isTime(time)) throw new RangeError('Not a time: ' + time);
  const t = today(), start = state?.start > t ? state.start : t, year = start > gardenYear(state?.start || t) + '-12-31' ? gardenYear(start) : gardenYear(state?.start || t);
  const utc = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), url = globalThis.location?.protocol === 'https:' ? location.origin + '/' : '';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Three Seeds//Daily reminder//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:daily-${state?.plan || 'reminder'}@three-seeds`, 'DTSTAMP:' + utc,
    'SEQUENCE:' + Math.max(0, Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 6e4)), `DTSTART:${start.replace(/-/g, '')}T${time.replace(':', '')}00`, 'DURATION:PT10M', `RRULE:FREQ=DAILY;UNTIL=${year}1231T235959`, 'SUMMARY:' + escape(title), 'DESCRIPTION:' + escape(text + (url ? '\n' + url : '')),
    ...(url ? ['URL:' + url] : []), 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escape(title), 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
