// One error type for the whole scanner, so the interface can branch on `code` and show `message` as is.
export const MESSAGES = {
  'no-face': 'We could not find a face in that picture. Try one taken straight on, with your whole face showing.',
  'multiple-faces': 'There is more than one face in the picture. Use one with only you in it.',
  'too-small': 'Your face is too small in that picture to measure. Use one taken closer.',
  turned: 'Your head is turned or tilted in that picture. Use one where you look straight at the camera.',
  'too-dark': 'That picture is too dark to measure. Try one taken facing a window.',
  decode: 'That file could not be opened as a picture. Try a JPEG, PNG or WebP.',
  'model-load': 'The scanner could not start. Check your connection and reload the page.',
  'engine-lost': 'Your device stopped the scanner, usually because it ran low on memory. Start the scan again.',
  'too-many': 'Ten photos are enough for one scan, so we left this one out.',
  'camera-denied': 'The camera is blocked. Allow it in your browser settings, or use a photo instead.',
  'camera-missing': 'No camera was found. You can use a photo instead.',
  'camera-busy': 'Another app is using the camera. Close it and try again, or use a photo instead.',
  insecure: 'The camera only works on a secure (https) page. You can use a photo instead.',
};

export class ScanError extends Error {
  constructor(code, detail) {
    super(MESSAGES[code] || 'The scan did not work. Please try again.');
    this.name = 'ScanError';
    this.code = code;
    if (detail) this.detail = detail;
  }
}
