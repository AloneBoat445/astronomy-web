# Space Map — Phase 1.1 (realism pass) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the stray page scrollbar on `/map/`, make body sizes and the Moon's distance proportionally believable, add a "True scale" mode with real sizes/distances, and give every body a procedural low-poly surface (Earth with oceans, continents, ice caps, clouds).

**Architecture:** Size/distance rules and surface colouring are pure functions in `src/map/bodies.js` and a new `src/map/surface.js`; the Three.js view only calls them. A scale factor `s` (0 = fit, 1 = true) is animated by the view and passed to the pure functions.

**Tech Stack:** Astro 5, plain JS, Three.js, Vitest, Chrome/Playwright for visual checks.

**Spec (approved in chat on 2026-12-01, owner said "อนุมัติ"):** this phase extends `docs/superpowers/specs/2026-12-01-space-map-design.md`. Approved design points:
1. `/map/` fits the viewport exactly — no page scrollbar on desktop (1280×720) or phone (390×844).
2. Normal ("fit") mode: sizes exaggerated but proportions believable — power law instead of log; Moon ≈ ¼ of Earth (ratio 0.25–0.30); Jupiter clearly largest planet; the Sun larger than every planet but never overlapping Mercury's orbit. Moon centre at ≈ 7 drawn Earth radii from Earth's centre (gap ≈ 6 Earth radii). "Sizes not to scale" note stays.
3. "True scale" toggle: real radii (km → AU) and the real Moon distance (384,400 km). Choosing Earth frames Earth together with the Moon at its true distance. Bodies too small to see keep their labels and a marker dot. Switching animates sizes over ~1 s (instant with reduced motion). Deep link `?scale=true`.
4. Procedural low-poly surfaces, seeded and stable: Earth (ocean, green/brown continents, white poles, translucent slowly rotating cloud layer), Mars (red-orange with dark patches and polar cap), Jupiter (bands + Great Red Spot), Saturn (soft bands, translucent ring with a gap), Mercury & Moon (grey with craters), Venus (cream clouds), Uranus (cyan), Neptune (deep blue). Higher polygon count so continents read, still visibly low-poly. No copyrighted images.

## Global Constraints
- No new dependencies.
- All size/distance/colour rules are pure functions with unit tests; view code must not duplicate them.
- Home page and meteor bundles must not change size (compare `ls -la dist/_astro` before/after).
- Owner style: short Thai comments, short English names, a commit per task, commit messages ending with the two attribution lines given in the dispatch.
- Real values: Earth radius 6,378 km (as already in `PLANETS`), Moon radius 1,740 km and distance 384,400 km (already in `bodies.js`), Sun radius 695,700 km is NOT in data — use the Sun destination's `radiusKm` (700,000 km, NASA Sun Facts) for true scale.

## Review Focus
- True scale on Earth: camera near/far planes must not clip or z-fight at ~1e-4 AU distances → manual Chrome check in Task 2.
- Warping between bodies while in true scale (e.g. Earth → Neptune) must still arrive with the body visible → manual check in Task 2.
- Toggling scale mid-warp or while a card is open → no jump to wrong camera distance → manual check in Task 2.
- Phone 390×844 with the bottom sheet open: no page scroll, toggle reachable → manual check in Task 1/2.
- Reduced motion: toggle switches instantly, no animated size change → unit test of the transition helper in Task 2.

---

### Task 1: No page scrollbar on `/map/`

**Files:** Modify `src/layouts/Base.astro`, `src/pages/map.astro`.

**Interfaces:** Produces an optional `fullscreen` prop on `Base` (default false): when true, the footer is not rendered, `main` has no min-height, and the page cannot scroll (`html, body { height: 100%; overflow: hidden }` scoped to that page). Other pages unchanged.

- [ ] **Step 1:** Build and confirm the bug in Chrome: at 1280×720 and 390×844, `document.documentElement.scrollHeight > innerHeight` on `/map/`.
- [ ] **Step 2:** Implement the `fullscreen` prop and use it on `map.astro`; keep the fallback list view scrollable inside `#map-root` (it has `overflow: visible` today — make the root itself scroll when in fallback, not the page).
- [ ] **Step 3:** Verify in Chrome: `scrollHeight <= innerHeight` at both sizes, with the panel open and with a card open; the no-WebGL fallback list can still be scrolled to its last item. `/about/` still has its footer. `npx vitest run` green, `npm run build` ok.
- [ ] **Step 4:** Commit `fix(map): fill the viewport without a page scrollbar`.

### Task 2: Believable sizes + True scale mode

**Files:** Modify `src/map/bodies.js`, `src/map/view/scene.js`, `src/map/view/app.js`, `src/map/view/ui.js`, `src/pages/map.astro`; Test `tests/map/bodies.test.js` (create).

**Interfaces (pure, in `bodies.js`):**
- `fitRadius(km: number): number` AU — `K * km^0.95`, with `K` chosen so Earth (6,378 km) = 0.066 AU; the Sun is capped at `SUN_FIT = 0.17` AU.
- `trueRadius(km: number): number` AU = `km / AU_KM`.
- `radiusAt(km: number, s: number): number` — geometric (log-space) blend between fit (s=0) and true (s=1); `s` clamped to [0,1].
- `drawRadius(dest, s = 0)` — uses `radiusAt` (visitors keep `VISITOR_R` at s=0 and shrink toward a 1e-6 AU marker at s=1).
- `moonDrawDist(s = 0)` — fit: `7 * radiusAt(6378, 0)`; true: `MOON_KM / AU_KM`; blended log-space like `radiusAt`.
- `arrivalDist(dest, s = 0)` — fit: as today (`8 * drawRadius`, Sun `SUN_ARRIVE`); true: Earth = `2.4 * MOON_KM / AU_KM` (Earth + Moon in frame), Moon = `8 * trueRadius(1740)`, Sun = `8 * trueRadius(700000)`, others `8 * drawRadius(dest, 1)`; blended log-space for 0<s<1.
- `scaleStep(s: number, target: 0|1, dtMs: number, reduced: boolean): number` — moves `s` toward target at 1 unit per 1000 ms; reduced → returns `target` immediately.
- Remove `displayRadius` (replace all uses).

- [ ] **Step 1: Write failing tests** in `tests/map/bodies.test.js`:
```js
it("keeps believable fit proportions", () => {
  const e = fitRadius(6378), m = fitRadius(1740), j = fitRadius(71492);
  expect(e).toBeCloseTo(0.066, 3);
  expect(m / e).toBeGreaterThanOrEqual(0.25);
  expect(m / e).toBeLessThanOrEqual(0.3);
  for (const p of PLANETS) if (p.id !== "jupiter") expect(fitRadius(p.radiusKm)).toBeLessThan(j);
});
it("caps the Sun inside Mercury's orbit but above every planet", () => {
  const sun = drawRadius(findDestination("sun"), 0);
  expect(sun).toBeLessThanOrEqual(0.17);
  for (const p of PLANETS) expect(sun).toBeGreaterThan(fitRadius(p.radiusKm));
});
it("uses real sizes and distances at true scale", () => {
  expect(radiusAt(6378, 1)).toBeCloseTo(6378 / AU_KM, 12);
  expect(moonDrawDist(1)).toBeCloseTo(384400 / AU_KM, 12);
  expect(moonDrawDist(0)).toBeCloseTo(7 * fitRadius(6378), 9);
});
it("frames Earth and Moon together at true scale", () => {
  const d = arrivalDist(findDestination("earth"), 1);
  expect(d).toBeGreaterThan(2 * moonDrawDist(1));
  expect(d).toBeLessThan(4 * moonDrawDist(1));
});
it("blends monotonically between modes", () => {
  const a = radiusAt(6378, 0), b = radiusAt(6378, 0.5), c = radiusAt(6378, 1);
  expect(a).toBeGreaterThan(b); expect(b).toBeGreaterThan(c);
  expect(radiusAt(6378, -1)).toBe(a); expect(radiusAt(6378, 2)).toBe(c);
});
it("animates the scale switch over about a second, instantly when reduced", () => {
  expect(scaleStep(0, 1, 500, false)).toBeCloseTo(0.5, 5);
  expect(scaleStep(0.9, 1, 500, false)).toBe(1);
  expect(scaleStep(1, 0, 250, false)).toBeCloseTo(0.75, 5);
  expect(scaleStep(0, 1, 16, true)).toBe(1);
});
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the pure functions; update existing tests that used `displayRadius`.
- [ ] **Step 4:** View wiring: a "True scale" toggle button in the panel header (aria-pressed), the "Sizes not to scale" note switches to "True scale: real sizes and distances" when on; `?scale=true` starts in true scale (keep it in the URL with `replaceState` when toggled, preserving the hash). Each frame: `s = scaleStep(...)`, rescale meshes by `radiusAt/base`, reposition the Moon with `moonDrawDist(s)`, update OrbitControls limits from `arrivalDist(dest, s)`, and set `camera.near = max(1e-7, dist * 0.01)`, `camera.far = max(500, dist * 1e5)` then `updateProjectionMatrix()`. If resting at a body when toggled, glide the camera distance to the new `arrivalDist` over the same transition (no warp). Bodies whose projected radius < 2 px get a marker dot (Points/sprite, constant pixel size) so they stay clickable.
- [ ] **Step 5:** Run `npx vitest run` → PASS; build; Chrome checks (use the init-script GPU spoof from the dispatch): fit mode overview and Earth close-up (Moon clearly separate, ~¼ size); toggle True scale on Earth (Moon tiny, far, both labelled, no clipping/flicker); warp Earth → Neptune in true scale (arrives, Neptune visible); toggle during a warp (no jump); `?scale=true#/map/earth` deep link; reduced motion toggle instant; phone 390×844. Save screenshots, look at them, no console errors.
- [ ] **Step 6:** Commit `feat(map): believable proportions and a true-scale mode`.

### Task 3: Procedural low-poly surfaces

**Files:** Create `src/map/surface.js`, `tests/map/surface.test.js`; Modify `src/map/view/scene.js` (replace `faceColors` colouring with `surfaceColor`, add Earth cloud shell, Saturn ring).

**Interfaces:**
- `noise3(x, y, z, seed): number` in [0,1] — seeded 3D value noise (deterministic).
- `surfaceColor(id: string, p: {x,y,z} /*unit vector, z = north*/, seed = 1): number` — 0xRRGGBB per body as listed in the spec point 4.
- `isLand(p, seed): boolean` — Earth land mask used by `surfaceColor("earth", …)`.
- `cloudAlpha(p, t, seed): number` in [0,1] — Earth cloud coverage, `t` in seconds rotates slowly.
- `RING = { inner: 1.24, gapIn: 1.92, gapOut: 2.03, outer: 2.27 }` — Saturn ring radii in Saturn radii.

- [ ] **Step 1: Write failing tests** in `tests/map/surface.test.js`:
```js
const sphere = (n) => Array.from({ length: n }, (_, i) => { // Fibonacci sphere
  const z = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - z * z), a = i * 2.39996;
  return { x: r * Math.cos(a), y: r * Math.sin(a), z };
});
it("is deterministic", () => {
  expect(noise3(0.3, 0.2, 0.9, 7)).toBe(noise3(0.3, 0.2, 0.9, 7));
  expect(surfaceColor("earth", { x: 1, y: 0, z: 0 })).toBe(surfaceColor("earth", { x: 1, y: 0, z: 0 }));
});
it("gives Earth roughly 25-40% land and icy poles", () => {
  const pts = sphere(4000), land = pts.filter((p) => Math.abs(p.z) < 0.85 && isLand(p, 1)).length;
  const mid = pts.filter((p) => Math.abs(p.z) < 0.85).length;
  expect(land / mid).toBeGreaterThan(0.25); expect(land / mid).toBeLessThan(0.4);
  const pole = surfaceColor("earth", { x: 0, y: 0, z: 1 });
  expect(((pole >> 16) & 255) + ((pole >> 8) & 255) + (pole & 255)).toBeGreaterThan(600); // near white
});
it("colours ocean blue-dominant and land green/brown", () => {
  const pts = sphere(2000).filter((p) => Math.abs(p.z) < 0.6);
  const sea = pts.find((p) => !isLand(p, 1)), ground = pts.find((p) => isLand(p, 1));
  const c1 = surfaceColor("earth", sea), c2 = surfaceColor("earth", ground);
  expect(c1 & 255).toBeGreaterThan((c1 >> 16) & 255);
  expect((c2 >> 8) & 255).toBeGreaterThan(c2 & 255);
});
it("bands Jupiter by latitude", () => {
  const a = surfaceColor("jupiter", { x: 1, y: 0, z: 0.0 }), b = surfaceColor("jupiter", { x: 0, y: 1, z: 0.0 });
  const c = surfaceColor("jupiter", { x: Math.sqrt(0.84), y: 0, z: 0.4 });
  const d = (u, v) => Math.abs(((u >> 16) & 255) - ((v >> 16) & 255)) + Math.abs(((u >> 8) & 255) - ((v >> 8) & 255)) + Math.abs((u & 255) - (v & 255));
  expect(d(a, c)).toBeGreaterThan(d(a, b));
});
it("keeps clouds partial and moving", () => {
  const pts = sphere(1000), cov = pts.filter((p) => cloudAlpha(p, 0, 1) > 0.5).length / pts.length;
  expect(cov).toBeGreaterThan(0.15); expect(cov).toBeLessThan(0.6);
  expect(pts.some((p) => cloudAlpha(p, 0, 1) !== cloudAlpha(p, 600, 1))).toBe(true);
});
it("returns a colour for every body", () => {
  for (const id of ["sun","mercury","venus","earth","moon","mars","jupiter","saturn","uranus","neptune"])
    expect(Number.isInteger(surfaceColor(id, { x: 0, y: 0.6, z: 0.8 }))).toBe(true);
});
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `surface.js` (fbm of `noise3`; Great Red Spot as an ellipse at latitude −22°; Mars polar cap |z| > 0.92; Mercury/Moon craters as darker noise thresholds). Tune thresholds until tests pass.
- [ ] **Step 4:** View: colour each face by `surfaceColor` at the face centroid (keep flat shading); Icosahedron detail: Earth 4, Mars/Venus/Jupiter/Saturn 3, others 2, Moon 2, Sun 2; Earth cloud shell = slightly larger sphere (×1.02) with per-face alpha from `cloudAlpha`, updated every ~0.5 s; Saturn ring = `RingGeometry` using `RING` radii with a transparent gap, double-sided, alpha ~0.7, tilted with the planet. Rebuild nothing per frame except cloud alpha.
- [ ] **Step 5:** Run tests → PASS; build; Chrome screenshots of Earth, Mars, Jupiter, Saturn close-ups (desktop + one phone), look at them — continents must be recognisable as land/sea patches; FPS check: render loop frame time in SwiftShader not worse than 2× the phase-1 overview. No console errors. Home/meteor bundles unchanged.
- [ ] **Step 6:** Commit `feat(map): procedural low-poly surfaces`.
