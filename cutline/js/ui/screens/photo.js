import { h } from '../dom.js';
import { button, photoButton, pole, topbar, isTouch } from '../parts.js';
import { dropScanner, loadScanner } from '../adapters.js';

const PROBLEMS = {
  'no-face': ['No face found in that photo', 'Use a photo where your whole face shows, from hairline to chin, looking at the camera.'],
  'multiple-faces': ['More than one face in that photo', 'Use a photo with only you in it, or crop the others out.'],
  'too-small': ['Your face is too small in that photo', 'Use one taken closer, where your face fills about half the height.'],
  turned: ['Your head is turned in that photo', 'Use one where you look straight at the camera and both ears show about the same.'],
  'too-dark': ['That photo is too dark to measure', 'Use one lit from the front, near a window or outdoors in shade.'],
  decode: ['That file didn’t open as a photo', 'Use a JPEG or PNG. Some phone formats only open on the phone that took them.'],
  'model-load': ['The face scanner didn’t load', 'It’s a download of about 20 MB the first time. Check your connection and try again.'],
  'engine-lost': ['The face scanner stopped', 'Your device needed its graphics memory for something else. Try again and it starts afresh.'],
};
const RETRY = ['model-load', 'engine-lost'];      // the photo is fine, so offer the same one again

export function photo(ctx) {
  const files = ctx.state.files ?? [];
  const url = files.length ? URL.createObjectURL(files[0]) : null;
  const picture = h('div', { class: 'photo-stage' });
  const img = url ? h('img', { src: url, alt: 'The photo you chose', on: { error: () => img.remove() } }) : null;
  if (img) picture.append(img);
  const progress = pole('Loading the face scanner');
  const head = h('h1', { class: 'scan-hint', tabindex: '-1' }, files.length > 1 ? 'Measuring your photos' : 'Measuring your photo');
  const panel = h('div', { class: 'scan-panel' }, head, progress.el);
  const el = h('div', { class: 'screen scan' }, topbar(), h('main', { id: 'main', class: 'scan-main is-photo' }, picture, panel));
  let gone = false;

  function problem(code, error) {
    const [title, body] = PROBLEMS[code] ?? ['That photo couldn’t be measured', 'Try another one: straight on, lit from the front, hair off your forehead.'];
    if (!PROBLEMS[code]) console.warn(error);
    const pick = (next) => ctx.scanPhotos(next);
    head.textContent = title;
    if (!img?.isConnected) picture.remove();
    el.querySelector('main').classList.toggle('is-trouble', !picture.isConnected);
    panel.replaceChildren(head, h('p', { class: 'lede' }, body),
      h('div', { class: 'trouble-actions' },
        RETRY.includes(code) ? button('Try again', () => ctx.refresh(), { kind: 'lead' }) : photoButton('Choose another photo', pick, { kind: 'lead', multiple: true }),
        isTouch() && !RETRY.includes(code) ? photoButton('Take a photo', (next) => ctx.scanPhotos(next, { selfie: true }), { kind: 'second', capture: true }) : null));
    head.focus();
  }

  (async () => {
    let scanner;
    try {
      scanner = await loadScanner((fraction, label) => progress.set(fraction * 0.9, label || 'Loading the face scanner'));
    } catch (error) {
      console.warn(error);
      if (!gone) problem('model-load', error);
      return;
    }
    if (gone) return;
    progress.set(0.92, 'Finding your face');
    try {
      const draft = await scanner.scanPhotos(files, ctx.state.photoOptions ?? {});
      if (gone) return;
      progress.set(1, 'Done');
      ctx.setDraft(draft);
      ctx.go('hairline', { replace: true });
    } catch (error) {
      if (error?.code === 'engine-lost') dropScanner(error);
      if (!gone) problem(error?.code, error);
    }
  })();

  return { el, title: 'Measuring', leave() { gone = true; if (url) URL.revokeObjectURL(url); } };
}
