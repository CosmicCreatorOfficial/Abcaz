// Cutline scanner: camera or photos in, a measured head out. See CONTRACT.md for the API.
import { MESSAGES, ScanError } from './errors.js';
import { loadVision } from './vision.js';
import { drawCrop, toCrop, CROP } from './crop.js';
import { LightMeter } from './light.js';
import { MEAN_WIDTH_CM, OVAL, clamp, frontalise, median } from './geometry.js';
import { browLine, estimateHairline, findHairline, foreheadDepth, sameHeight } from './hairline.js';
import { measure, plausible, LEVEL_PITCH } from './measure.js';
import { CHECKS, CaptureSteps, FRONT_FRAMES, PATIENCE_MS, SteadyChecks } from './gates.js';
import { buildRaw, finalise, hairlineRange } from './draft.js';
import { Crowd } from './crowd.js';
import { photoDraft, cameraDraft, PHOTO_CM } from './views.js';
import { ranked, score } from './classify.js';
import { decodePhoto } from './photo.js';

export { ScanError, finalise, hairlineRange };

// Webcams and phone front cameras see about 65-70 degrees along the long side of the frame.
const CAMERA_FOCAL = 0.75;
const FOCAL_RANGE = [0.75, 1.33]; // but real lenses are this much shorter or longer, so the result is checked at both ends
const MAX_PHOTOS = 10;
const STUCK_FRAMES = 10; // this many failed frames in a row means the engine is gone
const STALL_MS = 2500, GIVE_UP_MS = 9000; // camera running but no new picture
const HAIR_AT = [3, 10, 18, 26, 34]; // which kept front frames get their hair segmented
const HAIR_LIVE_MS = 2500; // and how often while lining up, for the live reading

const expressionOf = (result, face = 0) => {
  const list = result.faceBlendshapes?.[face]?.categories || [];
  const get = (name) => list.find((c) => c.categoryName === name)?.score ?? 0;
  return { jawOpen: get('jawOpen'), smile: (get('mouthSmileLeft') + get('mouthSmileRight')) / 2 };
};

/** Faces that matter: the biggest one, plus any other at least 40 percent of its size. */
function relevantFaces(list, w, h) {
  const size = (lm) => Math.hypot((lm[454].x - lm[234].x) * w, (lm[454].y - lm[234].y) * h) + Math.hypot((lm[10].x - lm[152].x) * w, (lm[10].y - lm[152].y) * h);
  const sized = list.map((lm, i) => ({ lm, i, size: size(lm) })).sort((a, b) => b.size - a.size);
  return sized.filter((f) => f.size >= 0.4 * sized[0].size);
}

export async function createScanner({ onProgress = () => {} } = {}) {
  const vision = await loadVision({ onProgress });
  return new Scanner(vision);
}

class Scanner {
  constructor(vision) {
    this.vision = vision;
    this.light = new LightMeter();
    const hair = document.createElement('canvas');
    hair.width = hair.height = 512;
    this.hairCtx = hair.getContext('2d', { willReadFrequently: true });
    this.onFrame = null;
    this.onCaptureDone = null;
    this.onCameraLost = null; // called if the camera is unplugged or taken away mid-scan
    this.video = null;
    this.stream = null;
    this.ticket = 0; // bumped by every start/stop, so late callbacks know they are stale
    this.disposed = false;
    this.failed = false;
    this.onFailure = null; // called once if the engine dies; the scanner has disposed of itself by then
    vision.onLost(() => this.fail('graphics context lost'));
    this.resetTracking();
  }

  /** The engine cannot be repaired in place. Clean up and tell the interface, which can create a new scanner. */
  fail(detail) {
    if (this.failed || this.disposed) return;
    this.failed = true;
    console.warn('[scan] engine lost:', detail);
    const tell = this.onFailure;
    this.dispose();
    try { tell?.({ code: 'engine-lost', message: MESSAGES['engine-lost'] }); } catch (err) { console.error('[scan] onFailure handler failed', err); }
  }

  unusable() {
    return this.failed ? new ScanError('engine-lost') : new ScanError('model-load', 'scanner disposed');
  }

  resetTracking() {
    this.steady = new SteadyChecks();
    this.capture = null;
    this.lastHead = null;
    this.crowd = new Crowd();
    this.liveScores = null;
    this.livePrimary = null;
    this.hairOffset = 0; // detected minus estimated hairline, for the live reading
    this.hairOffsets = [];
    this.hairAt = -Infinity;
  }

  // ---- camera -------------------------------------------------------------

  async startCamera(video) {
    if (this.disposed) throw this.unusable();
    this.stopCamera();
    const ticket = this.ticket;
    if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new ScanError('insecure');
    let stream;
    try {
      stream = await this.openStream();
    } catch (err) {
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'SecurityError') throw new ScanError('camera-denied', name);
      if (name === 'NotFoundError' || name === 'OverconstrainedError') throw new ScanError('camera-missing', name);
      throw new ScanError('camera-busy', name);
    }
    if (!this.disposed) await this.vision.ensureHair();
    if (ticket !== this.ticket || this.disposed) { // stopped while the permission prompt was open
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    this.stream = stream;
    this.video = video;
    stream.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (ticket !== this.ticket) return;
      this.stopCamera();
      this.call('onCameraLost', new ScanError('camera-busy', 'track ended'));
    });
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.srcObject = stream;
    try {
      await video.play();
    } catch (err) {
      if (ticket !== this.ticket) return;
      this.stopCamera();
      throw new ScanError('camera-busy', String(err));
    }
    if (ticket === this.ticket) { this.loop(ticket); this.watch(ticket, video); }
  }

  /** Phones pause the preview when the page is hidden, and some never start it again. Restart it, or say so. */
  watch(ticket, video) {
    this.frameAt = performance.now();
    const wake = () => { if (!document.hidden && video.paused) video.play().catch(() => {}); };
    const check = () => {
      if (ticket !== this.ticket) return;
      const now = performance.now();
      if (document.hidden) { this.frameAt = now; return; }
      const quiet = now - this.frameAt;
      if (quiet < STALL_MS) return;
      wake();
      if (quiet > GIVE_UP_MS) {
        this.stopCamera();
        this.call('onCameraLost', new ScanError('camera-busy', 'no new pictures'));
        return;
      }
      const c = this.capture;
      this.call('onFrame', {
        ...this.emptyFrame(), step: c ? c.steps.step : null, progress: 0, hint: 'The camera stopped for a moment. Starting it again.',
      });
    };
    const timer = setInterval(check, 500);
    document.addEventListener('visibilitychange', wake);
    this.unwatch = () => { clearInterval(timer); document.removeEventListener('visibilitychange', wake); };
  }

  emptyFrame() {
    return {
      face: false, landmarks: [], contour: [], pose: { yaw: 0, pitch: 0, roll: 0 }, live: null,
      checks: Object.fromEntries(CHECKS.map((k) => [k, { ok: false, hint: null }])),
    };
  }

  async openStream() {
    const ask = (video) => navigator.mediaDevices.getUserMedia({ audio: false, video });
    try {
      return await ask({ facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } });
    } catch (err) {
      if (err?.name === 'OverconstrainedError') return ask(true);
      throw err;
    }
  }

  stopCamera() {
    this.ticket++;
    this.unwatch?.();
    this.unwatch = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    if (this.video && this.video.srcObject === this.stream) this.video.srcObject = null;
    this.stream = this.video = null;
    this.resetTracking();
  }

  loop(ticket) {
    const video = this.video;
    let lastTime = -1, misses = 0;
    const step = () => {
      if (ticket !== this.ticket || this.disposed) return;
      if (video.readyState >= 2 && video.videoWidth && video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        this.frameAt = performance.now();
        try {
          this.processFrame(video, video.videoWidth, video.videoHeight, this.frameAt);
          misses = 0;
        } catch (err) {
          if (!misses++) console.error('[scan] frame skipped', err);
          if (misses >= STUCK_FRAMES) this.fail(String(err));
        }
      }
      if (ticket === this.ticket) schedule();
    };
    const schedule = () => (video.requestVideoFrameCallback ? video.requestVideoFrameCallback(step) : requestAnimationFrame(step));
    schedule();
  }

  call(name, value) {
    if (typeof this[name] !== 'function') return;
    try { this[name](value); } catch (err) { console.error(`[scan] ${name} handler failed`, err); }
  }

  // ---- guided capture -----------------------------------------------------

  beginCapture({ turns = true } = {}) {
    this.capture = { steps: new CaptureSteps({ turns }), front: [], turned: [], best: null, softMs: 0, last: null, compromised: {}, range: [[], []] };
  }

  skipTurns() {
    const c = this.capture;
    if (!c) return;
    c.steps.skipTurns();
    if (c.steps.step === 'done') this.finishCapture();
  }

  cancelCapture() { this.capture = null; }

  /** Someone else took the seat: nothing measured so far belongs to them. */
  restartFront() {
    this.beginCapture({ turns: this.capture.steps.turns });
    this.liveScores = this.livePrimary = null;
    this.hairOffsets = [];
    this.hairOffset = 0;
  }

  processFrame(source, w, h, now) {
    const result = this.vision.detectVideo(source, now);
    const faces = result.faceLandmarks.length ? relevantFaces(result.faceLandmarks, w, h) : [];
    const mode = this.capture?.steps.mode || 'front';
    const head = faces.length ? frontalise(faces[0].lm, w, h, CAMERA_FOCAL * Math.max(w, h)) : null;
    const reading = { faces: head ? faces.length : 0 };
    let lm = null;
    if (head) {
      lm = faces[0].lm;
      const cheek = [0, 1].map((k) => (k ? (lm[234].y + lm[454].y) / 2 : (lm[234].x + lm[454].x) / 2));
      const top = head.toImage([0, estimateHairline(head.points) - 0.04, foreheadDepth(head.points, 0, estimateHairline(head.points))]);
      Object.assign(reading, expressionOf(result, faces[0].i), {
        pose: head.pose, distanceCm: head.distanceCm, widthPx: head.widthPx, widthShare: head.widthPx / w,
        centre: cheek, top: top[1] / h, bottom: lm[152].y,
        light: this.light.read(source, lm, w, h), motion: this.motionOf(head, now),
      });
    } else this.lastHead = null;

    if (this.crowd.changed(head, now) && this.capture?.steps.step === 'front') this.restartFront();

    const verdict = this.steady.update(reading, mode, now);
    const live = head ? this.liveReading(source, lm, w, h, head, reading, now) : null;
    let step = null, progress = 0, hint = verdict.hint;
    const c = this.capture;
    if (c && c.steps.step !== 'done') {
      const before = c.steps.step;
      const good = verdict.good || this.settleFor(c, verdict, reading, now);
      const out = c.steps.update({ good, yaw: head ? head.pose.yaw : 0, now });
      if (out.keep === 'front') this.keepFront(c, source, lm, w, h, head, reading);
      if (out.keep === 'turn') c.turned.push({ points: head.points, pose: head.pose });
      step = c.steps.step;
      progress = out.progress;
      // While turning, only problems that stop the scan outrank the instruction.
      hint = verdict.hint || out.hint;
      if (before !== step) hint = out.hint;
    } else if (c) { step = 'done'; progress = 1; }

    this.call('onFrame', {
      face: !!head,
      landmarks: lm ? lm.map((p) => [p.x, p.y]) : [],
      contour: lm ? OVAL.map((i) => [lm[i].x, lm[i].y]) : [],
      pose: head ? { ...head.pose, pitch: head.pose.pitch - LEVEL_PITCH } : { yaw: 0, pitch: 0, roll: 0 },
      checks: verdict.checks,
      live,
      step,
      progress,
      hint: hint || (verdict.allOk ? 'Looking good.' : 'Look straight at the camera.'),
    });
    if (c && c === this.capture && step === 'done' && !c.sent) this.finishCapture();
  }

  /** Patience: accept imperfect light or expression once it is clear it will not get better. */
  settleFor(c, verdict, reading, now) {
    const dt = c.last === null ? 0 : clamp(now - c.last, 0, 200);
    c.last = now;
    if (!verdict.softFail.length) return false;
    c.softMs += dt;
    const usable = reading.light.mean > 0.05 && reading.light.sharp > 0.06 && reading.jawOpen < 0.35;
    if (c.softMs < PATIENCE_MS || !usable) return false;
    for (const k of verdict.softFail) {
      const id = k === 'neutral' ? 'expression' : reading.light.sharp < 0.1 ? 'blur' : 'light';
      c.compromised[id] = (c.compromised[id] || 0) + 1;
    }
    return true;
  }

  /** Head speed in cheekbone widths per second. */
  motionOf(head, now) {
    const marks = [33, 263, 1, 152].map((i) => head.toImage(head.points[i]));
    const last = this.lastHead;
    this.lastHead = { marks, now, unit: head.widthPx };
    if (!last || now - last.now > 500 || now <= last.now) return 0;
    const moved = median(marks.map((m, i) => Math.hypot(m[0] - last.marks[i][0], m[1] - last.marks[i][1])));
    return moved / head.widthPx / Math.max(0.016, (now - last.now) / 1000);
  }

  liveReading(source, lm, w, h, head, reading, now) {
    if (Math.abs(head.pose.yaw) > 14 || Math.abs(head.pose.pitch - LEVEL_PITCH) > 16) return this.livePrimary && { primary: this.livePrimary, scores: this.liveScores };
    const capturing = this.capture && this.capture.steps.step !== 'done';
    if (!capturing && now - this.hairAt > HAIR_LIVE_MS && reading.light.mean > 0.08) {
      this.hairAt = now;
      const found = this.hairlineOf(source, lm, w, h, head);
      if (found.source === 'detected') {
        this.hairOffsets = [...this.hairOffsets, found.y - estimateHairline(head.points)].slice(-5);
        this.hairOffset = median(this.hairOffsets);
      }
    }
    const m = measure(head.points, estimateHairline(head.points) + this.hairOffset, { ...reading, pitch: head.pose.pitch });
    if (!plausible(m)) return null;
    const fresh = score(m);
    const old = this.liveScores;
    this.liveScores = old ? Object.fromEntries(Object.keys(fresh).map((k) => [k, old[k] * 0.9 + fresh[k] * 0.1])) : fresh;
    const lead = ranked(this.liveScores)[0];
    if (!this.livePrimary || this.liveScores[lead] > this.liveScores[this.livePrimary] + 0.05) this.livePrimary = lead;
    return { primary: this.livePrimary, scores: this.liveScores };
  }

  /** Segments hair in an aligned crop and finds the hairline in it. */
  hairlineOf(source, lm, w, h, head) {
    const frame = drawCrop(this.hairCtx, source, lm, w, h);
    let mask = null;
    try { mask = this.vision.segmentHair(this.hairCtx.canvas); } catch (err) { console.warn('[scan] hair segmentation failed', err); }
    if (!mask) return findHairline(head.points, null);
    const at = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return NaN;
      const [u, v] = toCrop(frame, x, y);
      const i = Math.round((u / CROP.side + 0.5) * mask.width - 0.5), j = Math.round((v - CROP.top) / CROP.side * mask.height - 0.5);
      return i < 0 || j < 0 || i >= mask.width || j >= mask.height ? NaN : mask.data[j * mask.width + i];
    };
    const sample = (x, y) => at(...head.toImage([x, y, foreheadDepth(head.points, x, y)]));
    return findHairline(head.points, sample);
  }

  keepFront(c, source, lm, w, h, head, reading) {
    const entry = {
      points: head.points, pose: head.pose, distanceCm: head.distanceCm,
      jawOpen: reading.jawOpen, smile: reading.smile, hairline: null,
    };
    const n = c.front.push(entry);
    // The same frame, had the lens been shorter or longer than assumed.
    const focal = CAMERA_FOCAL * Math.max(w, h);
    c.range.forEach((list, i) => list.push({ head: frontalise(lm, w, h, focal * FOCAL_RANGE[i]), from: head, entry }));
    const last = n === FRONT_FRAMES || c.steps.step !== 'front';
    if (HAIR_AT.includes(n) || (last && c.front.filter((f) => f.hairline).length < 3)) {
      entry.hairline = this.hairlineOf(source, lm, w, h, head);
    }
    const tilt = Math.abs(head.pose.yaw) + Math.abs(head.pose.pitch - LEVEL_PITCH) * 0.5 + Math.abs(head.pose.roll) * 0.5;
    const merit = reading.light.sharp * 20 - tilt * 0.15 - reading.motion * 4;
    if (!c.best || merit > c.best.merit + 0.2) {
      const canvas = c.best?.canvas || document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(source, 0, 0, w, h);
      c.best = { merit, canvas, toImage: head.toImage };
    }
  }

  finishCapture() {
    const c = this.capture;
    if (!c || c.sent || !c.front.length) return;
    c.sent = true;
    c.steps.step = 'done';
    this.call('onCaptureDone', cameraDraft(c, {
      source: 'camera',
      takenAt: new Date().toISOString(),
      issues: Object.keys(c.compromised).filter((id) => c.compromised[id] * 4 >= c.front.length),
    }));
  }

  // ---- photos -------------------------------------------------------------

  /**
   * `selfie` is the starting answer to "was this taken at arm's length?": true, false, or undefined when not known.
   * It only matters for photos that do not record their lens; the draft then has askSelfie true.
   */
  async scanPhotos(files, { selfie } = {}) {
    if (this.disposed) throw this.unusable();
    const list = files instanceof Blob || (globalThis.ImageBitmap && files instanceof ImageBitmap) ? [files] : Array.from(files || []);
    if (!list.length) throw new ScanError('decode', 'no files');
    await this.vision.ensureHair();
    const kept = [], rejected = [], issues = [];
    let best = null;
    for (let i = 0; i < list.length; i++) { // one at a time: a decoded phone photo is 50 to 200 MB
      if (i >= MAX_PHOTOS) {
        rejected.push({ index: i, code: 'too-many', message: MESSAGES['too-many'] });
        continue;
      }
      try {
        const photo = await this.scanPhoto(list[i]);
        kept.push(photo);
        const spare = best && photo.merit <= best.merit ? photo : best;
        if (spare !== photo) best = photo;
        if (spare) release(spare);
      } catch (err) {
        if (this.disposed) throw this.unusable();
        if (!(err instanceof ScanError)) { // decoding problems arrive as ScanErrors, so this is the engine
          this.fail(String(err));
          throw this.unusable();
        }
        if (err.code === 'model-load') throw err;
        rejected.push({ index: i, code: err.code, message: err.message });
      }
    }
    if (!kept.length) throw new ScanError(rejected[0].code);
    // A problem counts when it affects at least half of the photos.
    for (const id of ['pose', 'light', 'blur', 'expression', 'distance']) {
      if (kept.filter((k) => k.issues.includes(id)).length * 2 >= kept.length) issues.push(id);
    }
    const draft = photoDraft(kept, best, { source: 'photo', takenAt: new Date().toISOString(), issues }, selfie);
    draft.rejected = rejected;
    return draft;
  }

  async scanPhoto(file) {
    const { canvas, focal } = await decodePhoto(file);
    try {
      return await this.readPhoto(canvas, focal);
    } catch (err) {
      release({ canvas });
      throw err;
    }
  }

  async readPhoto(canvas, focal) {
    const { width: w, height: h } = canvas;
    const found = await this.detectPhoto(canvas);
    if (this.disposed) throw this.unusable();
    if (!found) throw new ScanError('no-face');
    const faces = relevantFaces(found.faceLandmarks, w, h);
    if (faces.length > 1) throw new ScanError('multiple-faces');
    const lm = faces[0].lm;
    const flat = frontalise(lm, w, h);
    if (!flat) throw new ScanError('no-face');
    if (flat.widthPx < 60) throw new ScanError('too-small');
    // A distance is all the correction needs, whatever the crop: this is the focal length that would put the face there.
    const from = (cm) => frontalise(lm, w, h, focal || (cm ? cm * flat.widthPx / MEAN_WIDTH_CM : null)) || flat;
    const heads = Object.fromEntries(Object.entries(PHOTO_CM).map(([key, cm]) => [key, from(cm)]));
    const head = heads.unsure;
    const tilt = head.pose.pitch - LEVEL_PITCH;
    if (Math.abs(head.pose.yaw) > 18 || Math.abs(tilt) > 20 || Math.abs(head.pose.roll) > 45) throw new ScanError('turned');
    const light = this.light.read(canvas, lm, w, h);
    if (light.mean < 0.055) throw new ScanError('too-dark');
    const expression = expressionOf(found, faces[0].i);
    if (!plausible(measure(head.points, estimateHairline(head.points), { ...expression, pitch: head.pose.pitch }))) throw new ScanError('turned');
    const hairline = this.hairlineOf(canvas, lm, w, h, head);
    const issues = [];
    if (Math.abs(head.pose.yaw) > 10 || Math.abs(tilt) > 13) issues.push('pose');
    if (light.mean < 0.1 || light.clipped > 0.3 || light.side > 0.42) issues.push('light');
    if (light.sharp < 0.13) issues.push('blur');
    if (expression.jawOpen > 0.15 || expression.smile > 0.5) issues.push('expression');
    if (head.widthPx < 100) issues.push('distance');
    const merit = -Math.abs(head.pose.yaw) * 0.1 - Math.abs(tilt) * 0.05 - issues.length + clamp(head.widthPx / 300, 0, 1);
    return { heads, expression, hairline, issues, merit, canvas, known: !!focal };
  }

  /** The detector wants a face that is neither tiny nor filling the frame, so try other framings before giving up. */
  async detectPhoto(canvas) {
    const { width: w, height: h } = canvas;
    const whole = await this.vision.detectImage(canvas);
    if (whole.faceLandmarks.length) return whole;
    const views = [[-0.35 * w, -0.35 * h, 1.7 * w, 1.7 * h]];
    for (const s of [0.6, 0.4]) {
      for (const fy of [0, 0.5, 1]) for (const fx of [0.5, 0, 1]) views.push([fx * (1 - s) * w, fy * (1 - s) * h, s * w, s * h]);
    }
    const c = document.createElement('canvas');
    for (const [x, y, vw, vh] of views) {
      const k = Math.min(2, 1000 / Math.max(vw, vh));
      c.width = Math.round(vw * k);
      c.height = Math.round(vh * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(canvas, -x * k, -y * k, w * k, h * k);
      const r = await this.vision.detectImage(c);
      if (r.faceLandmarks.length) {
        release({ canvas: c });
        // Back to coordinates of the whole picture. z is in units of the view width, like x.
        r.faceLandmarks = r.faceLandmarks.map((lm) => lm.map((p) => ({ x: (p.x * vw + x) / w, y: (p.y * vh + y) / h, z: p.z * vw / w })));
        return r;
      }
    }
    release({ canvas: c });
    return null;
  }

  dispose() {
    if (this.disposed) return;
    this.stopCamera();
    this.disposed = true;
    this.onFrame = this.onCaptureDone = this.onCameraLost = this.onFailure = null;
    this.vision.close();
  }
}

/** Canvas memory is freed when the canvas shrinks, not when the browser gets round to collecting it. */
function release(photo) {
  if (photo.canvas) photo.canvas.width = photo.canvas.height = 0;
}
