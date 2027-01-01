// One picture, read at several camera distances. A close camera stretches the face, and a photo often does not say how
// close it was, so the draft keeps every reading and finalise() picks one. Pure apart from holding on to the still.
import { buildRaw, stillMap } from './draft.js';
import { sameHeight } from './hairline.js';

// Assumed camera distance for each reading of a photo, in centimetres; null is a portrait from a couple of metres.
// near and far bracket a selfie, room brackets a picture someone else took.
export const PHOTO_CM = { selfie: 45, unsure: 60, other: null, near: 34, far: 65, room: 120 };

const at = (head, { entry, from }) => ({
  ...entry, points: head.points, pose: head.pose, distanceCm: head.distanceCm,
  hairline: entry.hairline && { ...entry.hairline, y: sameHeight(from.points, from.toImage, entry.hairline.y, head.points, head.toImage) },
});

function assemble(views, heads, view, still, extra) {
  const maps = {};
  const map = () => {
    const key = draft.view;
    return (maps[key] ??= stillMap(views[key].raw.points, heads[key], views[key].raw.hairline.y));
  };
  const draft = {
    still,
    toStill: (x, y) => map().toStill(x, y),
    fromStill: (px, py) => map().fromStill(px, py),
    /** Follows the reading in use, like toStill: finalise() may switch it. */
    get hairline() { return { ...views[draft.view].raw.hairline }; },
    get raw() { return views[draft.view].raw; },
    views,
    heads,
    view,
    dragged: null,
    ...extra,
  };
  return draft;
}

export function cameraDraft(c, info) {
  const raw = buildRaw(c.front, c.turned, info);
  const others = c.range.map((list) => buildRaw(list.map((f) => at(f.head, f)), [], info));
  return assemble({ main: { raw, others } }, { main: c.best.toImage }, 'main', c.best.canvas, { askSelfie: false });
}

export function photoDraft(kept, best, info, selfie) {
  const askSelfie = kept.some((k) => !k.known);
  const read = (key) => buildRaw(kept.map((k) => at(k.heads[key], {
    from: k.heads.unsure, entry: { ...k.expression, hairline: k.hairline },
  })), [], info);
  const views = {}, heads = {};
  const add = (key, others, name = key) => {
    views[name] = { raw: read(key), others: others.map(read) };
    heads[name] = best.heads[key].toImage;
  };
  if (!askSelfie) {
    add('unsure', [], 'main'); // every reading is the same one, at the distance the file records
    return assemble(views, heads, 'main', best.canvas, { askSelfie });
  }
  add('selfie', ['near', 'far']);
  add('other', ['room']);
  add('unsure', ['selfie', 'other']);
  const view = selfie === true ? 'selfie' : selfie === false ? 'other' : 'unsure';
  return assemble(views, heads, view, best.canvas, { askSelfie, selfie: typeof selfie === 'boolean' ? selfie : undefined });
}
