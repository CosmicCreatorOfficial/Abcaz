# Family Summit, the website

The planner in `../family-planner/index.html`, as a public site where any family can start its own tracker. No accounts: a family's link is its key.

| File | What it does |
| --- | --- |
| `build.mjs` | Turns the planner into the site (`dist/`) |
| `cloud.js` | Saves on the device first, encrypts, and shares between the family's phones |
| `api/family.js` | The only server code. Stores one scrambled block per family in Redis |
| `sw.js` | Opens the site without a connection |
| `dev.mjs` | Runs the site on this computer: `node build.mjs && node dev.mjs` |
| `test.mjs` | Two phones, one family, start to finish: `node test.mjs` |

The server needs `KV_REST_API_URL` and `KV_REST_API_TOKEN` (any Upstash-style Redis). Without them each tracker stays on one device, and starts sharing by itself once they are set.
