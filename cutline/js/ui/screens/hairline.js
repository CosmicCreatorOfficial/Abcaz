import { h, s, sentenceList } from '../dom.js';
import { button, topbar, SMOOTH } from '../parts.js';
import { finalise, hairlineRange } from '../adapters.js';

export function hairline(ctx) {
  const { draft } = ctx.state;
  const still = draft.still;
  const options = ctx.state.adjust ??= { hairlineY: draft.hairline.y, beardHidesJaw: false, touched: false, selfie: draft.selfie };
  const compute = () => finalise(draft, {
    ...(options.touched ? { hairlineY: options.hairlineY } : {}),
    beardHidesJaw: options.beardHidesJaw,
    ...(options.selfie === undefined ? {} : { selfie: options.selfie }),
  });
  let result = compute();

  const px = (p) => draft.toStill(p[0], p[1]);
  const chinY = result.anchors.chin[1];
  const [top, bottom] = hairlineRange(draft);
  const range = { top, bottom };
  const clampY = (y) => Math.max(range.top, Math.min(range.bottom, y));

  // The still is cropped around the face, in still pixels, to whatever shape the screen leaves for it.
  const middle = px([0, (options.hairlineY + chinY) / 2]);
  const tall = Math.hypot(px([0, chinY])[0] - px([0, options.hairlineY])[0], px([0, chinY])[1] - px([0, options.hairlineY])[1]) * 1.75;
  const crop = { x: 0, y: 0, w: 1, h: 1 };
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const outline = s('path', { class: 'trace', pathLength: 1 });
  const under = s('path', { class: 'trace-under' });
  const svg = s('svg', { 'aria-hidden': 'true' }, under, outline);
  function frame() {
    const { clientWidth: w, clientHeight: ht } = stage;
    if (!w || !ht) return;
    crop.h = Math.max(tall, (tall * 0.62 * ht) / w);      // never so narrow that the ears are cut off
    crop.w = (crop.h * w) / ht;
    crop.x = middle[0] - crop.w / 2;
    crop.y = middle[1] - crop.h * 0.54;
    svg.setAttribute('viewBox', `${crop.x} ${crop.y} ${crop.w} ${crop.h}`);
    const unit = crop.w / w;
    outline.setAttribute('stroke-width', 3.2 * unit);
    under.setAttribute('stroke-width', 7 * unit);
    const density = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * density);
    canvas.height = Math.round(ht * density);
    if (still) {
      const k = canvas.width / crop.w;
      canvas.getContext('2d').drawImage(still, -crop.x * k, -crop.y * k, still.width * k, still.height * k);
    }
    paint();
  }
  const marker = h('div', {
    class: 'marker', role: 'slider', tabindex: 0, 'aria-label': 'Hairline height', 'aria-orientation': 'vertical',
    'aria-valuemin': 0, 'aria-valuemax': 100,
  }, h('span', { class: 'marker-grip', 'aria-hidden': 'true' }, 'Hairline'));
  const stage = h('div', { class: 'still' }, canvas, svg, marker);

  const reading = h('p', { class: 'reading', 'aria-live': 'polite' });
  let speakTimer = 0;
  function paint() {
    const d = SMOOTH(result.outline, px);
    outline.setAttribute('d', d);
    under.setAttribute('d', d);
    const [, y] = px([0, options.hairlineY]);
    marker.style.top = `${((y - crop.y) / crop.h) * 100}%`;
    const share = Math.round(((range.bottom - options.hairlineY) / (range.bottom - range.top)) * 100);
    marker.setAttribute('aria-valuenow', share);
    const ratio = result.measures.faceLength.toFixed(2);
    marker.setAttribute('aria-valuetext', `Face ${ratio} times as long as it is wide`);
    clearTimeout(speakTimer);
    speakTimer = setTimeout(() => {
      reading.textContent = `Your face reads ${ratio} times as long as it is wide.`;
    }, reading.textContent ? 180 : 0);
  }

  let queued = false;
  function update() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; result = compute();
      // Answering who took the photo changes the units, so the line and its limits are read back.
      options.hairlineY = result.hairline.y;
      [range.top, range.bottom] = hairlineRange(draft);
      paint();
      note();
    });
  }
  function move(y) {
    options.hairlineY = clampY(y);
    options.touched = true;
    update();
  }

  const yFromEvent = (event) => {
    const box = stage.getBoundingClientRect();
    const sx = crop.x + ((event.clientX - box.left) / box.width) * crop.w;
    const sy = crop.y + ((event.clientY - box.top) / box.height) * crop.h;
    return draft.fromStill(sx, sy)[1];
  };
  let grab = null;
  marker.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    marker.focus({ preventScroll: true });
    marker.setPointerCapture(event.pointerId);
    grab = options.hairlineY - yFromEvent(event);
    marker.classList.add('is-held');
  });
  marker.addEventListener('pointermove', (event) => { if (grab !== null) move(yFromEvent(event) + grab); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    marker.addEventListener(type, () => { grab = null; marker.classList.remove('is-held'); });
  }
  marker.addEventListener('keydown', (event) => {
    const step = { ArrowUp: -0.01, ArrowRight: -0.01, ArrowDown: 0.01, ArrowLeft: 0.01, PageUp: -0.05, PageDown: 0.05 }[event.key];
    if (step) move(options.hairlineY + step);
    else if (event.key === 'Home') move(range.bottom);
    else if (event.key === 'End') move(range.top);
    else return;
    event.preventDefault();
  });

  const beard = h('input', { type: 'checkbox', checked: options.beardHidesJaw, on: { change: () => { options.beardHidesJaw = beard.checked; update(); } } });
  const several = (ctx.state.files?.length ?? 1) > 1;
  // Distance decides how much the lens stretched the face, and a photo often doesn't say.
  const who = draft.askSelfie ? h('fieldset', { class: 'question q-selfie', 'aria-describedby': 'selfie-why selfie-missing' },
    h('legend', {}, several ? 'Who took these photos?' : 'Who took this photo?'),
    h('p', { id: 'selfie-why' }, 'A close camera makes a face look longer, so we correct for it.'),
    h('p', { class: 'missing', id: 'selfie-missing', role: 'alert' }),
    h('div', { class: 'choices' }, [[true, several ? 'They’re selfies' : 'It’s a selfie'], [false, several ? 'Someone else took them' : 'Someone else took it']].map(([value, label]) => h('label', { class: 'choice' },
      h('input', { type: 'radio', name: 'selfie', value: String(value), checked: options.selfie === value, on: { change: () => {
        options.selfie = value;
        who.querySelector('.missing').textContent = '';
        update();
      } } }), h('span', { class: 'choice-name' }, label))))) : null;
  function accept() {
    if (who && options.selfie === undefined) {
      who.querySelector('.missing').textContent = 'Pick one first. It changes how long your face reads.';
      who.querySelector('input').focus({ preventScroll: true });
      who.scrollIntoView({ block: 'center' });
      return;
    }
    ctx.acceptScan(compute());
    ctx.go('result');
  }
  const WHY = { 'no-face': 'no face found', 'multiple-faces': 'more than one face', 'too-small': 'face too small', turned: 'head turned', 'too-dark': 'too dark', decode: 'wouldn’t open', 'too-many': 'ten is the most we can use' };
  const rejected = draft.rejected ?? [];
  const total = Math.max(ctx.state.files?.length ?? 0, rejected.length);

  const watch = new ResizeObserver(frame);
  watch.observe(stage);

  const found = draft.hairline.source === 'detected' && draft.hairline.confidence >= 0.5;
  const skipped = rejected.length ? `${total > rejected.length ? `We used ${total - rejected.length} of your ${total} photos.` : 'Some photos were left out.'} Skipped: ${
      sentenceList(rejected.map((r) => `photo ${r.index + 1} (${WHY[r.code] ?? 'couldn’t be measured'})`))}.` : null;
  const notes = h('ul', { class: 'notes' });
  function note() {
    // The missing answer has its own question, and a hairline we guessed is already said at the top.
    const said = result.quality.issues.filter((i) => i.id !== 'perspective' && (i.id !== 'hairline' || options.touched)).map((i) => i.message);
    const lines = [skipped, ...said].filter(Boolean);
    if (lines.join() === [...notes.children].map((li) => li.textContent).join()) return;
    notes.replaceChildren(...lines.map((line) => h('li', {}, line)));
    notes.hidden = !lines.length;
  }
  note();
  const el = h('div', { class: 'screen hairline' },
    topbar({ actions: [button('Scan again', () => ctx.go(ctx.state.draft.still && ctx.state.files ? 'start' : 'prep'), { kind: 'text' })] }),
    h('main', { id: 'main', class: 'hairline-main' },
      h('div', { class: 'hairline-head' },
        h('h1', { class: 'title title-mid', tabindex: '-1' }, 'Check your hairline'),
        h('p', { class: 'lede' }, found
          ? 'Drag the red line to where your hair starts growing.'
          : 'We couldn’t see where your hair starts, so this is a guess. Drag the red line to the right place.')),
      stage,
      h('div', { class: 'hairline-panel' },
        who,
        reading,
        h('label', { class: 'switch' }, beard, h('span', { class: 'switch-box', 'aria-hidden': 'true' }), h('span', {}, 'My beard hides my jaw')),
        notes,
        h('div', { class: 'step-next' },
          button('Show my face shape', accept, { kind: 'lead' })))));
  return { el, title: 'Check your hairline', leave: () => watch.disconnect() };
}
