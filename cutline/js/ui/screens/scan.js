import { h, say } from '../dom.js';
import { button, photoButton, pole, topbar } from '../parts.js';
import { loadScanner, onScannerLost } from '../adapters.js';
import { cameraProblem, CAMERA_TEXT } from '../camera.js';

const CHECKS = [
  ['face', 'Face in view'], ['distance', 'Distance'], ['centred', 'Centred'],
  ['straight', 'Looking straight'], ['light', 'Light'], ['neutral', 'Relaxed mouth'],
];
const HINT_EVERY = 700;      // ms between visible hint changes, so the words can be read
const SPEAK_EVERY = 2600;    // ms between spoken ones

export function scan(ctx) {
  const video = h('video', { class: 'scan-video', playsinline: true, muted: true, autoplay: true, 'aria-label': 'Live camera preview, mirrored' });
  video.muted = true;
  const canvas = h('canvas', { class: 'scan-canvas', 'aria-hidden': 'true' });
  const stage = h('div', { class: 'scan-stage' }, video, canvas);
  const hint = h('h1', { class: 'scan-hint', tabindex: '-1' }, 'Getting the scanner ready');
  const progress = pole('Loading the face scanner');
  const checks = h('ul', { class: 'checks', 'aria-label': 'What the scanner needs' },
    CHECKS.map(([id, label]) => h('li', { data: { check: id } }, h('span', { class: 'tick', 'aria-hidden': 'true' }), label, h('span', { class: 'sr-only check-state' }, ', waiting'))));
  const skip = button('Skip the turns', () => scanner?.skipTurns(), { kind: 'second', hidden: true });
  const fallback = photoButton('Use a photo instead', (files) => ctx.scanPhotos(files), { kind: 'text', multiple: true });
  const panel = h('div', { class: 'scan-panel' }, hint, progress.el, h('div', { class: 'scan-swap' }, checks, skip), fallback);
  const main = h('main', { id: 'main', class: 'scan-main is-loading' }, stage, panel);
  const el = h('div', { class: 'screen scan' }, topbar(), main);

  let scanner = null;
  let gone = false;
  let stopped = false;      // paused or in trouble: the camera must not come on by itself
  let hintAt = 0;
  let spokeAt = 0;
  let spoken = '';
  let pending = null;
  let lastStep = null;

  function showHint(text, urgent = false) {
    if (!text || (text === hint.textContent && !urgent)) return;
    const now = performance.now();
    if (!urgent && now - hintAt < HINT_EVERY) { pending = text; return; }
    pending = null;
    hintAt = now;
    hint.textContent = text;
    if (text !== spoken && (urgent || now - spokeAt > SPEAK_EVERY)) {
      spokeAt = now;
      spoken = text;
      say(text);
    }
  }

  // The contour is the progress bar: the red line travels round the face as the hold completes.
  function trace(frame) {
    const w = video.videoWidth;
    const ht = video.videoHeight;
    if (!w) return;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== ht) canvas.height = ht;
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, w, ht);
    if (!frame.face || !frame.contour?.length) return;
    const pts = frame.contour.map(([x, y]) => [x * w, y * ht]);
    const unit = 1 / Math.max(canvas.clientWidth / w, canvas.clientHeight / ht);      // one CSS pixel, in video pixels
    const path = new Path2D();
    let length = 0;
    pts.forEach(([x, y], i) => {
      if (i) { path.lineTo(x, y); length += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]); } else path.moveTo(x, y);
    });
    path.closePath();
    length += Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]);
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = 'rgba(10, 23, 48, .45)';
    g.lineWidth = 7 * unit;
    g.stroke(path);
    g.strokeStyle = '#fff';
    g.lineWidth = 3 * unit;
    g.stroke(path);
    const done = Math.max(0, Math.min(1, frame.progress || 0));
    if (done > 0) {
      g.strokeStyle = '#e02636';
      g.lineWidth = 6 * unit;
      g.setLineDash([length * done, length * 2]);
      g.stroke(path);
      g.setLineDash([]);
    }
  }

  function onFrame(frame) {
    if (gone) return;
    trace(frame);
    if (pending) showHint(pending);
    for (const [id] of CHECKS) {
      const item = checks.querySelector(`[data-check="${id}"]`);
      const ok = Boolean(frame.checks?.[id]?.ok);
      if (item.classList.contains('is-ok') !== ok) {
        item.classList.toggle('is-ok', ok);
        item.querySelector('.check-state').textContent = ok ? ', good' : ', not yet';
      }
    }
    progress.set(frame.progress);
    if (frame.step !== lastStep) {
      lastStep = frame.step;
      const turning = frame.step === 'turnA' || frame.step === 'turnB';
      skip.hidden = !turning;
      checks.classList.toggle('is-away', turning);
      progress.set(frame.progress, turning ? (frame.step === 'turnA' ? 'First turn of two' : 'Second turn of two') : 'Front view');
      showHint(frame.hint, true);
    } else showHint(frame.hint);
  }

  function problem(title, body, retry, { retryLeads = false } = {}) {
    if (gone) return;
    stopped = true;
    scanner?.stopCamera();
    main.replaceChildren(h('div', { class: 'trouble' },
      h('h1', { class: 'title', tabindex: '-1' }, title),
      h('p', { class: 'lede' }, body),
      h('div', { class: 'trouble-actions' },
        retryLeads ? button('Try again', () => ctx.refresh(), { kind: 'lead' }) : null,
        photoButton('Use a photo', (files) => ctx.scanPhotos(files), { kind: retryLeads ? 'second' : 'lead', multiple: true }),
        retry && !retryLeads ? button('Try again', () => ctx.refresh(), { kind: 'second' }) : null)));
    main.className = 'scan-main is-trouble';
    main.querySelector('h1').focus();
  }

  /** The camera never runs out of sight. Coming back starts it again only when asked. */
  function pause() {
    if (gone || stopped) return;
    stopped = true;
    scanner?.stopCamera();
    main.replaceChildren(h('div', { class: 'trouble' },
      h('h1', { class: 'title', tabindex: '-1' }, 'Scan paused'),
      h('p', { class: 'lede' }, 'The camera went off when you left this page.'),
      h('div', { class: 'trouble-actions' },
        button('Continue', () => ctx.refresh(), { kind: 'lead' }),
        photoButton('Use a photo', (files) => ctx.scanPhotos(files), { kind: 'second', multiple: true }))));
    main.className = 'scan-main is-trouble';
    main.querySelector('h1').focus({ preventScroll: true });
  }
  let asked = false;      // while the scanner is still loading there is no camera to switch off
  const onHidden = () => { if (document.hidden && asked) pause(); };
  document.addEventListener('visibilitychange', onHidden);
  const unwatch = onScannerLost(() => problem('The face scanner stopped', 'Your device needed its graphics memory for something else. Try again and it starts afresh.', true, { retryLeads: true }));

  async function run() {
    try {
      scanner = await loadScanner((fraction, label) => progress.set(fraction, label || 'Loading the face scanner'));
    } catch (error) {
      console.warn(error);
      problem('The face scanner didn’t load', 'It’s a download of about 20 MB the first time. Check your connection and try again. Nothing you’ve done is lost.', true);
      main.querySelector('.btn-file')?.remove();
      main.querySelector('.btn-second')?.classList.replace('btn-second', 'btn-lead');
      return;
    }
    if (gone) return;
    asked = true;
    if (document.hidden) { pause(); return; }
    showHint('Allow the camera when your browser asks', true);
    progress.set(0, 'Waiting for the camera');
    try {
      scanner.onFrame = onFrame;
      scanner.onCaptureDone = (draft) => {
        if (gone) return;
        say('Scan finished');
        ctx.setDraft(draft);
        ctx.go('hairline', { replace: true });
      };
      scanner.onCameraLost = () => problem(CAMERA_TEXT.stopped.title, CAMERA_TEXT.stopped.body, true);
      await scanner.startCamera(video);
      if (gone || stopped) return;      // leaving or pausing already stopped this camera; the scanner may be in use again
      main.classList.remove('is-loading');
      progress.set(0, 'Front view');
      scanner.beginCapture({ turns: true });
    } catch (error) {
      if (gone || stopped) return;
      console.warn(error);
      const kind = cameraProblem(error);
      const words = CAMERA_TEXT[kind] ?? { title: 'The camera didn’t start', body: 'Try again, or use a straight-on photo.' };
      problem(words.title, words.body, kind !== 'blocked' && kind !== 'insecure');
    }
  }
  run();

  return {
    el, title: 'Scan',
    leave() {
      gone = true;
      document.removeEventListener('visibilitychange', onHidden);
      unwatch();
      if (!scanner) return;
      scanner.onFrame = null;
      scanner.onCaptureDone = null;
      scanner.onCameraLost = null;
      scanner.stopCamera();
    },
  };
}
