# FreezeLine brand spec (pulled from the live product, 2026-12-19)

Source: https://freezeline-three.vercel.app (icon.svg, css/app.css, css/font.css, live screens captured with Playwright into `brand/ui/`).

## Assets

| Asset | File | Notes |
|---|---|---|
| App icon / mark | `brand/freezeline-icon.svg` | Black rounded square (#0a0a0a, r=112/512) holding a white map pin with a six-armed snowflake cut into it. The film uses the pin+snowflake alone as the hero mark. |
| Wordmark | none shipped | The product sets "FreezeLine" in Public Sans semibold next to the icon. The film does the same, no invented logotype. |
| Typeface | `film/assets/fonts/PublicSans-normal.woff2` | Public Sans variable (wght 100–900), SIL OFL 1.1, taken from the product's own font.css. Display weight in product: 630 (`.ts-title`). |
| UI screens | `brand/ui/*.jpg`, `brand/ui/story/*.jpg` | Desktop 1440×900 @2x (light and dark), mobile 390×844 @3x, the Buffalo storm story every ~0.35 s. |

## Colour (from css/app.css)

| Token | Light | Dark | Role |
|---|---|---|---|
| ink | #17181a | #ececee | text |
| surface | #ffffff | #1b1d20 | cards |
| page | #e8eaed | #111316 | background |
| blue | #1a73e8 | #8ab4f8 | primary action, links |
| l0 (Low) | #1e8e3e | #34a853 | risk: low |
| l1 (Watch for ice) | #e8710a | #f29436 | risk: watch |
| l2 (Ice likely) | #d93025 | #f2564a | risk: ice likely |
| card black | #0a0a0a / #111 | | onboarding + story cards, the icon tile |

Elevation: `0 2px 6px rgba(16,24,40,.06), 0 16px 40px -6px rgba(16,24,40,.18)`. Radii 10 / 14 / 18 / 24 px. Ease: `cubic-bezier(.16, 1, .3, 1)`.

## Voice (verbatim product copy the film may quote)

- "Black ice is invisible. See it coming."
- "will your drive ice over?"
- "That's Buffalo on Dec 23, 2022, replayed from real forecasts. It went from rain to ice in three hours. FreezeLine shows you when, before you leave."
- Story chapters: "Rain at 36°F. Wet, not frozen." / "FreezeLine sees it coming" / "Ice likely on 3.4 miles" / "Heavy snow, 26°F" / "Leave by 7, or drive on ice"
- Plow view: "Treat Buffalo Skyway (NY 5) first" / "It's a bridge, and bridges freeze first." / "Pre-treat it by 6 AM"
- Privacy: "No account and no tracking."
- Risk legend: "Low" / "Watch for ice" / "Ice likely"

## Brand character

Monochrome and calm: black, white and grey, like a maps app. Colour shows up only as information (the three risk colours on the road). The film follows the same rule: **colour only when it means ice.**
