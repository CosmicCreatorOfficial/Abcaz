// The vendored vision library reports usage to its maker's server. Nothing leaves the device here:
// the page's security policy blocks it, and this answers such calls locally so they are never attempted.
const real = globalThis.fetch.bind(globalThis);

globalThis.fetch = (input, init) => {
  let url;
  try { url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, document.baseURI); } catch { return real(input, init); }
  const local = url.origin === location.origin || url.protocol === 'blob:' || url.protocol === 'data:';
  return local ? real(input, init) : Promise.resolve(new Response(null, { status: 204 }));
};
