// Repeatable randomness and easing. No Math.random anywhere: the same scene always renders the same film.
export const rng = (s = 1) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const EASE = {
  linear: k => k, in: k => k ** 3, out: k => 1 - (1 - k) ** 3, inOut: k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2,
  back: k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2,
};
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
