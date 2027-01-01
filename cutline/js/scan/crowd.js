// Notices when a different face turns up in the middle of a hold. It compares outlines only and remembers nothing.
import { median } from './geometry.js';

const MARKS = [33, 263, 133, 362, 168, 6, 4, 2, 129, 358, 61, 291, 105, 334, 152, 172, 397];
const FAR = 0.02; // the same head, held still, moves about 0.005 between frames
const AWAY_MS = 1000; // gone this long, it may be someone else who comes back
const RUN = 8;

export class Crowd {
  constructor() {
    this.seen = [];
    this.odd = 0;
    this.at = null;
  }

  /** True once, when the person in front of the camera seems to have changed. */
  changed(head, now) {
    if (!head) return false;
    const away = this.at !== null && now - this.at > AWAY_MS;
    this.at = now;
    if (away) { this.seen = []; this.odd = 0; return true; }
    if (Math.abs(head.pose.yaw) > 9) return false; // turned heads are not comparable enough
    const marks = MARKS.flatMap((i) => [head.points[i][0], head.points[i][1]]);
    if (this.seen.length < 7) { this.seen.push(marks); this.usual = null; return false; }
    this.usual ??= marks.map((_, k) => median(this.seen.map((m) => m[k])));
    const d = Math.sqrt(marks.reduce((s, v, k) => s + (v - this.usual[k]) ** 2, 0) / MARKS.length);
    this.odd = d > FAR ? this.odd + 1 : 0;
    if (this.odd < RUN) return false;
    this.seen = [];
    this.odd = 0;
    return true;
  }
}
