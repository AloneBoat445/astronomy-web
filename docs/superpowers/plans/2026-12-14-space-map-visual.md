# Space map visual phase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Milky Way layer looks like a galaxy (bloom, soft fading edge, dust, haze, deep starfield). Arriving at Sagittarius A* opens a zoomable ray-traced black hole. Every map layer gets the quiet HUD.

**Architecture:**
- Pure maths and data go in small tested modules: `galaxy-geom.js` additions, new `src/map/bh.js`, and `src/lib/quality.js` additions.
- The galaxy scene swaps its 8,000-dot disc for layered point clouds, rendered through its own `EffectComposer` with `UnrealBloomPass`.
- The black hole is a fourth canvas with its own three.js renderer. It draws the shared shader file in an `SGR` mode, and `app.js` fades it in after arrival.
- The HUD changes live in `ui.js`, `labels.js` and `map.astro` CSS.

**Tech Stack:** Astro 5, plain JS, three.js (+ `three/addons` postprocessing), Vitest.

**Spec:** docs/superpowers/specs/2026-12-14-space-map-visual-design.md. Visual target: docs/superpowers/mockups/2026-12-14-galaxy-bloom.html and docs/superpowers/mockups/2026-12-14-sgr-a-star.html.

## Global Constraints

- No new npm dependencies. `EffectComposer`, `RenderPass`, `UnrealBloomPass` and `OutputPass` come from `three/addons/postprocessing/`.
- Phase 3 geometry contract stays:
  - the Sun is at the origin, and `CENTRE` is 26,700 ly toward l=0;
  - arm 0 passes through the Sun (`sunArmRotation`);
  - galactic-pole orbit axis, with `GAL_MAX_POLAR` = 0.8;
  - every scene returns the same interface as `createStarsScene`.
- Edge fade: brightness falls smoothly to 0 between 0.55× and 1.45× the disc radius (`DISC_LY` = 50,000 ly). There is no visible cut-off.
- Inner dimming factor: `0.3 + 0.7·smoothstep(0.8, 3.5, r)`, where r is in mockup units of disc radius/10 (that is, 0.08–0.35 disc radii).
- Bloom only on the Milky Way canvas and the black-hole canvas. Never glow on interface elements (MASTER.md). Tokens from MASTER.md only. tests/style.test.js rules apply.
- Black hole:
  - Rs = 0.082 AU (M ≈ 4.15 million Suns, GRAVITY Collaboration 2019).
  - Camera distance runs from 0.5 AU to 6 AU and starts at 2.4 AU (≈ 30 Rs).
  - Camera elevation 0.42 rad. The disc is deep red-orange.
  - The home page shader output must be unchanged.
- Leaving the black hole:
  - zoom-out at 6 AU follows `edge.js` rules (hint, then go, once per gesture);
  - any pick or the scale control also leaves;
  - leaving cross-fades back to the galaxy at the Sagittarius A* framing.
- Quality step-down order when average frame time > 33 ms (≈ 30 fps):
  1. bloom resolution
  2. black-hole ray steps
  3. black-hole render scale
  4. galaxy star count (150k → 60k)
  5. bloom off
- Quiet HUD:
  - Labels are a 7 px ring plus text, with no box.
  - The panel collapses to a "Find a planet, star or galaxy" pill (`/` opens it).
  - The bottom-left where card holds the readout, the "View spans" line and the scale row (Change scale ⌃) with the 3 layers, using `aria-current`.
  - The time bar shows in the Solar System layer only.
  - On the map page, the nav sits at 55% opacity, and goes to 100% on hover or focus-within.
- Reduced motion:
  - no auto-rotate;
  - black-hole time frozen;
  - zoom is immediate;
  - cross-fades stay short.
- Phone at 390 px: the search pill, Info, the where card and the card do not overlap.
- Short Thai comments, short English names. Every task ends with `npm test` green and `npm run build` OK.

## Review Focus

1. A pick made while the black hole is fading in, or a mid-warp re-pick that started at the black hole, leaves exactly one visible scene at rest and no running black-hole render loop.
2. Deep link `#/map/sgr-a-star` on load opens the black hole at 2.4 AU with the right where card. Any other galaxy deep link never shows the black hole.
3. A fast mouse flick or trackpad inertia inside the black hole clamps at 6 AU. It crosses out at most once per gesture, never on a single step, and never zooms past 0.5 AU.
4. A weak GPU, or a lost WebGL context on the black-hole canvas, falls back to the galaxy view with no page error. The step-down never leaves the screen black.
5. The phone at 390 px with the search panel open: the where card and the panel do not overlap, and `/` does not fire while typing in the search box.

Each line gets its test in the owning task below.

---

### Task 1: Pure maths for the rich galaxy, the black hole and map quality tiers

**Files:**
- Modify: `src/map/galaxy-geom.js`
- Create: `src/map/bh.js`
- Modify: `src/lib/quality.js`
- Test: `tests/map/galaxy-geom.test.js`, `tests/map/bh.test.js` (new), `tests/quality.test.js` (existing file name; check `tests/` for the current one)

**Interfaces:**
- Produces, in `galaxy-geom.js`:
  - `edgeFade(r)` and `innerDim(r)`, both with r in disc radii, both returning 0..1.
  - `richDisc(n, seed) -> { pos: Float32Array, col: Float32Array, count }`, positions in ecliptic ly via `fromDisc` and `galBasis`. Spiral arms (2 major + 2 minor), plus inter-arm stars, plus bulge and bar.
  - `dustLanes(n, seed)` and `haze(n, seed)`, with the same return shape.
- Produces, in `bh.js`:
  - `RS_AU = 0.082`, `BH_MIN = 0.5`, `BH_MAX = 6`, `BH_START = 2.4`, `BH_EL = 0.42`.
  - `auToRs(au)`.
  - `zoomBh(dist, dir, k = 1.15) -> number`, clamped to [BH_MIN, BH_MAX].
  - `atBhEdge(dist, dir) -> boolean`: true only for "out" at BH_MAX within ε.
  - `withMode(src, mode) -> string`: inserts `#define SGR 1` on the line after `#version` when mode === "sgr". Returns `src` unchanged otherwise.
  - `S_STARS`: S2, S14, S29, S62 with illustrative orbits.
  - `sStarPos(o, t, out)`.
- Produces, in `quality.js`:
  - `mapTier(env) -> { bloomRes, bloom, stars, bhSteps, bhScale }`.
  - `stepDownMap(t, avgMs) -> tier`, following the global order. It returns the same object when there is nothing to change.

- [ ] **Step 1: Write the failing tests**
  - `edgeFade(0.5) === 1`; `edgeFade(1.45) === 0`; it never increases with r. `innerDim(0)` ≈ 0.3; `innerDim(0.4)` ≈ 1.
  - `richDisc(20000, "t")`: every point beyond 1.45 disc radii has colour 0. Mean brightness in the 1.2–1.45 annulus is < 25% of the 0.5–0.7 annulus. There are more points within 0.05 radius of the Sun than at the same orbit 90° round (reuse the phase-3 density test idea). Output is deterministic per seed.
  - `zoomBh(6, "out") === 6`; `zoomBh(0.5, "in") === 0.5`; `zoomBh(2.4, "in") < 2.4`.
  - `atBhEdge(6, "out")` is true; `atBhEdge(5.9, "out")`, `atBhEdge(6, "in")` and `atBhEdge(0.5, "in")` are false (inward never leaves).
  - `auToRs(2.4)` ≈ 29.3.
  - `withMode(src, "home") === src`. `withMode(src, "sgr")` has line 2 `#define SGR 1` and otherwise equals `src`.
  - `stepDownMap`: four slow calls walk bloomRes, then bhSteps, then bhScale, then stars. The fifth turns bloom off. Fast frames return the same object. Floors hold (stars ≥ 60,000).
- [ ] **Step 2: Run `npx vitest run tests/map/galaxy-geom.test.js tests/map/bh.test.js <quality test>`.** Expected: FAIL with missing exports.
- [ ] **Step 3: Implement.**
  - Port the mockup's generators (`expR`, `onArm`, `fade`, `inner`, colours) into `richDisc`, `dustLanes` and `haze`, in disc units, mapped through `fromDisc`. Arm placement reuses `armAngle` and `sunArmRotation`, not the mockup's own rotation.
  - `mapTier` scales from `chooseQuality`'s inputs. Top tier: bloomRes 1, bloom true, stars 150,000, bhSteps 260, bhScale 0.75.
- [ ] **Step 4: Run the same command.** Expected: PASS. Then run `npm test`.
- [ ] **Step 5: Commit** `feat(map): pure maths for the rich galaxy, the black hole and map quality`.

### Task 2: Rich Milky Way scene with bloom

**Files:**
- Modify: `src/map/view/galaxy-scene.js`
- Test: `tests/map/galaxy-geom.test.js` (any new pure helper only)

**Interfaces:**
- Consumes: Task 1 `richDisc`, `dustLanes`, `haze`, `mapTier` shape.
- Produces: `createGalaxyScene(canvas, { dests, tier })`. Same return object as today, plus:
  - `setTier(t)`, which applies bloomRes, bloom and stars (rebuilding the disc buffer when the star count changes);
  - `setTier` never changes the arm geometry.

- [ ] **Step 1: Back up** `galaxy-scene.js` to `/tmp/visual-bak/`.
- [ ] **Step 2: Replace the 8,000-dot disc with layers that match the mockup:**
  - rich disc (soft round sprite, additive blending, perspective size);
  - dust lanes (normal blending, dark);
  - haze puffs;
  - a core glow sprite at `CENTRE`;
  - a faint disc glow plane in the galactic plane, oriented with `galBasis`;
  - a background starfield shell;
  - Magellanic Clouds as glow sprites plus their existing star points.

  Destination markers, the Sun marker, `pick`, `project`, `extent` and `FRAME` stay unchanged.
- [ ] **Step 3: Render through `EffectComposer`** (RenderPass, UnrealBloomPass(strength ≈ 0.6, radius ≈ 0.5, threshold ≈ 0.32), OutputPass) when `tier.bloom`. Otherwise use `renderer.render`. Composer size follows `resize`. `dispose` frees the composer targets.
- [ ] **Step 4: Run `npm test && npm run build`.** Expected: PASS.
- [ ] **Step 5: Headless check.**
  - Run `npm run build`, then `setsid npx astro preview --port 4321`. Use Playwright with swiftshader (`/tmp/t5-head/lib.mjs` helpers if present).
  - Load `#/map/galaxy-overview` at 1366×720 and 390×844. Screenshots go to `/tmp/v2-*.png`.
  - The disc edge fades with no ring of cut stars, the core is not a flat white blob, and there are no page errors.
  - Stop the server you started, by pid.
- [ ] **Step 6: Commit** `feat(map): Milky Way with dust, haze and bloom`.

### Task 3: Black-hole shader mode and view module

**Files:**
- Modify: `src/shaders/blackhole.frag.glsl` (add `#ifdef SGR` branches only)
- Create: `src/map/view/bh-view.js`
- Test: `tests/map/bh.test.js`

**Interfaces:**
- Consumes: Task 1 `bh.js`.
- Produces: `createBhView(canvas, { tier }) -> object` with:
  - `show(a)`: opacity 0..1; 0 means hidden and no rendering.
  - `setDist(au)`, `dist` (getter), `look(dx, dy)` (drag in px).
  - `render(dt, reduced)`, `setTier(t)`, `resize()`, `dispose()`.
  - `labels()`: `[{ id, x, y, on }]` for "sgr-a-star" and the S-stars, using the same camera maths as the shader.
  - `lost` (boolean; it becomes true on webglcontextlost).

- [ ] **Step 1: Write failing tests.**
  - The shader file contains `#ifdef SGR` and no `#version` change. `withMode(file, "home")` equals the file.
  - `createBhView` is not unit-tested (WebGL). Its pure label projection helper is, with the signature `bhProject(dir, cam, W, H, shift) -> {x, y} | null`. It returns null behind the camera, and the centre direction maps to the screen centre plus the shift.
- [ ] **Step 2: Run** `npx vitest run tests/map/bh.test.js`. Expected: FAIL.
- [ ] **Step 3: Shader changes, under `#ifdef SGR` only:**
  - A `uniform vec3 uCam` (azimuth offset, elevation, distance in Rs) replaces the fixed `dist`, `az` and `el`.
  - The Galactic-centre `stars()`, with round stars (no streaks).
  - `uniform vec3 uS[4]` for the S-stars.
  - The deep red-orange palette from the mockup, and linear output with no `pow(…, 0.4545)` (OutputPass converts).

  The `#else` path is byte-for-byte today's code.
- [ ] **Step 4: Implement `bh-view.js`** with its own `THREE.WebGLRenderer`:
  - A fullscreen `RawShaderMaterial` (GLSL3, `withMode(frag, "sgr")` with the `#version` line stripped for three).
  - `EffectComposer` bloom (≈ 0.45 / 0.32 / 0.7).
  - Render scale from `tier.bhScale` and steps from `tier.bhSteps`.
  - Pause when `show(0)`.
- [ ] **Step 5: Run `npm test && npm run build`.** Expected: PASS. The home page still renders: a headless screenshot of `/` matches the look before this task.
- [ ] **Step 6: Commit** `feat(map): black-hole view for Sagittarius A*`.

### Task 4: Sagittarius A* arrival, zoom and leaving in the app

**Files:**
- Modify: `src/map/view/app.js`, `src/map/view/ui.js` (fourth canvas and label layer), `src/pages/map.astro` (canvas CSS)
- Modify: `src/map/data/galaxy.js` (Sagittarius A* card: mass fact, EHT 2022 fact, "Star orbits are illustrative.")
- Test: `tests/map/bh.test.js`, `tests/map/card.test.js` (or the current card test file)

**Interfaces:**
- Consumes: Task 1 `bh.js`, Task 3 `createBhView`, phase-3 `createEdge`, `hint`, `goTo`, `arrive`, `select`, `onHash`.
- Produces: in app.js, `bh = { a, to, dist }`.
  - At rest at `cam === "sgr-a-star"` in the galaxy layer, `bh.to = 1`.
  - Any `goTo`, `goLayer` or select sets `bh.to = 0`.
  - `bh.a` eases toward `bh.to` (or jumps under reduced motion).
  - Galaxy opacity is `1 − bh.a`.
  - Also a pure `bhPhase(a, to) -> "off" | "in" | "on" | "out"` in bh.js for tests.

- [ ] **Step 1: Write failing tests.**
  - `bhPhase` transitions.
  - The card for "sgr-a-star" has the mass fact with a GRAVITY source, the EHT fact with an https EHT source, and the illustrative note. Every number on it has a source (the existing card rule test).
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement in `app.js`.**
  - After `arrive()` at sgr-a-star, start the fade. A deep link starts with `bh.a = 1` at `BH_START`.
  - While `bh.a > 0`:
    - wheel and pinch go to `zoomBh`;
    - at `atBhEdge` the step goes to `edge.push("out")`, with hint text "Keep zooming to leave the black hole", and "go" sets `bh.to = 0` and stays on the galaxy at the Sagittarius A* framing;
    - drag goes to `look`;
    - the readout shows "Distance to Sagittarius A*" in AU with 1 decimal;
    - galaxy labels are hidden and bh labels are shown.
  - Black-hole context lost: `bh.to = 0`, dispose, and never retry this session.
  - Labels from `labels()` reuse `createLabels` styling.
- [ ] **Step 4: Run `npm test && npm run build`.** Expected: PASS.
- [ ] **Step 5: Headless check (record each in the report):**
  - (a) Earth → Sagittarius A* warp, then the black hole fades in, with one canvas at rest.
  - (b) `#/map/sgr-a-star` on load gives the black hole at 2.4 AU.
  - (c) Wheel in ×20 clamps at 0.5 AU.
  - (d) Wheel out to 6 AU, then ×1 shows the hint and stays, and ×3 leaves to the galaxy.
  - (e) A trackpad-like stream (2×80 events, 16 ms, Δ 60→1) leaves at most once.
  - (f) Pick LMC during the fade-in: the black hole ends at opacity 0 with its loop stopped.
  - (g) Reduced motion: zoom is immediate and time is frozen.
  - (h) No page errors.

  Screenshots go to `/tmp/v4-*.png`. Stop the server by pid.
- [ ] **Step 6: Commit** `feat(map): zoomable black hole at Sagittarius A*`.

### Task 5: Quiet HUD on every layer

**Files:**
- Modify: `src/map/view/ui.js`, `src/map/view/labels.js` (class names only, if needed), `src/pages/map.astro`, `src/components/Nav.astro` (map-page variant)
- Test: `tests/map/view-helpers.test.js`, `tests/style.test.js`

**Interfaces:**
- Consumes: the phase-3 `scaleBar`, `setReadout`, `setHint`, `setLayer`, `hudRects`, `insets` and `frameBox`. Their callers in app.js keep working.
- Produces:
  - `whereCard(onLayer) -> { node, set(layer), setReadout(r | null), open(bool) }`, which replaces `scaleBar` (keep the export name `scaleBar` as an alias if app.js imports it).
  - `SCALE_NAME`: solar → "Solar System scale", stars → "Stellar neighbourhood scale", galaxy → "Galactic scale".

- [ ] **Step 1: Write failing tests.**
  - `SCALE_NAME` has 3 entries.
  - `whereCard` lists 3 layer buttons, sets `aria-current` on `set`, and `open(true)` shows the list.
  - The style scanner passes on the new CSS.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Labels: ring and text, with the `you`, group and minor colours.
  - Panel: collapsed pill. `/` opens it and focuses search, ignoring keys typed in inputs. It starts collapsed.
  - Where card at bottom-left: the readout lives here, and the hint sits just above it.
  - The time bar hides outside solar.
  - The map-page nav is faded.
  - Update `hudRects` and `insets` so labels, the galaxy overview framing and zoom-through keep working.
  - Phone: the where card is full width at the bottom, and the search pill and Info sit at the top.
- [ ] **Step 4: Run `npm test && npm run build`.** Expected: PASS.
- [ ] **Step 5: Headless check.**
  - Run at 1366×720, 1024×768, 768×1024 and 390×844 on all three layers plus the black hole.
  - No overlap among the pill, Info, the where card, the card, the hint and the time bar (compare bounding boxes).
  - `/` opens search. Typing "/" in the search box does not re-trigger.
  - The scale row switches layers.
  - Screenshots go to `/tmp/v5-*.png`.
- [ ] **Step 6: Commit** `feat(map): quiet HUD`.

### Task 6: Live quality step-down

**Files:**
- Modify: `src/map/view/app.js`
- Test: `tests/quality.test.js` (or the current file)

**Interfaces:**
- Consumes: Task 1 `mapTier` and `stepDownMap`, Task 2 `setTier`, Task 3 `setTier`.
- Produces: an app-level `tier` with a frame-time average over about 60 frames, checked at most every 2 s, only while the galaxy or the black hole is visible. Tier changes apply to both scenes.

- [ ] **Step 1: Write a failing test** for a pure `frameAvg(buf, ms) -> { buf, avg }` ring buffer, plus a test that `stepDownMap` called 5 times from top ends at bloom false and stars 60,000.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement** and wire it. Hidden tabs and paused frames are not measured. Never step down during the first second after a layer or black-hole change.
- [ ] **Step 4: Run `npm test && npm run build`.** Expected: PASS. Headless with swiftshader (slow): after ~10 s on the galaxy the tier has stepped down, the screen is not black, and there are no errors.
- [ ] **Step 5: Commit** `feat(map): step quality down when frames are slow`.
