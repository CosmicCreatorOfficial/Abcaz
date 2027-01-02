/* Makes dist/ from src/:   node build.mjs [source folder] [output folder]
   Every file except pages, icons with a fixed name and the like gets a fingerprint of its content in its name, and everything that mentions it is updated,
   so browsers can keep files for ever and never mix two versions. Stops with a message when something is missing or would be blocked by the site's security rules. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createHash } from 'node:crypto';
const here = path.dirname(fileURLToPath(import.meta.url)), SRC = path.resolve(process.argv[2] || path.join(here, 'src')), OUT = path.resolve(process.argv[3] || path.join(here, 'dist'));
const stop = why => { console.error('Build stopped: ' + why); process.exit(1); }, hash = b => createHash('sha256').update(b).digest('hex');
if (!fs.existsSync(SRC)) stop('there is no folder ' + SRC);
if (SRC === OUT || SRC.startsWith(OUT + path.sep)) stop('the output folder would overwrite the source');
const files = fs.readdirSync(SRC, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.relative(SRC, path.join(f.parentPath, f.name)).split(path.sep).join('/')).filter(f => !/(^|\/)\.|\.md$/.test(f)).sort();
for (const f of ['index.html', 'style.css', 'app.js', 'sw.js']) if (!files.includes(f)) stop(f + ' is missing in ' + SRC);
/* names that others look for, or that are linked from outside, stay as they are */
const MANIFEST = files.find(f => /^(app|site|manifest)\.(webmanifest|json)$/.test(f)), fixed = f => /\.(html|txt|xml|webmanifest)$|^(sw\.js|favicon\.ico|og\.\w+|apple-touch-icon\.png)$|^\.well-known\//.test(f) || f === MANIFEST;

const named = {}, out = {}, imports = {}, busy = [];
const find = (ref, from) => { const clean = ref.replace(/[?#].*$/, ''), f = path.posix.normalize(clean.startsWith('/') ? clean.slice(1) : path.posix.join(path.posix.dirname(from), clean)); if (!files.includes(f)) stop(`${from} asks for ${ref}, which doesn't exist`); return f; };
const outside = (ref, from) => stop(`${from} loads ${ref.slice(0, 80)}; the site only loads its own files`);
function add(f) { // writes the files it needs first, because its own name depends on theirs
  if (named[f]) return named[f]; if (busy.includes(f)) stop('files that import each other in a circle: ' + [...busy, f].join(' → ')); busy.push(f);
  let body = fs.readFileSync(path.join(SRC, f)); const near = (ref, from) => { const n = add(find(ref, from)); return ref.startsWith('/') ? '/' + n : './' + path.posix.relative(path.posix.dirname(from), n); };
  if (f.endsWith('.js') && f !== 'sw.js') {
    imports[f] = []; const text = body.toString(), quiet = text.replace(/^[ \t]*\/\*[\s\S]*?\*\/|^[ \t]*\/\/.*/gm, c => c.replace(/[^\n]/g, ' ')); let done = '', at = 0; // examples in comments don't count
    for (const m of quiet.matchAll(/(?:(?:^|[;}])[ \t]*(?:import|export)\b(?:[\s{*][^;'"`()]*?\bfrom)?\s*|\bimport\(\s*)(['"])([^'"\n]+)\1/gm)) {
      const ref = m[2]; if (!/^\.{0,2}\//.test(ref)) outside(ref, f); const end = m.index + m[0].length - 1, dep = find(ref, f); done += text.slice(at, end - ref.length) + near(ref, f); at = end; imports[f].push(dep);
    }
    body = Buffer.from(done + text.slice(at));
  } else if (f.endsWith('.css')) body = Buffer.from(body.toString().replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)|@import\s+(['"])([^'"]+)\3/g, (all, q, u, q2, i) => {
    const ref = u || i; if (ref.startsWith('#')) return all; if (/^([a-z]+:|\/\/)/i.test(ref)) outside(ref, f); return u ? `url(${near(ref, f)})` : `@import "${near(ref, f)}"`; }));
  busy.pop(); const e = path.posix.extname(f), n = fixed(f) ? f : f.slice(0, -e.length) + '.' + hash(body).slice(0, 10) + e; out[n] = body; return named[f] = n;
}
const pages = files.filter(f => f.endsWith('.html')), has = f => files.includes(f);
for (const f of files) if (!pages.includes(f) && f !== 'sw.js' && f !== MANIFEST) add(f);

/* the page */
const index = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8'), attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'), plain = s => s?.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();
const meta = n => plain(new RegExp(`<meta name="${n}" content="([^"]*)"`, 'i').exec(index)?.[1]), title = plain(/<title>([^<]*)</i.exec(index)?.[1]) || 'Three Seeds', name = title.split(/[:|]/)[0].trim();
const png = f => { const b = fs.readFileSync(path.join(SRC, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const icons = files.filter(f => /^icon[\w-]*\.(svg|png)$/.test(f)).map(f => ({ src: '/' + named[f], sizes: f.endsWith('svg') ? 'any' : png(f).join('x'), type: f.endsWith('svg') ? 'image/svg+xml' : 'image/png', purpose: f.includes('maskable') ? 'maskable' : 'any' }));
let manifest = null;
if (MANIFEST) { let m; try { m = JSON.parse(fs.readFileSync(path.join(SRC, MANIFEST), 'utf8')); } catch (e) { stop(MANIFEST + ': ' + e.message); } for (const i of [...(m.icons || []), ...(m.screenshots || [])]) i.src = '/' + add(find(i.src, MANIFEST)); out[manifest = MANIFEST] = Buffer.from(JSON.stringify(m)); }
else if (icons.length) { const color = meta('theme-color') || '#ffffff'; out[manifest = 'app.webmanifest'] = Buffer.from(JSON.stringify({ id: '/', name, short_name: name, description: meta('description'), start_url: '/', scope: '/', display: 'standalone', background_color: color, theme_color: color, icons })); }
const site = (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : '')).replace(/\/$/, ''), og = files.find(f => /^og\.(png|jpg)$/.test(f));
const deep = f => [f, ...(imports[f] || []).flatMap(deep)];
for (const p of pages) {
  let html = fs.readFileSync(path.join(SRC, p), 'utf8');
  const bare = html.replace(/<!--[\s\S]*?-->/g, ''); if (/<script(?![^>]*\ssrc=)(?![^>]*type="application\/ld\+json")[^>]*>/i.test(bare)) stop(p + ' has an inline script, which the security rules block'); if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(bare)) stop(p + ' has an inline event handler, which the security rules block');
  const needs = []; html = html.replace(/(<(link|script|img|source|use|image)\b[^>]*?\s(?:href|src)=")([^"#][^"]*)"/gi, (all, open, tag, ref) => {
    if (/rel="(canonical|alternate|author|license)"/i.test(all)) return all; if (/^([a-z]+:|\/\/)/i.test(ref)) outside(ref, p); if (/rel="manifest"/i.test(open) && manifest) return `${open}/${manifest}"`;
    const f = find(ref, p); if (/^script$/i.test(tag)) needs.push(...(imports[f] || []).flatMap(deep)); return `${open}/${named[f] || f}"`; });
  const more = [], lacks = re => !re.test(html);
  for (const f of new Set(needs)) if (lacks(new RegExp('modulepreload" href="/' + named[f]))) more.push(`<link rel="modulepreload" href="/${named[f]}">`); // all modules at once, not one after the other
  if (p === 'index.html') {
    if (manifest && lacks(/rel="manifest"/i)) more.push(`<link rel="manifest" href="/${manifest}">`);
    if (lacks(/rel="icon"/i)) for (const i of icons.filter(i => i.purpose === 'any' && (i.sizes === 'any' || i.sizes === '32x32' || icons.length === 1))) more.push(`<link rel="icon" href="${i.src}" type="${i.type}" sizes="${i.sizes}">`);
    if (has('apple-touch-icon.png') && lacks(/rel="apple-touch-icon"/i)) more.push('<link rel="apple-touch-icon" href="/apple-touch-icon.png">');
    if (lacks(/property="og:title"/i)) more.push(`<meta property="og:title" content="${attr(title)}">`, ...(meta('description') ? [`<meta property="og:description" content="${attr(meta('description'))}">`] : []), '<meta property="og:type" content="website">', `<meta property="og:site_name" content="${attr(name)}">`);
    if (site && lacks(/property="og:url"/i)) more.push(`<meta property="og:url" content="${site}/">`);
    if (og && lacks(/property="og:image"/i)) { if (site) { const [w, h] = og.endsWith('png') ? png(og) : []; more.push(`<meta property="og:image" content="${site}/${og}">`, ...(w ? [`<meta property="og:image:width" content="${w}">`, `<meta property="og:image:height" content="${h}">`] : []), '<meta name="twitter:card" content="summary_large_image">'); } else console.warn('Note: no preview picture in the page, because SITE_URL is not set (Vercel sets the address itself).'); }
  }
  if (!html.includes('</head>')) stop(p + ' has no </head>'); out[p] = html.replace('</head>', () => more.map(l => l + '\n').join('') + '</head>');
}

/* offline: everything the page needs, and a version that changes when any of it does */
const offline = ['/', ...Object.keys(out).filter(f => !pages.includes(f) && !/\.(txt|xml|map)$|^og\./.test(f) && !f.startsWith('.well-known/')).sort().map(f => '/' + f)];
const sw = fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8'), version = hash(sw + Object.keys(out).sort().map(f => f + hash(out[f])).join()).slice(0, 12);
out['index.html'] = out['index.html'].replace('</head>', () => `<meta name="version" content="${version}">\n</head>`);
for (const k of ['__VERSION__', '__FILES__']) if (sw.split(k).length !== 2) stop(`sw.js must contain ${k} exactly once`);
out['sw.js'] = sw.replace('__VERSION__', version).replace('__FILES__', () => JSON.stringify(offline));
fs.rmSync(OUT, { recursive: true, force: true }); for (const f in out) { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.writeFileSync(path.join(OUT, f), out[f]); }
console.log(`Built version ${version}: ${Object.keys(out).length} files, ${Math.round(Object.values(out).reduce((n, b) => n + Buffer.byteLength(b), 0) / 1024)} KB`);
