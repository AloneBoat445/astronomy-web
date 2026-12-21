# Map sweep

`map-sweep.mjs` checks every destination on the space map in a real browser, so you don't have to
click through them all by hand.

For each stop it:

1. opens the deep link (`/map/#/map/<id>`) and waits for the camera to arrive;
2. zooms in to the closest distance, then out to the farthest one;
3. at the near limit, does the climb gesture (3 zoom steps). This should do nothing, except at
   Sagittarius A* (opens the black hole) and at a layer overview (goes to the inner layer).
   "Nothing" is checked strictly: the view stays, no "Keep zooming…" hint appears, and the camera
   distance does not move (beyond the last push to the limit itself);
4. drags the view horizontally half a turn, then a full turn, and checks that the camera ends up
   within 0.05 rad of where it started. This proves the view can circle the object all the way;
5. at the far limit, does the climb gesture once and checks where it lands: an object goes to its
   layer's overview, and an overview goes to the next layer out (the old layer must no longer be
   active);
6. picks the object again, using its label on screen or else the destination list, and checks
   that the camera arrives again with that object's card open (the card's name must match).

Sagittarius A* also gets the black hole checks. The deep link opens the black hole. The sweep zooms
1.2–6 AU, drags a full turn, leaves at 6 AU, zooms back in to re-enter, and leaves again.
The three layer overviews (Solar System, nearby stars, Milky Way) are swept too. After the sweep has
climbed out of an overview's layer, it goes back in through the scale bar ("Change scale", then the
layer), in the same page, and checks the camera arrives at that overview. The Solar System overview
is the same camera stop as the Sun, so it is swept once, as `sun`: scale bar first, then the Sun's
card.

A stop also fails if the page throws an error or logs one with `console.error` (Google Fonts and
network errors are ignored, since the test machine may be offline). A `FAIL` line ends with the
checks that already passed for that stop, in `[done: …]`.

It prints one line per stop, `ok` or `FAIL` with the reason, and a summary at the end. The exit code
is 1 if any stop failed.

## Run it (Windows, PowerShell)

Once, to install Playwright and its browser. Neither is added to the project's `package.json`:

```powershell
npm install -g playwright
npx playwright install chromium
```

Each time, in one terminal:

```powershell
npm run build
npx astro preview --port 4321
```

In a second terminal:

```powershell
node tools/sweep/map-sweep.mjs
```

If the map does not load at `localhost` (some systems resolve it to IPv6 first), use the IPv4
address instead: `node tools/sweep/map-sweep.mjs http://127.0.0.1:4321`.

A full run takes about 20–40 minutes. The map is drawn by SwiftShader, Chrome's software GPU, so
the result is the same on every machine. That makes it slow, especially near the Milky Way's core.

## Options

| Option | Meaning |
| --- | --- |
| `node tools/sweep/map-sweep.mjs http://localhost:4321` | Base URL (this is the default) |
| `--only mars,sgr-a-star` | Sweep only these ids (ids are the part after `#/map/`; the Solar System overview is `sun`) |
| `--size 640x400` | Browser window size (default 640×400: small is faster under SwiftShader) |
| `--headed` | Show the browser window |
| `--verbose` | Print each step with a timestamp |

| Environment variable | Meaning |
| --- | --- |
| `PLAYWRIGHT` | Path to Playwright's `index.mjs` if it is not in npm's global folder |
| `CHROME` | Path to a Chrome to use instead of Playwright's Chromium |
| `GPU=1` | Use the real GPU instead of SwiftShader (faster, but results can differ per machine) |

PowerShell sets a variable like this: `$env:GPU = "1"`.

## Notes

- The sweep sets a test flag before the page loads, which turns on `window.__map`. That is a
  read-only view of the map's state, plus `still()`, which stops the slow idle spin so the camera
  angle can be measured. Normal visitors never get this flag.
- Each climb gesture is tried first with real mouse-wheel input. When frames are slow, three real
  wheel steps can arrive more than 600 ms apart, and then the map rightly treats them as separate
  gestures. In that case the sweep sends the three `WheelEvent`s straight to the map canvas, through
  the same handlers, and the line says `dispatched` with both timings.
