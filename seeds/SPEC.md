# Three Seeds: the blueprint

**The idea.** Plant three big goals for the year. Every day, each goal gets one small action. You write it, or the site suggests a good one. Each finished action waters that plant, and it slowly grows all year.

**Who it's for.** Anyone, arriving with no explanation, mostly on a phone. Teenagers and grandparents both. Plain words, one clear thing to do on each screen.

**Rules for everyone**
- No accounts. Everything is saved on the visitor's own device. No tracking, no outside requests, no libraries.
- Kind, never scolding. Plants wait when you miss a day. They never wilt, shrink or die.
- Plain JavaScript modules, no build tools beyond `build.mjs`. Works in Safari 16.4+, Chrome and Firefox. No `eval`, no inline scripts, no inline event handlers (strict CSP). Inline `style` attributes are fine.
- Text a person typed is never markup: escape it or use textContent.
- Dates are local `YYYY-MM-DD` strings, never `toISOString()`.
- Words on screen: sentence case, short, American spelling, no slogans, no emoji, no dashes used as pauses. Use they/them for people.
- All motion off under `prefers-reduced-motion`.

## Files and owners

| File | Owner | What |
| --- | --- | --- |
| `src/plants.js` | art | Draws plants and the garden scene as SVG strings |
| `src/ideas.js` | ideas | Suggests today's small action for a goal, on the device |
| `src/store.js` | platform | Saves, loads, backs up, moves to another device, calendar reminder file |
| `api/ideas.js`, `build.mjs`, `dev.mjs`, `src/sw.js`, `vercel.json`, `package.json` | platform | Optional AI ideas, build, local server, offline, hosting |
| `src/index.html`, `src/style.css`, `src/app.js`, `test.mjs` | lead | The pages |

Only edit your own files. Put your tests in `tests/<yours>.test.mjs` (Node's built-in runner) and demos or scratch files in the scratch folder you were given.

## The saved state

```js
{
  v: 1,
  start: '2027-01-02',          // the day they planted
  minutes: 10,                  // how long an action should take: 5, 10 or 20
  seeds: [                      // one to three, in order
    { id: 'a', text: 'Run a 10K', plant: 'sunflower', why: '', start: '2027-01-02', ended: null }
  ],
  days: {                       // only days something happened on
    '2027-01-02': { a: { t: 'Walk fast for 10 minutes', m: 10, by: 'idea', done: true } }   // by: 'idea' | 'you' | 'ai'
  },
  seen: { welcome: true }
}
```

A seed's **count** is how many days it was done: the number of `days[*][id].done`.

## `plants.js` (art)

```js
export const PLANTS = { sunflower: { name: 'Sunflower', color: '#f2b61f' }, … } // six kinds: sunflower, tomato, cherry (a cherry tree), lavender, cactus, oak. `color` is its accent
export const growth = count => 0…1          // visible change almost every day at first, slower later: about .05 at 1, .14 at 7, .29 at 30, .52 at 100, 1 at 365
export const stage = count => 'Seed' | 'Sprout' | 'Seedling' | 'Young plant' | 'In bud' | 'In bloom' | 'Full grown'
export function plant(kind, count, { seed = 1, size } = {})   // an <svg> string of one plant on its own, standing on the bottom middle of its box, transparent background
export function scene(seeds, { hour, month, width, height, watered: [ids] })  // the whole garden as one <svg> string, full bleed: sky, far hills, near ground, and up to three plants side by side, standing on the soil line
export const SOIL = 0.86                      // where the soil line sits, as a part of the scene's height
export const spot = (i, n) => 0…1            // where plant i of n stands, as a part of the scene's width, so that the page can put labels and buttons on it
```
- `scene` gets `seeds` as `[{ id, plant, count }]`. It must look right at 360×300 (phone) and 1280×420 (desktop), at every count from 0 to 365 and with one, two or three seeds, from sunrise to night (`hour`) and through the seasons (`month`).
- The same input always gives the same drawing (use a seeded random, never `Math.random`).
- A wet patch and a few drops show on the soil of plants in `watered`.
- Ids inside the SVG must be unique per call, since several are on one page.

## `ideas.js` (ideas)

```js
export const understand = text => ({ kind, subject, number, unit, … })     // what sort of goal it is
export function suggest({ goal, date, start, minutes, count, recent, skip = 0 })  // → { t, m, why }
export function preview({ goal, … }, days)                                // the next few days' suggestions, for showing a plan
export const EXAMPLES = [{ text, plant }]                                 // a dozen varied, inspiring goals to tap during setup
export const check = text => null | 'a friendly hint'                      // when a goal is too vague or empty: 'Be better' → 'Better at what? Try …'
```
- `goal` is the goal's text, `count` how many actions they have done, `recent` the last 30 action texts, `skip` how many times they asked for another idea today.
- The same input gives the same suggestion. `skip` 1, 2, 3 … gives clearly different ones. Nothing repeats within two weeks unless it is meant to (a run, practice).

## `store.js` (platform)

```js
export const today = () => 'YYYY-MM-DD'; export const addDays = (d, n) => …; export const daysBetween = (a, b) => …
export const load = () => state | null; export const save = state => boolean     // false when the browser won't save
export const count = (state, id) => number; export const streak = (state) => number   // days in a row with at least one action, today or yesterday included
export const onChange = fn => stop                                             // another tab changed it
export const backup = state => string; export const restore = string => state | throws Error('a sentence people can read')
export const moveLink = async state => url; export const readLink = async hash => state | null     // the whole state, compressed, after #move=
export const calendarFile = ({ time: '08:00' }) => string                        // an .ics daily reminder until the end of the year
export const ask = async ({ goals, minutes, recent }) => ({ … }) | null         // optional AI ideas from /api/ideas; null whenever it isn't there
```
