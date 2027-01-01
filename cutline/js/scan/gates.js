// Is this frame good enough to measure, and what should the person do if not? Pure: numbers in, hints out.
import { clamp } from './geometry.js';
import { LEVEL_PITCH } from './measure.js';

export const CHECKS = ['face', 'distance', 'light', 'centred', 'straight', 'neutral'];
export const FRONT_FRAMES = 40;
export const TURN_FRAMES = 8;
// After this long with only the light or the expression in the way, measure anyway and say so in the result.
export const PATIENCE_MS = 9000;
const TURN = { from: 19, to: 42 }; // degrees of yaw that count as a side turn

// Each limit has a strict value (to turn a check on) and a loose one (to keep it on), so hints do not flicker.
const pick = (strict, a, b) => (strict ? a : b);

/** One hint per check, or null when that check passes. */
export function inspect(f, strict, mode = 'front') {
  const out = { face: null, distance: null, light: null, centred: null, straight: null, neutral: null };
  if (f.faces === 0) { out.face = 'No face in view. Move into the frame.'; return out; }
  if (f.faces > 1) { out.face = 'Only one person in the frame, please.'; return out; }

  const d = f.distanceCm;
  if (d !== null && d < pick(strict, 36, 32)) out.distance = 'Move the camera a little further away.';
  else if (f.widthPx < pick(strict, 100, 88) || f.widthShare < pick(strict, 0.13, 0.115)
    || (d !== null && d > pick(strict, 115, 130))) out.distance = 'Come a little closer.';

  const edge = pick(strict, 0.015, 0);
  if (Math.abs(f.centre[0] - 0.5) > pick(strict, 0.17, 0.21)) out.centred = 'Move so your face is in the middle.';
  else if (f.top < edge) out.centred = 'Raise the camera a little so your whole forehead is in view.';
  else if (f.bottom > 1 - edge) out.centred = 'Lower the camera a little so your whole chin is in view.';

  const { yaw, pitch, roll } = f.pose;
  const tilt = pitch - LEVEL_PITCH;
  const loosePitch = mode === 'front' ? pick(strict, 10, 13) : 20;
  if (mode === 'front' && Math.abs(yaw) > pick(strict, 8, 11)) out.straight = 'Turn to face the camera straight on.';
  else if (tilt > loosePitch) out.straight = 'Lower your chin a little.';
  else if (tilt < -loosePitch) out.straight = 'Lift your chin a little.';
  else if (Math.abs(roll) > (mode === 'front' ? pick(strict, 9, 13) : 20)) out.straight = 'Hold your head upright.';
  else if (f.motion > pick(strict, 0.35, 0.6) * (mode === 'front' ? 1 : 3)) out.straight = 'Hold still for a moment.';

  const l = f.light;
  if (l) {
    if (l.mean < pick(strict, 0.12, 0.095)) out.light = 'It is too dark here. Face a window or a lamp.';
    else if (l.clipped > pick(strict, 0.22, 0.3)) out.light = 'The light is too strong. Step back from it a little.';
    else if (l.side > pick(strict, 0.34, 0.42) && mode === 'front') out.light = 'One side is in shadow. Turn towards the light.';
    else if (l.sharp < pick(strict, 0.1, 0.085)) out.light = 'The picture is blurry. Hold still, or wipe the lens.';
  }

  if (f.jawOpen > pick(strict, 0.12, 0.18)) out.neutral = 'Close your mouth and relax your jaw.';
  else if (f.smile > pick(strict, 0.38, 0.5)) out.neutral = 'Relax your face. No need to smile.';
  return out;
}

/** Turns noisy per-frame verdicts into steady ones. */
export class SteadyChecks {
  constructor({ on = 2, off = 4, dwellMs = 700 } = {}) {
    Object.assign(this, { on, off, dwellMs });
    this.reset();
  }

  reset() {
    this.state = Object.fromEntries(CHECKS.map((k) => [k, { ok: false, run: 0, hint: null }]));
    this.hint = null;
    this.hintAt = -Infinity;
  }

  update(frame, mode, now) {
    const strict = inspect(frame, true, mode), loose = inspect(frame, false, mode);
    const noFace = !!loose.face;
    for (const k of CHECKS) {
      const s = this.state[k];
      if (noFace && k !== 'face') { s.ok = false; s.run = 0; s.hint = null; continue; }
      if (s.ok) {
        s.run = loose[k] ? s.run + 1 : 0;
        if (s.run >= this.off || (k === 'face' && noFace && s.run >= 2)) { s.ok = false; s.run = 0; s.hint = loose[k]; }
      } else {
        s.run = strict[k] ? 0 : s.run + 1;
        if (strict[k]) s.hint = strict[k];
        if (s.run >= this.on) { s.ok = true; s.run = 0; s.hint = null; }
      }
    }
    const checks = Object.fromEntries(CHECKS.map((k) => [k, { ok: this.state[k].ok, hint: this.state[k].ok ? null : this.state[k].hint }]));
    const failing = CHECKS.find((k) => !checks[k].ok && checks[k].hint);
    const hint = failing ? checks[failing].hint : null;
    if (hint !== this.hint && now - this.hintAt >= this.dwellMs) { this.hint = hint; this.hintAt = now; }
    // Things the person may be unable to change (their lamp, their resting smile). See PATIENCE_MS.
    const soft = ['light', 'neutral'];
    const onlySoft = !noFace && CHECKS.every((k) => soft.includes(k) || (this.state[k].ok && !loose[k]));
    return {
      checks,
      softFail: onlySoft ? soft.filter((k) => !this.state[k].ok || loose[k]) : [],
      allOk: CHECKS.every((k) => this.state[k].ok),
      good: CHECKS.every((k) => this.state[k].ok && !loose[k]), // this very frame may be measured
      hint: this.hint,
    };
  }
}

/** Front hold, then a turn each way. Feed it every frame; it says which frames to keep. */
export class CaptureSteps {
  constructor({ turns = true, frontFrames = FRONT_FRAMES, turnFrames = TURN_FRAMES } = {}) {
    Object.assign(this, { turns, frontFrames, turnFrames });
    this.step = 'front';
    this.count = 0;
    this.goodMs = 0;
    this.last = null;
    this.side = 0; // which way the first turn went
  }

  get mode() { return this.step === 'front' ? 'front' : 'turn'; }

  next(step) { this.step = step; this.count = 0; }

  skipTurns() {
    this.turns = false;
    if (this.step === 'turnA' || this.step === 'turnB') this.next('done');
  }

  /** @returns {{ keep: 'front'|'turn'|null, progress: number, hint: string|null }} */
  update({ good, yaw, now }) {
    const dt = this.last === null ? 0 : clamp(now - this.last, 0, 200);
    this.last = now;
    if (this.step === 'done') return { keep: null, progress: 1, hint: 'All done.' };
    if (this.step === 'front') {
      let keep = null;
      if (good) {
        keep = 'front';
        this.count++;
        this.goodMs += dt;
      }
      // Slow devices: 20 frames over six good seconds say as much as 40 quick ones.
      const progress = Math.min(1, Math.max(this.count / this.frontFrames, this.count >= 20 ? this.goodMs / 6000 : 0));
      if (progress >= 1) {
        this.next(this.turns ? 'turnA' : 'done');
        return { keep, progress: this.turns ? 0 : 1, hint: this.turns ? 'Turn your head slowly to one side.' : 'All done.' };
      }
      return { keep, progress, hint: 'Look straight at the camera and hold still.' };
    }
    const towards = this.step === 'turnA' ? Math.abs(yaw) : -yaw * this.side;
    const invite = this.step === 'turnA' ? 'Turn your head slowly to one side.' : 'Now turn slowly to the other side.';
    if (towards > TURN.to) return { keep: null, progress: this.count / this.turnFrames, hint: 'A little too far. Come back slightly.' };
    if (towards < TURN.from || !good) {
      const reach = clamp(towards / TURN.from, 0, 1) * 0.5;
      return { keep: null, progress: Math.max(reach, this.count / this.turnFrames), hint: invite };
    }
    if (this.step === 'turnA' && this.side === 0) this.side = Math.sign(yaw);
    if (this.step === 'turnA' && Math.sign(yaw) !== this.side) { this.side = Math.sign(yaw); this.count = 0; }
    this.count++;
    if (this.count >= this.turnFrames) {
      const first = this.step === 'turnA';
      this.next(first ? 'turnB' : 'done');
      return { keep: 'turn', progress: first ? 0 : 1, hint: first ? 'Now turn slowly to the other side.' : 'All done.' };
    }
    return { keep: 'turn', progress: 0.5 + 0.5 * this.count / this.turnFrames, hint: 'Good. Hold it there.' };
  }
}
