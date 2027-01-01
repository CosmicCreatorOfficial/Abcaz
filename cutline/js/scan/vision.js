// Model loading and inference. Everything that touches MediaPipe lives here.
import { ScanError } from './errors.js';

const at = (path) => new URL(path, import.meta.url).href;
const ASSETS = {
  bundle: at('../../vendor/mediapipe/vision_bundle.js'),
  loader: at('../../vendor/mediapipe/wasm/vision_wasm_internal.js'),
  wasm: at('../../vendor/mediapipe/wasm/vision_wasm_internal.wasm'),
  face: at('../../models/face_landmarker.task'),
  hair: at('../../models/hair_segmenter.tflite'),
};
// Exact sizes of the vendored files: they weight the progress bar and catch a download that was cut short.
const BYTES = { loader: 345233, wasm: 13793926, face: 3758596, hair: 781618 };
const STALL_MS = 20000;
let failures = 0;

/** Without a real graphics chip, WebGL runs in software and is about half as fast as the plain CPU path. */
function softwareGraphics() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    return true;
  }
}

/** Fetches a whole file. Gives up when nothing arrives for a while, or when the file is not the size it should be. */
async function download(url, expected, onBytes, signal, cache) {
  const own = new AbortController();
  const stop = () => own.abort();
  signal.addEventListener('abort', stop);
  let timer;
  const alive = () => { clearTimeout(timer); timer = setTimeout(stop, STALL_MS); };
  try {
    alive();
    const res = await fetch(url, { signal: own.signal, ...(cache ? { cache } : {}) });
    if (!res.ok) throw new Error(`${res.status} for ${url}`);
    const reader = res.body?.getReader?.();
    const parts = [];
    let got = 0;
    if (!reader) {
      parts.push(new Uint8Array(await res.arrayBuffer()));
      got = parts[0].length;
    }
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      alive();
      parts.push(value);
      got += value.length;
      onBytes(Math.min(got, expected));
    }
    if (got !== expected) throw new Error(`${got} of ${expected} bytes of ${url}`);
    const out = new Uint8Array(got);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    onBytes(expected);
    return out;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}

const within = (promise, ms, what) => {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(`${what} took too long`)), ms); }),
  ]).finally(() => clearTimeout(timer));
};

export async function loadVision({ onProgress = () => {} } = {}) {
  const seen = { loader: 0, wasm: 0, face: 0, hair: 0 };
  const total = Object.values(BYTES).reduce((a, b) => a + b, 0);
  // After a failure, skip the browser's memory of it: a broken file may be cached, a failed import always is.
  const again = failures;
  const all = new AbortController();
  const get = (key) => download(ASSETS[key], BYTES[key], (n) => {
    seen[key] = n;
    onProgress(0.9 * Object.values(seen).reduce((a, b) => a + b, 0) / total, 'Loading the scanner');
  }, all.signal, again ? 'reload' : undefined);
  let lib, buffers;
  try {
    const [mod, , wasm, face, hair] = await Promise.all([
      within(import(`${ASSETS.bundle}${again ? `?retry=${again}` : ''}`), 2 * STALL_MS, 'The vision library'),
      get('loader'), // fetched here only so that it is checked and cached before the library asks for it
      get('wasm'), get('face'), get('hair'),
    ]);
    lib = mod;
    buffers = { wasm, face, hair };
  } catch (err) {
    all.abort();
    failures++;
    throw new ScanError('model-load', String(err));
  }
  onProgress(0.92, 'Getting ready');
  const blobUrl = URL.createObjectURL(new Blob([buffers.wasm], { type: 'application/wasm' }));
  // The downloaded bytes are reused through a blob URL; if a page policy forbids that, use the file itself.
  const filesets = [
    { wasmLoaderPath: ASSETS.loader, wasmBinaryPath: blobUrl },
    { wasmLoaderPath: ASSETS.loader, wasmBinaryPath: ASSETS.wasm },
  ];

  const faceOptions = (delegate, runningMode) => ({
    baseOptions: { modelAssetBuffer: buffers.face.slice(), delegate },
    runningMode,
    numFaces: 2,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  });

  // Every model draws on a canvas of ours, so we hear about it when the browser takes the graphics chip away.
  const canvases = [];
  let lost = false;
  let closed = false;
  let onLost = () => {};
  const surface = () => {
    const c = document.createElement('canvas');
    c.addEventListener('webglcontextlost', () => {
      if (closed || lost || c.retired) return;
      lost = true;
      onLost();
    });
    canvases.push(c);
    return c;
  };
  const retire = (c) => { c.retired = true; };

  const blank = document.createElement('canvas');
  blank.width = blank.height = 64;
  blank.getContext('2d').fillRect(0, 0, 64, 64);

  const delegates = softwareGraphics() ? ['CPU', 'GPU'] : ['GPU', 'CPU'];
  let chosen = null;
  async function makeFace(runningMode) {
    const attempts = chosen ? [chosen] : filesets.flatMap((fileset) => (
      delegates.map((delegate) => ({ fileset, delegate }))
    ));
    let last;
    for (const a of attempts) {
      let task;
      const canvas = surface();
      try {
        task = await lib.FaceLandmarker.createFromOptions(a.fileset, { ...faceOptions(a.delegate, runningMode), canvas });
        // Some drivers only fail on the first inference, so run one here while we can still fall back.
        if (runningMode === 'VIDEO') task.detectForVideo(blank, 1);
        else task.detect(blank);
        chosen = a;
        return task;
      } catch (err) {
        last = err;
        retire(canvas);
        lost = false;
        try { task?.close(); } catch { /* already broken */ }
      }
    }
    throw new ScanError('model-load', String(last));
  }

  let video;
  try {
    video = await makeFace('VIDEO');
  } catch (err) {
    URL.revokeObjectURL(blobUrl);
    throw err;
  }
  let image = null;
  let hair = null;
  let lastTime = 1;

  async function makeHair() {
    // Only a handful of frames are segmented, so the CPU is fast enough and gives the same mask on every device.
    return lib.ImageSegmenter.createFromOptions(chosen.fileset, {
      baseOptions: { modelAssetBuffer: buffers.hair.slice(), delegate: 'CPU' },
      runningMode: 'IMAGE',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
      canvas: surface(),
    });
  }
  // Without it the hairline is only estimated, so every new scan tries again.
  async function ensureHair() {
    if (hair || closed) return;
    try { hair = await makeHair(); } catch (err) { console.warn('[scan] hair model did not start', err); }
  }
  await ensureHair();
  onProgress(1, 'Ready');

  return {
    delegate: chosen.delegate,
    hasHair: () => !!hair,
    ensureHair,
    isLost: () => lost,
    onLost(fn) { onLost = fn; },
    detectVideo(source, timeMs) {
      const t = Math.max(lastTime + 1, Math.round(timeMs));
      lastTime = t;
      return video.detectForVideo(source, t);
    },
    async detectImage(source) {
      image = image || await makeFace('IMAGE');
      return image.detect(source);
    },
    /** Hair probability (0..1) for a square canvas. Null when the segmenter is unavailable. */
    segmentHair(canvas) {
      if (!hair || closed) return null;
      let out = null;
      hair.segment(canvas, (result) => {
        const masks = result.confidenceMasks;
        const m = masks && masks[masks.length - 1];
        if (m) out = { data: new Float32Array(m.getAsFloat32Array()), width: m.width, height: m.height };
      });
      return out;
    },
    close() {
      if (closed) return;
      closed = true;
      for (const task of [video, image, hair]) { try { task?.close(); } catch { /* ignore */ } }
      video = image = hair = null;
      URL.revokeObjectURL(blobUrl);
    },
  };
}
