# Space Map Phase 3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Milky Way layer to the space map, a scale bar to jump between layers, and zoom-through at a layer's edge.

**Architecture:** `layers.js` grows from two layers to an ordered list (`solar` AU, `stars` ly, `galaxy` ly; the Sun is the origin of all three) and chains cross-layer warps leg by leg. A new `galaxy.js` holds the destinations and the galactic→ecliptic maths; a new `galaxy-scene.js` draws the point-cloud galaxy with the same interface as `stars-scene.js`; `app.js` drives three stacked canvases. A pure `edge.js` decides when zooming past a limit becomes a layer change; `ui.js` gains the scale bar.

**Tech Stack:** Astro 5, plain JS, three.js, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-14-space-map-phase3-design.md`

## Global Constraints

- Layer order `["solar", "stars", "galaxy"]`; units AU, ly, ly; the Sun at the origin of every layer.
- Scale bar labels, fixed: Solar System `10¹³ m`, Nearby stars `10¹⁸ m`, Milky Way `10²¹ m`. Current layer in `--blue`; others are `<button>`s, ≥ 44 px tall on touch.
- Galaxy: 50,000 ly disc radius around the centre; the centre at 26,700 ly towards l = 0°, b = 0°; one arm passes through the Sun.
- Destinations and figures (re-check each against its source when writing the data): Sagittarius A* 26,700 ly (GRAVITY 2019, 8.178 kpc); Carina Nebula 7,700 ly (Shull et al. 2021, 2.35 kpc); Omega Centauri 17,700 ly (Baumgardt & Vasiliev 2021, 5.426 kpc); Large Magellanic Cloud 162,000 ly (Pietrzyński et al. 2019, 49.59 kpc); Small Magellanic Cloud 204,000 ly (Graczyk et al. 2020, 62.44 kpc); Orion Arm (the Sun lies in it; cite a confirmed source or a NASA page).
- Warp chain: pairwise legs, hand-off at the Sun, total capped at the existing 7 s; reduced motion keeps the single short fade.
- Zoom-through: never from one small input; resets after 600 ms with no zoom input; inward only from a layer's overview.
- Tokens from MASTER.md only; reduced motion respected; no new dependencies.
- Short Thai comments, short English names; every task ends with `npm test` green and `npm run build` succeeding.

## Review Focus

1. A warp interrupted mid-chain (a second destination picked while crossing Stars on the way to the galaxy) lands cleanly on the new target with exactly one visible layer.
2. Deep links on load (`#/map/lmc`, `#/map/galaxy-overview`) open the galaxy layer directly, with the right bar state.
3. Trackpad inertia at the edge: a long smooth scroll must cross only once, not twice (Solar → Stars → Galaxy) in one gesture.
4. Phone at 390 px: the bar, the time bar, the readout and Info do not overlap.
5. Reduced motion across three layers: one short fade, no intermediate layer flash.

---

### Task 1: Layers generalise to an ordered list

**Files:** Modify `src/map/layers.js`, `src/map/units.js` (if a helper is needed); Test `tests/map/layers.test.js`.

**Interfaces:**
- Produces: `ORDER = ["solar", "stars", "galaxy"]`; `LAYERS.galaxy = { unit: "ly", extent: 60000 }`; `toLayer(dist, from, to)` for any pair; `planCross(...)` returning `{ legs, handoffs: number[], fadeAt: handoffs[0] ?? null, duration, reduced }` with one leg per layer on the path; `blendAt(cross, t) -> { a: layer, b: layer, m: number }` (the two layers being cross-faded and the weight of `b`; outside a fade `a === b`, `m = 1`); `crossPoseAt`, `mixAt`, `crossDone`, `clipFor`, `convertPose`, `realKm` all accept `"galaxy"`.
- Hand-off distances: solar|stars at 2,000 AU (as today); stars|galaxy at 2,000 ly.

- [ ] **Step 1: Write the failing tests**

```js
it("converts between stars and galaxy 1:1 (both light-years)", () => expect(toLayer(5, "stars", "galaxy")).toBe(5));
it("chains solar → galaxy through stars", () => {
  const c = planCross({ target: O, dist: 2 }, "solar", { target: { x: 0, y: 0, z: 26700 }, dist: 150000 }, "galaxy");
  expect(c.legs.map((l) => l.layer)).toEqual(["solar", "stars", "galaxy"]);
  expect(c.handoffs).toHaveLength(2);
  expect(c.duration).toBeLessThanOrEqual(7 + 1e-9);
});
it("blendAt fades stars into galaxy at the second hand-off", () => {
  const c = planCross(/* solar → galaxy as above */);
  const b = blendAt(c, c.handoffs[1]);
  expect([b.a, b.b]).toEqual(["stars", "galaxy"]);
  expect(b.m).toBeCloseTo(0.5, 6);
});
it("reduced motion is one fade between the end layers only", () => {
  const c = planCross(/* solar → galaxy */, { reduced: true });
  expect(c.legs.map((l) => l.layer)).toEqual(["solar", "galaxy"]);
});
it("keeps two-layer plans unchanged", () => { /* existing fadeAt tests still pass untouched */ });
```

- [ ] **Step 2: Run** `npx vitest run tests/map/layers.test.js` → FAIL (`blendAt` not exported / `galaxy` unknown).
- [ ] **Step 3: Implement** in `layers.js`. `crossPoseAt` picks the leg by the hand-off times; fade around each hand-off as today (`FADE_S`). Existing exports keep their behaviour for two layers.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat(map): layers as an ordered list with chained warps`.

### Task 2: Milky Way data and galactic coordinates

**Files:** Create `src/map/galaxy.js`, `src/map/data/galaxy.js`; Modify `src/map/search.js`, `src/map/route.js`, `src/map/card.js`; Test `tests/map/galaxy.test.js`, `tests/map/search.test.js`, `tests/map/card.test.js`.

**Interfaces:**
- Produces: `galToXyz(lDeg, bDeg, distLy) -> {x,y,z}` in the same ecliptic frame as `raDecToXyz`; `GALAXY_OV = "galaxy-overview"`; `CENTRE` (Sgr A* position); `galaxyDestinations() -> [{ id, name, kind, layer: "galaxy", pos, distanceLy, facts, sources }]` with ids `sgr-a-star`, `orion-arm`, `carina-nebula`, `omega-centauri`, `lmc`, `smc`; `ALL` and `GALAXY_DESTS` in `search.js`; `routeId` and `layerOf` know `GALAXY_OV` and galaxy ids; `cardInfo` renders galaxy kinds with distance from the Sun and sources.

- [ ] **Step 1: Write the failing tests**

```js
it("Sgr A* lies towards RA 266.4°, Dec −28.9°", () => {
  const p = galToXyz(0, 0, 26700), q = raDecToXyz(266.405, -28.936, 26700);
  expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)).toBeLessThan(26700 * 0.002);
});
it("the north galactic pole is RA 192.86°, Dec 27.13°", () => { /* same shape with b = 90 */ });
it("has the six destinations at their distances", () => {
  const d = Object.fromEntries(galaxyDestinations().map((x) => [x.id, x.distanceLy]));
  expect(d).toMatchObject({ "sgr-a-star": 26700, "carina-nebula": 7700, "omega-centauri": 17700, lmc: 162000, smc: 204000 });
});
it("every destination has at least one source with a URL", () => { /* sources[].url starts with https:// */ });
it("routes #/map/lmc and #/map/galaxy-overview to the galaxy layer", () => {
  expect(layerOf("lmc", ALL)).toBe("galaxy");
  expect(layerOf(GALAXY_OV, ALL)).toBe("galaxy");
});
```

- [ ] **Step 2: Run** the three test files → FAIL.
- [ ] **Step 3: Implement.** Galactic→equatorial with the IAU J2000 rotation (NGP RA 192.85948°, Dec 27.12825°, l of NCP 122.93192°), then the existing equatorial→ecliptic step. Positions: l/b from SIMBAD or the papers (Carina l 287.6°, b −0.6°; ω Cen l 309.1°, b +15.0°; LMC l 280.5°, b −32.9°; SMC l 302.8°, b −44.3°); check each and cite it. The Orion Arm destination sits at the Sun's position offset 1,000 ly along the arm. Write facts in plain English, 2–3 per destination.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat(map): Milky Way destinations and galactic coordinates`.

### Task 3: Galaxy scene

**Files:** Create `src/map/view/galaxy-scene.js`; Modify `src/lib/sky.js` (export an `armOffset` option for `galaxyPoints` if needed); Test `tests/sky.test.js` (generator options only).

**Interfaces:**
- Consumes: `galaxyPoints(n, seed)` from `sky.js`; `CENTRE`, `galaxyDestinations()` from Task 2.
- Produces: `createGalaxyScene(canvas, { dests }) -> { camera, controls, renderer, ids, fov, setDate(){}, setScale(){}, pos, place, rest, follow, pose, resize, setShift, project, pick, setSelected, spin, render, dispose, setVisible, setOpacity, extent, size }` — the same shape as `createStarsScene`.
- Look: 8,000 points (`THREE.Points`, size attenuated off, vertex colours: warm bulge `#ffe2ba`, arms `#c4d4ff`, alpha ≈ 0.5), disc in the galactic plane, scaled to 50,000 ly around `CENTRE`, rotated so an arm passes the Sun; the Sun marker in `--blue`; destination markers as small points with labels; Magellanic Clouds as 600-point clouds each.

- [ ] **Step 1: Write the failing test** in `tests/sky.test.js`: `galaxyPoints(n, seed, { rotate })` rotates every point by `rotate` radians (compare one point with and without).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** the option and the scene. **Step 4:** `npm test` → PASS; `npm run build` → succeeds. Headless check (Playwright + GPU spoof): mount `/map/#/map/galaxy-overview` after Task 4 wires it; until then a scratch page is not committed.
- [ ] **Step 5: Commit** `feat(map): galaxy scene`.

### Task 4: Three layers in the app

**Files:** Modify `src/map/view/app.js`, `src/pages/map.astro` (third canvas + label layer), `src/map/view/ui.js` (`GROUPS` gains `["galaxy", "Milky Way"]`), `src/map/view/fallback.js` (list mode shows the new group); Test `tests/map/view-helpers.test.js` (`listGroups`).

**Interfaces:**
- Consumes: Task 1 (`ORDER`, `planCross`, `blendAt`), Task 2 (`GALAXY_OV`, `GALAXY_DESTS`), Task 3 (`createGalaxyScene`).
- Produces: `LS = ORDER`; opacity of each canvas from `blendAt` (only `a` and `b` visible during a warp, one canvas otherwise); `goTo(id)` works for every layer; overview of the galaxy frames the disc (target `CENTRE`).

- [ ] **Step 1: Write the failing test:** `listGroups(ALL)` has a "Milky Way" group with the six destinations in the order of Task 2.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** Replace two-layer assumptions (`other()`, `w.to === "stars"`) with `blendAt`. **Step 4:** `npm test` → PASS; build; headless: open `#/map/lmc` on load, warp Earth → Sgr A* and back, pick Proxima during that warp; exactly one visible canvas at rest each time; no page errors.
- [ ] **Step 5: Commit** `feat(map): three layers, warp Solar System to the Milky Way`.

### Task 5: Scale bar and zoom-through

**Files:** Create `src/map/edge.js`; Modify `src/map/view/ui.js` (`scaleBar`), `src/map/view/app.js` (wheel and pinch at limits), `src/pages/map.astro` (bar styles); Test `tests/map/edge.test.js`.

**Interfaces:**
- Produces: `createEdge({ need = 3, resetMs = 600 }) -> { push(dir: "out"|"in", now: number) -> "hint"|"go"|null, reset() }` — counts zoom steps in one direction at a limit; `"hint"` on the first, `"go"` when `need` steps arrive with no gap over `resetMs`; after `"go"` it ignores input for 1,200 ms (one crossing per gesture). `ui.setLayer(layer)` updates the bar; the bar calls `h.onLayer(layer)`.

- [ ] **Step 1: Write the failing tests**

```js
it("one flick only hints", () => { const e = createEdge(); expect(e.push("out", 0)).toBe("hint"); });
it("three steps in a row go", () => { const e = createEdge(); e.push("out", 0); e.push("out", 100); expect(e.push("out", 200)).toBe("go"); });
it("a pause resets the count", () => { const e = createEdge(); e.push("out", 0); e.push("out", 100); expect(e.push("out", 900)).toBe("hint"); });
it("a long inertial scroll crosses once", () => {
  const e = createEdge(); const r = [];
  for (let t = 0; t < 1000; t += 50) r.push(e.push("out", t));
  expect(r.filter((x) => x === "go")).toHaveLength(1);
});
it("changing direction starts over", () => { const e = createEdge(); e.push("out", 0); e.push("out", 50); expect(e.push("in", 100)).toBe("hint"); });
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** `edge.js`; the bar markup (`<nav aria-label="Scale">`, three buttons, `aria-current` on the current layer, the 10ⁿ label beside it); hint text "Keep zooming to leave the Solar System" / "…to leave the nearby stars" / "Keep zooming in to return to the nearby stars"; in `app.js`, a zoom input counts only when the camera is at `maxDistance` (out) or, at an overview, at `minDistance` (in). On phones the bar sits under the top edge and above the readout, with Info and the readout moved down as needed.
- [ ] **Step 4: Run** `npm test` → PASS; build; headless at 1366×720 and 390×844: no overlap between bar, readout, Info and time bar; wheel ×1 at the solar edge shows the hint and stays; wheel ×3 crosses to Nearby stars; 20 inertial wheel events cross once.
- [ ] **Step 5: Commit** `feat(map): scale bar and zoom-through between layers`.
