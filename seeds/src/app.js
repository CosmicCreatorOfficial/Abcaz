import { PLANTS, scene, plant, stage, spot, skyTone, earth } from './plants.js';
import { understand, suggest, preview, check, EXAMPLES } from './ideas.js';
import * as store from './store.js';

const $ = id => document.getElementById(id), main = $('main'), garden = $('garden'), nav = $('nav'), sheet = $('sheet'), toast = $('toast'), spoken = $('spoken');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (n, one, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const day = (d, how) => new Date(+d.slice(0, 4), d.slice(5, 7) - 1, +d.slice(8), 12).toLocaleDateString('en-US', how || { weekday: 'long', month: 'long', day: 'numeric' });
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = { back: icon('<path d="m15 5-7 7 7 7"/>'), next: icon('<path d="m9 5 7 7-7 7"/>'), x: icon('<path d="M6 6l12 12M18 6 6 18"/>'), tick: icon('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), today: icon('<path d="M12 3c4 5 6 7.800 6 11a6 6 0 0 1-12 0c0-3.200 2-6 6-11z"/>'), garden: icon('<path d="M12 21v-9M12 14c-5 0-7-3-7-7 5 0 7 3 7 7zM12 12c0-4 2-7 7-7 0 4-2 7-7 7z"/>'), set: icon('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>') };

let S = store.load(), now = store.today(), view = now, writing = null, swapped = {}, stale = false, draft = { seeds: [], minutes: 10 };
try { draft = { ...draft, ...JSON.parse(sessionStorage.draft || '{}') }; } catch { }
const keepDraft = () => { try { sessionStorage.draft = JSON.stringify(draft); } catch { } };
const live = () => S ? S.seeds.filter(s => !s.ended) : [];
const wait = ms => new Promise(r => setTimeout(r, ms)), still = matchMedia('(prefers-reduced-motion: reduce)');

/* every change goes through here */
function change(fn) {
  const r = store.update(fn); S = r.state;
  trouble(); if (r.why === 'gone' || r.why === 'replaced') { say('Your garden was changed in another tab.'); view = now; writing = null; setTimeout(() => { close(); show(true); }); throw { handled: true }; }
  return r.ok;
}
/* stays on the screen for as long as nothing can be saved */
const cant = () => ['full', 'blocked'].includes(store.problem());
function trouble() { const on = S && cant(), el = $('stuck'), html = on ? '<p>This browser can’t save right now. What you do here will be lost when you close the page.</p><button data-a="backup">Save a backup</button>' : ''; if (el.innerHTML !== html) el.innerHTML = html; }
function say(text, action, fn) {
  clearTimeout(say.t); toast.innerHTML = esc(text) + (action ? `<button>${esc(action)}</button>` : ''); if (action) toast.querySelector('button').onclick = () => { toast.innerHTML = ''; fn(); };
  say.t = setTimeout(() => { toast.innerHTML = ''; }, action ? 9000 : 5000);
}

/* ---------- today's actions ---------- */
const before = (id, date) => Object.keys(S.days).filter(d => d < date && S.days[d][id]).sort();
/* gap: days since this goal's last finished action. plain: no general advice, so that only one goal a day gets some */
const ask = (s, date, skip = 0, plain = false, others = Object.entries(S.days[date] || {}).filter(([id]) => id !== s.id).map(([, e]) => e.t)) => {
  const past = before(s.id, date), did = past.filter(d => S.days[d][s.id].done), r = suggest({ goal: s.text, date: date < s.start ? s.start : date, start: s.start, minutes: S.minutes, count: did.length, recent: [...past.slice(-30).map(d => S.days[d][s.id].t), ...others], own: own(s.id, date), skip, plain, gap: Math.max(0, store.daysBetween(did.at(-1) || s.start, date)) });
  return [{ t: r.t, w: r.why ? r.why.replace(/([^.!?…])$/, '$1.') : '', m: r.m, by: 'idea', s: skip, done: false }, !!r.g];
};
/* what they wrote themselves for this goal: we bring it back when we know little about a goal */
const own = (id, date) => [...new Set(Object.keys(S.days).filter(d => d < date && S.days[d][id]?.by === 'you').sort().map(d => S.days[d][id].t))].slice(-20);
const askAll = (list, date) => { let general = false; const taken = Object.values(S.days[date] || {}).filter(e => e.done || e.by === 'you').map(e => e.t); return list.map(s => { const [e, g] = ask(s, date, 0, general, taken); general ||= g; taken.push(e.t); return [s.id, e]; }); };
const growing = date => S.seeds.filter(s => s.ended ? s.start <= date && s.ended > date : s.start <= date || date >= now); /* a goal planted today counts today, even if a flight or a wrong clock turned the date back */
function fill(date) { const need = growing(date).filter(s => !S.days[date]?.[s.id]); if (need.length) { const got = askAll(need, date); change(st => { st.days[date] ||= {}; for (const [id, e] of got) st.days[date][id] = e; }); } }
/* new wording for what isn't done yet, after a goal or the time changes */
const refresh = ids => { const d = S.days[now] || {}, got = askAll(live().filter(s => d[s.id] && !d[s.id].done && d[s.id].by === 'idea' && (!ids || ids.includes(s.id))), now); if (got.length) change(st => { for (const [id, e] of got) st.days[now][id] = e; }); };

/* ---------- the garden on top ---------- */
let sceneKey = '', growTimer;
function paint({ seeds, title, sub = '', watered = [], links = false }) {
  if (!garden.querySelector('.head')) garden.innerHTML = '<svg></svg><div class="head"></div><div class="spots"></div>';
  const head = `<h1${title.length > 48 ? ' class="long"' : ''}>${title}</h1>${sub ? `<p>${sub}</p>` : ''}`, el = garden.querySelector('.head'); if (el.innerHTML !== head) el.innerHTML = head;
  /* the plants leave the top 35% of the sky free, so the garden grows until the heading fits in there */
  garden.style.height = ''; const fit = Math.min(Math.ceil((el.offsetHeight + 4) / .35), 760); if (fit > garden.clientHeight) garden.style.height = fit + 'px';
  const w = garden.clientWidth, h = garden.clientHeight, d = new Date(), hour = d.getHours() + d.getMinutes() / 60, tone = skyTone(hour), key = JSON.stringify([w, h, Math.round(hour * 2), tone, seeds, watered]);
  document.documentElement.style.setProperty('--earth', earth(hour)); document.documentElement.style.setProperty('--sky', tone === 'dark' ? '#ffffff' : '#10231a');
  if (key !== sceneKey) { sceneKey = key; garden.querySelector('svg').outerHTML = scene(seeds, { hour, month: d.getMonth() + 1, width: w, height: h, watered }); }
  garden.querySelector('.spots').innerHTML = links ? seeds.map((s, i) => `<a class="spot" href="#goal/${s.id}" style="left:${spot(i, seeds.length) * 100}%" aria-label="${esc(s.text)}, ${esc(stage(s.count).toLowerCase())}"></a>`).join('') : '';
}
const noGarden = () => { clearInterval(growTimer); garden.innerHTML = ''; garden.style.height = ''; sceneKey = ''; };
const mine = () => live().map(s => ({ id: s.id, text: s.text, plant: s.plant, count: store.count(S, s.id) }));

/* ---------- pages ---------- */
const pages = {
  welcome() {
    const kinds = ['tomato', 'sunflower', 'lavender'], at = c => paint({ seeds: kinds.map((p, i) => ({ id: 'w' + i, plant: p, count: Math.round(c * [300, 365, 330][i]) })), title: 'Three big goals, one small action a day' });
    clearInterval(growTimer); if (still.matches || pages.grown) at(1); else { let n = 0; at(0); growTimer = setInterval(() => { n++; at((n / 34) ** 1.6); if (n >= 34) { clearInterval(growTimer); pages.grown = true; } }, 90); }
    return `<section class="center stack"><p class="lead">You choose up to three goals for the year. Each day, every goal gets one small action, and each one you finish waters that plant.</p>
      <a class="btn" href="#plant/1">${draft.seeds.length ? 'Carry on planting' : 'Plant my goals'}</a><p class="soft">Free, with no account. Your goals stay on this device.</p></section>
      <section class="card stack"><h2>A day in your garden</h2>${[['Run a 10K', 'tomato'], ['Learn Spanish', 'sunflower'], ['Save $2,000', 'lavender']].map(([goal, p]) => `<div class="act" style="--c:${PLANTS[p].color}"><span class="tick" aria-hidden="true">${I.tick}</span><div><p class="for"><i></i>${goal}</p><h3>${esc(suggest({ goal, date: '2027-03-09', start: '2027-01-02', minutes: 10, count: 40, recent: [], skip: 0 }).t)}</h3></div></div>`).join('')}
      <p class="dim">The ideas follow the goals you type. Don’t like one? Ask for another, or write your own.</p></section>
      <p class="center"><a class="lnk" href="#how">Why it works this way</a><br><button class="lnk" data-a="restore">I already have a garden</button></p>`;
  },
  plant(step) {
    if (step === 'time') return pages.time();
    const i = Math.min(Math.max(+step || 1, 1), 3, draft.seeds.length + 1) - 1, cur = draft.seeds[i] || { text: '', plant: free(draft.seeds) };
    paint({ seeds: preview3(i, cur), title: ['What’s your first big goal?', 'And your second?', 'One more?'][i], sub: `For ${store.gardenYear(now)}` });
    return `<div class="steps" role="img" aria-label="Goal ${i + 1} of 3">${[0, 1, 2].map(k => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
      <form class="card stack" data-f="goal" data-i="${i}" novalidate>${goalFields(cur, i, true)}
      <button class="btn wide">Next</button></form>
      <div class="row end"><a class="lnk" href="${i ? '#plant/' + i : '#'}">Back</a>${i ? `<button class="lnk" data-a="enough" data-i="${i}">${i === 1 ? 'One goal is enough' : 'Two goals are enough'}</button>` : ''}</div>`;
  },
  time() {
    if (!draft.seeds.length) { location.replace('#plant/1'); return ''; }
    paint({ seeds: draft.seeds.map((s, i) => ({ id: 'd' + i, plant: s.plant, count: 1 })), title: 'How long for each goal?', sub: 'Every day, so start small' });
    return `<form class="card stack" data-f="start">${minutesField(draft.minutes)}<div class="stack" id="first">${firstDays()}</div><button class="btn wide">Plant my garden</button></form><p><a class="lnk" href="#plant/${draft.seeds.length}">Back</a></p>`;
  },
  today() {
    if (view > now || !growing(view).length) view = now; fill(view); const list = growing(view), e = S.days[view] || {}, left = list.filter(s => !e[s.id]?.done).length, is = view === now;
    if (!list.length) { paint({ seeds: [], title: 'Room for something new', sub: day(now) }); return turn() || `<section class="card stack center"><p>Your garden has space. What would you like to grow next?</p><p><button class="btn" data-a="add">Plant a goal</button></p></section>`; }
    const last = Object.keys(S.days).filter(d => d < now && Object.values(S.days[d]).some(x => x.done)).sort().at(-1), away = is && left === list.length && last && store.daysBetween(last, now) > 3;
    const first = is && !Object.keys(S.days).some(d => d < now);
    paint({ seeds: mine(), links: true, watered: list.filter(s => e[s.id]?.done).map(s => s.id), title: is ? left === 0 ? 'All watered for today' : first ? 'Your garden is planted' : away ? 'Welcome back' : hello() : day(view, { weekday: 'long' }), sub: is ? left === 0 ? 'See you tomorrow.' : away ? 'Your plants waited for you.' : day(now) : day(view, { month: 'long', day: 'numeric' }) });
    const prev = store.addDays(view, -1), can = prev >= store.addDays(now, -6) && growing(prev).length;
    return `${turn()}<div class="daybar"><button class="ico" data-a="day" data-d="-1" aria-label="The day before" ${can ? '' : 'disabled'}>${I.back}</button><h2>${is ? left ? num(left, 'small action') + (left < list.length ? ' left' : ' today') : 'Today’s actions' : is ? '' : 'Did you do these?'}</h2><button class="ico" data-a="day" data-d="1" aria-label="The next day" ${is ? 'disabled' : ''}>${I.next}</button></div>
      ${list.map(s => card(s, e[s.id])).join('')}
      ${is && first && left ? '<p class="soft center">Tap the circle when you’ve done one.</p>' : ''}${is && !left ? `<p class="center">${esc(closing())}</p>` : ''}${is && nudge() || ''}`;
  },
  garden(y) {
    const year = +y || +now.slice(0, 4), all = Object.keys(S.days), from = Math.min(+S.start.slice(0, 4), ...all.map(d => +d.slice(0, 4))), total = S.seeds.reduce((n, s) => n + store.count(S, s.id), 0), run = store.streak(S), ended = S.seeds.filter(s => s.ended), won = ended.filter(s => s.won), old = ended.filter(s => !s.won);
    paint({ seeds: mine(), links: true, title: 'Your garden', sub: total ? num(total, 'action') + ' done so far' : 'Everything starts as a seed' });
    return `<section class="card list">${live().map(s => plot(s)).join('')}${live().length < 3 ? '<button class="set" data-a="add">Plant another goal<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>' : ''}</section>
      ${won.length ? `<section class="card"><h2>Goals you reached</h2><ul class="list">${won.map(s => `<li class="won">${plant(s.plant, 365, { size: 72 })}<div><b>${esc(s.text)}</b><p class="dim">${day(s.ended, { month: 'long', day: 'numeric', year: 'numeric' })}, after ${num(store.count(S, s.id), 'action')}</p></div></li>`).join('')}</ul></section>` : ''}
      <section class="card stack"><div class="row end"><h2>${year}</h2><span>${year > from ? `<a class="lnk" href="#garden/${year - 1}">${year - 1}</a>` : ''} ${year < +now.slice(0, 4) ? `<a class="lnk" href="#garden/${year + 1}">${year + 1}</a>` : ''}</span></div>
      <p class="dim">${run > 1 ? `${num(run, 'day')} in a row with at least one action.` : 'Each square is a day. Darker green means more of that day’s actions were done.'}</p>${calendar(year)}<div class="key dim" aria-hidden="true"><span><i style="background:var(--paper2)"></i>None yet</span><span><i style="background:#a9cf8f"></i>Some</span><span><i style="background:#1f6b43"></i>All</span></div></section>
      ${old.length ? `<section class="card list"><h2>Earlier goals</h2><ul>${old.map(s => `<li><b>${esc(s.text)}</b><p class="dim">${num(store.count(S, s.id), 'action')}, ${day(s.start, { month: 'short', day: 'numeric', ...(s.start.slice(0, 4) !== s.ended.slice(0, 4) ? { year: 'numeric' } : {}) })} to ${day(s.ended, { month: 'short', day: 'numeric', year: 'numeric' })}</p></li>`).join('')}</ul></section>` : ''}`;
  },
  goal(id, all) {
    clearInterval(growTimer); const s = S.seeds.find(x => x.id === id && !x.ended); if (!s) { location.replace('#garden'); return ''; }
    const c = store.count(S, id), done = Object.keys(S.days).filter(d => S.days[d][id]?.done).sort().reverse(), st = stage(c); let more = 0; if (c < 365) while (stage(c + more) === st && c + more < 365) more++;
    paint({ seeds: [{ id, plant: s.plant, count: c }], title: esc(s.text), sub: `${esc(st)}, ${num(c, 'action')} done`, watered: S.days[now]?.[id]?.done ? [id] : [] });
    const past = before(id, store.addDays(now, 1)), ahead = preview({ goal: s.text, date: store.addDays(now, 1), start: s.start, minutes: S.minutes, count: c, recent: past.slice(-30).map(d => S.days[d][id].t) }, 4);
    return `<p><a class="lnk" href="#garden">${'Back to the garden'}</a></p><section class="card stack center"><p>${c < 365 ? `${num(more, 'more action')} until it’s ${next(stage(c + more))}.` : 'It’s full grown. Every action from here is extra sunshine.'}</p>
      <div class="row"><button class="btn" data-a="edit" data-id="${id}">Edit</button><button class="lnk" data-a="reached" data-id="${id}">I reached this goal</button><button class="lnk" data-a="swap" data-id="${id}">Swap for a new goal</button></div></section>
      <section class="card tight"><h2>${s.why ? 'Why it matters' : 'Why does it matter to you?'}</h2>${s.why ? `<p>${esc(s.why)}</p>` : `<p class="dim">A reason in your own words helps on slow days.</p><button class="lnk" data-a="edit" data-id="${id}" data-to="why">Add a reason</button>`}</section>
      <section class="card"><h2>Coming up</h2><p class="dim">Ideas for the next few days. You can change each one on its day.</p><ul class="list">${ahead.map((a, i) => `<li><span class="dim">${i ? day(store.addDays(now, i + 1), { weekday: 'long' }) : 'Tomorrow'}</span><br>${esc(a.t)}</li>`).join('')}</ul></section>
      ${done.length ? `<section class="card"><h2>Done so far</h2><ul class="list">${done.slice(0, all ? undefined : 7).map(d => `<li><span class="dim">${d === now ? 'Today' : day(d, { weekday: 'short', month: 'short', day: 'numeric' })}</span><br>${esc(S.days[d][id].t)}</li>`).join('')}</ul>${done.length > 7 && !all ? `<a class="lnk" href="#goal/${id}/all">Show all ${done.length}</a>` : ''}</section>` : ''}`;
  },
  settings() {
    noGarden(); const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>', row = (a, t, d) => `<button class="set" data-a="${a}"><span>${t}<small>${d}</small></span>${arrow}</button>`;
    return `<h1>Settings</h1><section class="card"><form data-f="minutes">${minutesField(S.minutes)}</form></section>
      <section class="card">${row('remind', 'Daily reminder', S.remind ? `You made a reminder file for ${clock(S.remind)}` : 'Put one in your own calendar')}${row('move', 'Use it on another device', 'Copy your garden with a private link')}${row('backup', 'Save a backup', 'A small file with everything in it')}${row('restore', 'Bring back a garden', 'From a backup file or link')}</section>
      <section class="card"><a class="set" style="color:inherit;text-decoration:none" href="#how"><span>Why it works this way<small>The thinking behind three goals and small steps</small></span>${arrow}</a>${row('wipe', 'Start over', 'Erase this garden from this device')}</section>
      <section class="tight"><h2>Your privacy</h2><p class="soft">Your goals and everything you do here are saved only in this browser. Nothing you type is sent to us or anyone else, and there’s no tracking or advertising. That also means we can’t bring a lost garden back.</p><p class="soft">Browsers can erase saved data, for example when you clear your history. Safari on iPhone and Mac also does it when you don’t open a site for about a week. Save a backup now and then. On an iPhone you can also add Three Seeds to your Home Screen, which Safari’s one-week rule doesn’t touch. The Home Screen copy starts empty, so bring your garden over with “Use it on another device”.</p></section>`;
  },
  how() {
    noGarden(); const back = S ? '#settings' : '#';
    return `<p><a class="lnk" href="${back}">Back</a></p><h1>Why it works this way</h1><section class="card stack">${[['Only three goals', 'Every goal needs your time and attention. With three, each one gets some every day.'], ['One small action a day', 'A big goal is hard to start. Ten minutes isn’t, and starting is usually the hardest part.'], ['Picked for you', 'Deciding what to do takes energy. An idea is waiting each morning, based on the goal you typed and how far along you are. The ideas are written in advance and chosen on your device, so change any that don’t fit.'], ['Plants that wait', 'Everyone misses days. Your plants never wilt or shrink. They stay as they are until you’re back. If you’ll be away for more than a week, save a backup in Settings first, because some browsers clear saved data.'], ['A year you can see', 'One day of effort looks like nothing. In the garden you can watch the days add up.']].map(([a, b]) => `<div class="tight"><h2>${a}</h2><p>${b}</p></div>`).join('')}</section><section class="tight"><h2>Good to know</h2><p class="soft">The ideas are general suggestions, not medical, legal or financial advice. If a goal is about your health, check big changes with a doctor first.</p></section>${S ? '' : '<p class="center"><a class="btn" href="#plant/1">Plant my goals</a></p>'}`;
  }
};
const hello = () => { const h = new Date().getHours(); return h < 5 ? 'Still up?' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const closing = () => ['Small steps, and they all count.', 'That’s another day in the soil.', 'Nicely done. Enjoy the rest of your day.', 'Your garden is a little taller now.'][[...now].reduce((a, c) => a + c.charCodeAt(0), 0) % 4];
const clock = t => new Date(2027, 0, 1, +t.slice(0, 2), +t.slice(3)).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const next = st => ({ Seed: 'a seed', Sprout: 'a sprout', Seedling: 'a seedling', 'Young plant': 'a young plant', 'In bud': 'in bud', 'In bloom': 'in bloom', 'Full grown': 'full grown' })[st] || st.toLowerCase();
const free = list => Object.keys(PLANTS).find(p => !list.some(s => s.plant === p)) || 'sunflower';
const preview3 = (i, cur) => { const l = draft.seeds.slice(0, 3).map(s => ({ ...s })); l[i] = { ...cur, plant: cur.plant }; return l.map((s, k) => ({ id: 'd' + k, plant: s.plant, count: k === i ? 0 : 1 })); };

/* ---------- pieces ---------- */
const card = (s, e) => `<article class="card act ${e.done ? 'done' : ''}" style="--c:${PLANTS[s.plant]?.color}${!e.done && writing !== s.id && swapped[s.id]?.d === view ? `;min-height:${swapped[s.id].h}px` : ''}" data-id="${s.id}"><button class="tick" data-a="tick" data-id="${s.id}" aria-pressed="${!!e.done}" aria-label="Done: ${esc(e.t)}">${I.tick}</button>
  <div class="body"><div class="top"><a class="for" style="color:var(--dim);text-decoration:none" href="#goal/${s.id}"><i></i><span>${esc(s.text)}</span></a>${!e.done && writing !== s.id && swapped[s.id]?.d === view ? `<button class="lnk" data-a="unswap" data-id="${s.id}">Go back</button>` : ''}</div><h2>${esc(e.t)}</h2>${!e.done && e.w ? `<p class="why dim">${esc(e.w)}</p>` : ''}
  ${e.done || writing === s.id ? '' : `<div class="row">${e.by === 'you' ? `<button class="lnk" data-a="write" data-id="${s.id}">Edit</button><button class="lnk" data-a="another" data-id="${s.id}">Suggest one</button>` : `<button class="lnk" data-a="another" data-id="${s.id}">Another idea</button><button class="lnk" data-a="write" data-id="${s.id}">Write my own</button>`}</div>`}</div>
  ${writing === s.id ? `<form data-f="own" data-id="${s.id}" class="tight"><label for="own">${view === now ? 'Your small action for today' : 'What you did that day'}</label><input id="own" type="text" maxlength="200" autocomplete="off" value="${e.by === 'you' ? esc(e.t) : ''}"><div class="row"><button class="btn">Save</button><button type="button" class="lnk" data-a="nowrite">Cancel</button></div></form>` : ''}</article>`;
const plot = s => { const c = store.count(S, s.id); return `<a class="set" style="color:inherit;text-decoration:none" href="#goal/${s.id}"><span class="plot">${plant(s.plant, c, { size: 104 })}<span><b>${esc(s.text)}</b><span class="dim" style="font-weight:400">${esc(stage(c))}, ${num(c, 'action')}</span></span>${I.next}</span></a>`; };
const minutesField = v => `<fieldset class="mins-f"><legend>Minutes a day, for each goal</legend><div class="mins">${[5, 10, 20].map(m => `<label><input type="radio" name="minutes" value="${m}" ${m === v ? 'checked' : ''}><span>${m} min</span></label>`).join('')}</div></fieldset>`;
/* the first day, and a later one where the chosen minutes show */
const firstDays = () => { const at = (s, n) => suggest({ goal: s.text, date: store.addDays(now, n), start: now, minutes: draft.minutes, count: n, recent: [], skip: 0 }).t, later = s => { for (let n = 18; n < 40; n++) { const t = at(s, n); if (new RegExp(`\\b${draft.minutes}\\b.*\\bmin`).test(t)) return t; } return at(s, 24); }, list = f => `<ul class="list">${draft.seeds.map(s => `<li><span class="dim">${esc(s.text)}</span><br>${esc(f(s))}</li>`).join('')}</ul>`; const rare = draft.seeds.filter(s => understand(s.text).kind === 'general'); return `${rare.length ? `<p class="dim">We have fewer ideas for ${rare.map(s => `“${esc(s.text)}”`).join(' and ')}. Write your own steps when you can, and we’ll bring them back to you.</p>` : ''}<div><h2>Your first day</h2>${list(s => at(s, 0))}</div><div><h2>A few weeks in</h2>${list(later)}</div><p class="dim">Do these miss what you meant? Go back and say the goal in simpler words.</p>`; };
const goalFields = (s, i = 0, examples) => `<div><label for="g-text">My goal</label><input id="g-text" type="text" maxlength="120" autocomplete="off" autocapitalize="sentences" value="${esc(s.text)}" placeholder="Run a 10K" aria-describedby="g-hint"><p class="hint" id="g-hint" role="alert"></p></div>
  ${examples ? `<div><p class="dim" style="margin-bottom:8px">Or start from one of these</p><div class="chips">${EXAMPLES.slice(i * 4, i * 4 + 4).map(x => `<button type="button" class="chip" data-a="example" data-t="${esc(x.text)}" data-p="${x.plant}">${esc(x.text)}</button>`).join('')}</div></div>` : ''}
  <fieldset><legend>Grow it as</legend><div class="packets">${Object.entries(PLANTS).map(([k, p]) => `<label><input type="radio" name="plant" value="${k}" ${k === s.plant ? 'checked' : ''}><span>${plant(k, 220, { size: 88 })}${esc(p.name)}</span></label>`).join('')}</div></fieldset>`;
const calendar = y => `<div class="year">${Array.from({ length: 12 }, (_, m) => { const n = new Date(y, m + 1, 0).getDate(), lead = new Date(y, m, 1).getDay(); let acts = 0, on = 0; const cells = Array.from({ length: n }, (_, i) => { const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`, e = Object.values(S.days[k] || {}), d = e.filter(x => x.done).length; acts += d; on += !!d; return `<i class="${d ? 'l' + Math.ceil(3 * d / e.length) : ''}${k === now ? ' now' : ''}"></i>`; }).join(''), name = new Date(y, m, 1).toLocaleDateString('en-US', { month: 'long' }); return `<div class="month" role="img" aria-label="${name}: ${acts ? `${num(acts, 'action')} on ${num(on, 'day')}` : 'nothing yet'}"><h3 aria-hidden="true">${name}</h3><div>${'<i class="no"></i>'.repeat(lead)}${cells}</div></div>`; }).join('')}</div>`;
/* a new calendar year has begun */
const turn = () => { const y = store.gardenYear(S.start); return now.slice(0, 4) > y ? `<section class="card stack"><div class="tight"><h2>Your ${y} garden is complete</h2><p>${num(Object.entries(S.days).filter(([d]) => d >= S.start && d.slice(0, 4) <= y).reduce((n, [, e]) => n + Object.values(e).filter(x => x.done).length, 0), 'action')} done. It stays in your garden to look back on.</p></div><div class="row"><button class="btn" data-a="newyear">Plant new goals</button><button class="lnk" data-a="keepgoing">Keep growing these</button></div></section>` : ''; };
/* Safari erases what a site saved after a week of use without a visit, except for sites on the home screen */
const safari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent) && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
const asked = { get at() { try { return localStorage.getItem('seeds-asked') || ''; } catch { return now; } }, now() { try { localStorage.setItem('seeds-asked', now); } catch { } } };
const nudge = () => Object.keys(S.days).length >= 3 && !cant() && (!asked.at || asked.at > now || store.daysBetween(asked.at, now) >= 30) ? `<div class="note"><p>${safari ? 'Your garden lives only in this browser, and Safari may erase it if you don’t open it for a week. Save a backup now and then.' : 'Your garden lives only in this browser. A backup keeps it safe if you lose this device or clear your browser.'}</p><div class="row"><button class="lnk" data-a="backup">Save a backup</button><button class="lnk" data-a="nobackup">Not now</button></div></div>` : '';

/* ---------- sheets ---------- */
let opener;
function open(title, html) { opener = document.activeElement; sheet.innerHTML = `<div class="in"><div class="top"><h2 id="sheet-h" tabindex="-1">${title}</h2><button class="ico" data-a="close" aria-label="Close">${I.x}</button></div><div class="stack">${html}</div></div>`; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; $('sheet-h').focus(); }
const close = () => { if (sheet.open) sheet.close(); };
sheet.addEventListener('close', () => { sheet.innerHTML = ''; if (stale && main.dataset.page !== 'plant') { stale = false; show(); } if (opener?.isConnected) opener.focus({ preventScroll: true }); });
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); };
const goalSheet = (title, s, kind) => open(title, `<form class="stack" data-f="${kind}" data-id="${s.id || ''}" novalidate>${goalFields(s)}${kind === 'edit' ? `<div><label for="g-why">Why it matters to you (optional)</label><textarea id="g-why" rows="2" maxlength="300">${esc(s.why)}</textarea></div>` : ''}<button class="btn wide">${kind === 'edit' ? 'Save' : 'Plant it'}</button></form>`);

/* ---------- what buttons do ---------- */
const put = (id, e) => { change(st => { st.days[view][id] = e; }); show(); main.querySelector(`[data-a=another][data-id="${id}"]`)?.focus({ preventScroll: true }); spoken.textContent = e.t; };
const A = {
  close, day(b) { view = store.addDays(view, +b.dataset.d); writing = null; show(); },
  tick(b) {
    if (!S.days[view]?.[b.dataset.id]) return show(); const id = b.dataset.id, was = store.count(S, id), on = !S.days[view][id].done; change(st => { st.days[view][id].done = on; }); writing = null; show(); main.querySelector(`.tick[data-id="${id}"]`)?.focus({ preventScroll: true });
    if (on && view === now && growing(now).every(x => S.days[now][x.id]?.done)) scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
    const s = S.seeds.find(x => x.id === id), to = stage(store.count(S, id)); if (on && to !== stage(was)) say(to === 'Sprout' ? `Your ${PLANTS[s.plant].name.toLowerCase()} has sprouted.` : `Your ${PLANTS[s.plant].name.toLowerCase()} is now ${next(to)}.`); else if (on && navigator.vibrate) try { navigator.vibrate(12); } catch { }
  },
  another(b) { const id = b.dataset.id, e = S.days[view][id], s = S.seeds.find(x => x.id === id), [n] = ask(s, view, ((e.s || 0) + 1) % 100, true); const had = swapped[id]; swapped[id] = { d: view, e: had?.d === view && had.e.by === 'you' ? had.e : { ...e }, h: Math.ceil(b.closest('.act').getBoundingClientRect().height) }; put(id, n); },
  unswap(b) { const id = b.dataset.id, { e } = swapped[id], s = S.days[view][id].s; delete swapped[id]; put(id, { ...e, s }); },
  write(b) { writing = b.dataset.id; show(); $('own')?.focus({ preventScroll: true }); $('own')?.form.scrollIntoView({ block: 'nearest' }); }, nowrite() { const id = writing; writing = null; show(); main.querySelector(`[data-a=write][data-id="${id}"]`)?.focus(); },
  example(b) { const f = b.closest('form'); $('g-text').value = b.dataset.t; f.querySelector(`[value=${b.dataset.p}]`)?.click(); $('g-hint').textContent = ''; f.querySelector('.btn').focus({ preventScroll: true }); f.querySelector('.btn').scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' }); },
  enough(b) { draft.seeds = draft.seeds.slice(0, +b.dataset.i); keepDraft(); location.hash = '#plant/time'; },
  add() { goalSheet('Plant another goal', { text: '', plant: free(live()) }, 'add'); },
  edit(b) { goalSheet('Edit this goal', S.seeds.find(s => s.id === b.dataset.id), 'edit'); if (b.dataset.to) $('g-why').focus(); },
  swap(b) { const s = S.seeds.find(x => x.id === b.dataset.id); goalSheet('Swap for a new goal', { id: s.id, text: '', plant: free(live()) }, 'swap'); sheet.querySelector('form').insertAdjacentHTML('afterbegin', `<p class="dim">“${esc(s.text)}” moves to your earlier goals, with everything you did for it.</p>`); },
  reached(b) { const s = S.seeds.find(x => x.id === b.dataset.id); open('You reached it?', `<p>“${esc(s.text)}” will be marked as reached and kept in your garden${store.count(S, s.id) ? `, with the ${num(store.count(S, s.id), 'action')} that got you there` : ''}. That makes space for something new.</p><button class="btn wide" data-a="won" data-id="${s.id}">Yes, I did it</button><button class="lnk" data-a="close">Not yet</button>`); },
  won(b) { const id = b.dataset.id, old = structuredClone(S.seeds.find(s => s.id === id)); change(st => { Object.assign(st.seeds.find(s => s.id === id), { ended: now, won: true }); }); close(); go('#garden'); say('Well done. That’s a big one.', 'Undo', () => { if (live().length < 3) { change(st => { const s = st.seeds.find(x => x.id === id); s.ended = null; delete s.won; }); show(); } }); },
  remind() { open('Daily reminder', `<p>This adds a reminder to the calendar on your phone or computer, every day until the end of the year.</p><form class="stack" data-f="remind"><div><label for="r-time">Time</label><input id="r-time" type="time" required value="${S.remind || '08:00'}"></div><button class="btn wide">Add to my calendar</button></form><p class="dim">To stop it, delete the event in your calendar.</p>`); },
  async move() {
    let url = null; try { url = await store.moveLink(S); } catch { } if (!url) return open('Use it on another device', '<p>Your browser can’t make a link for this garden. Save a backup instead, and open it on the other device.</p><button class="btn wide" data-a="backup">Save a backup</button>');
    A.url = url; open('Use it on another device', `<p>Open this link on the other device. It makes a copy of your garden as it is now. The two don’t stay in step by themselves, so open a new link whenever you switch.</p><p class="dim">The link holds your goals, so only send it to yourself.</p><button class="btn wide" data-a="copy">Copy the link</button>${navigator.share ? '<button class="lnk" data-a="share">Send it another way</button>' : ''}`);
  },
  async copy(b) { try { await navigator.clipboard.writeText(A.url); b.textContent = 'Copied'; } catch { b.insertAdjacentHTML('afterend', `<textarea readonly rows="4" aria-label="Your link">${esc(A.url)}</textarea>`); b.remove(); } },
  async share() { try { await navigator.share({ url: A.url }); } catch { } },
  backup() { download(`three-seeds-${now}.json`, store.backup(S), 'application/json'); asked.now(); close(); show(); say('Your backup is in your downloads.'); },
  nobackup() { asked.now(); show(); },
  restore() { open(S ? 'Bring back a garden' : 'I already have a garden', `${S ? '<p>This replaces the garden on this device.</p>' : '<p>Gardens live on the device they were planted on. To bring yours here, open Settings on that device and choose “Use it on another device” or “Save a backup”.</p>'}<form class="stack" data-f="paste" novalidate><div><label for="p-link">Paste your link</label><input id="p-link" type="text" autocomplete="off" aria-describedby="p-hint"><p class="hint" id="p-hint" role="alert"></p></div><button class="btn wide">Open it</button></form><div><label for="p-file">Or choose a backup file</label><input id="p-file" type="file" accept=".json,application/json"></div>`); },
  wipe() { open('Start over?', `<p>This erases your goals and everything you’ve done from this device. We can’t bring it back.</p><button class="btn wide" data-a="backup">Save a backup first</button><button class="lnk" data-a="wipenow">Erase it all</button>`); },
  wipenow() { const old = store.backup(S); store.clear(); S = null; draft = { seeds: [], minutes: 10 }; keepDraft(); close(); go('#'); say('Your garden was erased.', 'Undo', () => { S = store.replace(store.restore(old)).state; go('#today'); }); },
  keepgoing() { change(st => { st.start = now; st.remind = null; }); show(); }, newyear() { draft = { seeds: [], minutes: S.minutes }; keepDraft(); location.hash = '#plant/1'; },
  reload() { location.reload(); },
  useit() { take(...A.found); }
};
const take = (st, link) => { const had = S && S.plan !== st.plan || S && !link ? store.backup(S) : null; S = (link ? store.bring(st) : store.replace(st)).state; store.persist(); now = store.today(); view = now; close(); go('#today'); if (had) say('Your garden is here.', 'Undo', () => { S = store.replace(store.restore(had)).state; show(true); }); else say('Your garden is here.'); };
const offer = (st, link) => { if (!S) return take(st, link); A.found = [st, link]; if (link && st.plan && st.plan === S.plan) return open('Add this to your garden?', '<p>This link is a copy of the garden you already have here. Everything done in either one will be kept.</p><button class="btn wide" data-a="useit">Add it</button><button class="lnk" data-a="close">Not now</button>'); open('Replace this garden?', `<p>The one you’re opening has ${num(st.seeds.filter(s => !s.ended).length, 'goal')} and ${num(st.seeds.reduce((n, s) => n + store.count(st, s.id), 0), 'action')} done. It would replace the one on this device, which has ${num(S.seeds.reduce((n, s) => n + store.count(S, s.id), 0), 'action')} done.</p><button class="btn wide" data-a="useit">Replace it</button><button class="lnk" data-a="close">Keep this one</button>`); };
const newId = () => { let id; do id = 's' + Math.random().toString(36).slice(2, 8); while (S?.seeds.some(s => s.id === id)); return id; };

/* a goal needs words; a vague one gets a hint first, and a second tap accepts it */
function goalFrom(f) {
  const text = $('g-text').value.trim().replace(/\s+/g, ' '), hint = $('g-hint'), msg = check(text), stop = !text || understand(text).kind === 'care';
  if (msg && (stop || f.dataset.ok !== text)) { hint.textContent = msg; if (!stop) { f.dataset.ok = text; f.querySelector('.btn').textContent = 'Use it anyway'; } $('g-text').focus(); return null; }
  return { text, plant: f.querySelector('[name=plant]:checked')?.value || 'sunflower' };
}
const F = {
  goal(f) { const g = goalFrom(f), i = +f.dataset.i; if (!g) return; draft.seeds[i] = g; keepDraft(); location.hash = i < 2 ? '#plant/' + (i + 2) : '#plant/time'; },
  start() {
    const made = draft.seeds.map(s => ({ id: '', text: s.text, plant: s.plant, why: '', start: now, ended: null })); for (const s of made) do s.id = newId(); while (made.some(o => o !== s && o.id === s.id));
    if (!S) S = store.replace({ v: 1, start: now, minutes: draft.minutes, seeds: made, days: {}, remind: null, seen: { welcome: true } }).state; else change(st => { for (const s of st.seeds) if (!s.ended) s.ended = now; for (const s of made) s.why = ''; st.seeds.push(...made); st.start = now; st.remind = null; st.minutes = draft.minutes; if (st.days[now]) for (const k of Object.keys(st.days[now])) if (!st.days[now][k].done) delete st.days[now][k]; });
    draft = { seeds: [], minutes: 10 }; keepDraft(); view = now; go('#today'); store.persist();
  },
  own(f) { const t = $('own').value.trim().replace(/\s+/g, ' '), id = f.dataset.id; if (!t) return $('own').focus(); change(st => { const e = st.days[view][id]; st.days[view][id] = { t, w: '', m: S.minutes, by: 'you', s: e.s || 0, done: !!e.done }; }); writing = null; delete swapped[id]; show(); main.querySelector(`.tick[data-id="${id}"]`)?.focus({ preventScroll: true }); },
  add(f) { const g = goalFrom(f); if (!g) return; S = store.load() || S; if (live().length >= 3) { close(); show(); return say('You already have three goals. Swap one to make room.'); } const id = newId(); change(st => { st.seeds.push({ id, ...g, why: '', start: now, ended: null }); }); close(); show(); say('Planted.'); },
  edit(f) { const g = goalFrom(f), id = f.dataset.id; if (!g) return; const was = S.seeds.find(s => s.id === id).text, why = $('g-why').value.trim(); change(st => { Object.assign(st.seeds.find(s => s.id === id), g, { why }); }); if (was !== g.text) refresh([id]); close(); show(); },
  swap(f) { const g = goalFrom(f), id = f.dataset.id; if (!g) return; const fresh = newId(), had = structuredClone([S.seeds.find(s => s.id === id), S.days[now]?.[id]]); change(st => { const at = st.seeds.findIndex(s => s.id === id); st.seeds[at].ended = now; if (st.days[now]?.[id] && !st.days[now][id].done) delete st.days[now][id]; st.seeds.splice(at + 1, 0, { id: fresh, ...g, why: '', start: now, ended: null }); }); close(); go('#goal/' + fresh); say('Planted.', 'Undo', () => { if (!S.seeds.some(s => s.id === fresh)) return; change(st => { st.seeds = st.seeds.filter(s => s.id !== fresh).map(s => s.id === id ? had[0] : s); for (const d of Object.values(st.days)) delete d[fresh]; if (had[1]) (st.days[now] ||= {})[id] = had[1]; }); go('#goal/' + id); }); },
  remind() { const time = $('r-time').value; if (!time) return; change(st => { st.remind = time; }); download('three-seeds.ics', store.calendarFile({ time }), 'text/calendar'); close(); show(); say('Open the file to add the reminder.'); },
  async paste() { const v = $('p-link').value.trim(), hint = $('p-hint'); let st = null; try { if (v.includes('#move=')) st = await store.readLink(v.slice(v.indexOf('#'))); } catch { } if (!st) { hint.textContent = v ? 'That link doesn’t work. Copy the whole link from your other device and try again.' : 'Paste the link from your other device.'; $('p-link').focus(); return; } offer(st, true); },
  minutes() { }
};

/* ---------- moving around ---------- */
const TABS = [['today', 'Today'], ['garden', 'Garden'], ['settings', 'Settings']];
const go = h => { if (location.hash === h || (h === '#' && !location.hash)) show(true); else location.hash = h; };
function show(fresh) {
  let [page, ...args] = location.hash.slice(1).split('/'); const inside = ['today', 'garden', 'goal', 'settings'];
  if (!pages[page] || page === 'time' || page === 'welcome') page = S ? 'today' : 'welcome'; if (!S && inside.includes(page)) page = 'welcome'; if (page !== 'welcome') clearInterval(growTimer);
  if (page === 'plant' && S && now.slice(0, 4) <= store.gardenYear(S.start)) { location.replace('#today'); return; }
  const y = scrollY, html = pages[page](...args); main.innerHTML = html; main.dataset.page = page; trouble();
  const tab = page === 'goal' ? 'garden' : page; nav.hidden = !S || page === 'plant' || page === 'how'; nav.innerHTML = nav.hidden ? '' : TABS.map(([k, t]) => `<a href="#${k}" ${tab === k ? 'aria-current="page"' : ''}>${{ today: I.today, garden: I.garden, settings: I.set }[k]}${t}</a>`).join('');
  const h1 = (main.querySelector('h1') || garden.querySelector('h1'))?.textContent || ''; document.title = page === 'welcome' ? 'Three Seeds: three big goals, one small action a day' : `${h1} · Three Seeds`;
  if (fresh) { scrollTo(0, 0); if (show.ready) main.focus({ preventScroll: true }); } else scrollTo(0, y); show.ready = true;
}
async function arrive() { if (!location.hash.startsWith('#move=')) return false; let st = null; try { st = await store.readLink(location.hash); } catch { } history.replaceState(null, '', '#' + (S ? 'today' : '')); show(true); if (st) offer(st, true); else open('This link doesn’t work', '<p>Part of it may be missing. Copy the whole link from your other device and open it again.</p><button class="btn wide" data-a="close">OK</button>'); return true; }
addEventListener('hashchange', async () => { if (await arrive()) return; close(); writing = null; if (!location.hash.startsWith('#today')) view = now; show(true); });
document.querySelector('.skip').addEventListener('click', e => { e.preventDefault(); main.focus(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a]?.(b); });
document.addEventListener('submit', e => { e.preventDefault(); F[e.target.dataset.f]?.(e.target); });
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.name === 'minutes') { if (t.form.dataset.f === 'start') { draft.minutes = +t.value; keepDraft(); $('first').innerHTML = firstDays(); } else { change(st => { st.minutes = +t.value; }); refresh(); if (!cant()) say('Saved. Today’s ideas were adjusted.'); } }
  else if (t.name === 'plant' && t.form.dataset.f === 'goal') { const i = +t.form.dataset.i; paint({ seeds: preview3(i, { plant: t.value }), title: garden.querySelector('h1').textContent, sub: garden.querySelector('.head p')?.textContent || '' }); }
  else if (t.id === 'p-file' && t.files[0]) { try { if (t.files[0].size > 2e7) throw Error('That file is too big to be a garden.'); offer(store.restore(await t.files[0].text())); } catch (x) { $('p-hint').textContent = x.message; t.value = ''; } }
});
document.addEventListener('input', e => { if (e.target.id === 'g-text') { $('g-hint').textContent = ''; const f = e.target.form; if (f.dataset.ok) { delete f.dataset.ok; f.querySelector('.btn').textContent = { goal: 'Next', edit: 'Save' }[f.dataset.f] || 'Plant it'; } } });
/* a new morning, another tab, a turned phone */
const tickOver = () => { const t = store.today(); if (t === now) return; const was = view === now, typed = writing !== null && $('own') ? $('own').value : null; now = t; if (was || view > now) view = now; if (typed === null) writing = null; if (sheet.open || main.dataset.page === 'plant') { stale = true; return; } show(); if (typed !== null && $('own')) { $('own').value = typed; $('own').focus({ preventScroll: true }); } };
document.addEventListener('visibilitychange', () => { if (!document.hidden) tickOver(); }); setInterval(tickOver, 30000); setInterval(() => { if (!document.hidden && garden.firstChild && S && !sheet.open && writing === null && !main.contains(document.activeElement)) show(); }, 1200000);
store.onChange(() => { S = store.load(); if (!S) { close(); return show(true); } if (writing === null && !sheet.open) show(); });
addEventListener('unhandledrejection', e => { if (e.reason?.handled) e.preventDefault(); }); addEventListener('error', e => { if (e.error?.handled) e.preventDefault(); });
let size; addEventListener('resize', () => { clearTimeout(size); size = setTimeout(() => { if (garden.firstChild && !main.contains(document.activeElement?.closest('form')) && garden.clientWidth !== show.w) { show.w = garden.clientWidth; for (const s of Object.values(swapped)) s.h = 0; show(); } }, 150); });
const first = store.problem();
if (!await arrive()) show(true); show.w = garden.clientWidth;
if (!S && first === 'newer') open('Reload to see your garden', '<p>Your garden was saved by a newer version of this page. It’s safe. Reload, and if that doesn’t help, try again in a minute.</p><button class="btn wide" data-a="reload">Reload</button>');
else if (!S && first === 'unreadable') open('We couldn’t open your garden', '<p>What’s saved on this device is damaged. We kept it and haven’t changed it. If you have a backup, you can bring it back now.</p><button class="btn wide" data-a="restore">Bring back a backup</button>');
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === '127.0.0.1') navigator.serviceWorker?.register('/sw.js').catch(() => { });
