/* Keeps one scrambled block per family. The server never sees names, goals or the family's key.
   GET    ?id=…[&v=3]   the block and its version (204 if the caller already has that version)
   PUT    ?id=…         {base, d}: saves only if `base` is still the newest version, otherwise 409 with the newest one
   DELETE ?id=…         removes it */
const URL_ = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL, TOKEN = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEEP = 400 * 86400, MAX = 400_000, NEW_PER_DAY = 20;
const SAVE = `local c=redis.call('GET',KEYS[1]) if c then local v=string.match(c,'^%d+') if v~=ARGV[1] then return c end elseif ARGV[1]~='0' then return 'gone' end local n=tostring(tonumber(ARGV[1])+1) redis.call('SET',KEYS[1],n..':'..ARGV[2],'EX',ARGV[3]) return 'ok:'..n`;
const redis = async cmd => { const r = await fetch(URL_(), { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN(), 'content-type': 'application/json' }, body: JSON.stringify(cmd) }); const j = await r.json(); if (!r.ok || j.error) throw new Error('store'); return j.result; };
const say = (status, body) => new Response(body ? JSON.stringify(body) : null, { status, headers: { 'cache-control': 'no-store', ...(body ? { 'content-type': 'application/json' } : {}) } });
const block = s => { const i = s.indexOf(':'); return { v: +s.slice(0, i), d: s.slice(i + 1) }; };

/* a gentle limit per address, kept in memory */
const seen = new Map(), busy = ip => { const t = Math.floor(Date.now() / 60000), e = seen.get(ip); if (seen.size > 5000) seen.clear(); if (!e || e.t !== t) { seen.set(ip, { t, n: 1 }); return false; } return ++e.n > 120; };

async function handle(req) {
  const q = new URL(req.url, 'https://x').searchParams, id = q.get('id') || '', ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'none', site = req.headers.get('sec-fetch-site');
  if (!/^[\w-]{43}$/.test(id)) return say(400); if (site && site !== 'same-origin') return say(403); if (busy(ip)) return say(429); if (!URL_() || !TOKEN()) return say(501);
  const key = 'fam:' + id;
  try {
    if (req.method === 'GET') { const s = await redis(['GETEX', key, 'EX', KEEP]); if (!s) return say(404); const b = block(s); return q.get('v') === String(b.v) ? say(204) : say(200, b); }
    if (req.method === 'DELETE') { await redis(['DEL', key]); return say(200, { ok: true }); }
    const text = await req.text(); if (text.length > MAX) return say(413); let b; try { b = JSON.parse(text); } catch { return say(400); }
    if (typeof b?.d !== 'string' || !/^[\w-]{30,}$/.test(b.d) || !(b.base === null || Number.isInteger(b.base) && b.base > 0)) return say(400);
    if (b.base === null) { const day = 'new:' + new Date().toISOString().slice(0, 10) + ':' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + TOKEN())))].slice(0, 9).map(x => x.toString(16).padStart(2, '0')).join(''); if (await redis(['INCR', day]) === 1) await redis(['EXPIRE', day, 86400]); else if (+await redis(['GET', day]) > NEW_PER_DAY) return say(429); }
    const r = await redis(['EVAL', SAVE, 1, key, String(b.base ?? 0), b.d, KEEP]);
    return r === 'gone' ? say(404) : r.startsWith('ok:') ? say(200, { v: +r.slice(3) }) : say(409, block(r));
  } catch { return say(503); }
}
export const GET = handle, PUT = handle, DELETE = handle;
