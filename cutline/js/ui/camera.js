// Works out, before asking for it, whether a camera can be used here.
// One published copy runs inside a frame that refuses cameras, so the photo route has to lead there.

export const CAMERA_TEXT = {
  blocked: {
    title: 'The camera is switched off here',
    body: 'This page is running inside another page that doesn’t let it use a camera. A straight-on photo works instead.',
  },
  insecure: {
    title: 'The camera needs a secure address',
    body: 'Browsers only allow camera access on pages that start with https. A straight-on photo works instead.',
  },
  missing: {
    title: 'No camera found',
    body: 'This device doesn’t seem to have a camera Cutline can use. A straight-on photo works instead.',
  },
  denied: {
    title: 'The camera is blocked for this page',
    body: 'To use it, allow the camera in your browser’s settings for this page, then try again. Or use a straight-on photo.',
  },
  busy: {
    title: 'Another app is using the camera',
    body: 'Close video calls and other camera apps, then try again. Or use a straight-on photo.',
  },
  stopped: {
    title: 'The camera stopped',
    body: 'It may have been switched off or taken over by another app. Try again, or use a straight-on photo.',
  },
};

export const framed = () => {
  try { return window.self !== window.top; } catch { return true; }
};

/** 'ok' | 'ask' (framed, can't tell) | 'blocked' | 'insecure' | 'missing' | 'denied' */
export async function cameraStatus() {
  const policy = document.permissionsPolicy ?? document.featurePolicy;
  try {
    if (policy?.allowsFeature && !policy.allowsFeature('camera')) return 'blocked';
  } catch { /* unsupported name: carry on */ }
  if (!window.isSecureContext) return 'insecure';
  if (!navigator.mediaDevices?.getUserMedia) return framed() ? 'blocked' : 'missing';
  try {
    const { state } = await navigator.permissions.query({ name: 'camera' });
    if (state === 'denied') return framed() ? 'blocked' : 'denied';
    if (state === 'granted') return 'ok';
  } catch { /* Firefox and older Safari don't know the name */ }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    if (devices.length && !devices.some((d) => d.kind === 'videoinput')) return 'missing';
  } catch { /* carry on and let the request decide */ }
  return framed() && !policy?.allowsFeature ? 'ask' : 'ok';
}

/** Maps what the scanner or browser threw to one of the explanations above. */
export function cameraProblem(error) {
  const code = typeof error?.code === 'string' ? error.code : error?.name;   // DOMException.code is a number
  if (code === 'insecure') return 'insecure';
  if (code === 'camera-missing' || code === 'NotFoundError' || code === 'OverconstrainedError') return 'missing';
  if (code === 'camera-busy' || code === 'NotReadableError' || code === 'AbortError') return 'busy';
  if (code === 'camera-denied' || code === 'NotAllowedError' || code === 'SecurityError') return framed() ? 'blocked' : 'denied';
  return null;
}
