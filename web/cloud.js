/* The website's data layer. It gives the planner the same small database it has as an artifact (claude.use('db')),
   but keeps everything on this device first and shares it between the family's phones through /api/family.

   - A family is one random 128-bit key. It lives in the family's link (after the #, which browsers never send to a server).
   - Everything is encrypted here with a key made from it. The server stores one scrambled block and an id it can't turn back into the key.
   - Every change is kept as a small operation until the server has it. If two phones change things at once, the later one
     fetches the newer copy, applies its own operations on top and tries again, so neither loses anything. */
(() => {
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } }, del: k => { try { localStorage.removeItem(k); } catch { } } };
  const json = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const KEY = /^[\w-]{22}$/, fams = () => json(store.get('fams'), []).filter(f => KEY.test(f?.key));
  const remember = (key, name) => { const l = fams(), f = l.find(f => f.key === key); f ? (name !== undefined && (f.name = name)) : l.push({ key, name: name || '' }); store.set('fams', JSON.stringify(l)); };
  const use = key => { if (store.get('fam') !== key) store.del('fp_me'); key ? store.set('fam', key) : store.del('fam'); };
  const reload = () => { history.replaceState(null, '', location.pathname); location.reload(); };

  /* opening a family's link */
  const joined = /^#join=([\w-]{22})$/.exec(location.hash)?.[1];
  if (joined) { let d; try { d = sessionStorage.demo; delete sessionStorage.demo; } catch { } remember(joined); use(joined); }
  if (location.hash.startsWith('#join')) history.replaceState(null, '', location.pathname);
  let demo = false; try { demo = sessionStorage.demo === '1'; } catch { }

  let key = demo ? '' : store.get('fam'); if (!KEY.test(key || '')) key = '';
  let st = { v: null, docs: {}, ops: [] }, have = false, keys, timer, busy = false, again = false, shared = true;
  const load = () => { const s = json(store.get('fd_' + key), null); if (s?.docs) { st = { v: s.v ?? null, docs: s.docs, ops: s.ops || [], gone: s.gone }; have = true; } };
  const keep = () => { if (key) store.set('fd_' + key, JSON.stringify(st)); };
  if (key) load();

  const isO = x => x && typeof x === 'object' && !Array.isArray(x);
  const merge = (a, b) => { const o = { ...a }; for (const k of Object.keys(b)) if (k !== '__proto__') o[k] = isO(b[k]) && isO(o[k]) ? merge(o[k], b[k]) : b[k]; return o; };
  const apply = (docs, ops) => { const d = { ...docs }; for (const [verb, p, v] of ops) { if (verb === 'set') d[p] = v; else if (verb === 'delete') delete d[p]; else if (p in d) d[p] = merge(d[p], v); } return d; };

  /* listeners */
  const subs = new Set();
  const snap = p => ({ id: p.split('/').pop(), exists: p in st.docs, data: () => st.docs[p], metadata: { fromCache: false } });
  const listOf = c => ({ docs: Object.keys(st.docs).filter(p => p.startsWith(c + '/')).sort().map(snap), metadata: { fromCache: false } });
  const fire = () => { if (have) subs.forEach(s => s.next(listOf(s.c))); };
  const fail = m => { cloud.problem = m; subs.forEach(s => s.error?.({ code: 'unavailable' })); };
  const change = async (verb, p, v) => {
    if (verb === 'update' && !(p in st.docs)) throw { code: 'invalid_argument' };
    const op = [verb, p, v === undefined ? null : JSON.parse(JSON.stringify(v))]; st.docs = apply(st.docs, [op]);
    if (!demo) { st.ops.push(op); if (p === 'settings/look' && verb !== 'delete') remember(key, st.docs[p].name || ''); keep(); clearTimeout(timer); timer = setTimeout(sync, 700); }
    fire();
  };
  const db = {
    doc: p => ({ id: p.split('/').pop(), path: p, get: async () => snap(p), set: d => change('set', p, d), update: d => change('update', p, d), delete: () => change('delete', p) }),
    collection: c => ({ get: async () => listOf(c), onSnapshot(next, error) { const s = { c, next, error }; subs.add(s); if (have) setTimeout(() => next(listOf(c)), 0); else if (cloud.problem) setTimeout(() => error?.({ code: 'unavailable' }), 0); return () => subs.delete(s); } })
  };

  /* locking and unlocking */
  const secrets = () => keys ??= (async () => {
    const k = await crypto.subtle.importKey('raw', raw(key), 'HKDF', false, ['deriveKey', 'deriveBits']), how = info => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: new TextEncoder().encode('family ' + info) });
    return { aes: await crypto.subtle.deriveKey(how('data'), k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']), id: b64(new Uint8Array(await crypto.subtle.deriveBits(how('id'), k, 256))) };
  })();
  const pipe = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
  const lock = async o => { const iv = crypto.getRandomValues(new Uint8Array(12)), z = await pipe(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('gzip')), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, (await secrets()).aes, z)), u = new Uint8Array(12 + c.length); u.set(iv); u.set(c, 12); return b64(u); };
  const unlock = async s => { const u = raw(s); return JSON.parse(new TextDecoder().decode(await pipe(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, (await secrets()).aes, u.subarray(12)), new DecompressionStream('gzip')))); };

  /* sharing with the family's other phones */
  const call = async (method, q, body) => { const b = body && JSON.stringify(body); return fetch('/api/family?' + new URLSearchParams({ id: (await secrets()).id, ...q }), { method, cache: 'no-store', headers: b ? { 'content-type': 'application/json' } : {}, body: b, keepalive: !!b && b.length < 60000 }); };
  const take = async r => { const { v, d } = await r.json(); st.docs = apply(await unlock(d), st.ops); st.v = v; const first = !have; have = true; keep(); remember(key, st.docs['settings/look']?.name || ''); fire(); return first; };
  const lost = () => { if (st.v === null) { const l = fams().filter(f => f.key !== key); store.set('fams', JSON.stringify(l)); use(''); fail('This link doesn’t open a tracker. It may have been deleted, so ask your family for a new one.'); return; } st.gone = true; keep(); cloud.onnote?.(cloud.gone); };
  async function sync() {
    if (!key || demo || st.gone) return; if (busy) { again = true; return; } busy = true; clearTimeout(timer); let retry = 0;
    try {
      if (!st.ops.length) { const r = await call('GET', st.v === null ? {} : { v: st.v }); if (r.status === 200) await take(r); else if (r.status === 404) lost(); else if (r.status === 501) shared = false; else if (r.status === 429) retry = 30000; else if (r.status !== 204) throw 0; }
      else for (let i = 0; i < 6 && st.ops.length; i++) {
        const n = st.ops.length, r = await call('PUT', {}, { base: st.v, d: await lock(st.docs) });
        if (r.status === 200) { st.v = (await r.json()).v; st.ops = st.ops.slice(n); shared = true; keep(); }
        else if (r.status === 409) await take(r);
        else if (r.status === 404) { lost(); break; }
        else if (r.status === 501) { shared = false; break; }
        else { retry = 30000; break; }
      }
    } catch { if (!have) fail('We couldn’t reach your family’s tracker. Check your connection, then open the link again.'); else retry = 20000; }
    busy = false; if (again) { again = false; return sync(); } if (retry && st.ops.length) timer = setTimeout(sync, retry);
  }
  addEventListener('visibilitychange', () => { if (key) sync(); }); addEventListener('online', sync);
  setInterval(() => { if (!document.hidden && shared) sync(); }, 60000);
  addEventListener('storage', e => { if (key && e.key === 'fd_' + key && e.newValue) { load(); fire(); } });

  /* the example: the same family, with its days moved so that it always looks current */
  const example = async () => {
    const pad = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), at = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
    const by = Math.round((at(iso(new Date())) - at('2026-12-31')) / 864e5), move = s => { const d = at(s); d.setDate(d.getDate() + by); return iso(d); }, now = new Date(), sun = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const shift = s => /^w\d{4}-/.test(s) ? 'w' + iso(sun) : /^\d{4}-\d\d-\d\d$/.test(s) ? move(s) : s;
    const docs = {}; for (const { path, data } of await (await fetch('example.json')).json()) { const o = { ...data }; if (o.done && isO(o.done)) o.done = Object.fromEntries(Object.entries(o.done).map(([d, v]) => [move(d), v])); if (o.key) o.key = shift(o.key); if (o.date) o.date = move(o.date); docs[o.key ? `aims/${o.who}_${o.key}` : path] = o; }
    docs['settings/look'] = { name: 'The Parker family' }; st = { v: null, docs, ops: [] }; have = true; fire();
  };

  const cloud = window.FAMILY = {
    demo, problem: '', onnote: null,
    get on() { return !!key || demo; }, get key() { return key; }, get synced() { return st.v !== null && !st.gone && !demo; }, get pending() { return st.ops.length > 0; },
    get gone() { return st.gone ? 'Someone in the family deleted this tracker. This device still has a copy.' : ''; },
    list: fams, link: () => location.origin + '/#join=' + key,
    async create(name) { key = b64(crypto.getRandomValues(new Uint8Array(16))); keys = null; st = { v: null, docs: {}, ops: [] }; have = true; remember(key, name); use(key); fire(); },
    open(k) { use(k); reload(); },
    forget() { const l = fams().filter(f => f.key !== key); store.set('fams', JSON.stringify(l)); store.del('fd_' + key); use(l[0]?.key || ''); reload(); },
    async destroy() { try { if (st.v !== null && !st.gone) { const r = await call('DELETE', {}); if (!r.ok && r.status !== 404) return false; } this.forget(); return true; } catch { return false; } },
    startDemo() { try { sessionStorage.demo = '1'; } catch { } store.del('fp_me'); reload(); }, leaveDemo() { try { delete sessionStorage.demo; } catch { } store.del('fp_me'); reload(); }
  };
  window.claude = { use: async n => n === 'db' ? db : null };
  if (demo) example().catch(() => fail('The example couldn’t load. Check your connection.')); else if (key) sync();
})();
