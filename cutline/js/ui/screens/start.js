import { h, formatDate, reducedMotion } from '../dom.js';
import { button, photoButton, link, topbar, isTouch } from '../parts.js';
import { cameraStatus, CAMERA_TEXT } from '../camera.js';
import { look } from '../adapters.js';

// A handful of cuts that show the range. The last one stays.
const SHOW = ['curtain-bangs', 'afro', 'blunt-bob', 'side-part', 'shag', 'textured-quiff'];
const EACH = 780;      // ms. The whole run stays under five seconds, and only happens once.

function showcase(styles) {
  const picked = SHOW.map((word) => styles.find((st) => st.id.includes(word))).filter(Boolean);
  return [...new Set(picked.length ? picked : styles)].slice(0, 6);
}

export function start(ctx) {
  const styles = showcase(ctx.data.styles);
  const art = h('div', { class: 'start-art', 'aria-hidden': 'true' });
  let at = reducedMotion() || ctx.state.welcomed ? styles.length - 1 : 0;
  let timer = 0;
  const draw = () => {
    art.replaceChildren(look(null, styles[at], { size: 640 }));
    if (at < styles.length - 1) timer = setTimeout(() => { at += 1; draw(); }, EACH);
  };
  draw();
  ctx.state.welcomed = true;

  const pick = (files) => ctx.scanPhotos(files);
  const camera = button('Scan my face', () => ctx.go('prep'), { kind: 'lead', id: 'start-camera' });
  const photo = photoButton('Use a photo', pick, { kind: 'second', multiple: true, id: 'photo-input' });
  const note = h('div', { class: 'start-note', hidden: true });
  const actions = h('div', { class: 'start-actions' }, camera, photo);

  cameraStatus().then((status) => {
    if (status === 'ok' || !actions.isConnected && !actions.parentNode) return;
    // The camera can't work, or probably can't: the photo leads.
    photo.classList.replace('btn-second', 'btn-lead');
    camera.classList.replace('btn-lead', 'btn-second');
    actions.prepend(photo);
    if (status === 'ask') return;
    const { title, body } = CAMERA_TEXT[status];
    note.replaceChildren(h('strong', {}, title), h('p', {}, body));
    note.hidden = false;
    if (status === 'denied') return;
    // No live camera here, but a phone can still take a picture through the photo button.
    if (isTouch()) camera.replaceWith(photoButton('Take a photo', (files) => ctx.scanPhotos(files, { selfie: true }), { kind: 'second', capture: true, id: 'photo-capture' }));
    else camera.remove();
  });

  const lastScan = ctx.store.scans[0];
  const el = h('div', { class: 'screen start' },
    topbar({ actions: lastScan ? [link('Past scans', 'history', { kind: 'text' })] : [] }),
    h('main', { id: 'main', class: 'start-main' },
      h('div', { class: 'start-copy' },
        h('h1', { class: 'title', tabindex: '-1' }, 'Know your face shape before you sit in the chair'),
        h('p', { class: 'lede' }, 'Cutline measures your face, then shows you the cuts that suit it, the ones to skip, and what to tell your barber.'),
        note, actions,
        h('p', { class: 'small' }, 'Photos of you only: straight on, hair off your forehead, mouth closed.'),
        lastScan ? h('p', {}, link(`Open your last result, ${formatDate(lastScan.scan.takenAt)}`, 'result', { kind: 'text' })) : null,
        h('p', { class: 'small privacy' }, 'Your picture stays on this device and is never saved. Only the measurements are kept, and you can delete them.')),
      h('div', { class: 'start-picture' }, art)));
  return { el, title: 'Cutline', leave: () => clearTimeout(timer) };
}
