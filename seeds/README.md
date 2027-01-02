# Three Seeds

Three big goals for the year, one small action for each every day. Everything a visitor types stays in their own browser; the site never sends it anywhere. `SPEC.md` describes the parts.

```
node build.mjs        src/ → dist/ (names with fingerprints, manifest, offline list)
node dev.mjs 4180     dist/ on http://127.0.0.1:4180 with the headers from vercel.json
npm test              the unit tests; `node test.mjs` tries the pages while dev.mjs runs
```

There is nothing to install. On Vercel the root directory is `seeds`; `vercel.json` holds the build command, the security headers and the caching.

Optional files in `src/`: `icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `og.png`, `robots.txt`, `404.html`. The build adds the matching lines to the page. The preview picture needs the site's address: Vercel gives it, or set `SITE_URL`.

The build stops if a file is missing, or if the page would load something the security rules block: inline scripts or handlers, other sites, or `data:` pictures.

The saved garden is described at the top of `src/store.js`. If its shape ever changes, raise `v` and convert the old one in `clean()`; older tabs leave a higher `v` alone.
