/* The website's data layer. It gives the planner the same small database it has as an artifact (claude.use('db')),
   but keeps everything on this device first and shares it between the family's phones through /api/family.

   - A family is one random 128-bit key. It lives in the family's link (after the #, which browsers never send to a server).
   - Everything is encrypted here with a key made from it. The server stores one scrambled block and an id it can't turn back into the key.
   - On the device there is the newest copy from the server (fd_<key>) and, next to it, every change the server doesn't have yet,
     each in its own slot (op_<key>_…). Tabs only ever add their own slots, so they can't overwrite each other.
   - The scrambled block also says which changes it already holds, so a save whose answer got lost is never played twice.
   - If two phones change things at once, the later one fetches the newer copy, puts its own changes on top and tries again. */
(() => {
  let warn = '', disk = true; const ram = new Map(); /* used when the browser won't save */
  const off = () => { if (disk) { disk = false; warn = 'This browser isn’t saving. Changes will be lost when you close the page.'; try { for (const k of Object.keys(localStorage)) if (!ram.has(k)) ram.set(k, localStorage.getItem(k)); } catch { } } };
  const store = {
    get: k => { if (disk) try { return localStorage.getItem(k); } catch { off(); } return ram.get(k) ?? null; },
    set: (k, v) => { if (disk) try { localStorage.setItem(k, v); return; } catch { off(); } ram.set(k, String(v)); },
    del: k => { if (disk) try { localStorage.removeItem(k); return; } catch { off(); } ram.delete(k); },
    keys: p => { if (disk) try { return Object.keys(localStorage).filter(k => k.startsWith(p)); } catch { off(); } return [...ram.keys()].filter(k => k.startsWith(p)); }
  };
  store.set('ok', '1');
  const json = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const KEY = /^[\w-]{22}$/, fams = () => json(store.get('fams'), []).filter(f => KEY.test(f?.key));
  const remember = (key, name) => { const l = fams(), f = l.find(f => f.key === key); f ? (name !== undefined && (f.name = name)) : l.push({ key, name: name || '' }); store.set('fams', JSON.stringify(l)); };
  const use = key => { if (store.get('fam') !== key) store.del('fp_me'); key ? store.set('fam', key) : store.del('fam'); };
  const reload = () => { history.replaceState(null, '', location.pathname); location.reload(); };

  /* opening a family's link, also when the site is already open in this tab */
  const LINK = /#join=([\w-]{22})(?![\w-])/, joined = LINK.exec(location.hash)?.[1], broken = location.hash.startsWith('#join') && !joined;
  if (joined) { try { delete sessionStorage.demo; } catch { } remember(joined); use(joined); }
  if (location.hash.startsWith('#join')) history.replaceState(null, '', location.pathname);
  addEventListener('hashchange', e => { if (location.hash.startsWith('#join')) { e.stopImmediatePropagation(); location.reload(); } });
  let demo = false; try { demo = sessionStorage.demo === '1'; } catch { }

  let key = demo || broken ? '' : store.get('fam'); if (!KEY.test(key || '')) key = '';
  const fresh = () => ({ v: null, docs: {}, seen: {} }), me = b64(crypto.getRandomValues(new Uint8Array(6)));
  let st = fresh(), ops = [], view = {}, have = false, count = 0, keys, timer, again = false, busy = false, bad = broken ? 'It looks incomplete. Ask your family to send it again.' : '', touched = Date.now();
  const isO = x => x && typeof x === 'object' && !Array.isArray(x);
  const merge = (a, b) => { const o = { ...a }; for (const k of Object.keys(b)) if (k !== '__proto__') o[k] = isO(b[k]) && isO(o[k]) ? merge(o[k], b[k]) : b[k]; return o; };
  const apply = (docs, ops) => { const d = { ...docs }; for (const { verb, p, v } of ops) { if (verb === 'set') d[p] = v; else if (verb === 'delete') delete d[p]; else if (verb === 'put') d[p] = p in d ? merge(d[p], v) : v; else if (verb === 'update' && p in d) d[p] = merge(d[p], v); } return d; };
  /* seen: {tab: last change the block holds}. Once a tab of this device has nothing waiting, its entry is dropped again. */
  const held = (o, seen) => o.n <= (seen[o.t] || 0);
  const load = () => {
    if (!key) return; const s = json(store.get('fd_' + key), null); if (s?.docs) { st = { ...fresh(), ...s }; have = true; }
    ops = []; for (const k of store.keys('op_' + key + '_')) { const o = json(store.get(k), null); if (!o) continue; if (held(o, st.seen)) store.del(k); else ops.push({ ...o, k }); }
    ops.sort((a, b) => a.at - b.at || (a.t < b.t ? -1 : a.t > b.t ? 1 : a.n - b.n)); view = apply(st.docs, ops);
  };
  const keep = () => store.set('fd_' + key, JSON.stringify(st));
  const queue = (verb, p, v) => { const n = ++count; if (n === 1) store.set('tab_' + me, '1'); store.set(`op_${key}_${me}_${n}`, JSON.stringify({ t: me, n, at: Math.max(Date.now(), (ops.at(-1)?.at || 0) + 1), verb, p, v })); };
  load();

  /* listeners */
  const subs = new Set();
  const snap = p => ({ id: p.split('/').pop(), exists: p in view, data: () => view[p], metadata: { fromCache: false } });
  const listOf = c => ({ docs: Object.keys(view).filter(p => p.startsWith(c + '/')).sort().map(snap), metadata: { fromCache: false } });
  const fire = () => { if (have) subs.forEach(s => s.next(listOf(s.c))); };
  const fail = m => { cloud.problem = m; subs.forEach(s => s.error?.({ code: 'unavailable' })); };
  const change = async (verb, p, v) => {
    if (!demo) load(); if (verb === 'update' && !(p in view)) throw { code: 'invalid_argument' }; const c = v === undefined ? null : JSON.parse(JSON.stringify(v));
    if (demo) view = apply(view, [{ verb, p, v: c }]); else { queue(verb, p, c); load(); if (p === 'settings/look' && verb !== 'delete') remember(key, view[p].name || ''); clearTimeout(timer); timer = setTimeout(sync, 700); }
    fire();
  };
  const db = {
    doc: p => ({ id: p.split('/').pop(), path: p, get: async () => snap(p), set: d => change('set', p, d), update: d => change('update', p, d), put: d => change('put', p, d), delete: () => change('delete', p) }),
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
  const call = async (method, q, body) => { const b = body && JSON.stringify(body); return fetch('/api/family' + (q ? '?v=' + q : ''), { method, cache: 'no-store', headers: { 'x-family': (await secrets()).id, ...(b ? { 'content-type': 'application/json' } : {}) }, body: b, keepalive: !!b && b.length < 60000, signal: AbortSignal.timeout(20000) }); };
  const member = () => fams().some(f => f.key === key), left = () => { key = ''; location.reload(); };
  /* when a deleted tracker was shared again from some phone's copy, add back what only this phone still has */
  const rescue = theirs => { const mine = st.docs, add = []; for (const p of Object.keys(mine)) { if (!(p in theirs)) add.push([p, mine[p]]); else if (isO(mine[p].done)) { const d = Object.fromEntries(Object.entries(mine[p].done).filter(([k, on]) => on && theirs[p].done?.[k] === undefined)); if (Object.keys(d).length) add.push([p, { done: d }]); } else if (mine[p].done === true && !theirs[p].done) add.push([p, { done: true }]); } return add; };
  const take = async r => {
    const { v, d } = await r.json(), b = await unlock(d); if (!member()) return left(); load(); const add = have && (st.v ?? st.after) != null && (b.era || '') !== (st.era || '') ? rescue(b.docs) : [];
    st = { v, docs: b.docs, seen: b.seen || {}, era: b.era }; keep(); load(); for (const [p, x] of add) { queue('put', p, x); load(); }
    have = true; remember(key, view['settings/look']?.name || ''); fire(); cloud.changed?.(); if (add.length) wait(500);
  };
  const lost = was => { if (have) { load(); if (st.v !== was) return; if (!st.gone) { st.gone = true; keep(); } cloud.changed?.(); return; } const l = fams().filter(f => f.key !== key); store.set('fams', JSON.stringify(l)); use(l[0]?.key || ''); key = ''; bad = 'It may have been deleted, or a letter is missing. Ask your family to send it again.'; cloud.changed?.(); };
  const wait = ms => { clearTimeout(timer); timer = setTimeout(sync, ms); };
  async function once() {
    load();
    if (st.gone || !ops.length) {
      const was = st.v, r = await call('GET', !st.gone && st.v); if (r.status === 200) return take(r); if (r.status === 404) return lost(was); if (r.status === 204) return;
      if (!have) fail(r.status === 501 ? 'Sharing isn’t available right now. Try your family’s link again later.' : 'Lots of people are here right now. We’ll keep trying.'); if (r.status !== 501) wait(30000); return;
    }
    for (let i = 0; i < 8; i++) {
      load(); if (!ops.length) return; const was = st.v, sent = ops, docs = view, era = st.era, after = st.after, seen = { ...st.seen }, drop = [];
      for (const t of Object.keys(seen)) if (t !== me && store.get('tab_' + t) && !sent.some(o => o.t === t)) { delete seen[t]; drop.push(t); } for (const o of sent) seen[o.t] = Math.max(o.n, seen[o.t] || 0);
      const r = await call('PUT', '', { base: was, ...(was === null && after ? { after } : {}), d: await lock({ docs, seen, era }) });
      if (r.status === 200) { const { v } = await r.json(); if (!member()) return left(); st = { v, docs, seen, era }; keep(); for (const o of sent) store.del(o.k); for (const t of drop) store.del('tab_' + t); load(); if (was === null && Object.keys(docs).some(p => p.startsWith('people/'))) { queue('noop'); load(); } cloud.changed?.(); }
      else if (r.status === 409) await take(r);
      else if (r.status === 404) return lost(was);
      else if (r.status === 501) return;
      else { if (r.status === 413) { warn = 'This tracker has grown too big to share. It’s still saved on this device.'; cloud.changed?.(); } return wait(r.status === 413 ? 3600000 : 60000); }
    }
    wait(5000);
  }
  /* one tab at a time; if another tab is stuck, go ahead anyway, because the version check keeps it safe */
  const alone = async f => { if (!navigator.locks) return f(); let got = false; try { return await navigator.locks.request('sync_' + key, { signal: AbortSignal.timeout(25000) }, () => { got = true; return f(); }); } catch (e) { if (got) throw e; return f(); } };
  async function sync() {
    if (!key || demo) return; if (busy) { again = true; return; } busy = true; clearTimeout(timer);
    try { await alone(once); } catch { if (!have) fail('We couldn’t reach your family’s tracker. Check your connection, then try again.'); wait(20000); }
    busy = false; if (again) { again = false; sync(); }
  }
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { const quiet = Date.now() - touched > 60000; touched = Date.now(); if (quiet) sync(); }, { passive: true });
  addEventListener('visibilitychange', () => { touched = Date.now(); sync(); }); addEventListener('online', sync); addEventListener('pageshow', e => { if (e.persisted) { load(); fire(); sync(); } });
  /* look for news every minute while someone is using it, and every ten minutes when the page is just open */
  let tick = 0; setInterval(() => { tick++; if (!document.hidden && (Date.now() - touched < 300000 || tick % 10 === 0)) sync(); }, 60000);
  addEventListener('storage', e => { if (key && e.key === 'fams' && !member()) return left(); if (key && (e.key === 'fd_' + key && e.newValue || e.key?.startsWith('op_' + key) && e.newValue)) { load(); fire(); cloud.changed?.(); } });

  /* the example: the same family, with its days moved so that it always looks current */
  const example = async () => {
    const pad = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), at = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
    const by = Math.round((at(iso(new Date())) - at('2026-12-31')) / 864e5), move = s => { const d = at(s); d.setDate(d.getDate() + by); return iso(d); }, now = new Date(), sun = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const shift = s => /^w\d{4}-/.test(s) ? 'w' + iso(sun) : /^\d{4}-\d\d-\d\d$/.test(s) ? move(s) : s;
    const docs = {}; for (const { path, data } of await (await fetch('example.json')).json()) { const o = { ...data }; if (o.done && isO(o.done)) o.done = Object.fromEntries(Object.entries(o.done).map(([d, v]) => [move(d), v])); if (o.key) o.key = shift(o.key); if (o.date) o.date = move(o.date); docs[o.key ? `aims/${o.who}_${o.key}` : path] = o; }
    docs['settings/look'] = { name: 'The Parker family' }; view = docs; have = true; fire();
  };

  const old = !('CompressionStream' in window) || !crypto.subtle; if (old) bad = 'Please update this device, or open your link in a newer browser.';
  const cloud = window.FAMILY = {
    demo, old, problem: '', changed: null,
    get on() { return !!key || demo; }, get key() { return key; }, get bad() { return bad; }, get synced() { return st.v !== null && !st.gone && !demo; }, get pending() { return ops.length > 0; }, get gone() { return !!st.gone; },
    get notice() { return demo ? 'This is an example. Nothing you change is saved.' : st.gone ? 'This tracker isn’t shared any more. Someone may have deleted it. This device still has a copy.' : warn; },
    list: fams, link: () => location.origin + '/#join=' + key, read: s => LINK.exec(s)?.[1] || /^\s*([\w-]{22})\s*$/.exec(s)?.[1],
    async create(name) { clearTimeout(timer); bad = ''; this.problem = ''; key = b64(crypto.getRandomValues(new Uint8Array(16))); keys = null; st = fresh(); ops = []; view = {}; have = true; remember(key, name); use(key); keep(); try { navigator.storage?.persist?.(); } catch { } fire(); },
    open(k) { remember(k); use(k); try { delete sessionStorage.demo; } catch { } reload(); }, sync,
    forget() { const l = fams().filter(f => f.key !== key); store.set('fams', JSON.stringify(l)); store.del('fd_' + key); for (const k of store.keys('op_' + key + '_')) store.del(k); use(l[0]?.key || ''); reload(); },
    async destroy() { try { if (this.synced) { const r = await call('DELETE'); if (!r.ok && r.status !== 404) return false; } this.forget(); return true; } catch { return false; } },
    async revive() { await alone(async () => { load(); if (!st.gone) return; const after = st.v; st = { ...st, v: null, after, era: b64(crypto.getRandomValues(new Uint8Array(6))) }; delete st.gone; keep(); queue('noop'); load(); }); this.changed?.(); return sync(); },
    startDemo() { try { sessionStorage.demo = '1'; } catch { } store.del('fp_me'); reload(); }, leaveDemo() { try { delete sessionStorage.demo; } catch { } store.del('fp_me'); reload(); }
  };
  window.claude = { use: async n => n === 'db' ? db : null };
  if (demo) example().catch(() => fail('The example couldn’t load. Check your connection.')); else if (key) sync();
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => { }));
})();
