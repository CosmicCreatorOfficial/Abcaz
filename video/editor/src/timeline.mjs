// Turns "when I say X" into exact frames. Used by the video and by the scripts.

const FPS = 30;
const norm = (s) => s.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * @typedef {{text: string, startMs: number, endMs: number}} Word
 * @typedef {{type: string, say: string, nth?: number, until?: string, seconds?: number, zone?: "top" | "bottom" | "full", [key: string]: unknown}} GraphicInput
 * @typedef {{id: string, say?: string, nth?: number, graphics?: GraphicInput[]}} SectionInput
 * @typedef {{file: string, say: string, nth?: number, db?: number}} SoundInput
 * @typedef {{music?: {file: string, startAt?: number, under?: number} | null, captions?: boolean, sections: SectionInput[], sounds?: SoundInput[]}} Edit
 */

/** @param {number} ms */
export const msToFrame = (ms) => Math.round((ms * FPS) / 1000);

/**
 * Where a spoken phrase starts and ends.
 * @param {Word[]} words @param {string} phrase @param {number} nth 1 = first time it is said @param {number} afterMs
 */
export function find(words, phrase, nth = 1, afterMs = 0) {
  const want = norm(phrase).split(" ").filter(Boolean);
  const spoken = words.flatMap((w) => norm(w.text).split(" ").filter(Boolean).map((t) => ({ t, w })));
  let seen = 0;
  for (let i = 0; want.length && i + want.length <= spoken.length; i++) {
    if (spoken[i].w.startMs < afterMs) continue;
    if (want.every((t, k) => spoken[i + k].t === t) && ++seen === nth) {
      return { startMs: spoken[i].w.startMs, endMs: spoken[i + want.length - 1].w.endMs };
    }
  }
  throw new Error(`"${phrase}"${nth > 1 ? ` (time ${nth})` : ""} is not said in this video. Copy the words from words.json.`);
}

/**
 * Every section, graphic and sound as frame numbers.
 * @param {Edit} edit @param {Word[]} words @param {number} frames
 */
export function resolve(edit, words, frames) {
  const starts = edit.sections.map((s, i) => (i === 0 ? 0 : msToFrame(find(words, s.say ?? "", s.nth).startMs)));
  const sections = edit.sections.map((s, i) => {
    const from = starts[i];
    const to = starts[i + 1] ?? frames;
    if (to <= from) throw new Error(`Section "${s.id}" starts after the next one. Check the order and the "say" words.`);
    const graphics = (s.graphics ?? []).map((g) => {
      const at = find(words, g.say, g.nth, g.nth ? 0 : (from * 1000) / FPS - 20);
      const start = msToFrame(at.startMs);
      const end = g.until ? msToFrame(find(words, g.until, 1, at.startMs).endMs) : g.seconds ? start + Math.round(g.seconds * FPS) : to;
      return { ...g, zone: g.zone ?? "top", from: start, to: Math.min(frames, Math.max(end, start + 15)) };
    });
    return { id: s.id, from, to, graphics };
  });
  const sounds = (edit.sounds ?? []).map((s) => ({ ...s, from: msToFrame(find(words, s.say, s.nth).startMs) }));
  return { sections, sounds };
}

/**
 * Two or three words at a time. Each group starts on the frame its first word is said.
 * @param {Word[]} words @param {number} frames
 */
export function captionGroups(words, frames) {
  /** @type {Word[][]} */
  const phrases = [];
  words.forEach((w, i) => {
    const prev = words[i - 1];
    if (!prev || /[.,!?;:…]["”’]?$/.test(prev.text) || w.startMs - prev.endMs > 300) phrases.push([]);
    phrases[phrases.length - 1].push(w);
  });
  /** @type {Word[][]} */
  const groups = [];
  for (const p of phrases) {
    for (let i = 0; i < p.length; ) {
      const left = p.length - i;
      const size = left === 4 || left === 2 ? 2 : Math.min(3, left);
      groups.push(p.slice(i, i + size));
      i += size;
    }
  }
  return groups.map((g, i) => {
    const from = msToFrame(g[0].startMs);
    const next = groups[i + 1] ? msToFrame(groups[i + 1][0].startMs) : frames;
    const said = msToFrame(g[g.length - 1].endMs) + 8;
    return { text: g.map((w) => w.text).join(" "), from, to: Math.max(from + 1, Math.min(next, said)) };
  });
}
