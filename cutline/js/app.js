// Boot, state and routing. Each screen is a function that returns { el, title, leave? }.
import './ui/private.js';
import { h, reducedMotion } from './ui/dom.js';
import { createStore, prefsComplete } from './ui/store.js';
import { loadBarber, consult } from './ui/adapters.js';
import { start } from './ui/screens/start.js';
import { prep } from './ui/screens/prep.js';
import { scan } from './ui/screens/scan.js';
import { photo } from './ui/screens/photo.js';
import { hairline } from './ui/screens/hairline.js';
import { question, answers, STEPS, firstMissing } from './ui/screens/questions.js';
import { result } from './ui/screens/result.js';
import { cut } from './ui/screens/cut.js';
import { card } from './ui/screens/card.js';
import { compare } from './ui/screens/compare.js';
import { history as past } from './ui/screens/history.js';

const app = document.getElementById('app');
const store = createStore();
const state = {
  files: null, draft: null, adjust: null,
  entryId: null, scan: null, prefs: store.prefs, rec: null, recKey: '',
  compare: null, fresh: false, landOn: null, note: '',
};

const SCREENS = {
  start, prep, scan, photo, hairline, result, compare, answers, history: past,
  ...Object.fromEntries(STEPS.map((key) => [`q-${key}`, question(key)])),
};
const WITH_ID = { cut, card };

const ctx = {
  state, store, data: null,

  go(name, { replace = false } = {}) {
    const hash = `#${name}`;
    if (location.hash === hash) {
      if (name === currentHash) render();      // otherwise that screen is already on its way
      return;
    }
    if (replace) { replacing = true; location.replace(hash); }
    else location.hash = hash;
  },
  /** Returns to the nearest earlier visit to one of these screens, so scroll and focus survive. Otherwise opens the first. */
  back(...names) {
    if (travelling) return;      // a second click before the first has arrived would go back twice
    const found = marks ? trail.findLastIndex((step, i) => i < at && names.includes(step?.hash)) : -1;
    if (found < 0) { ctx.go(names[0]); return; }
    travelling = true;
    setTimeout(() => { travelling = false; }, 1500);      // in case the browser refuses to move
    history.go(found - at);
  },
  refresh: () => render(),
  /** Redraws the current screen without moving the given control on the page or losing focus on it. */
  redraw(selector) {
    const top = app.querySelector(selector)?.getBoundingClientRect().top ?? 0;
    render({ quiet: true });
    const control = app.querySelector(selector);
    if (!control) return;
    const settle = () => scrollBy({ top: control.getBoundingClientRect().top - top, behavior: 'instant' });
    settle();
    requestAnimationFrame(settle);      // the big shape name has been sized by now
    (control.querySelector(':checked') ?? control).focus({ preventScroll: true });
  },

  /** options.selfie: true when the picture was just taken at arm's length, so the lens correction applies. */
  scanPhotos(files, options = {}) {
    state.files = files;
    state.photoOptions = options;
    ctx.go('photo');
  },
  setDraft(draft) {
    state.draft = draft;
    state.adjust = null;
    state.entryId = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  },
  acceptScan(scan) {
    state.scan = scan;
    state.rec = null;
    state.compare = null;
    state.fresh = true;
    state.openId = state.entryId;
    store.saveScan(state.entryId, scan);
  },
  openScan(entry) {
    state.draft = null;
    state.entryId = state.openId = entry.id;
    state.scan = entry.scan;
    state.rec = null;
    state.compare = null;
    ctx.go('result');
  },
  /** After deleting: never keep showing something the person asked to be forgotten. */
  syncFromStore() {
    state.prefs = store.prefs;
    if (!store.scans.some((e) => e.id === state.entryId)) {
      Object.assign(state, { draft: null, entryId: null, scan: null, rec: null, compare: null, files: null });
    }
  },

  /** Another tab saved or deleted something. A scan that was deleted there closes here too; one being made is left alone. */
  syncFromOutside() {
    state.prefs = store.prefs;
    const closed = state.scan && state.openId && !store.scans.some((e) => e.id === state.openId);
    if (closed) {
      if (state.entryId === state.openId) Object.assign(state, { draft: null, entryId: null, files: null });
      Object.assign(state, { openId: null, scan: null, rec: null, compare: null });
    }
    if (current?.sync) current.sync();
    else if (/^(result|answers|compare|q-.*|cut-.*|card-.*)$/.test(currentHash)) {
      if (closed) ctx.go(store.scans.length ? 'history' : 'start', { replace: true });
      else render({ quiet: true });
    } else if (closed && currentHash === 'hairline' && !state.draft) ctx.go('start', { replace: true });
  },

  allPicks: () => (state.rec ? [...state.rec.best, ...state.rec.good, ...state.rec.avoid] : []),
  findPick: (id) => ctx.allPicks().find((p) => p.style.id === id),
  isSkip: (id) => state.rec.avoid.some((p) => p.style.id === id),
  compareWith(id, otherId) {
    const other = (otherId && ctx.findPick(otherId)) ?? ctx.allPicks().find((p) => p.style.id !== id);
    state.compare = [id, other.style.id];
    ctx.go('compare');
  },
};

// Questions that are optional and still open count for nothing: these values rule no haircut out.
const NEUTRAL = { visits: 2, facialHair: 'not-asked', setting: 'any', glasses: false };

/** Opens the latest scan if none is open, and works out the cuts once the hair questions are answered. */
function ensureResult() {
  if (!state.scan && store.scans[0]) {
    state.scan = store.scans[0].scan;
    state.entryId = state.openId = store.scans[0].id;
  }
  if (!state.scan) return 'start';
  if (!prefsComplete(state.prefs)) { state.rec = null; return null; }
  const key = JSON.stringify(state.prefs);
  if (!state.rec || state.recKey !== key) {
    const { unsure, ...prefs } = state.prefs;
    state.rec = consult(state.scan, { ...NEUTRAL, ...prefs }, ctx.data);
    state.recKey = key;
    state.compare = null;
  }
  return null;
}

/** Where a hash leads right now. A screen that lacks what it needs hands over to the one that provides it. */
function resolve(hash) {
  const [, kind, id] = /^(cut|card)-([a-z0-9-]+)$/.exec(hash) ?? [];
  const name = kind ?? (Object.hasOwn(SCREENS, hash) ? hash : 'start');
  const needs = (redirect) => (redirect ? { redirect } : null);
  if (name === 'photo' && !state.files) return { redirect: 'start' };
  if (name === 'hairline' && !state.draft) return { redirect: state.scan ? 'result' : 'start' };
  if (name.startsWith('q-') || name === 'answers') {
    const missing = needs(ensureResult());
    if (missing) return missing;
    if (name === 'answers' && !state.rec) return { redirect: `q-${firstMissing(state.prefs)}` };
  }
  if (['result', 'cut', 'card', 'compare'].includes(name)) {
    const missing = needs(ensureResult());
    if (missing) return missing;
    if (name !== 'result' && !state.rec) return { redirect: 'result' };
    if (kind && !ctx.findPick(id)) return { redirect: 'result', note: 'That cut isn’t in this list. Your answers decide which cuts are in it.' };
    if (name === 'compare') {
      const ids = ctx.allPicks().map((p) => p.style.id);
      if (!state.compare?.every((x) => ids.includes(x))) state.compare = ids.slice(0, 2);
    }
  }
  return { name, id, screen: kind ? WITH_ID[kind] : SCREENS[name] };
}

let current = null;
let currentHash = '';
let first = true;
let replacing = false;
// Position in this tab's own history. trail[i] remembers the hash, scroll position and focus at each step.
// Each history entry carries its position and the id of the run it belongs to; the trail is kept for reloads.
const TRAIL = 'cutline.trail';
let at = 0;
let trail = [];
let run = '';
let marks = true;                // false if entries can't be marked: then going back is a plain link
let travelling = false;

const entryMark = () => { try { return history.state?.cutline ?? null; } catch { return null; } };
const keepTrail = () => { try { sessionStorage.setItem(TRAIL, JSON.stringify({ run, trail })); } catch { /* only costs the scroll position */ } };
function startRun() {
  run = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  at = 0;
  trail = [];
}
function resumeRun(mark) {
  try {
    const kept = JSON.parse(sessionStorage.getItem(TRAIL));
    if (mark?.run && kept?.run === mark.run && Array.isArray(kept.trail)) {
      run = kept.run;
      trail = kept.trail.map((step) => ({ hash: String(step?.hash ?? ''), y: Number(step?.y) || 0, focus: typeof step?.focus === 'string' ? step.focus : null }));
      return true;
    }
  } catch { /* nothing kept */ }
  return false;
}

/** Works out where in the history this hash is. Returns what to restore if the person has been here before. */
function track(hash) {
  const mark = entryMark();
  let where = null;
  if (replacing) replacing = false;                                          // same place, other screen
  else if (mark?.run === run || (first && resumeRun(mark))) {                 // back, forward or reload
    if (mark.at !== at || first) {
      at = mark.at;
      if (trail[at]?.hash === hash) where = { ...trail[at] };                 // copied: late scroll events still write to the trail
    }
  } else if (mark || first) startRun();                                      // an entry this run knows nothing about
  else {                                                                     // a new entry
    at += 1;
    trail.length = Math.min(trail.length, at);
  }
  trail[at] = where ? { ...where } : { hash, y: 0, focus: null };
  try { history.replaceState({ cutline: { run, at } }, ''); } catch { marks = false; }
  keepTrail();
  return where;
}
const decodeHash = () => {
  try { return decodeURIComponent(location.hash.slice(1)) || 'start'; } catch { return 'start'; }
};

function render({ quiet = false } = {}) {
  const hash = decodeHash();
  travelling = false;
  const where = quiet ? null : track(hash);
  let place;
  try {
    place = resolve(hash);
  } catch (error) {
    console.error(error);
    place = { name: 'trouble', screen: trouble };
  }
  if (place.redirect) {
    if (place.note) state.note = place.note;
    ctx.go(place.redirect, { replace: true });
    return;
  }
  movedAt = performance.now();
  const redraws = place.name === 'result' && state.fresh;      // the result draws its outline itself

  let next;
  try {
    current?.leave?.();
    current = null;
    next = place.screen(ctx, place.id);
  } catch (error) {
    console.error(error);
    next = trouble();
  }
  currentHash = hash;
  current = next;
  const boot = first;
  first = false;
  const swap = () => {
    if (current !== next) return;
    app.replaceChildren(next.el);
    document.title = next.title === 'Cutline' ? 'Cutline' : `${next.title}, Cutline`;
    document.body.dataset.screen = place.name;
    document.documentElement.dataset.ready = '';
    if (state.note) {
      const note = h('p', { class: 'undo', role: 'status', vars: { 'justify-self': 'stretch', 'max-width': 'none', 'padding-inline': 'var(--gutter)' } }, state.note);
      app.querySelector('main')?.prepend(note);
      state.note = '';
    }
    if (quiet) return;
    scrollTo(0, where?.y ?? 0);
    const land = !where && next.land ? app.querySelector(next.land) : null;
    const settle = () => land?.scrollIntoView({ block: 'start', behavior: 'instant' });
    settle();
    requestAnimationFrame(() => requestAnimationFrame(settle));      // the big shape name has been sized by then
    const target = where?.focus ? app.querySelector(where.focus) : land;
    if (!boot) (target ?? app.querySelector('h1'))?.focus({ preventScroll: true });
  };
  if (document.startViewTransition && !reducedMotion() && !boot && !redraws && !quiet) {
    // A transition cut short by the next one is fine; the screen has changed either way.
    const change = document.startViewTransition(swap);
    for (const part of [change.ready, change.finished]) part.catch(() => {});
  }
  else swap();
}

// The second half of a double click belongs to the screen it started on, not to whatever is there now.
let movedAt = -Infinity;
addEventListener('click', (event) => {
  if (event.detail < 2 || performance.now() - movedAt > 600) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}, { capture: true });
// A held-down Enter presses a button once, not over and over as the focus moves on.
addEventListener('keydown', (event) => {
  if (event.repeat && event.key === 'Enter' && event.target.closest?.('button, a[href]')) event.preventDefault();
}, { capture: true });

// Remember where the page was just before it is left.
addEventListener('pagehide', keepTrail);
addEventListener('scroll', () => { if (currentHash === decodeHash() && trail[at]) trail[at].y = scrollY; }, { passive: true });
addEventListener('click', (event) => {
  const link = event.target.closest?.('a[href]');
  if (link?.classList.contains('skip-link')) {
    event.preventDefault();
    const main = document.getElementById('main');
    main.tabIndex = -1;
    main.focus();
    return;
  }
  if (trail[at]) trail[at].focus = link ? `a[href="${CSS.escape(link.getAttribute('href'))}"]:not([tabindex="-1"])` : null;
}, { capture: true });

function trouble() {
  return {
    title: 'Something went wrong',
    el: h('main', { id: 'main', class: 'boot' },
      h('h1', { tabindex: '-1' }, 'That page didn’t open'),
      h('p', {}, 'Go back to the start and try again. Your saved scans are still here.'),
      h('a', { class: 'btn btn-second', href: '#start' }, 'Back to the start')),
  };
}

async function boot() {
  try { history.scrollRestoration = 'manual'; } catch { /* fine */ }
  try {
    ctx.data = await loadBarber();
  } catch (error) {
    console.error(error);
    document.documentElement.dataset.ready = '';      // this message replaces the one in boot.js
    app.replaceChildren(h('main', { id: 'main', class: 'boot' },
      h('h1', {}, 'Cutline didn’t finish loading'),
      h('p', {}, 'Check your connection, then try again.'),
      h('button', { type: 'button', class: 'btn btn-lead', on: { click: boot } }, 'Try again')));
    return;
  }
  addEventListener('hashchange', () => render());
  store.onOutsideChange(() => ctx.syncFromOutside());
  takeDrops();
  render();
}

/** A photo dropped anywhere is scanned. Without this the browser would open it and leave the page. */
function takeDrops() {
  const files = (event) => [...(event.dataTransfer?.types ?? [])].includes('Files');
  addEventListener('dragover', (event) => {
    if (!files(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  });
  addEventListener('drop', (event) => {
    if (!files(event)) return;
    event.preventDefault();
    const dropped = [...event.dataTransfer.files];
    const pictures = dropped.filter((file) => file.type.startsWith('image/'));
    if (dropped.length) ctx.scanPhotos(pictures.length ? pictures : dropped.slice(0, 1));
  });
}
boot();
