# Space Map Phase 2 — Nearby Stars Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Nearby stars" layer (ly units) with coloured low-poly star systems and orbiting exoplanets, the first Solar System ↔ Nearby stars cross-layer warp, corrected daily exoplanet data, and "Map" in the nav.

**Architecture:** Pure, tested modules under `src/map/` hold all data merging, positions, colours, sizes and warp-path rules; a second Three.js scene (`src/map/view/stars-scene.js`) renders the stars layer with the same API shape as the existing `createScene`; `app.js` owns both scenes, an `active` layer, and a cross-layer warp that hands the camera off between scenes through a cross-fade.

**Tech Stack:** Astro 5 (static), plain JS ES modules, Three.js ^0.187, Vitest 3, Node daily script + GitHub Actions, Cloudflare Workers.

**Spec:** `docs/superpowers/specs/2026-12-03-space-map-phase2-design.md` (parent: `docs/superpowers/specs/2026-12-01-space-map-design.md`).

## Global Constraints
- No new dependencies.
- Every size/colour/position/path/merge rule is a pure function with unit tests; view code must not duplicate them.
- Home page and meteor bundles must not change size (compare `ls -la dist/_astro` before/after); Three.js only on `/map/`.
- Daily job keeps "a failed source keeps the old JSON"; a failed fetch logs the server's error text (not only `HTTP <code>`).
- Real values only; every number on screen traceable to a source in the object's `sources`; illustrative things say so ("Position along the orbit is illustrative", "drawn at the layer edge").
- Layer units: `solar` = AU, `stars` = light-years; `AU_PER_LY = 63241.077` (derive from `LY_KM / AU_KM` in `units.js`, don't hard-code a second value).
- Phase 1.1 behaviour must not regress: no page scrollbar (scrollHeight == innerHeight), sunlit close-ups, Moon framing, true-scale toggle in the solar layer, replay flyby, fallback list.
- Owner style: short English names, short Thai comments, small focused changes, one commit per task; commit messages end with the two attribution lines given in the dispatch.
- Headless Chrome checks: Playwright + SwiftShader with the GPU-spoof init script given in the dispatch; look at every screenshot.

## Review Focus
1. Interrupting a cross-layer warp (Esc, clicking another target, toggling True scale, reduced motion) must never leave both scenes visible, the wrong layer active, or the camera at a wrong-unit distance.
2. Exoplanet records with missing `pl_orbsmax` / `st_teff` / `pl_rade` / `st_mass` must not produce NaN positions, colours or sizes, or a planet drawn inside its star.
3. The current old-shape `exoplanets.json` (no `ra`/`dec`, 315+ ly) must not break the map (records ignored) or the home LiveData card.
4. Close-ups in the ly layer (a planet ~1e-7 ly from its star, ~4 ly from origin) must not clip or jitter — camera near/far is layer-aware.
5. Hash links to an id missing from today's data fall back to host star → layer overview; `#/map/sun` still means the solar-layer Sun.

---

### Task 1: Correct daily exoplanet data + seed file

**Files:** Modify `scripts/fetch-data.mjs`, `src/lib/parse.js`, `src/components/LiveData.astro`, `src/data/exoplanets.json` (seed); Create `docs/data-notes/exoplanets-seed.md`; Test `tests/parse.test.js` (or the existing parse test file), `tests/fetch-data.test.js` if one exists for jobs.

**Interfaces:**
- Produces: `parseExoplanets(rows)` → array of planet records `{ name, hostStar, radiusEarth, distanceLy, ra, dec, orbitAu, periodDays, starTempK, starRadiusSun, starMassSun, spectralType, discYear, discMethod }` (missing numbers → `null`), already reduced to the 12 nearest systems and sorted by `distanceLy`, then by `periodDays`.
- Produces: `nearestSystems(planets, n = 12)` → planets of the `n` hosts with the smallest `distanceLy` (all planets of each host kept).
- Query text exactly: `select pl_name,hostname,ra,dec,sy_dist,pl_rade,pl_orbsmax,pl_orbper,st_teff,st_rad,st_mass,st_spectype,disc_year,discoverymethod from pscomppars where sy_dist < 30`

- [ ] **Step 1: Write failing tests**
  - `parseExoplanets` maps a fixture row with every field (values copied from a real Proxima Cen b row) to the new record; `distanceLy` = `sy_dist × 3.26156` rounded to 0.01 as today.
  - Missing numeric fields → `null` (not `NaN`, not `0`).
  - `nearestSystems`: fixture of 15 hosts × 1–3 planets in shuffled order → exactly the 12 nearest hosts, every planet of each, sorted by distance then period.
  - LiveData still renders from old-shape data (the component only reads `name`, `distanceLy`, `radiusEarth`) — assert via a pure helper `nearestPlanets(list, 12)` used by the component (sorted by `distanceLy`, sliced).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; job uses the new query; `runJob` includes up to 200 chars of the response body in the warning when `!res.ok`.
- [ ] **Step 4: Seed file.** Build `src/data/exoplanets.json` in the new shape for the real 12 nearest planet systems within 30 pc, using values from the archive's public overview pages (e.g. `https://exoplanetarchive.ipac.caltech.edu/overview/<host>`) or other cited pages reachable by WebFetch/WebSearch. List every host + planet + source URL in `docs/data-notes/exoplanets-seed.md`, and note anything you could not verify (leave it `null`, never guess). Write down in the notes what you could find out about why the old `top 12 … order by` query returned far systems.
- [ ] **Step 5:** `npx vitest run` → PASS; `npm run build` → OK; home bundle unchanged; the home page "Nearest known exoplanets" now lists Proxima Cen b first.
- [ ] **Step 6:** Commit `fix(data): fetch the nearest exoplanet systems with positions and orbits`.

### Task 2: Star systems — pure data, positions, colours, sizes, cards

**Files:** Create `src/map/data/stars.js`, `src/map/stars.js`; Modify `src/map/search.js`, `src/map/card.js`, `src/map/route.js`, `src/map/units.js` (export `AU_PER_LY`); Test `tests/map/stars.test.js`, update `tests/map/search.test.js`, `tests/map/card.test.js`.

**Interfaces:**
- Consumes: Task 1 planet records.
- Produces (in `src/map/stars.js`):
  - `raDecToXyz(raDeg, decDeg, distLy)` → `{x,y,z}` in ly in the **ecliptic** frame used by the solar layer (rotate equatorial by obliquity 23.4393°), so `toWorld` applies unchanged.
  - `starColor(tempK, spectralType = null)` → `0xRRGGBB`; null temp → from spectral letter (O B A F G K M); both null → `0xffffff`.
  - `mergeSystems(bundled, planets)` → `System[]`: `{ id, name, aliases, kind: "system", pos:{x,y,z} (ly), distanceLy, star:{ tempK, radiusSun, massSun, spectralType, color }, companion?:{…, sepAu}, planets: Planet[], edge?: true, facts, sources }`; bundled stars match archive hosts only by their explicit `archiveHost`; archive hosts without a bundled entry become systems named by host; records without `ra`/`dec` or with `distanceLy > 100` are dropped (except bundled `edge` stars).
  - `Planet`: `{ id (slug of name), name, hostId, radiusEarth, orbitAu, periodDays, orbitEstimated: bool, discYear, discMethod, sources }`; `orbitAu` from Kepler's third law when missing and `periodDays` + `starMassSun` known (`a = (M · P_yr²)^(1/3)`), else `null` and drawn on an illustrative orbit.
  - `systemLayout(system)` → `{ starR, companion?: { offsetAu, r }, orbits: [{ planetId, drawAu, estimated }] }` in AU (system frame): `starR` from a power law like phase 1.1 `fitRadius`, capped so `starR < 0.6 · min(drawAu)`; `drawAu` strictly increasing with real `orbitAu`, ≥ `1.6 · starR`; illustrative orbits placed after the known ones.
  - `planetAngle(planet, date)` → radians: `hash(name)·2π + 2π·t/periodDays` (t = days since J2000); `periodDays` null → fixed angle.
  - `starDestinations(systems)` → destination objects (`layer: "stars"`, kinds `"system"`, `"exoplanet"`, `"anchor"` for `solar-system`) usable by search, panel and cards.
  - `resolveId(id, dests)` → existing id, or the host system of a known planet slug pattern, or `"stars-overview"`; `"sun"` stays the solar Sun.
- `src/map/data/stars.js`: bundled `solar-system` anchor (origin), Alpha Centauri A+B (pair, `sepAu` from source), Sirius A+B, Proxima Centauri (`archiveHost` = archive host spelling), Barnard's Star (`archiveHost`), Betelgeuse (`edge: true`, real distance in card); each with `ra`, `dec`, `distanceLy`, `tempK`, `radiusSun`, `spectralType`, 1–2 facts, sources. Real values only; web-verify each.
- `cardInfo` gains stars-layer cards: system (spectral type, distance from Earth in ly, temperature, radius × Sun, planets count, facts, sources) and exoplanet (radius × Earth or "unknown", period, distance from its star — "estimated" when from Kepler, host, discovery year/method, the note "Position along the orbit is illustrative.").

- [ ] **Step 1: Write failing tests** (key assertions):
  - `raDecToXyz` for Sirius (RA 101.287°, Dec −16.716°, 8.6 ly) and Proxima (RA 217.429°, Dec −62.680°, 4.24 ly): length equals distance (1e-9), ecliptic latitude/longitude of Sirius ≈ −39.61° / 104.08° and of Proxima ≈ −44.76° / 239.12° (±0.05°, checked with an independent rotation by obliquity 23.4393°).
  - `starColor(3000)` red > blue, `starColor(5800)` near white-yellow (r ≥ g ≥ b, all > 200), `starColor(9900)` blue ≥ red; `starColor(null,"M5.5V")` == reddish; never NaN.
  - `mergeSystems`: Proxima bundled + archive "Proxima Cen" planets → one system with bundled name and archive planets; an archive host with no bundled entry → its own system; old-shape records (no ra/dec) → dropped; Betelgeuse kept with `edge`.
  - `systemLayout`: for a fixture with planets at 0.0485 / null / 0.03 AU and a 0.15 R☉ star: no `drawAu` ≤ `starR·1.6`, strictly increasing by real distance, estimated last; Kepler fallback gives 0.0485 ± 0.002 AU for P = 11.19 d, M = 0.12 M☉.
  - `planetAngle` deterministic, advances by 2π after one period.
  - `resolveId`: unknown planet slug → its host if host exists else `"stars-overview"`; `"sun"` → `"sun"`.
  - Search finds "proxima", "GJ 887", "Proxima Cen b", "alpha centauri"; solar results still rank first for "sun".
  - Exoplanet card contains the illustrative note and a source; system card distance is in light-years.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** `npx vitest run` → PASS.
- [ ] **Step 5:** Commit `feat(map): nearby star systems data, positions and cards`.

### Task 3: Layer-aware warp planning and camera clipping (pure)

**Files:** Create `src/map/layers.js`; Modify `src/map/warp.js` only if needed for reuse; Test `tests/map/layers.test.js`.

**Interfaces:**
- Produces:
  - `LAYERS = { solar: { unit: "AU", extent: 50 }, stars: { unit: "ly", extent: 100 } }`.
  - `toLayer(dist, from, to)` converts a camera distance between layer units (AU ↔ ly via `AU_PER_LY`).
  - `planCross(fromPose, fromLayer, toPose, toLayer, opts)` → `{ legs: [ {layer, plan (planWarp-compatible)}, … ], fadeAt, duration }`: solar→stars = leg 1 zoom out in solar from `fromPose` to `handoffDist = LAYERS.solar.extent × 40` AU looking at the Sun, then leg 2 in stars from the Sun anchor at `toLayer(handoffDist)` ly to `toPose`; stars→solar mirrored. Same-layer → one leg (existing `planWarp`). Duration ≈ 1.2 s per layer crossed + pan, capped at 7 s; reduced → total 0.8 s with a fade.
  - `crossPoseAt(cross, t)` → `{ layer, target, dist, fade (0..1, peaks at the hand-off) }`.
  - `clipFor(dist, layer)` → `{ near, far }`: `near = max(FLOOR[layer], dist·0.01)` with `FLOOR = { solar: 1e-7 /*AU, as today*/, stars: 1e-12 /*ly*/ }`; `far = max(solar: 500 AU as today | stars: 1000 ly, dist·1e5)`.
- [ ] **Step 1: Write failing tests:** solar→stars legs: first leg ends in `solar` at `handoffDist` with target = Sun; second starts in `stars` at origin with `dist = handoffDist / AU_PER_LY`; continuity: `crossPoseAt` just before/after `fadeAt` gives the same physical distance (converted) within 1e-9 relative; total duration ≤ 7 s and ≥ 2 s (not reduced); reduced total = 0.8; stars→solar mirrors; same-layer returns a single leg identical to `planWarp`; `clipFor(8e-7,"stars").near < 8e-7·0.02` and `> 0`; `clipFor(0.1,"solar")` equals today's rule.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(map): cross-layer warp planning and layer-aware clipping`.

### Task 4: Stars-layer scene

**Files:** Create `src/map/view/stars-scene.js`; Modify `src/map/surface.js` only if a pure star-surface colour helper is needed (tested); Test: pure helpers only; manual Chrome via a temporary dev entry (`/map/?layer=stars` handled in Task 5 — for Task 4 render the scene through a throwaway test page outside `src/pages` or a Playwright harness that imports the module from the built site; do not ship a debug page).

**Interfaces:**
- Consumes: Task 2 systems/destinations/layout/angles, Task 3 `clipFor`.
- Produces: `createStarsScene(canvas, { date, systems })` with the **same API shape** as `createScene` (`camera, controls, renderer, ids, fov, setDate, pos(id), place, rest, follow, pose, resize, setShift, project, pick, setSelected, spin, render, dispose, size`) plus `setVisible(bool)` and `setOpacity(0..1)` for cross-fades. `setScale` exists as a no-op.
- Visuals: each system → glow sprite + constant-pixel clickable dot at `toWorld(pos)`; a child group in AU scaled by `1/AU_PER_LY` holding the star icosphere (flat-shaded, per-face colour variation around `starColor`, detail 3), companion star, planets (icospheres detail 2, colour by radius class: rocky ≤ 1.6 R⊕ grey-brown, sub-Neptune ≤ 4 cyan-blue, giant > 4 banded tan) on orbit lines, positions from `planetAngle` × `drawAu`; system details hidden beyond a distance threshold (LOD) to keep the overview cheap; Solar System anchor at origin with a small gold marker and label; Betelgeuse at the layer edge in its direction; ~400 seeded decorative points within 100 ly (not pickable). Camera near/far each frame from `clipFor(dist, "stars")`.
- [ ] **Step 1:** Tests for any new pure helper (planet colour class, LOD threshold).
- [ ] **Step 2:** Implement the scene.
- [ ] **Step 3:** Chrome (harness): overview with labels and no overlap mess; Proxima close-up (star + planets + orbit lines, no jitter while orbiting for 5 s); Alpha Cen pair; Sirius blue-white; Betelgeuse at edge; frame time in SwiftShader ≤ 2× the solar overview; no console errors. Screenshots looked at.
- [ ] **Step 4:** `npx vitest run`, `npm run build` (home/meteor unchanged). Commit `feat(map): nearby stars scene`.

### Task 5: Integration — two layers, cross-layer warp, UI, nav

**Files:** Modify `src/map/view/app.js`, `src/map/view/ui.js`, `src/map/view/fallback.js`, `src/map/view/labels.js` (if needed), `src/pages/map.astro`, `src/lib/nav.js`, nav tests; Test: update `tests/map/*` and nav tests; manual Chrome.

**Interfaces:**
- Consumes: Tasks 2–4.
- Behaviour:
  - `app.js` creates both scenes on one canvas renderer (or two stacked canvases — implementer's call, but one visible at rest), tracks `active` layer, and routes `pos/place/pick/project/labels` to the active scene.
  - Warps between layers use `planCross`/`crossPoseAt`; at the hand-off the scenes cross-fade (`setOpacity`), labels switch, distance read-out switches AU → ly; Esc skips to arrival in the target layer; a new click during a cross warp starts a fresh plan from the current pose/layer; reduced motion → fade only.
  - Arrival at a system uses `litAz`-style sunlit-side choice relative to its own star (star at the system origin: any azimuth is lit — instead pick an azimuth that shows the planets' orbit plane at the default elevation); arrival at an exoplanet frames the planet with its star in view.
  - Panel: group "Nearby stars" after "Interstellar visitors"; systems by distance, planets indented; search over both layers; `solar-system` entry warps to the Solar System overview.
  - True scale button hidden in the stars layer, note text "Sizes and orbits not to scale"; time bar stays and drives exoplanet orbits.
  - Hash: `resolveId` on load and on hashchange; `#/map/stars-overview` opens the layer overview.
  - Fallback list includes the new group and cards.
  - Nav: add `{ href: "/map/", label: "Map" }` after Explore; remove `noindex` from `map.astro`.
- [ ] **Step 1:** Update/add tests: nav includes Map; fallback list contains "Nearby stars" group; any new pure routing helper tested.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Chrome checks, screenshots looked at, desktop 1280×720 and phone 390×844: Earth → Proxima b warp (continuous: zoom-out, fade, pan, zoom-in; read-out switches to ly) and back to Mars; Esc mid-cross-warp both directions; click another star mid-warp; reduced motion; `#/map/proxima-cen-b`, `#/map/does-not-exist-b`, `#/map/solar-system`, `#/map/sun`; True scale hidden in stars and still works in solar; time bar moves exoplanets; Sirius, Alpha Cen, Betelgeuse cards; nav shows Map on every page; `/map/` scrollHeight == innerHeight; fallback list (software GPU without spoof); no console errors; solar-layer regressions (Earth close-up with Moon, Saturn lit, replay flyby).
- [ ] **Step 4:** `npx vitest run`, `npm run build`, bundle sizes. Commit `feat(map): nearby stars layer with the first cross-layer warp`.
