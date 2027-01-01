import { h } from '../dom.js';
import { link, topbar, photoButton } from '../parts.js';
import { loadScanner } from '../adapters.js';

const TIPS = [
  ['Hair off your forehead', 'Clip it, hold it or push it back. Your hairline is part of the measurement.'],
  ['Glasses off', 'Frames hide the brow and cheekbones.'],
  ['Face a window', 'Light from the front, not from behind you.'],
  ['Arm’s length, at eye level', 'Too close stretches the middle of your face.'],
  ['Mouth closed and relaxed', 'A smile widens the jaw.'],
];

export function prep(ctx) {
  // The scan has begun, so the scanner can load while these are read. A failure shows on the next screen.
  loadScanner().catch(() => {});
  return {
    title: 'Before you scan',
    el: h('div', { class: 'screen prep' },
      topbar(),
      h('main', { id: 'main', class: 'prep-main' },
        h('h1', { class: 'title', tabindex: '-1' }, 'Five things before the camera opens'),
        h('ul', { class: 'tips' }, TIPS.map(([head, body]) => h('li', {}, h('strong', {}, head), h('span', {}, body)))),
        h('div', { class: 'prep-actions' },
          link('Open the camera', 'scan', { kind: 'lead' }),
          photoButton('Use a photo instead', (files) => ctx.scanPhotos(files), { kind: 'text', multiple: true })))),
  };
}
