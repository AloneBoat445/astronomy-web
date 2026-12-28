# Astronomy Web

A personal portfolio website about the strangest and biggest things in the universe, built to show
UI, UX and motion design. It opens on a black hole that is ray-traced live in your browser, lets you
zoom out from your own size to the Laniakea supercluster one power of ten at a time, and lets you
fly through a 3D map of the Solar System and nearby stars.

**Live site:** https://astronomy-web.boatkonlor445.workers.dev/

> Designed and built by **AloneBoat445**, the sole owner of this project.
> © 2026 AloneBoat445. All rights reserved. See [LICENSE](LICENSE). This is not open source.

---

## Contents

- [What is on the site](#what-is-on-the-site)
- [Design](#design)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [How the main parts work](#how-the-main-parts-work)
- [Live data](#live-data)
- [Adding content](#adding-content)
- [Testing](#testing)
- [Deploying](#deploying)
- [Accessibility and performance](#accessibility-and-performance)
- [Credits](#credits)
- [Author and license](#author-and-license)

---

## What is on the site

| Page | What it does |
|---|---|
| **Home** (`/`) | A live, round black hole with a lensed accretion disc. Your pointer acts as a small mass and bends the light around it. Below it, the **scale journey**: the section pins while you scroll and travels sideways through six drawn objects, You, Earth, the Solar System, Proxima Centauri, the Milky Way and Laniakea. Then topics, the NASA picture of the day, news and a game. |
| **Space map** (`/map/`) | A low-poly 3D map. The Solar System with real orbits and a time control, interstellar visitors ('Oumuamua, 3I/ATLAS), a warp to the nearby stars (about 100 light-years) with real exoplanets, the Milky Way with nebulae and a black hole, the Local Group with a 3D Andromeda, and more than 9,000 real galaxies out to our supercluster, Laniakea. Click anything for an info card with its sources. |
| **Scale** (`/scale/`) | Zoom in from the observable universe to the Milky Way, one level at a time, each with a drawn picture and the facts. |
| **Explore** (`/explore/`) | Long-form explainers: black holes, Laniakea, 'Oumuamua, wormholes, plus live data panels. |
| **Falling into a black hole** (`/explore/falling-into-a-black-hole/`) | A scroll story. The view is computed for the falling person (light paths around a non-spinning black hole, traced again at every distance), with three black hole sizes to compare. |
| **The life of a star** (`/explore/the-life-of-a-star/`) | A scroll story from gas cloud to white dwarf, neutron star or black hole, for three star masses. The whole life is also squeezed into one calendar year. |
| **News** (`/news/`) | Space news with animations. |
| **Games** (`/games/`) | Meteor Typing: type the word on each falling meteor before it hits. World top 10 when the online board is on, otherwise a top 10 for this device. Slingshot: launch a probe through real Newtonian gravity in eight levels; every level is proven winnable by `tools/games/solve-sling.mjs`. |
| **About, Credits** | Who made it, how, and where the data comes from. |

Small things that make the site feel alive on every page: a faint starfield that moves with scroll
and pointer (parallax), links and buttons that lean toward the pointer, and one ripple ring per click.

---

## Design

The whole visual system is written down in **[MASTER.md](MASTER.md)**, the single source of truth.
In short, the direction is called **Starlight and disc**:

> The site is lit only by what is in it: a near-black ground, starlight-coloured type, and one warm
> colour taken from the black hole's own disc. Nothing glows that the universe would not light.

| Token | Value | Job |
|---|---|---|
| `--void` | `#07080b` | background |
| `--plate` | `#101217` | panels |
| `--edge` | `#262a33` | borders and rules |
| `--ink` | `#ece6da` | text (starlight) |
| `--dust` | `#9a9488` | secondary text |
| `--disc` | `#e3a15c` | every action: buttons, links, hover |
| `--blue` | `#8fb0db` | where you are: current page, selection, focus |

- **Type:** Archivo for headings, IBM Plex Sans for text, tabular figures for numbers.
- **Motion:** feedback 120 to 180 ms, big moves 600 to 900 ms (expo out). The home strip follows your
  scroll with a smoothed follow (about 0.11 s), so it moves with a little weight.
- **Never used:** glass blur, gradient text, neon glow, fade-up on every section, bounce, endless loops.
  Two exceptions: the black hole itself, and the 3D zoom-out strip on the home page, which may use
  soft bloom and gentle ambient loops (twinkle, orbits, flow pulses; approved 2026-12-20, see `MASTER.md`).

The design was explored as browser mockups, narrowed to one direction, written down as a design
system, then built and audited against it.

---

## Tech stack

| Part | Tool |
|---|---|
| Site | [Astro 5](https://astro.build), static output, plain JavaScript (no framework) |
| 3D map | [three.js](https://threejs.org) |
| Black hole | WebGL2 fragment shader (GLSL), written by hand |
| Home zoom-out strip | three.js scenes with bloom, one offscreen renderer; Canvas 2D drawings as the fallback |
| Starfield | Canvas 2D, generated in code |
| Scroll motion | Plain JavaScript: a `requestAnimationFrame` loop with a smoothed follow (`src/lib/journey.js`) |
| Tests | [Vitest](https://vitest.dev) |
| Data refresh | GitHub Actions, daily |
| Hosting | Cloudflare Workers (Workers Builds from GitHub) |

---

## Getting started

You need **Node.js 22 or newer** and **git**.

```powershell
git clone https://github.com/AloneBoat445/astronomy-web.git
cd astronomy-web
npm install
npm run dev
```

Then open http://localhost:4321/.

> Stay on Astro 5. The project and its tests are written for Astro 5; upgrading to a newer major
> version (`npx @astrojs/upgrade`) has breaking changes and should be its own piece of work.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server with live reload at http://localhost:4321 |
| `npm test` | Runs every unit test once |
| `npm run build` | Builds the static site into `dist/` |
| `npm run preview` | Serves the built `dist/` to check it before deploying |
| `npm run fetch-data` | Refreshes `src/data/*.json` from the APIs. Optional `NASA_API_KEY` environment variable (without it NASA's shared demo key is used, which has low limits). |

---

## Project structure

```
astronomy-web/
├─ MASTER.md                 design system (colours, type, motion, components)
├─ LICENSE                   all rights reserved
├─ src/
│  ├─ pages/                 one file per page (index, map, scale, explore/, news/, games/, about, credits)
│  ├─ layouts/               Base (nav, footer, starfield, feel) and Article
│  ├─ components/            Hero, Nav, TopicCard, ScaleLevel, LiveData, ApodCard, ...
│  ├─ styles/theme.css       design tokens and shared classes
│  ├─ shaders/               blackhole.frag.glsl
│  ├─ lib/                   pure helpers: sky (starfield, drawn objects), feel (magnet, ripple),
│  │                         quality (black-hole quality tiers), parse, schemas, stylecheck, ...
│  ├─ map/                   the 3D space map (data, maths, layers, scenes, UI)
│  ├─ games/meteor/          game logic (pure, tested) and canvas view
│  ├─ content/               Markdown articles: topics/ and news/
│  └─ data/                  JSON written by the daily data job
├─ public/                   static files (favicon, black-hole still, media)
├─ scripts/fetch-data.mjs    the daily data job
├─ tests/                    Vitest tests, mirroring src/
├─ tools/renders/            renders the video loops and stills in public/media (stage.mjs films the map's
│                            own 3D models: node tools/renders/stage.mjs neutron), and bakes the
│                            Earth's cloud layer (bake-clouds.mjs → public/textures/clouds.png)
└─ docs/superpowers/         design specs and implementation plans
```

---

## How the main parts work

### Black hole (`src/shaders/blackhole.frag.glsl`, `src/components/blackhole.js`)

Each pixel sends a ray of light from the camera and bends it step by step around a Schwarzschild
black hole. Rays that cross the disc plane pick up its colour; rays that fall in stay black, which is
why the shadow is round and the disc arcs over and under it. The pointer adds a small lens of its own.

`src/lib/quality.js` picks a quality tier from the screen and CPU. When frames are slow it first
reduces the number of light steps (the picture stays sharp), then the resolution, never below 50%.
If it is still slow, it stops and shows the sharp still image instead. Phones with a software GPU get
the still image straight away.

### Scale journey (`src/pages/index.astro`, `src/components/journey3d.js`, `src/lib/journey-scenes.js`)

Each step is a small three.js scene: a starlight figure, a textured Earth marking your guessed home (time
zone only), the Solar System, Proxima Centauri, the Milky Way and Laniakea's flow lines. One offscreen
renderer with bloom draws each visible step into a canvas inside that step, so it scrolls with its text.
Wide screens pin the section and slide the row sideways; phones and reduced motion get a vertical list,
and without a usable GPU the flat `src/lib/sky.js` drawings are shown instead.

### Space map (`src/map/`)

- **Data and maths** (`map/data`, `kepler.js`, `hyperbolic.js`, `stars.js`): real orbital elements and
  star positions, converted to 3D.
- **Layers** (`layers.js`): Solar System in AU; nearby stars and the Milky Way in light-years; the Local
  Group and the nearby universe with Laniakea in millions of light-years. A warp flies between them.
- **Outer layers** (`outer.js`, `spiral.js`, `view/spiral-view.js`): each spiral galaxy's pattern is painted
  once into a texture, then a short ray march reads it, so Andromeda stays light on slow computers.
- **Objects** (`nebula.js`, `models.js`, `rocks.js`, `view/*-view.js`): about 25 kinds of 3D model (gas clouds, star
  clusters, pulsars, rocky moons, belts, ...) described by small tables. A model is built the first time you come near it.
- **View** (`map/view`): three.js scenes, labels, the info card and the HUD.
- If WebGL is not available, `fallback.js` shows the same destinations as a list.

---

## Live data

`scripts/fetch-data.mjs` runs every day at 08:17 Bangkok time (GitHub Actions, "Daily space data"):

| Source | Used for |
|---|---|
| NASA APOD | Picture of the day on the home page |
| NASA NeoWs | Asteroids passing Earth this week |
| NASA/JPL SBDB | Small-body facts |
| NASA Exoplanet Archive | Nearest known exoplanets and the stars layer of the map |
| Launch Library 2 | Upcoming launches |

If a request fails, the old JSON is kept, so the site never breaks. The job builds the site before it
commits new data, so a bad file never reaches `main`. It commits only when the data changed.

To run it on GitHub, add the secret `NASA_API_KEY` (free at https://api.nasa.gov) under
**Settings → Secrets and variables → Actions**. Never put the key in the code or in a chat.

---

## Adding content

**A news article:** create a `.md` file in `src/content/news/` with `title`, `date`, `summary`, `cover`,
`credit` and `media` (video and poster). The build fails if a required field or file is missing
(rules in `src/lib/schemas.js`).

**A topic:** the same in `src/content/topics/`, with `order` and `category`. The first four by `order`
appear on the home page.

**A game:** put pure logic with tests in `src/games/<name>/logic.js`, add a page in
`src/pages/games/`, and add one entry in `src/pages/games/index.astro`. For scores use `createBoard`
from `src/games/board.js` and add a check for the game to `GAMES` in `worker/scores.js`.

**A colour, size or motion value:** add it to `src/styles/theme.css` and to `MASTER.md`. Do not
write hex colours in page styles: the style check test will fail.

---

## Testing

```powershell
npm test
```

Vitest runs more than 750 tests: orbital maths, data parsers, map layers, quality tiers, the game, the
starfield and drawn-object generators, and a **style check** (`tests/style.test.js`) that fails if a
page uses a banned pattern: an old colour, a hex value outside the theme, ALL-CAPS labels, gradient
text, or "→" in visible text.

Visual and motion checks are done by hand in a browser, at desktop width and at 390 px.

The space map also has a **whole-map sweep** (`tools/sweep/map-sweep.mjs`). It opens every destination
in every layer, plus the three layer overviews, in a headless Chrome. For each one it zooms to both
limits, drags a full 360° turn around the object, climbs out with the zoom gesture and picks the
object again (its card must open), or for an overview goes back in through the scale bar. It prints `ok` or the reason for each stop. Sagittarius A* also gets the black hole's
zoom, turn, leave and re-enter. Playwright is installed globally, not as a project dependency. With
`npx astro preview --port 4321` running, run `node tools/sweep/map-sweep.mjs`. Setup and options
are in [tools/sweep/README.md](tools/sweep/README.md).

---

## Deploying

The site deploys on **Cloudflare Workers** from the `main` branch (Workers Builds):

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy` (settings in `wrangler.jsonc`)
- The public address is set once, as `site` in `astro.config.mjs`. Canonical links, share pictures and
  `/sitemap.xml` use it, so change it there when the domain changes.
- Share pictures (1200 x 630) are in `public/share/`. A page picks one with the `image` prop of `Base.astro`.
- Wrong links show `src/pages/404.astro`.

### Online leaderboard

`worker/` answers `/api/scores` and keeps scores in a Cloudflare D1 database. Everything else is still
plain static files. Without a database the API says "off" and the game shows the scores of this device.

The database is `astronomy-scores`, set in `wrangler.jsonc`. For a copy of this site, create your own D1
database in the Cloudflare dashboard and put its ID there. The tables are created on the first request.

The server times every game itself, accepts each game once, refuses scores that are not possible in
that time (`src/games/meteor/limits.js`), flies every Slingshot shot again to check its score
(`src/games/sling/rules.js`) and limits games per network address. It does not store IP
addresses, only a short code mixed with a random secret that is replaced and deleted every day. A determined cheater can still send a believable score;
to remove one, run `DELETE FROM scores WHERE name = '...'` in the D1 console.

Every push to `main` (including the daily data commit) rebuilds and deploys the site. Work happens
on a feature branch and reaches `main` through a pull request.

---

## Accessibility and performance

- Every motion respects `prefers-reduced-motion`: the black hole shows a still, the journey becomes a
  list, ripples and the magnet are off.
- Visible keyboard focus (blue ring) on everything you can press.
- Text contrast of at least 4.5:1 on the dark ground.
- Touch targets of at least 44 px on the map.
- Only `transform` and `opacity` animate. The black hole and map stop drawing when off screen or in
  a hidden tab.
- No horizontal scrolling at 390 px on any page.

---

## Credits

- **Data:** NASA Open APIs (APOD, NeoWs; when an APOD picture has a copyright owner, the site shows
  only the owner's name and a link to NASA's page, not the picture itself), NASA/JPL Solar System Dynamics, the NASA Exoplanet Archive
  (Caltech/IPAC; this research has made use of the NASA Exoplanet Archive), Launch Library 2 by
  The Space Devs. Star catalogue on the map: [HYG Database v4.2](https://codeberg.org/astronexus/hyg)
  by astronexus (CC BY-SA 4.0). The derived files `public/data/hyg-stars.json` and
  `public/data/hyg-bright.json` (built by `tools/catalog/build-stars.mjs`, notice in
  `public/data/HYG-LICENSE.txt`) are licensed under
  CC BY-SA 4.0, separately from the rest of this site.
  Galaxy catalogue on the map: [OpenNGC](https://github.com/mattiaverga/OpenNGC) by Mattia Verga
  (CC BY-SA 4.0). The derived file `public/data/ngc-galaxies.json` (built by
  `tools/catalog/build-galaxies.mjs`, notice in `public/data/OPENNGC-LICENSE.txt`) is licensed under
  CC BY-SA 4.0, separately from the rest of this site.
- **Images and animations:** original illustrations made for this site, simplified and not to scale.
  Earth image: NASA Visible Earth, Blue Marble (public domain), via the three-globe package's example images.
  Ocean mask for the Earth's sun glint (`public/textures/water.png`): via the three-globe package's example
  images, derived from NASA imagery. Cloud layer (`public/textures/clouds.png`): generated for this site
  (`tools/renders/bake-clouds.mjs`).
  The black hole is inspired by the look made famous by *Interstellar* (2014) but rendered from
  scratch; no film frames are used.
  The site's sense of scale and wonder is also inspired by *Project Hail Mary* (Andy Weir's novel,
  2021, and its film adaptation); no text, images or film frames from either are used.
- **Fonts:** Archivo and IBM Plex Sans via Google Fonts (SIL Open Font License).
- **Libraries:** Astro, three.js, Vitest, under their own licences.

The full list is on the site at `/credits`.

---

## Author and license

Astronomy Web is designed, written and maintained by **AloneBoat445**
([github.com/AloneBoat445](https://github.com/AloneBoat445)), who is its only owner.

© 2026 AloneBoat445. **All rights reserved.**

The code, design, illustrations and text of this project belong to the author. You may look at it,
but you may not copy, reuse, modify or publish any part of it without written permission. Third-party
data, libraries and fonts keep their own licences. See [LICENSE](LICENSE) for the full terms.
