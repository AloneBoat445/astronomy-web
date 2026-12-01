# Space Map — Phase 1 (Solar System) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A hidden `/map/` page with a low-poly 3D Solar System at today's real planet positions, warp travel between objects, click + search selection, info cards, time control and "Replay flyby" for 'Oumuamua and 3I/ATLAS.

**Architecture:** All math lives in pure, tested modules under `src/map/` (units, Kepler, hyperbolic orbits, destinations, search, warp path, clock). Rendering lives in `src/map/view/` (Three.js scene + HTML overlay UI) and only consumes those modules. The page lazy-loads Three.js; no WebGL or a software GPU shows a plain list + cards instead.

**Tech Stack:** Astro 5 (static), plain JS ES modules, Three.js (new dependency), Vitest, Chrome/Playwright for manual checks.

**Spec:** `docs/superpowers/specs/2026-12-01-space-map-design.md`

## Global Constraints
- One new dependency only: `three`. No React.
- Phase 1: `/map/` reachable by direct link, NOT in `src/lib/nav.js`, page has `<meta name="robots" content="noindex">`.
- Units: Solar System layer works in AU (1 AU = 149,597,870.7 km); 1 light-year = 9,460,730,472,580.8 km.
- Simulated dates are limited to 1800-01-01 … 2050-12-31 (JPL approximate elements' valid range).
- Same-layer warp duration 2–4 s, scaled by log(distance); reduced motion → 0.6 s fade, no camera swoop.
- Every number shown on a card has an entry in that object's `sources`. Sizes drawn are exaggerated; UI shows "Sizes not to scale".
- Owner's code style: short Thai comments, short English names, pure functions tested, logic separate from rendering, a commit per task.
- 3D code loads only on `/map/`; other pages' bundles must not grow.

## Review Focus
- An unknown or stale hash (`#/map/pluto`, `#/map/`) → layer overview with the Sun selected, no error. → test in Task 4 (`findDestination` returns null) + manual in Task 7.
- Search with no hits, symbols, accents or "ʻOumuamua" typed as "oumuamua" → sensible results or "No matches", never a crash. → tests in Task 4.
- Selecting a new target or pressing Esc during a warp → Esc jumps to arrival; a new click restarts the warp from the camera's current pose (no snap). → tests in Task 5 (`skipWarp`, `planWarp` from mid-pose).
- Time control pushed past 2050 or replay before 1800 → date clamps at the limit and play stops. → test in Task 6.
- Window resize / phone rotation mid-warp, 360 px wide screens → camera aspect updates, panel becomes bottom sheet, card never hides the whole target. → manual check in Task 7.

---

### Task 1: Map page skeleton, units, Three.js dependency

**Files:**
- Modify: `package.json` (add `three`), `tests/nav.test.js`
- Create: `src/map/units.js`, `src/pages/map.astro`, `tests/map/units.test.js`

**Interfaces:**
- Produces: `AU_KM`, `LY_KM` constants; `formatDistance(km: number): string`; `/map/` page with `<div id="map-root">` (full viewport below the nav), `noindex`.

- [ ] **Step 1: Write failing tests** in `tests/map/units.test.js`:
```js
expect(AU_KM).toBe(149597870.7);
expect(LY_KM).toBeCloseTo(9.4607304725808e12, -3);
expect(formatDistance(384400)).toBe("384,400 km");
expect(formatDistance(AU_KM * 5.2)).toBe("5.20 AU");
expect(formatDistance(LY_KM * 4.24)).toBe("4.24 light-years");
expect(formatDistance(LY_KM * 2.5e6)).toBe("2.5 million light-years");
expect(formatDistance(0)).toBe("0 km");
expect(formatDistance(NaN)).toBe("—");
```
and in `tests/nav.test.js`: `it("map stays hidden in phase 1", () => expect(navItems.some((i) => i.href === "/map/")).toBe(false))`.
- [ ] **Step 2:** Run `npx vitest run tests/map/units.test.js` → FAIL (module missing).
- [ ] **Step 3:** Implement `src/map/units.js`. Thresholds: < 0.1 AU → km with thousands separators; < 0.05 ly → AU (2 decimals); < 1e6 ly → light-years (2 decimals); else "X.X million light-years".
- [ ] **Step 4:** `npm install three`; create `src/pages/map.astro` using `Base` (title "Space Map"), `noindex` meta, a `#map-root` container and a `<noscript>`/placeholder text. Run `npx vitest run` → all PASS; `npm run build` → page `/map/index.html` exists.
- [ ] **Step 5:** Commit `feat(map): page skeleton, distance units`.

### Task 2: Planet positions (Kepler)

**Files:**
- Create: `src/map/kepler.js`, `src/map/data/planets.js`, `tests/map/kepler.test.js`

**Interfaces:**
- Produces: `julianCenturies(date: Date): number` (T from J2000.0 = JD 2451545.0); `solveKepler(M: number, e: number): number` (eccentric anomaly, radians, Newton iteration to 1e-10, max 30 iterations); `planetPosition(el, date): {x,y,z}` in AU, heliocentric J2000 ecliptic; `PLANETS: {id, name, el:{a,e,I,L,wbar,node, da,de,dI,dL,dwbar,dnode}, color, radiusKm}[]` for mercury, venus, earth, mars, jupiter, saturn, uranus, neptune — values copied from JPL "Approximate Positions of the Planets", Table 1 (1800–2050 AD), https://ssd.jpl.nasa.gov/planets/approx_pos.html, with that URL in a comment (Earth row = "EM Bary").

- [ ] **Step 1: Write failing tests:**
```js
it("solves Kepler's equation", () => {
  const E = solveKepler(1.0, 0.5);
  expect(E - 0.5 * Math.sin(E)).toBeCloseTo(1.0, 9);
  expect(solveKepler(0, 0.2)).toBe(0);
});
it("puts Earth at its J2000 position", () => {
  const p = planetPosition(PLANETS.find((x) => x.id === "earth").el, new Date("2000-01-01T12:00:00Z"));
  expect(p.x).toBeCloseTo(-0.177, 2);
  expect(p.y).toBeCloseTo(0.967, 2);
  expect(Math.abs(p.z)).toBeLessThan(1e-3);
});
it("keeps every planet between perihelion and aphelion", () => {
  for (const pl of PLANETS) for (const d of ["1850-06-01", "2026-12-01", "2049-01-01"]) {
    const { x, y, z } = planetPosition(pl.el, new Date(d));
    const r = Math.hypot(x, y, z), { a, e } = pl.el;
    expect(r).toBeGreaterThan(a * (1 - e) * 0.98);
    expect(r).toBeLessThan(a * (1 + e) * 1.02);
  }
});
it("moves Earth half an orbit in half a year", () => {
  const e = PLANETS.find((x) => x.id === "earth").el;
  const a = planetPosition(e, new Date("2026-01-01")), b = planetPosition(e, new Date("2026-07-02"));
  expect(a.x * b.x + a.y * b.y).toBeLessThan(-0.9);
});
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement per JPL's recipe on the same page (elements at T, M = L − ϖ wrapped to ±180°, ω = ϖ − Ω, solve E, orbital-plane coords, rotate by ω, I, Ω). Degrees in data, radians inside.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(map): planet positions from JPL elements`.

### Task 3: Interstellar visitors (hyperbolic paths)

**Files:**
- Create: `src/map/hyperbolic.js`, `src/map/data/visitors.js`, `tests/map/hyperbolic.test.js`

**Interfaces:**
- Consumes: `julianCenturies` is not needed; uses Julian dates directly.
- Produces: `solveHyperbolic(M: number, e: number): number` (H with e·sinh H − H = M); `visitorPosition(o, date): {x,y,z}` AU, same frame as planets; `visitorPath(o, fromDate, toDate, n): {x,y,z}[]`; `VISITORS: {id, name, q, e, i, node, peri, tp: string /*ISO*/, mu:"sun"}[]` for `oumuamua` and `3i-atlas`.
- Element values: take from JPL SBDB (https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html, objects `1I` and `3I`) and put the lookup URL + retrieval date in a comment. Expected magnitudes for sanity: 'Oumuamua q≈0.256 AU, e≈1.20, i≈122.7°, perihelion 2017-09-09; 3I/ATLAS q≈1.36 AU, e≈6.1, i≈175°, perihelion late Oct 2025. If SBDB cannot be reached, stop and report; do not invent values.

- [ ] **Step 1: Write failing tests:**
```js
it("solves the hyperbolic Kepler equation", () => {
  const H = solveHyperbolic(2.0, 1.5);
  expect(1.5 * Math.sinh(H) - H).toBeCloseTo(2.0, 9);
});
it("is at distance q at perihelion", () => {
  for (const o of VISITORS) {
    const p = visitorPosition(o, new Date(o.tp));
    expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(o.q, 3);
  }
});
it("is far away and leaving by December 2026", () => {
  const o = VISITORS.find((v) => v.id === "oumuamua");
  const a = visitorPosition(o, new Date("2026-12-01")), b = visitorPosition(o, new Date("2027-12-01"));
  expect(Math.hypot(a.x, a.y, a.z)).toBeGreaterThan(20);
  expect(Math.hypot(b.x, b.y, b.z)).toBeGreaterThan(Math.hypot(a.x, a.y, a.z));
});
it("samples a path of n points", () => {
  const o = VISITORS[0];
  expect(visitorPath(o, new Date("2017-01-01"), new Date("2018-06-01"), 50)).toHaveLength(50);
});
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement with Gaussian constant k = 0.01720209895 (AU^1.5/day): n = k / (−a)^1.5 where a = q / (1 − e); M = n·(JD − JD_tp); true anomaly from tanh(H/2); rotate by ω (peri), i, Ω (node).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(map): hyperbolic paths for interstellar visitors`.

### Task 4: Destinations and search

**Files:**
- Create: `src/map/data/destinations.js`, `src/map/search.js`, `tests/map/search.test.js`

**Interfaces:**
- Produces: `DESTINATIONS: {id, name, aliases: string[], layer: "solar", kind: "star"|"planet"|"moon"|"visitor", type: string, radiusKm: number|null, facts: string[], articleSlug?: string, liveSource?: "sbdb", sources: {label,url}[]}[]` for sun, mercury … neptune, moon, oumuamua (`articleSlug:"oumuamua"`, `liveSource:"sbdb"`), 3i-atlas; `findDestination(id: string): object|null`; `searchDestinations(query: string, list = DESTINATIONS): object[]`.
- Facts: 1–2 short sentences each, every number backed by a source (NASA planetary fact sheets https://nssdc.gsfc.nasa.gov/planetary/factsheet/ are fine).

- [ ] **Step 1: Write failing tests:**
```js
it("finds by id and returns null for unknown ids", () => {
  expect(findDestination("mars").name).toBe("Mars");
  expect(findDestination("pluto")).toBeNull();
  expect(findDestination("")).toBeNull();
});
it("matches names and aliases, ignoring case and accents", () => {
  expect(searchDestinations("oumuamua")[0].id).toBe("oumuamua");
  expect(searchDestinations("ʻOUMUAMUA")[0].id).toBe("oumuamua");
  expect(searchDestinations("red planet")[0].id).toBe("mars");
  expect(searchDestinations("3i")[0].id).toBe("3i-atlas");
});
it("ranks prefix matches before substring matches", () => {
  expect(searchDestinations("ur")[0].id).toBe("uranus");
});
it("returns everything for an empty query and nothing for junk", () => {
  expect(searchDestinations("   ")).toHaveLength(DESTINATIONS.length);
  expect(searchDestinations("<script>!!")).toEqual([]);
});
it("every destination has sources and a planet record when it is a planet", () => {
  for (const d of DESTINATIONS) expect(d.sources.length).toBeGreaterThan(0);
});
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; normalise with `normalize("NFD")`, strip combining marks and the ʻokina (U+02BB), lowercase, trim.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(map): destinations and search`.

### Task 5: Warp path planning

**Files:**
- Create: `src/map/warp.js`, `tests/map/warp.test.js`

**Interfaces:**
- Produces:
  - `warpDuration(distanceAU: number, reduced: boolean): number` seconds.
  - `planWarp(from: Pose, to: Pose, opts: {reduced: boolean}): Plan` where `Pose = {target:{x,y,z}, dist: number}` (camera looks at `target` from `dist` AU away, fixed viewing direction per layer) and `Plan = {from, to, duration, peak, fade: boolean}`; `peak` = zoom-out distance = max(from.dist, to.dist, |to.target − from.target| × 1.4).
  - `poseAt(plan: Plan, t: number /*seconds*/): {target, dist, fade: number /*0..1, only when plan.fade*/}`: beat 1 (0–30 %) dist eases from `from.dist` to `peak`; beat 2 (30–70 %) target eases from → to; beat 3 (70–100 %) dist eases to `to.dist`. Easing `easeInOutCubic`.
  - `skipWarp(plan): Pose` returns `plan.to`.

- [ ] **Step 1: Write failing tests:**
```js
const A = { target: { x: 1, y: 0, z: 0 }, dist: 0.01 }, B = { target: { x: 5.2, y: 0, z: 0 }, dist: 0.05 };
it("lasts 2-4 s and grows with distance", () => {
  expect(warpDuration(0.003, false)).toBeGreaterThanOrEqual(2);
  expect(warpDuration(30, false)).toBeLessThanOrEqual(4);
  expect(warpDuration(30, false)).toBeGreaterThan(warpDuration(0.5, false));
  expect(warpDuration(30, true)).toBe(0.6);
});
it("starts at from, ends at to", () => {
  const p = planWarp(A, B, { reduced: false });
  expect(poseAt(p, 0)).toMatchObject(A);
  expect(poseAt(p, p.duration)).toMatchObject(B);
  expect(poseAt(p, p.duration + 5)).toMatchObject(B);
});
it("zooms out in the middle", () => {
  const p = planWarp(A, B, { reduced: false });
  expect(poseAt(p, p.duration / 2).dist).toBeCloseTo(p.peak, 5);
  expect(p.peak).toBeGreaterThan(5);
});
it("reduced motion fades instead of flying", () => {
  const p = planWarp(A, B, { reduced: true });
  expect(p.fade).toBe(true);
  expect(poseAt(p, p.duration * 0.25).target).toEqual(A.target);
  expect(poseAt(p, p.duration * 0.75).target).toEqual(B.target);
  expect(poseAt(p, p.duration / 2).fade).toBeCloseTo(1, 5);
});
it("can restart from a mid-warp pose and be skipped", () => {
  const p = planWarp(A, B, { reduced: false });
  const mid = poseAt(p, p.duration * 0.4);
  const q = planWarp(mid, A, { reduced: false });
  expect(poseAt(q, 0)).toMatchObject({ target: mid.target, dist: mid.dist });
  expect(skipWarp(q)).toEqual(A);
});
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Duration: `clamp(2 + 0.5 * log10(max(d,1e-4) / 0.001), 2, 4)` scaled so 0.003 AU → ~2 s and ≥30 AU → 4 s (any monotone formula meeting the tests). Reduced: target jumps at 50 %, `fade` = 1 − |2t/duration − 1|.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(map): warp path planning`.

### Task 6: Simulation clock and flyby replay

**Files:**
- Create: `src/map/clock.js`, `tests/map/clock.test.js`

**Interfaces:**
- Produces: `RATES = [0, 1, 30, 365]` (days per second; labels "Pause", "1 day/s", "1 month/s", "1 year/s"); `createClock(now: Date): Clock` `Clock = {date: Date, rate: number}` with rate 0; `tick(clock, dtMs): Clock`; `setRate(clock, rate): Clock`; `toNow(clock, now: Date): Clock` (rate 0); `replay(clock, visitor): Clock` → date = visitor.tp − 120 days, rate 30; tick stops replay automatically at tp + 240 days (rate → 0); all dates clamped to 1800-01-01 … 2050-12-31, rate → 0 at a limit.

- [ ] **Step 1: Write failing tests:**
```js
const now = new Date("2026-12-01T00:00:00Z");
it("does not move when paused", () => expect(tick(createClock(now), 1000).date).toEqual(now));
it("advances by rate days per second", () => {
  const c = tick(setRate(createClock(now), 30), 2000);
  expect(c.date.toISOString().slice(0, 10)).toBe("2027-01-30");
});
it("clamps at 2050 and pauses", () => {
  const c = tick(setRate(createClock(new Date("2050-12-20")), 365), 1000);
  expect(c.date.toISOString().slice(0, 10)).toBe("2050-12-31");
  expect(c.rate).toBe(0);
});
it("replays a flyby from before perihelion and stops after it", () => {
  const v = { tp: "2017-09-09T12:00:00Z" };
  let c = replay(createClock(now), v);
  expect(c.date < new Date(v.tp)).toBe(true);
  expect(c.rate).toBe(30);
  for (let i = 0; i < 20; i++) c = tick(c, 1000);
  expect(c.rate).toBe(0);
  expect(c.date <= new Date(new Date(v.tp).getTime() + 241 * 864e5)).toBe(true);
});
it("toNow resets date and pauses", () => {
  const c = toNow(setRate(createClock(new Date("2017-01-01")), 30), now);
  expect(c).toEqual({ date: now, rate: 0, stopAt: null });
});
```
(`Clock` therefore also carries `stopAt: Date|null`.)
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement as immutable updates.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(map): simulation clock and flyby replay`.

### Task 7: 3D scene and UI

**Files:**
- Create: `src/map/view/scene.js` (Three.js: renderer, camera, lights, low-poly bodies, orbit lines, visitor paths, picking), `src/map/view/labels.js` (HTML labels projected each frame, overlap hiding by priority sun > planets > moon > visitors), `src/map/view/ui.js` (panel + search, card, time bar, warp read-out), `src/map/view/app.js` (wires everything, hash routing, render loop), `src/map/view/fallback.js` (list + cards without 3D); Modify: `src/pages/map.astro` (markup + styles + lazy `import("../map/view/app.js")`).

**Interfaces:**
- Consumes: everything from Tasks 1–6; `isSoftwareGpu` from `src/lib/quality.js`.
- Produces: `startMap(root: HTMLElement): {destroy}`.

Decisions for this task:
- Bodies: `IcosahedronGeometry` detail 1–2, `flatShading: true`, per-face colour jitter ±8 %; Sun = emissive + additive glow sprite; Saturn ring = `RingGeometry` 64 segments. Display radius = `0.02 + 0.012 * log10(radiusKm)` AU (shown as "Sizes not to scale"). Moon drawn at 0.03 AU from Earth (labelled not to scale).
- Orbit lines: 256-point loops from `planetPosition` over one period; visitor paths from `visitorPath` (±3 years around tp), dashed; marker at the clock date.
- Camera: fixed viewing direction 25° above the ecliptic; at rest auto-orbits 2°/s and allows drag-orbit + wheel/pinch zoom between 0.5× and 4× the arrival distance (OrbitControls with `enablePan=false`). Arrival distance = 8 × display radius (Sun: 2 AU overview).
- Selection: raycast on bodies + label clicks; search Enter → top hit; panel collapsible, bottom sheet under 760 px.
- Card: name, type, distance from Earth (`formatDistance`, recomputed for the clock date), real radius, facts, live data (`src/data/sbdb.json` eccentricity for 'Oumuamua), sources, "Read more" → `/explore/<articleSlug>/`, "Replay flyby" for visitors.
- Hash: `#/map/<id>`; unknown → Sun overview; changing target updates the hash with `history.replaceState`.
- Warp read-out: during a warp show the straight-line distance between the two targets via `formatDistance`; Esc / tap on read-out → `skipWarp`.
- Performance: pixel ratio ≤ 1.5, pause when `document.hidden` or page scrolled away, `prefers-reduced-motion` → `planWarp(..., {reduced:true})` and no auto-orbit.
- Fallback when WebGL2 missing or `isSoftwareGpu(renderer)`: render `fallback.js` (destination list grouped by kind + the same cards).

- [ ] **Step 1:** Build the scene with today's planets and the overview camera; run `npm run build`, open `/map/` in Chrome (desktop 1280×720 and 390×844), screenshot: 8 planets, orbits, labels readable, no console errors.
- [ ] **Step 2:** Add selection, warp and card; check in Chrome: click Mars → warp 2–4 s, read-out shows "… AU", card opens with sources; search "red planet" + Enter → Mars; Esc mid-warp → arrives; reload with `#/map/jupiter` → starts at Jupiter; `#/map/pluto` → overview, no errors.
- [ ] **Step 3:** Add time bar and replay; check: "1 year/s" moves planets; 'Oumuamua card → Replay flyby → object swings past the Sun in 2017, stops, date shown; "Now" returns to today.
- [ ] **Step 4:** Check fallbacks: Chrome with `--disable-webgl` → list + cards; reduced motion → fades; resize from 1280 to 390 px mid-warp → no distortion, bottom sheet.
- [ ] **Step 5:** Run `npx vitest run` (all pass) and `npm run build`; confirm the home page bundle did not grow (compare `dist/_astro` file list/sizes for `index` before/after). Commit `feat(map): 3D solar system with warp, cards and time control`.
