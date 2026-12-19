# Posting package: FreezeLine launch film

Two cuts of the same 60-second film. Same story, same sound; the vertical cut is re-laid out for phones.

| File | Use |
|---|---|
| `film/out/freezeline-launch-16x9.mp4` | YouTube, LinkedIn, X, the product site, pitch decks (1920×1080, 60 fps, AAC stereo, −14 LUFS) |
| `film/out/freezeline-launch-9x16.mp4` | Instagram Reels, YouTube Shorts, TikTok (1080×1920, 30 fps, AAC stereo, −14 LUFS) |
| `film/out/poster-16x9.jpg` | YouTube thumbnail / video poster |
| `film/out/cover-9x16.jpg` | Reels cover / Shorts thumbnail. All text sits inside the centre 3:4 crop |

No voiceover; every line is on screen, so captions/SRT are not needed. The film reads with the sound off.

Need a picture-only copy (for re-scoring or a muted autoplay embed)? `ffmpeg -i freezeline-launch-16x9.mp4 -an -c:v copy silent.mp4`.

## YouTube (16:9)

**Title** (72 characters):
Will your drive ice over? FreezeLine forecasts black ice, mile by mile

**Description:**

> Black ice is invisible. FreezeLine shows where it is likely to form on your drive, hour by hour, for the next 36 hours, and tells you the best time to leave.
>
> The film replays Buffalo, New York, on December 23, 2022: rain at 36°F at 4 AM, heavy snow at 26°F by 9 AM. The route colours, temperatures and "Best time to leave: by 7 AM" are the app's own readouts for that morning, replayed from real forecast data.
>
> For plow crews, FreezeLine ranks the roads to treat first. Bridges freeze first.
>
> No account. No tracking. A forecast estimate from hourly weather-model data, not a road sensor; check your state's 511 road report before you go.
>
> Try it: https://freezeline-three.vercel.app
>
> Sources
> - Crash figure: Federal Highway Administration, Road Weather Management Program, "Snow & Ice" (ops.fhwa.dot.gov/weather/weather_events/snow_ice.htm): over 1,300 people killed and more than 116,800 injured annually in vehicle crashes on snowy, slushy or icy pavement.
> - Map © OpenStreetMap contributors, OpenFreeMap, OpenMapTiles. Forecasts: Open-Meteo. Routes: OSRM.

**Tags:** black ice, road ice forecast, winter driving

**Audience:** No, it's not made for kids.

## YouTube Shorts (9:16)

**Title** (52 characters): Will your drive ice over? Black ice, seen coming.

**Description:** Black ice forecast for your exact route, hour by hour. Replay of Buffalo, Dec 23, 2022. Crash figure: FHWA Road Weather Management Program. https://freezeline-three.vercel.app

## Instagram Reels (9:16)

**Caption:**

> Black ice is invisible. This shows where it's likely to form on your drive, before you leave.
>
> FreezeLine checks every mile of your drive against the hourly forecast for the next 36 hours, then tells you the best time to go. This is a replay of Buffalo on December 23, 2022: 36°F rain at 4 AM, ice on the road by 8.
>
> No account, no tracking. It's a forecast, not a road sensor, so check your 511 report too.
>
> Send this to the person in your family who drives at 6 AM.
>
> black ice forecast, winter driving safety, road conditions app, icy roads, Buffalo snowstorm
>
> #blackice #winterdriving #roadsafety #buffalony #weatherapp
>
> Crash figure: U.S. Federal Highway Administration. Link in bio: freezeline-three.vercel.app

**Pinned comment (both apps):** What's the iciest commute you've ever had to drive?

## LinkedIn / X (16:9)

> More than 1,300 people are killed every year in U.S. crashes on snowy, slushy or icy pavement (FHWA). Black ice is the part you can't see.
>
> FreezeLine forecasts it for your exact route, every mile and every hour for the next 36 hours, and gives plow crews a treatment order: bridges first.
>
> 60-second film, replaying Buffalo on Dec 23, 2022 from real forecasts. Try it: freezeline-three.vercel.app

## Posting checklist

- [ ] Watch both cuts once on a phone with sound on, and once muted.
- [ ] Upload the files natively to each app (no re-exports through another app's watermark).
- [ ] Music: the bed is "Glass Horizon" from the huashu-design skill's library (MIT-licensed repository; the track itself was made with Suno). Before a paid or commercial campaign, confirm you're comfortable with its terms, or swap the bed. The mix is reproducible with `film/mix.py`, so a new track is a one-line change (keep the drop on 14.0 s).
- [ ] If any platform flags the music, strip the audio (command above) and pick a track from that app's library at upload.
- [ ] Reply to comments in the first hour.

## Claims and where they come from

Every number in the film is either the product's own output or a cited public figure. Details: `brand/product-facts.md`.

| On screen | Source |
|---|---|
| 1,300+ killed every year (snowy, slushy or icy pavement) | FHWA Road Weather Management Program |
| 36°F, 37°F, 33°F, 26°F; "11° colder in two hours" | FreezeLine story replay, Buffalo, Dec 23, 2022 (Open-Meteo history) |
| Route colours by hour; "Ice likely on 3.4 miles"; "Best time to leave: by 7 AM" | FreezeLine's own scoring, captured from the live app with `?hour=` deep links |
| 7:00 / 8:00 / 9:00 AM chips: 5.9 mi / 3.4 mi / all 11 mi | FreezeLine trip panel |
| Treatment order, Buffalo Skyway first, pre-treat by 6 AM | FreezeLine plow-crew view |
| "No account. No tracking." "A forecast, not a road sensor." | FreezeLine's own copy |

Not claimed anywhere: price, user counts, accuracy rates, testimonials.
