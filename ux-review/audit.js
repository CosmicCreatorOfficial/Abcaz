#!/usr/bin/env node
/* Measures a page for UI/UX problems and takes screenshots for a reviewer to look at.
   node ux-review/audit.js <file.html | http(s) url> [options]
     --state "name: selector ;; selector"   open a view by clicking, then check it (repeatable; the start view is always checked)
     --db seed.json                         stand-in for an artifact's saved data: [{path, data}] or {path: data}
     --init file.js                         script to run before the page loads
     --date 2027-01-05T09:00                freeze the clock
     --out dir                              where to put the report (default ux-review/reports/<name>) */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { chromium } = require('playwright');

const argv = process.argv.slice(2), opt = { state: [] }, rest = [];
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) { rest.push(argv[i]); continue; }
  const k = argv[i].slice(2), v = argv[++i];
  if (!['state', 'db', 'init', 'date', 'out'].includes(k) || v === undefined) { console.error('Unknown or empty option --' + k); process.exit(2); }
  k === 'state' ? opt.state.push(v) : (opt[k] = v);
}
if (rest.length !== 1) { console.error('Give one page: node ux-review/audit.js <file.html | url> [--state "name: selector"]'); process.exit(2); }
const target = rest[0], remote = /^https?:/.test(target), file = remote ? null : path.resolve(target);
if (file && !fs.existsSync(file)) { console.error('No such file: ' + file); process.exit(2); }
const url = remote ? target : require('url').pathToFileURL(file).href;
const name = (remote ? new URL(target).hostname : path.basename(path.dirname(file)) + '-' + path.basename(file, path.extname(file))).replace(/[^\w-]+/g, '-');
const out = path.resolve(opt.out || path.join(__dirname, 'reports', name));
const states = [{ name: 'start', clicks: [] }, ...opt.state.map((s, i) => { const m = /^([\w -]+):\s*(.+)$/s.exec(s); return m ? { name: m[1].trim(), clicks: m[2].split(';;').map(x => x.trim()) } : { name: 'view' + (i + 1), clicks: s.split(';;').map(x => x.trim()) }; })];
const VIEWS = [['phone', 360, 740, 'light', true], ['phone-dark', 360, 740, 'dark', true], ['tablet', 768, 1024, 'light', true], ['desktop', 1280, 800, 'light', false], ['desktop-dark', 1280, 800, 'dark', false]];

/* stand-in for window.claude, enough for pages that keep data */
const claudeStub = seed => {
  const st = { ...seed }, subs = [], isO = x => x && typeof x === 'object' && !Array.isArray(x);
  const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = isO(b[k]) && isO(o[k]) ? merge(o[k], b[k]) : b[k]; return o; };
  const doc = p => ({ id: p.split('/').pop(), exists: p in st, data: () => st[p], metadata: { fromCache: false } });
  const list = c => ({ docs: Object.keys(st).filter(p => p.startsWith(c + '/') && p.split('/').length === c.split('/').length + 1).map(doc), metadata: { fromCache: false }, docChanges: () => [] });
  const fire = () => subs.forEach(f => f());
  const db = {
    doc: p => ({ get: async () => doc(p), set: async d => { st[p] = d; fire(); }, update: async d => { if (!(p in st)) throw { code: 'invalid_argument' }; st[p] = merge(st[p], d); fire(); }, delete: async () => { delete st[p]; fire(); }, onSnapshot: f => { const g = () => f(doc(p)); subs.push(g); setTimeout(g, 0); return () => { }; } }),
    collection: c => { const q = { where: () => q, orderBy: () => q, limit: () => q, get: async () => list(c), onSnapshot: f => { const g = () => f(list(c)); subs.push(g); setTimeout(g, 0); return () => { }; }, doc: id => db.doc(c + '/' + (id || Math.random().toString(36).slice(2))), add: async d => { const r = q.doc(); await r.set(d); return r; } }; return q; }
  };
  window.claude = { use: async n => n === 'db' ? db : null };
};

/* runs in the page */
const inspect = phone => {
  const issues = [], add = (level, rule, msg, el) => issues.push({ level, rule, msg, where: el ? sel(el) : '' });
  const sel = el => { const t = (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 40); return el.tagName.toLowerCase() + (el.id ? '#' + el.id : typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '') + (t ? ` "${t}"` : ''); };
  const modal = [...document.querySelectorAll('dialog:modal,[aria-modal=true]')].pop(), root = modal || document.body;
  const shown = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getClientRects().length > 0;
  const W = innerWidth, over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (over > 1) { const wide = [...document.body.querySelectorAll('*')].filter(e => shown(e) && e.getBoundingClientRect().right > W + 1).pop(); add('error', 'sideways-scroll', `The page is ${over}px wider than the screen`, wide); }
  if ((document.body.innerText || '').trim().length < 20) add('error', 'blank', 'Almost no text is visible');
  if (!document.documentElement.lang) add('error', 'language', 'The html tag has no lang');
  if (!document.title.trim()) add('error', 'title', 'The page has no title');
  const vp = document.querySelector('meta[name=viewport]')?.content || '';
  if (!/width=device-width/.test(vp)) add('error', 'viewport', 'No width=device-width viewport, so phones show a tiny page');
  if (/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(vp)) add('error', 'zoom-blocked', 'People can’t pinch to zoom');
  const heads = [...root.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(shown);
  if (!modal && heads.filter(h => h.tagName === 'H1').length !== 1) add('warn', 'headings', `${heads.filter(h => h.tagName === 'H1').length} main headings (h1); there should be one`);
  heads.forEach((h, i) => { if (i && +h.tagName[1] - +heads[i - 1].tagName[1] > 1) add('warn', 'headings', `Heading level jumps from ${heads[i - 1].tagName} to ${h.tagName}`, h); });
  for (const i of root.querySelectorAll('img')) if (shown(i) && !i.hasAttribute('alt')) add('error', 'image-text', 'Image has no alt text', i);

  const act = [...root.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[tabindex="0"]')].filter(shown);
  const box = el => { const l = /^(checkbox|radio)$/.test(el.type) && el.closest('label'); return (l || el).getBoundingClientRect(); };
  for (const el of act) {
    const r = box(el), field = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName), off = el.disabled;
    const label = (el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') || '').split(' ').map(i => document.getElementById(i)?.innerText || '').join('') || [...(el.labels || [])].map(l => l.innerText).join('') || (field ? /^(submit|button)$/.test(el.type) && el.value : el.innerText || el.querySelector('img[alt]')?.alt || el.querySelector('svg title')?.textContent) || el.title || '').trim();
    if (!label) add('error', 'no-name', field ? 'Field has no label' + (el.placeholder ? ' (a placeholder disappears when typing)' : '') : 'Control has no name for screen readers', el);
    const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.parentElement.innerText.trim().length > el.innerText.trim().length + 10;
    if (phone && !inline && !off) { const m = Math.min(r.width, r.height); if (m < 24) add('error', 'tap-size', `Only ${Math.round(r.width)}×${Math.round(r.height)}px to tap`, el); else if (m < 40) add('warn', 'tap-size', `${Math.round(r.width)}×${Math.round(r.height)}px; 44×44 is comfortable`, el); }
    if (phone && field && !/^(checkbox|radio|range|color|file|submit|button)$/.test(el.type) && parseFloat(getComputedStyle(el).fontSize) < 16) add('warn', 'field-zoom', 'Field text is under 16px, so iPhones zoom in when it is tapped', el);
  }
  /* controls that something else covers, even after scrolling to them */
  const y0 = scrollY, kept = [...document.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight || e.scrollWidth > e.clientWidth).map(e => [e, e.scrollTop, e.scrollLeft]); for (const el of act.slice(0, 150)) { if (el.disabled) continue; el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const r = box(el), x = r.x + r.width / 2, y = r.y + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue; const h = document.elementFromPoint(x, y); if (h && !el.contains(h) && !h.contains(el) && !(el.closest('label') || el).contains(h) && ![...(el.labels || [])].some(l => l.contains(h))) add('error', 'covered', `Covered by ${sel(h)}, so it can’t be tapped`, el); } kept.forEach(([e, a, b]) => { if (e !== document.scrollingElement) { e.scrollTop = a; e.scrollLeft = b; } }); scrollTo({ top: y0, behavior: 'instant' });

  /* text: size, cut-off, and the boxes used to measure contrast */
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); cv.canvas.width = cv.canvas.height = 1;
  const rgba = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const texts = [], tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), small = new Set(); let words = 0, n;
  while (n = tw.nextNode()) {
    const t = n.data.trim(), el = n.parentElement; if (!t || !el || /^(SCRIPT|STYLE|NOSCRIPT|TITLE|OPTION)$/.test(el.tagName) || !shown(el)) continue;
    const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize), rg = document.createRange(); rg.selectNodeContents(n); const r = [...rg.getClientRects()].find(r => r.width > 3 && r.height > 5); if (!r) continue;
    if (r.top < innerHeight && r.bottom > 0) words += t.split(/\s+/).length;
    if (fs < 12.5 && !small.has(el)) { small.add(el); add(fs < 11 ? 'error' : 'warn', 'small-text', `Text is ${Math.round(fs * 10) / 10}px`, el); }
    const x = r.x + r.width / 2, y = r.y + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
    if ([[x, r.top + 2], [x, y], [x, r.bottom - 2], [r.left + 2, y], [r.right - 2, y]].some(([a, b]) => { const hit = document.elementFromPoint(a, b); return !hit || (!el.contains(hit) && !hit.contains(el)); })) continue;
    let cut = false; for (let e = el; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).overflow !== 'visible') { const b = e.getBoundingClientRect(); cut ||= r.top < b.top - 1 || r.bottom > b.bottom + 1 || r.left < b.left - 1 || r.right > b.right + 1; } if (cut) continue; /* scrolled out of its box */
    let op = 1, dis = false; for (let e = el; e; e = e.parentElement) { op *= +getComputedStyle(e).opacity; dis ||= e.disabled || e.getAttribute('aria-disabled') === 'true'; }
    if (!dis) { const c = rgba(el.closest('svg') ? cs.fill : cs.color); texts.push({ r: [r.x, r.y, r.width, r.height], c: [c[0], c[1], c[2], c[3] * op], big: fs >= 24 || (fs >= 18.66 && +cs.fontWeight >= 700), where: sel(el) }); }
  }
  for (const el of root.querySelectorAll('p,span,h1,h2,h3,button,a,li,td,th,label,div')) { if (!el.children.length && el.textContent.trim() && shown(el)) { const cs = getComputedStyle(el); if (cs.overflow !== 'visible' && cs.webkitLineClamp === 'none' && cs.textOverflow !== 'ellipsis' && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 3) && !/auto|scroll/.test(cs.overflow)) add('warn', 'cut-off', 'Text is cut off', el); } }
  const css = [...document.styleSheets].filter(s => !s.ownerNode?.textContent.includes('caret-color:transparent!important')).flatMap(s => { try { return [...s.cssRules].map(r => r.cssText); } catch { return []; } }).join('');
  if (/@keyframes|transition/.test(css) && !/prefers-reduced-motion/.test(css)) add('warn', 'motion', 'Moves without a prefers-reduced-motion rule');
  return { issues, texts, stats: { wordsOnFirstScreen: words, controls: act.length, screensTall: Math.round(document.documentElement.scrollHeight / innerHeight * 10) / 10 } };
};

/* contrast from real pixels: a picture without its text, compared with each text colour */
const contrast = async ({ png, texts, scale }) => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const lum = a => { const f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(a[0]) + .7152 * f(a[1]) + .0722 * f(a[2]); };
  return texts.map(t => { const [x, y, w, h] = t.r, rs = []; for (let i = 1; i < 10; i++)for (let j = 1; j < 4; j++) { const px = Math.round((x + w * i / 10) * scale), py = Math.round((y + h * j / 4) * scale); if (px < 0 || py < 0 || px >= c.width || py >= c.height) continue; const b = g.getImageData(px, py, 1, 1).data, a = t.c[3], f = [0, 1, 2].map(k => t.c[k] * a + b[k] * (1 - a)), l1 = lum(f), l2 = lum(b); rs.push((Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05)); } rs.sort((a, b) => a - b); return { ratio: rs[Math.floor(rs.length / 4)] ?? 99, big: t.big, where: t.where }; });
};

(async () => {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const seedIn = opt.db ? JSON.parse(fs.readFileSync(opt.db)) : null, seed = Array.isArray(seedIn) ? Object.fromEntries(seedIn.map(o => [o.path, o.data])) : seedIn;
  const browser = await chromium.launch(), found = new Map(), shots = {}, stats = {}, skipped = [];
  const note = (i, view, st) => { const k = [i.level, i.rule, i.msg.replace(/\d+(\.\d+)?/g, '#'), i.where, st].join('|'); found.has(k) ? found.get(k).views.push(view) : found.set(k, { ...i, state: st, views: [view] }); };
  await Promise.all(VIEWS.map(async ([view, w, h, scheme, touch]) => {
    const calcCtx = await browser.newContext(), calc = await calcCtx.newPage();
    for (const st of states) { /* each view starts as a new visitor, with nothing remembered */
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', ignoreHTTPSErrors: !remote });
      const page = await ctx.newPage(); page.setDefaultTimeout(5000);
      page.on('pageerror', e => note({ level: 'error', rule: 'script-error', msg: e.message.slice(0, 200), where: '' }, view, st.name));
      if (opt.date) await page.clock.setFixedTime(new Date(opt.date));
      if (seed) await page.addInitScript(claudeStub, seed);
      if (opt.init) await page.addInitScript({ path: opt.init });
      try {
        await page.goto(url, { waitUntil: 'load', timeout: 20000 }); await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}' }).catch(() => { }); await page.waitForTimeout(600);
        for (const c of st.clicks) { await page.locator(c).first().click(); await page.waitForTimeout(550); /* pages may ignore taps just after a change */ }
        const r = await page.evaluate(inspect, touch); r.issues.forEach(i => note(i, view, st.name)); (stats[st.name] ||= {})[view] = r.stats;
        const f = path.join(out, `${st.name.replace(/\W+/g, '-')}--${view}.png`); await page.screenshot({ path: f }); (shots[st.name] ||= []).push([view, f, w, h]);
        const tag = await page.addStyleTag({ content: '*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important}svg text{fill:transparent!important}::placeholder{color:transparent!important}' });
        const png = (await page.screenshot()).toString('base64'); await tag.evaluate(e => e.remove());
        for (const c of await calc.evaluate(contrast, { png, texts: r.texts, scale: 1 })) if (c.ratio < (c.big ? 3 : 4.5)) note({ level: c.ratio < (c.big ? 2.8 : 4.2) ? 'error' : 'warn', rule: 'contrast', msg: `Contrast ${c.ratio.toFixed(1)} to 1; needs ${c.big ? 3 : 4.5}`, where: c.where }, view, st.name);
        if (view === 'desktop') { /* can a keyboard user see where they are? */
          const dim = await page.evaluate(() => { const o = []; document.activeElement?.blur(); return o; }); const look = () => page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const c = getComputedStyle(e); return { id: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' "' + (e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 30) + '"', ring: (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || c.boxShadow !== 'none' || /radio|checkbox/.test(e.type) }; });
          for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); const e = await look(); if (!e) break; if (!e.ring) dim.push(e.id); } if (dim.length) note({ level: 'warn', rule: 'focus', msg: 'No visible outline when reached with the keyboard', where: dim.slice(0, 3).join(', ') }, view, st.name);
        }
      } catch (e) { skipped.push(`${st.name} on ${view}: ${e.message.split('\n')[0]}`); }
      await ctx.close();
    }
    await calcCtx.close();
  }));
  /* one picture per state, so a reviewer can compare every size at once */
  const sheets = []; const p = await (await browser.newContext({ viewport: { width: 1800, height: 900 } })).newPage();
  for (const [st, l] of Object.entries(shots)) { l.sort((a, b) => VIEWS.findIndex(v => v[0] === a[0]) - VIEWS.findIndex(v => v[0] === b[0])); await p.setContent(`<body style="margin:0;padding:16px;display:flex;gap:16px;background:#777;font:20px sans-serif;color:#fff;width:max-content">${l.map(([v, f, w, h]) => `<div>${v}<br><img height="740" src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}"></div>`).join('')}`); const f = path.join(out, `sheet-${st.replace(/\W+/g, '-')}.png`); await p.locator('body').screenshot({ path: f }); sheets.push(f); }
  await browser.close();
  const issues = [...found.values()].sort((a, b) => (a.level > b.level) - (a.level < b.level) || a.rule.localeCompare(b.rule));
  const errors = issues.filter(i => i.level === 'error').length + skipped.length;
  const report = { target: file || target, sha: file ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') : null, when: new Date().toISOString(), errors, warnings: issues.filter(i => i.level === 'warn').length, skipped, issues, stats, sheets, shots };
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  console.log(`${errors} errors, ${report.warnings} warnings across ${states.length} view(s) and ${VIEWS.length} screens`);
  skipped.forEach(s => console.log('NOT CHECKED  ' + s));
  issues.slice(0, 60).forEach(i => console.log(`${i.level.toUpperCase().padEnd(5)} ${i.rule}: ${i.msg}  [${i.state}; ${i.views.join(', ')}]  ${i.where}`)); if (issues.length > 60) console.log(`…and ${issues.length - 60} more in report.json`);
  console.log('Density: ' + Object.entries(stats).map(([s, v]) => `${s}: ${v.phone?.wordsOnFirstScreen ?? '?'} words, ${v.phone?.controls ?? '?'} controls, ${v.phone?.screensTall ?? '?'} screens tall on a phone`).join(' | '));
  console.log('Look at: ' + sheets.join('  ')); console.log('Report: ' + path.join(out, 'report.json')); process.exit(errors ? 1 : 0);
})().catch(e => { console.error('Audit could not run: ' + e.message); process.exit(2); });
