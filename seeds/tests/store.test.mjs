import test, { beforeEach } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const eq = assert.deepEqual;
/* a browser's storage, shared by all "tabs" (each tab is its own copy of the module) */
let data, room, blocked, listeners = [];
Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { if (blocked) throw new DOMException('no', 'SecurityError'); return disk; } });
const disk = new Proxy({ getItem: k => data.has(k) ? data.get(k) : null, removeItem: k => void data.delete(k), setItem(k, v) { let n = v.length; for (const [a, b] of data) if (a !== k) n += b.length; if (n > room) throw new DOMException('full', 'QuotaExceededError'); data.set(k, String(v)); } }, { ownKeys: () => [...data.keys()], getOwnPropertyDescriptor: (_, k) => data.has(k) ? { enumerable: true, configurable: true, value: data.get(k) } : undefined, get: (t, k) => t[k] });
globalThis.location = { origin: 'https://seeds.test', pathname: '/', protocol: 'https:' }; globalThis.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
globalThis.addEventListener = (k, f) => listeners.push([k, f]); globalThis.removeEventListener = (k, f) => { listeners = listeners.filter(l => l[1] !== f); };
const tell = () => { for (const [k, f] of [...listeners]) if (k === 'storage') f({ key: 'seeds' }); };
let n = 0; const tab = () => import('../src/store.js?tab=' + n++);
beforeEach(() => { data = new Map(); room = 5e6; blocked = false; listeners = []; });
const D = '2027-01-02', seed = (id, more) => ({ id, text: 'Goal ' + id, plant: 'oak', why: '', start: D, ended: null, ...more });
const fresh = more => ({ v: 1, start: D, minutes: 10, remind: null, seeds: [seed('a'), seed('b'), seed('c')], days: {}, seen: { welcome: true }, ...more });
const idea = (t = 'Walk', more) => ({ t, w: 'Small steps count.', m: 10, by: 'idea', s: 0, done: false, ...more });
const core = s => { const { plan, since, at, ...r } = s; return r; };
const clock = async (t, fn) => { const real = Date.now; Date.now = () => t; try { return await fn(); } finally { Date.now = real; } };

test('days: leap years, year ends, daylight saving', async () => {
  const s = await tab();
  eq(s.addDays('2027-12-31', 1), '2028-01-01'); eq(s.addDays('2028-02-28', 1), '2028-02-29'); eq(s.addDays('2027-02-28', 1), '2027-03-01'); eq(s.addDays('2027-01-01', -1), '2026-12-31'); eq(s.daysBetween('2028-01-01', '2029-01-01'), 366); eq(s.daysBetween('2027-03-02', '2027-03-01'), -1);
  let d = '2027-01-01'; for (let i = 0; i < 1500; i++) { const e = s.addDays(d, 1); eq(s.daysBetween(d, e), 1); d = e; } eq(d, '2031-02-09'); assert.throws(() => s.addDays('2027-02-30', 1)); assert.throws(() => s.addDays('', 1));
  const run = (tz, code) => execFileSync(process.execPath, ['--input-type=module', '-e', `import * as s from ${JSON.stringify(new URL('../src/store.js', import.meta.url).href)};${code}`], { env: { ...process.env, TZ: tz } }).toString().trim();
  const code = "console.log(s.today(new Date('2027-03-14T11:30:00Z')), s.today(new Date('2027-01-01T01:00:00Z')), s.addDays('2027-03-13',1), s.addDays('2027-03-14',1), s.daysBetween('2027-03-01','2027-11-30'))";
  eq(run('America/Los_Angeles', code), '2027-03-14 2026-12-31 2027-03-14 2027-03-15 274'); eq(run('Pacific/Kiritimati', code), '2027-03-15 2027-01-01 2027-03-14 2027-03-15 274');
  eq(run('America/Santiago', "let d='2027-01-01';for(let i=0;i<365;i++)d=s.addDays(d,1);console.log(d)"), '2028-01-01'); // midnight is skipped there once a year
});
test('a garden is saved, changed and read again', async () => {
  const s = await tab(); eq(s.load(), null); eq(s.problem(), null); eq(s.replace(fresh()).ok, true);
  const r = s.update(st => { st.days[D] = { a: idea(), b: idea('Read', { s: 2 }) }; st.days[D].a.done = true; st.remind = '07:30'; st.seen.backup = true; }); eq(r.ok, true); eq(r.why, null);
  const t = (await tab()).load(); eq(t, r.state); eq(t.days[D].a, { t: 'Walk', w: 'Small steps count.', m: 10, by: 'idea', done: true }); eq(t.days[D].b.s, 2); eq(t.remind, '07:30'); eq(t.seen, { welcome: true, backup: true }); eq(s.count(t, 'a'), 1); eq(s.count(t, 'b'), 0); eq(s.count(null, 'a'), 0);
  s.update(st => { delete st.days[D].b; st.seeds[1].ended = D; st.seeds.splice(2, 0, seed('d')); }); const u = (await tab()).load(); eq(Object.keys(u.days[D]), ['a']); eq(u.seeds.map(x => x.id + (x.ended || '')), ['a', 'b' + D, 'd', 'c']);
});
test('a mistake in the page is an error, never a deletion', async () => {
  const s = await tab(); s.replace(fresh({ days: { [D]: { a: idea() } } })); const raw = data.get('seeds');
  for (const bad of [st => { st.days[D].a = 'x'; }, st => { st.days[D].a.t = undefined; }, st => { st.days['2027-1-2'] = {}; }, st => { st.seeds.push(seed('a')); }, st => { st.seeds[0].text = ' '; }, st => { delete st.seeds; }, st => { st.seeds[0].plant = 'weed'; }, async () => {}]) { assert.throws(() => s.update(bad), TypeError); eq(data.get('seeds'), raw); }
});
test('two tabs: changes of both survive, and so do un-ticking and deleting', async () => {
  const a = await tab(), b = await tab(); a.replace(fresh({ days: { [D]: { a: idea(), b: idea(), c: idea('x', { done: true }) } } })); a.load(); b.load();
  a.update(st => { st.days[D].a.done = true; }); b.update(st => { st.days[D].b.done = true; st.seeds[0].text = 'New words'; }); a.update(st => { st.days[D].c.done = false; delete st.days[D].b; st.minutes = 20; });
  for (const t of [a, b, await tab()]) { const s = t.load(); eq(s.days[D].a.done, true); eq(s.days[D].b, undefined); eq(s.days[D].c.done, false); eq(s.seeds[0].text, 'New words'); eq(s.minutes, 20); }
});
test('two tabs that write in the same instant find each other again', async () => {
  const a = await tab(), b = await tab(); a.replace(fresh({ days: { [D]: { a: idea(), b: idea(), c: idea('x', { done: true }) } } })); a.load(); b.load(); let seen = 0; a.onChange(() => seen++); b.onChange(() => seen++);
  const old = data.get('seeds'); a.update(st => { st.days[D].a.done = true; st.days[D].a.t = 'Run'; delete st.days[D].c; }); data.set('seeds', old); b.update(st => { st.days[D].a.t = 'Swim'; st.days[D].b.done = true; }); tell(); tell();
  eq(a.load(), b.load()); const s = (await tab()).load(); eq(s, a.load()); eq(s.days[D].a.done, true); eq(s.days[D].b.done, true); eq(s.days[D].c, undefined); assert.ok(seen);
});
test('erasing and replacing win over an old tab', async () => {
  const a = await tab(), b = await tab(); a.replace(fresh({ days: { [D]: { a: idea('x', { done: true }) } } })); b.load(); const first = a.load();
  eq(a.clear(), true); eq(a.load(), null); assert.ok(![...data.values()].join().includes('Goal')); const r = b.update(st => { st.days[D].b = idea(); }); eq([r.ok, r.why, r.state], [false, 'gone', null]); eq(b.load(), null); eq((await tab()).load(), null);
  eq(a.replace(a.restore(a.backup(first))).ok, true); eq(core(a.load()), core(first)); eq(core(b.load()), core(first)); // undo
  a.replace(fresh({ seeds: [seed('z')] })); const q = b.update(() => assert.fail('the garden is another one')); eq(q.why, 'replaced'); eq(q.state.seeds.map(x => x.id), ['z']); eq(b.update(st => { st.minutes = 5; }).ok, true); eq(a.load().minutes, 5);
  eq(core(a.previous()), core(first)); a.replace(a.previous()); eq(core(b.load()), core(first));
  a.replace({ ...first, days: {} }); tell(); eq(b.load().days, {}); eq((await tab()).load().days, {}); // an older backup of the same garden
  data.clear(); eq(b.load(), null); eq(a.load(), null); // cleared in the browser's settings
});
test('damaged gardens are repaired and the original is kept', async () => {
  const kept = () => [...data].filter(([k]) => k.startsWith('seeds-kept-')).map(([, v]) => v);
  for (const raw of ['{"v":1,"seeds":[{"id":"a"', 'null', '[]', '{}', '"x"', '7', '{"v":1,"seeds":null}']) { data.clear(); data.set('seeds', raw); const s = await tab(); eq(s.load(), null, raw); eq(s.problem(), 'unreadable'); eq(kept(), [raw]); eq(data.get('seeds'), raw); s.load(); eq(kept().length, 1); eq(s.replace(fresh()).ok, true); eq(kept(), [raw]); eq(s.load().seeds.length, 3); }
  data.clear(); const raw = JSON.stringify(fresh({ minutes: '9', days: { [D]: { a: idea('Good', { done: true }), b: 5 }, 'tomorrow': {}, '2027-02-30': { a: idea() } }, seeds: [seed('a'), null, seed('a'), seed('b', { plant: 'weed', ended: 'x' }), { id: 'constructor', text: 'x' }] })); data.set('seeds', raw);
  const s = await tab(), t = s.load(); eq(s.problem(), 'repaired'); eq(kept(), [raw]); eq(t.minutes, 10); eq(Object.keys(t.days), [D]); eq(t.days[D].a.t, 'Good'); eq(t.seeds.map(x => x.id), ['a', 'b']); eq(t.seeds[1].ended, null); s.update(st => { st.minutes = 5; }); eq(kept(), [raw]); const again = await tab(); eq(again.load().minutes, 5); eq(again.problem(), null);
  data.clear(); data.set('seeds', JSON.stringify({ v: 1, days: { [D]: { a: idea('x', { done: true }) } } })); const u = (await tab()).load(); eq(u.seeds.length, 1); eq(u.days[D].a.done, true); // the goals are lost, the year isn't
  data.clear(); data.set('seeds', raw); room = raw.length + 10; const w = await tab(); assert.ok(w.load()); eq(w.problem(), 'full'); eq(w.update(st => { st.minutes = 20; }).ok, false); eq(data.get('seeds'), raw); // no room for the copy: the original stays
});
test('a garden from a newer version is left alone', async () => {
  const raw = '{"v":2,"garden":1}'; data.set('seeds', raw); const s = await tab(); eq(s.load(), null); eq(s.problem(), 'newer'); const r = s.replace(fresh()); eq([r.ok, r.why], [false, 'newer']); eq(s.update(st => { st.minutes = 5; }).state.minutes, 5); eq(data.get('seeds'), raw);
});
test('blocked and full storage: works in memory, and saves later', async () => {
  blocked = true; const s = await tab(); eq(s.load(), null); eq(s.problem(), 'blocked'); let r = s.replace(fresh()); eq([r.ok, r.why, r.state.seeds.length], [false, 'blocked', 3]); r = s.update(st => { st.days[D] = { a: idea() }; }); r = s.update(st => { st.days[D].a.done = true; }); eq(r.ok, false); eq(r.state.days[D].a.done, true); eq(s.load(), r.state);
  blocked = false; room = 50; eq(s.update(st => { st.minutes = 5; }).why, 'full'); room = 5e6; eq(s.update(() => {}).ok, true); eq((await tab()).load().days[D].a.done, true);
  const b = await tab(); b.load(); room = 1; s.update(st => { st.days[D].b = idea('kept'); }); room = 5e6; b.update(st => { st.minutes = 20; }); const t = s.load(); eq([t.minutes, t.days[D].b.t], [20, 'kept']); eq(s.problem(), null); eq((await tab()).load(), t);
});
test('a clock that was set back cannot undo a later change', async () => {
  const s = await tab(), t = Date.now(); await clock(t, () => s.replace(fresh({ days: { [D]: { a: idea() } } }))); await clock(t + 4e10, () => s.update(st => { st.days[D].a.done = true; })); const other = JSON.stringify(s.load());
  await clock(t, () => s.update(st => { st.days[D].a.done = false; })); s.bring(JSON.parse(other)); eq(s.load().days[D].a.done, false);
});
test('a second device: the same garden is combined, another one replaces', async () => {
  const phone = await tab(), t = Date.now(); phone.replace(fresh()); const copy = phone.backup(phone.load()); await clock(t + 5e3, () => phone.update(st => { st.days[D] = { a: idea('Walk', { done: true }) }; })); const link = await phone.moveLink(phone.load());
  data = new Map(); const laptop = await tab(); eq(laptop.bring(laptop.restore(copy)).how, 'new'); await clock(t + 9e3, () => laptop.update(st => { st.days[D] = { a: idea('Other'), b: idea('Read', { done: true }) }; }));
  const r = laptop.bring(await laptop.readLink(link)); eq([r.ok, r.how], [true, 'combined']); eq(r.state.days[D].a, { t: 'Walk', w: 'Small steps count.', m: 10, by: 'idea', done: true }); eq(r.state.days[D].b.done, true); // only showing an idea later doesn't undo the tick
  eq(laptop.bring({ ...fresh(), seeds: [seed('q')] }).how, 'replaced'); eq(laptop.previous().days[D].b.done, true);
  const m = await tab(); m.load(); m.update(st => { st.seeds.push(seed('x'), seed('y'), seed('z')); }); eq(m.load().seeds.filter(s => !s.ended).length, 3); eq(m.load().seeds.length, 4);
});
test('count and streak', async () => {
  const s = await tab(), t = s.today(), st = fresh(); for (const k of [0, 1, 2, 4, 5]) st.days[s.addDays(t, -k)] = { a: idea('x', { done: true }) }; eq(s.count(st, 'a'), 5); eq(s.streak(st), 3); delete st.days[t]; eq(s.streak(st), 2); delete st.days[s.addDays(t, -1)]; eq(s.streak(st), 0); eq(s.streak(null), 0); st.days[t] = { a: idea(), b: idea('x', { done: true }) }; eq(s.streak(st), 1); st.days[s.addDays(t, 1)] = st.days[t]; eq(s.streak(st), 2); eq(s.count(st, 'toString'), 0);
});
test('backups: everything comes back; readable errors', async () => {
  const s = await tab(); s.replace(fresh({ days: { [D]: { a: idea('Émile 🌱 <b>"x"</b>', { done: true, by: 'you' }) } } })); const t = s.load(); eq(core(s.restore('\ufeff' + s.backup(t))), core(t));
  for (const [text, want] of [['', /empty/], ['hello', /isn't a Three Seeds/], ['{"a":1}', /isn't a Three Seeds/], ['[]', /isn't/], ['null', /isn't/], [s.backup(t).slice(0, -30), /damaged/], [s.backup({ ...t, v: 2 }), /newer version/], [s.backup({ ...t, seeds: [] }), /no goals/], [s.backup(null), /isn't/], [undefined, /empty/]]) assert.throws(() => s.restore(text), want, text);
});
test('whatever a file or link holds, only known and bounded fields come in', async () => {
  const s = await tab(), evil = `{"app":"three-seeds","state":{"v":1,"start":"2027-01-02","minutes":1e9,"remind":"99:99","plan":"__proto__","since":9e15,"extra":1,"__proto__":{"bad":1},"seen":{"__proto__":{"bad":1},"welcome":true,"x":"<b>"},
    "at":{"__proto__":5,"start":9e11,"evil/path":5},"seeds":[{"id":"a","text":"${'😀'.repeat(300)}","plant":"__proto__","why":"${'w'.repeat(900)}","ended":{},"__proto__":{"bad":1}},{"id":"__proto__","text":"x"},{"id":"<img>","text":"x"},${Array.from({ length: 200 }, (_, i) => `{"id":"s${i}","text":"t","plant":"oak"}`)}],
    "days":{"__proto__":{"a":{"t":"x"}},"constructor":{},"2027-01-02":{"__proto__":{"t":"x","done":true},"a":{"t":"a\\u0000\\n\\u202eb\\ud800","w":"${'z'.repeat(400)}","m":-5,"by":"<b>","s":1e9,"done":"yes","__proto__":{"bad":1}},"b":[]}}}}`;
  const t = s.restore(evil); eq({}.bad, undefined); eq(t.bad, undefined); eq(Object.getPrototypeOf(t.days), Object.prototype); eq(Object.keys(t).sort(), ['at', 'days', 'minutes', 'plan', 'remind', 'seeds', 'seen', 'since', 'start', 'v']); eq([t.minutes, t.remind, t.seen, Object.keys(t.at)], [10, null, { welcome: true }, ['start']]); assert.ok(t.at.start <= Date.now() / 1000);
  eq(t.seeds.length, 60); eq(t.seeds.filter(x => !x.ended).length, 3); eq([...t.seeds[0].text].length, 120); eq(t.seeds[0].why.length, 300); eq(t.seeds[0].plant, 'sunflower'); eq(t.days, { [D]: { a: { t: 'a b', m: 10, by: 'you', done: false, w: 'z'.repeat(160), s: 99 } } }); eq(s.replace(t).ok, true); eq((await tab()).load().seeds.length, 60);
});
const year = (s, n) => { const st = fresh(), V = ['Walk', 'Run', 'Read', 'Write', 'Stretch', 'Practice', 'Call', 'Plan'], O = ['around the block', 'one page of your book', 'the first line of a letter', 'three new words', 'to a favorite song', 'the scale you find hardest', 'a friend about it', 'the next small step']; let x = 7; const r = k => (x = x * 1103515245 + 12345 & 0x7fffffff) % k; for (let i = 0; i < n; i++) { const d = s.addDays(D, i); st.days[d] = {}; for (const id of 'abc') st.days[d][id] = idea(`${V[r(8)]} ${O[r(8)]}, then ${V[r(8)].toLowerCase()} ${O[r(8)]} for ${r(20) + 1} minutes`, { done: r(4) > 0, w: `Day ${r(40)}: ${O[r(8)]} makes ${O[r(8)]} easier tomorrow.` }); } return st; };
test('links: three years fit, broken ones are null', async () => {
  const s = await tab(), t0 = Date.now(); s.replace(year(s, 1)); for (let i = 0, T = year(s, 1095); i < 1095; i += 5) await clock(t0 + i * 864e5, () => s.update(st => { for (let k = i; k < i + 5; k++) { const d = s.addDays(D, k); if (T.days[d]) st.days[d] = T.days[d]; } })); const big = s.load(); eq(Object.keys(big.days).length, 1095);
  const t1 = performance.now(); s.update(st => { st.minutes = 5; }); const took = performance.now() - t1, link = await s.moveLink(s.load()); console.log(`three years: ${data.get('seeds').length} characters saved, link ${link?.length}, one change ${took.toFixed(0)} ms`);
  assert.ok(took < 400); const back = await s.readLink(new URL(link).hash); eq(back.seeds, big.seeds); eq(Object.values(back.days).length, 1095); eq(s.count(back, 'a'), s.count(big, 'a'));
  s.replace(year(s, 365)); const l = await s.moveLink(s.load()); console.log('one year: link ' + l.length); eq(core(await s.readLink(l)), core(s.load()));
  const h = new URL(await s.moveLink(fresh())).hash; eq(core(await s.readLink(h)), fresh()); for (const bad of ['', '#', '#today', '#move=', h.slice(0, -5), h.slice(0, 30), h.slice(0, 40) + (h[40] === 'A' ? 'B' : 'A') + h.slice(41), h + 'AAAA', '#move=%%%', null, undefined, '#move=' + 'A'.repeat(70000)]) eq(await s.readLink(bad), null, bad);
  const bomb = Buffer.from(await new Response(new Blob([new Uint8Array(3e7)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).toString('base64url'); assert.ok(bomb.length < 60000); eq(await s.readLink('#move=' + bomb), null);
  const C = globalThis.CompressionStream, X = globalThis.DecompressionStream; delete globalThis.CompressionStream; delete globalThis.DecompressionStream; eq(await s.moveLink(fresh()), null); eq(await s.readLink(h), null); Object.assign(globalThis, { CompressionStream: C, DecompressionStream: X });
  const noise = fresh(); for (let i = 0; i < 1500; i++) noise.days[s.addDays(D, i)] = { a: idea(Array.from({ length: 190 }, () => String.fromCharCode(97 + Math.random() * 26)).join('')) }; eq(await s.moveLink(noise), null);
});
test('calendar: valid lines, floating time, ends with the year', async () => {
  const s = await tab(); const y = s.today().slice(0, 4); s.replace(fresh({ start: y + '-01-01' })); const f = s.calendarFile({ time: '07:05', title: 'Água, sol; e \\ luz — '.repeat(6), text: 'a\nb' });
  assert.ok(f.endsWith('END:VCALENDAR\r\n') && !/[^\r]\n/.test(f)); for (const l of f.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l); const u = f.replace(/\r\n /g, ''); assert.ok(u.includes('\r\nSUMMARY:' + 'Água\\, sol\\; e \\\\ luz — '.repeat(6).trim())); assert.ok(u.includes('DESCRIPTION:a\\nb\\nhttps://seeds.test/')); assert.match(u, new RegExp(`\r\nDTSTART:${s.today().replace(/-/g, '')}T070500\r\n`)); assert.ok(u.includes(`RRULE:FREQ=DAILY;UNTIL=${y}1231T235959\r\n`)); assert.match(u, /DTSTAMP:\d{8}T\d{6}Z/);
  const uid = x => /UID:.*/.exec(x)[0]; eq(uid(f), uid(s.calendarFile({ time: '09:00' }))); eq(uid(f), uid((await tab()).calendarFile({}))); assert.throws(() => s.calendarFile({ time: '25:00' }));
  assert.ok(s.calendarFile({ state: fresh({ start: '2020-05-01' }) }).includes(`UNTIL=${y}1231`)); data.clear(); assert.ok((await tab()).calendarFile().includes('080000'));
});
test('the six plants are the ones that plants.js draws', { skip: !fs.existsSync(new URL('../src/plants.js', import.meta.url)) }, async () => {
  const s = await tab(), { PLANTS } = await import('../src/plants.js'); eq(Object.keys(PLANTS).length, 6); for (const plant of Object.keys(PLANTS)) s.replace(fresh({ seeds: [seed('a', { plant })] }));
});
