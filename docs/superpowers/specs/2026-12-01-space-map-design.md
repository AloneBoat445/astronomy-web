# Space Map ("Warp Map") — Design Document

Status: DRAFT, waiting for owner approval. Nothing has been built yet.
Date: 2026-12-01
Project: Astronomy Web (Astro 5 static site, plain JS, Vitest, deployed on Cloudflare Workers from GitHub `main`)

## 1. Intent (the why)
A new main feature for the portfolio site: an interactive 3D space map in a low-poly style,
inspired by Universe Sandbox. The viewer does not fly freely. They pick a destination and the
camera "warps" there in three beats: zoom out from where it is, pan quickly toward the target,
zoom in. On arrival an info card about the object can be opened or closed. The map reaches from
the Solar System all the way out to the Laniakea supercluster.

It must impress professors and companies (portfolio piece), and teach scale: how unimaginably
far things are from each other. It is built for the owner's enjoyment, so it can grow in phases.

## 2. Goals
- G1. New page `/map/` with a full-screen 3D view, linked from the main nav ("Map") from phase 2 on.
- G2. Five scale layers, each its own scene with its own units:
  1. Solar System (AU)
  2. Nearby stars (light-years, radius ~100 ly)
  3. Milky Way (thousands of light-years)
  4. Local Group (millions of light-years)
  5. Laniakea (hundreds of millions of light-years)
- G3. Warp travel: zoom out → fast pan → zoom in, 2–4 s depending on distance, with a running
  distance read-out (e.g. "4.2 light-years"). Crossing layers must *feel* continuous: zoom out
  until the current layer collapses to a point, cross-fade to the next layer where that point is
  drawn at the same screen position, continue.
- G4. Two ways to choose a target: click a visible object (or its label) in the 3D view, and a
  collapsible destination panel with search, grouped by layer. On phones the panel is a bottom
  sheet.
- G5. Info card per object, toggled open/closed: name, type, distance from Earth, size, 1–2
  surprising facts, live data when available, link to the matching Explore article when one exists.
- G6. Planets at their real positions for today, computed from orbital elements (Kepler). A time
  control lets the viewer speed time up (e.g. pause / 1 day/s / 1 month/s / 1 year/s) and reset to now.
- G7. Low-poly 3D look consistent with the site theme (near-black blue, indigo→cyan accents,
  warm gold reserved for stars/discs).

## 3. Non-goals (v1)
- No free-flight controls (WASD / drag-to-fly). Limited orbit-drag around the current target is
  allowed (see 9.4) but travel only happens by warp.
- No physics simulation (no gravity sandbox, collisions, n-body). Orbits are analytic.
- No accounts, saving, or user-created objects.
- No Thai UI yet (site-wide decision).
- No full star catalogue (thousands of stars) in v1; a curated set plus decorative points.

## 4. Anti-goals (failure even if it works)
- Jittery/shaking objects or flickering surfaces from floating-point precision problems.
- A warp that feels like a hard cut or a slideshow between layers.
- Freezing or overheating weak phones/laptops (same standard as the black-hole hero).
- Fake or wrong numbers presented as fact (distances, sizes, positions). Artistic shapes are fine
  if labelled as illustrations; numbers must be sourced.
- Breaking or slowing the existing pages (3D code must load only on `/map/`).

## 5. Constraints
- Same stack as the site: Astro 5 static output, plain JavaScript ES modules, Vitest. One new
  dependency allowed: `three` (Three.js). No React.
- Code style per owner: small testable steps, pure functions with tests for all math, short Thai
  comments, short English names, logic separate from rendering.
- Must run on the owner's laptop (Intel Iris Xe, 8 cores) smoothly; must degrade on phones.
- Respect `prefers-reduced-motion`: warps become a quick fade, no camera swoops.
- Data must be free and either bundled at build time or come from the existing daily data
  pipeline (`src/data/*.json`). No new runtime API calls from the browser.

## 6. Approaches considered
1. **Three.js, plain JS, one scene per scale layer (CHOSEN by owner).** Each layer uses its own
   units so numbers stay small and precise. Layer changes are hidden by a zoom-out → cross-fade
   → zoom-in transition. Fits the existing code style; all math is testable.
2. React Three Fiber. Rejected: adds React to a React-free site and a second framework to learn.
3. One continuous universe with floating origin + logarithmic depth buffer (true seamless zoom).
   Rejected: highest effort and risk; precision bugs; hard to test.

## 7. Destinations (initial set, ~25)
| Layer | Objects |
|---|---|
| Solar System | Sun, Mercury, Venus, Earth, Moon, Mars, Jupiter, Saturn, Uranus, Neptune; trajectories of 'Oumuamua and 3I/ATLAS (hyperbolic paths) |
| Nearby stars | Alpha Centauri A/B, Proxima Centauri, Sirius, Barnard's Star, Betelgeuse (beyond 100 ly; shown as a distant marker), plus exoplanet hosts from `src/data/exoplanets.json` |
| Milky Way | Sagittarius A*, Orion Nebula, Sun's position ("you are here"), the spiral arms |
| Local Group | Milky Way, Andromeda (M31), Triangulum (M33), Large & Small Magellanic Clouds |
| Laniakea | Local Group, Virgo Cluster, Great Attractor region |

Each object record: `id, name, layer, type, position (layer units), radius (real, for the card),
displayRadius (for drawing), distanceFromEarth, facts[], articleSlug?, liveSource?, sources[]`.
Every number has a source listed in `sources`.

## 8. Positions and data
- Planets: JPL "Approximate Positions of the Planets" Keplerian elements (J2000 + rates), valid
  1800–2050. Pure function `planetPosition(elements, date) → {x,y,z} (AU)`.
- Moon: simplified circular orbit around Earth (period 27.32 d), exaggerated distance for
  visibility, labelled as not to scale.
- 'Oumuamua / 3I/ATLAS: hyperbolic paths from orbital elements (JPL SBDB values, bundled; the
  'Oumuamua eccentricity already arrives daily in `src/data/sbdb.json`).
- Stars: real RA/Dec/distance converted to 3D (pure function `raDecToXyz`), from a public
  catalogue (e.g. HYG database values), bundled as a small JSON.
- Galaxies / clusters: real distances and sky directions converted the same way; Laniakea
  structure itself is illustrative (re-use the gold flow-line style of the Laniakea video).
- Exoplanets: `src/data/exoplanets.json` holds the 12 nearest confirmed exoplanets (query
  `top 12 ... order by sy_dist`), so all fit inside the Nearby stars layer and are shown as
  ordinary destinations. Their direction needs RA/Dec: in phase 2 the daily query adds `ra,dec`
  and `parseExoplanets` gains `ra`, `dec` (with tests). Stable id = slug of `pl_name`
  (e.g. `proxima-cen-b`); if a planet drops out of the top 12, its `#/map/<id>` link falls back
  to its host star or the layer overview. [builder's call]

## 9. Behaviour
### 9.1 Layer transitions
Each layer has an "anchor" for its parent: e.g. the Solar System is a point at the Sun's position
inside Nearby stars; Nearby stars is a point at the Sun inside the Milky Way, etc. Warping from A
(layer i) to B (layer j): zoom out within layer i until the layer's extent fills only a few pixels,
cross-fade to layer i+1 with the camera placed so the anchor sits at the same screen spot, repeat
until the common layer, pan, then zoom in through layers down to B. Same-layer warps skip fades.

### 9.2 Warp timing
Same-layer warps: 2–4 s, scaled by log(distance). Cross-layer warps: about 1.2 s per layer
crossed plus the pan, capped at ~7 s (e.g. Earth → Virgo Cluster ≈ 6–7 s), so no layer flashes by
like a slideshow. [builder's call] Easing: ease-in-out per beat. Distance read-out counts up
in sensible units (km → AU → light-years → million ly). Input during a warp is ignored except
"skip" (Esc / tap), which jumps to arrival.

### 9.3 Selecting
- Hover shows the label; click/tap warps.
- Labels always visible for objects in the current layer, decluttered (hide overlaps by priority).
- Search matches names and aliases ("Andromeda", "M31"); Enter warps to the top hit.
- URL hash `#/map/<id>` so a destination can be shared/linked from articles.

### 9.4 Camera at rest
After arrival the camera slowly orbits the target. The viewer may drag to orbit and scroll/pinch
to zoom within limits around the target; no panning away.

### 9.5 Info card
Opens automatically on arrival (can be closed); toggle button reopens it. Card text is English.
"Read more" links to `/explore/<slug>/` when `articleSlug` exists.

### 9.6 Time control
Only affects the Solar System layer. Shows the current simulated date. "Now" resets.
Interstellar visitors (owner's decision): 'Oumuamua and 3I/ATLAS show their full path as a line
plus a marker at today's position. Their cards have a **"Replay flyby"** button that jumps the
simulated date to a few months before perihelion (2017 / 2025), plays the pass at a fast rate
(e.g. ~1 month/s) with the planets moving too, then stops; "Now" returns to today. Simulated
dates are limited to the JPL elements' valid range (1800–2050).

## 10. Visual style
Low poly: icosphere planets with flat shading and per-face colour variation, ring geometry for
Saturn, glowing sprite halos for stars, point clouds for star fields and galaxies, thin orbit lines,
gold flow lines for Laniakea. Sizes are exaggerated for visibility and the UI says so
("Sizes not to scale"). One shared post-process glow (bloom) if performance allows; otherwise
additive sprites.

## 11. Performance and fallbacks
- Lazy-load Three.js only on `/map/`.
- Reuse the hero's quality ideas: pixel-ratio cap, pause when tab hidden or page not visible,
  software-GPU detection → show a static fallback (list of destinations + cards, no 3D).
- No WebGL → same fallback.
- Target 60 fps on the owner's laptop, ≥30 fps on a mid-range phone.

## 12. Testing
Unit tests (Vitest) for all pure logic: Kepler solver and planet positions (checked against
known JPL values for a few dates), RA/Dec → XYZ, unit conversions and distance formatting,
warp path planning (which layers to pass through), easing/timing, search matching, label
priority. Manual/Chrome checks for visuals, warp feel, reduced motion, fallback.

## 13. Phases
Release (owner's decision): in phase 1 `/map/` exists and works by direct link but is **not in the
nav** and has `noindex`. The "Map" nav item and links from Explore articles are added in phase 2,
once the first cross-layer warp works.

1. Solar System layer: real planet positions, time control, warp within the layer, click +
   search + card. (Proves the whole interaction loop.)
2. Nearby stars layer + the first cross-layer warp.
3. Milky Way layer.
4. Local Group layer.
5. Laniakea layer, polish, links from Explore articles ("View on map").
Each phase ships to `main` on its own.

## 14. Left to the builder
The Laniakea layer reuses the procedural flow-line tree from `tools/renders/renders.js`
(mode `laniakea`: branching tree + Catmull-Rom strands), ported to Three.js line geometry. [answered]
Exact easing curves, colours, polygon counts, label decluttering method, bloom on/off, exact fact
texts (with sources), file layout inside `src/map/`, choice of star catalogue subset.
