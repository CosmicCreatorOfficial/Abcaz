# Cutline

Cutline scans your face with the camera or from a photo, works out its shape, and gives you a barber's consultation: three cuts that suit you, others that work, the ones to skip and why, and a card to hand over in the shop.

It is a plain web page: HTML, CSS and JavaScript modules. There is nothing to build or install.

## Run it

You need Node 18 or newer.

```
cd cutline
npm start
```

Open http://localhost:5173. To use another port: `PORT=8080 npm start`.

Any static file host works too, as long as it serves `.wasm` files as `application/wasm`. Every path is relative, so the folder can sit under any address.

## Use it on a phone

Browsers only allow the camera on `localhost` or on pages served over HTTPS, so opening `http://192.168.x.x:5173` on a phone lets you use a photo but not the live scan. To get the camera on a phone, put the folder behind HTTPS:

- **GitHub Pages, Netlify, Cloudflare Pages** or any other static host: publish the `cutline` folder as it is. HTTPS is included.
- **A tunnel to your computer**: run `npm start`, then point a tool such as `cloudflared tunnel --url http://localhost:5173` at it and open the https address it prints.
- **Your own server**: put the folder behind a web server with a certificate. Caddy does this in one line: `caddy file-server --root cutline --domain cutline.example.com`.

If you show Cutline inside an iframe on another site, the iframe needs `allow="camera; clipboard-write"`. Without it, Cutline notices the camera is off and leads with the photo route.

The server listens on your own computer only. `HOST=0.0.0.0 npm start` opens it to your network.

## Privacy

- The camera picture and your photos are measured in the browser. Cutline makes no requests to any other server, and the page's security policy blocks them. That includes the usage reports the bundled MediaPipe library would otherwise send to Google: `js/ui/private.js` answers those on the spot, and the policy stops anything else.
- Pictures are never stored. After a scan, the browser keeps the measurements, the outline of your face as a list of points, and your answers about your hair. They stay in this browser's local storage.
- "Past scans" lists everything that is kept. You can delete one scan or all of it.

## Limits

- It measures the front of your face. Head shape at the back and sides, cowlicks and the health of your hair need a barber's hands.
- A photo taken close up stretches the middle of the face. Arm's length or further is better. The live scan averages many frames, so it is steadier than one photo.
- The hairline is found by a model and can be wrong under a fringe, a hat or a shaved head. That's why there is a line to drag.
- A beard hides the jaw. Say so on the hairline screen and the jaw counts for less.
- Face shapes are a barber's shorthand, not a science. Many people sit between two, and Cutline says so when it's close.
- The drawings use your measured outline with a simplified haircut on it. They show proportion, not what you will look like.

## Tests

```
npm test                                        # measurements, data, recommendations, drawings
FACE_IMG=/path/to/face.jpg node tests/e2e.mjs   # the whole app in a real browser
node tests/e2e-robust.mjs                         # back buttons, lost camera, two tabs, failed downloads
```

The browser test needs Playwright with Chromium, and ffmpeg for the camera part. It skips itself with a message when `FACE_IMG` isn't set. The live camera only accepts a relaxed face held straight, so if that photo smiles or tilts, give a neutral one as `CAMERA_IMG`.

## What's inside

| Folder | What it does |
|---|---|
| `js/scan` | Camera, face tracking, measurements, shape |
| `js/barber` | Turns measurements and answers into a consultation |
| `js/draw` | Draws haircuts on your outline |
| `js/ui`, `css` | The screens |
| `data` | The barber's knowledge: cuts, shapes, beards |
| `vendor`, `models`, `fonts` | MediaPipe, its models and the Archivo typeface, kept locally |
