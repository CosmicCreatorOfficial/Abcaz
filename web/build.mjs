/* Turns the planner's single page into the website: its script becomes a file, fonts and icons come from this site, and cloud.js adds families. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createHash } from 'node:crypto';
const here = path.dirname(fileURLToPath(import.meta.url)), at = (...p) => path.join(here, ...p), first = (...l) => l.find(f => fs.existsSync(f));
const src = fs.readFileSync(first(at('app.html'), at('..', 'family-planner', 'index.html')), 'utf8'), out = at('dist'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(at('dist', 'fonts'), { recursive: true });
const NAME = 'Family Summit', ABOUT = 'A free, simple year tracker for families. One goal each, one small habit, and a whole year climbed together. No accounts, no ads.';
const open = src.lastIndexOf('<script>'), close = src.lastIndexOf('</script>'); let html = src.slice(0, open) + '<script src="/CLOUD"></script>\n<script src="/APP"></script>' + src.slice(close + 9); const js = src.slice(open + 8, close);
const swap = (a, b) => { if (!a.test(html)) throw new Error('Not found: ' + a); html = html.replace(a, b); };
swap(/<title>.*?<\/title>\s*<meta name="claude:search"[^>]*>/s, `<title>${NAME}</title>
<meta name="description" content="${ABOUT}"><meta name="theme-color" content="#0a404e"><meta name="referrer" content="no-referrer">
<meta property="og:title" content="${NAME}"><meta property="og:description" content="${ABOUT}"><meta property="og:type" content="website">
<link rel="icon" href="icon.svg" type="image/svg+xml"><link rel="manifest" href="app.webmanifest"><meta name="apple-mobile-web-app-title" content="${NAME}"><meta name="mobile-web-app-capable" content="yes">`);
swap(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis[^>]*>/, '<link rel="stylesheet" href="fonts.css">');
swap(/<claude-share><\/claude-share>/, '');
swap(/<h1 id="h1">[^<]*<\/h1>/, `<h1 id="h1">${NAME}</h1><noscript><p>This tracker needs JavaScript turned on.</p></noscript>`);
const named = (n, s) => { const f = n.replace('.', '.' + createHash('sha256').update(s).digest('hex').slice(0, 10) + '.'); fs.writeFileSync(at('dist', f), s); return f; };
const app = named('app.js', js), cloud = named('cloud.js', fs.readFileSync(at('cloud.js'))); html = html.replace('/CLOUD', '/' + cloud).replace('/APP', '/' + app); fs.writeFileSync(at('dist', 'index.html'), html);
fs.copyFileSync(first(at('example.json'), at('..', 'family-planner', 'example-data.json')), at('dist', 'example.json'));
let css = ''; for (const f of ['display', 'text']) for (const [set, range] of [['latin-ext', 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113'], ['latin', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215']]) { const n = `red-hat-${f}-${set}-wght-normal.woff2`; fs.copyFileSync(at('node_modules', '@fontsource-variable', 'red-hat-' + f, 'files', n), at('dist', 'fonts', n)); css += `@font-face{font-family:"Red Hat ${f[0].toUpperCase() + f.slice(1)}";src:url(fonts/${n}) format("woff2");font-weight:300 900;font-display:swap;unicode-range:${range}}\n`; }
fs.writeFileSync(at('dist', 'fonts.css'), css);
const icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#ffb088" d="M0 0h512v512H0z"/><circle cx="256" cy="196" r="112" fill="#ffd166"/><path fill="#0a404e" d="M0 262h512v250H0z"/><path fill="#fff" d="M256 92l94 162H162z"/><path fill="#2b93a3" d="M154 272h204l40 70H114z"/><path fill="#1b7280" d="M108 356h296l44 76H64z"/></svg>';
fs.writeFileSync(at('dist', 'icon.svg'), icon); fs.writeFileSync(at('dist', 'app.webmanifest'), JSON.stringify({ name: NAME, short_name: NAME, description: ABOUT, start_url: '/', display: 'standalone', background_color: '#0a404e', theme_color: '#0a404e', icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] }));
const files = ['/', '/' + app, '/' + cloud, '/fonts.css', '/icon.svg', '/app.webmanifest', '/example.json', ...fs.readdirSync(at('dist', 'fonts')).map(f => '/fonts/' + f)], version = createHash('sha256').update(files.map(f => fs.readFileSync(at('dist', f === '/' ? 'index.html' : f.slice(1))).toString('base64')).join()).digest('hex').slice(0, 12);
fs.writeFileSync(at('dist', 'sw.js'), fs.readFileSync(at('sw.js'), 'utf8').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)));
console.log('Built ' + fs.readdirSync(out).join(', '));
