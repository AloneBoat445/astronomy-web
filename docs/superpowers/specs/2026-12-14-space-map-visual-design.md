# Space map: beautiful space and a quiet HUD — design

Date: 2026-12-14 · Branch: `feat/map-visual` (from `feat/map-scene` 7df772a, phase 3)

## Intent

The space map is the showpiece of the owner's portfolio: visitors should see real UI/UX and motion skill. Next to the reference the owner admires (universesimulator.org), our map looks flat (a Milky Way of plain white dots) and crowded (boxed labels, a panel, a top scale bar and a time bar all compete with the scene). This phase makes space itself beautiful and moves the interface out of its way.

The owner approved two mockups, which are the visual target for this phase:

- `docs/superpowers/mockups/2026-12-14-galaxy-bloom.html`: the Milky Way with bloom and a soft edge, and the quiet HUD ("Proposed" mode; "Now" mode shows today's look).
- `docs/superpowers/mockups/2026-12-14-sgr-a-star.html`: arriving at Sagittarius A* shows a ray-traced black hole.

## Goals

1. **Milky Way looks like a galaxy, not a dot plot.** About 150,000 soft round star points in several tints (warm core, blue-white arms, a few pink star-forming spots), a creamy glowing core and bar, dark dust lanes along the arms, coloured haze, a deep background starfield, and Magellanic Clouds as soft glows with stars in them.
2. **The galaxy edge fades out.** Density falls off exponentially and brightness fades smoothly to nothing between about 0.55× and 1.45× the disc radius. There must be no visible cut-off.
3. **Bloom.** Post-processing bloom (three.js `UnrealBloomPass`) on the Milky Way layer and on the Sagittarius A* view. The owner chose "beautiful first" over "smooth first" (option B), knowing the cost.
4. **Sagittarius A* is a black hole.** Arriving at Sagittarius A* (warp, search, list or deep link `#/map/sgr-a-star`) cross-fades into a full-screen ray-traced black hole. It reuses the home-page shader (`src/shaders/blackhole.frag.glsl`), with:
   - a camera looking down at the disc at about 24° (`el ≈ 0.42` rad), unlike the home page's edge-on view;
   - a deep red-orange disc;
   - a dense orange Galactic-centre starfield with dust;
   - a few blue S-stars that orbit and are lensed.
   Dragging looks around the hole. **Zoom works (owner's choice B):**
   - Wheel and pinch change the camera distance between about 0.5 AU (the ring fills the screen) and about 6 AU. The shader takes a distance uniform; at 0.082 AU per Schwarzschild radius, that is about 6–73 Rs.
   - The bottom-left readout shows the live distance in AU.
   - At the 6 AU limit, more zoom-out follows the phase-3 zoom-through rules (`edge.js`: hint on the first steps, leave after the threshold, one crossing per gesture). Leaving cross-fades back to the galaxy at the Sagittarius A* framing.
   - Picking anything else, or the scale control, also leaves.
   - Arrival and the deep link `#/map/sgr-a-star` start at 2.4 AU (about 30 Rs). Reduced motion keeps zoom but makes it immediate (no easing).
5. **Quiet HUD on every layer**:
   - **Labels:** a 7 px ring marker plus thin text. No boxes and no pills.
     - "You are here" is in `--disc`.
     - Group names (e.g. Orion Arm) are in `--blue` without a marker.
     - Minor items are in `--dust`.
   - **Panel:** the left panel collapses to one "Find a planet, star or galaxy" pill button (`/` shortcut). Clicking it opens today's search and list panel. The panel starts collapsed on every layer.
   - **Scale:** the top scale bar is replaced by a bottom-left "where" card.
     - It shows the distance readout (e.g. "Distance from the Sun 26,700 ly").
     - It shows a "View spans …" line.
     - It shows a scale row ("Galactic scale · Change scale ⌃") that expands to the three layers. The current layer is in `--blue` with `aria-current="true"`.
     - The warp readout lives in this card.
   - **Time bar:** shown only in the Solar System layer. Time has no visible effect in the other two.
   - **Site nav:** on the map page only, a thinner gradient bar at 55% opacity that becomes 100% on hover or focus-within.
6. **Performance stays usable.** Quality tiers drop the most expensive work first. In order:
   1. bloom resolution
   2. black-hole ray steps
   3. black-hole render scale
   4. star count, from 150k down to 60k
   5. bloom off

   Reduced motion means no auto-rotation, no time animation in the black hole, and the same cross-fades shortened as today.

## Non-goals

- New destinations or new layers (Local Group, superclusters) — a later phase.
- Bloom on the Solar System and Nearby stars layers. They get the quiet HUD only.
- Physically exact S-star orbits. They are an illustration, and the card says so.
- Changing the home-page black hole.

## Anti-goals

- **Lag like the reference.** It ran at 17–36 fps on the owner's laptop. Below about 30 fps the tier logic must step down.
- **Glow on interface elements.** MASTER.md forbids glow, glass blur and gradient text. Bloom belongs to the 3D scene only. Labels, cards and buttons stay flat and use tokens only.
- **Hiding information to look clean.** Every destination is still reachable by search and list. Labels still show. Cards keep their sources.
- **A washed-out core.** The core must read as a glow, not a white blob. Inner stars are dimmed (`0.3 + 0.7·smoothstep(0.8, 3.5, r)` in the mockup).

## Constraints

- Stack: Astro 5, plain JS, three.js (already a dependency; `EffectComposer`, `UnrealBloomPass` and `OutputPass` come from `three/addons`). No new npm dependencies.
- The galaxy keeps phase 3's geometry contract:
  - the Sun at origin;
  - `CENTRE` at 26,700 ly toward l=0;
  - arm 0 passing through the Sun (`sunArmRotation`);
  - the galactic-pole orbit axis and `GAL_MAX_POLAR`;
  - the same scene interface as `createStarsScene`.

  The mockup's flat placement is only a picture.
- The Sagittarius A* view must sit inside the phase-3 layer and warp system:
  - deep links, mid-warp re-picks and reduced motion still leave exactly one visible scene at rest;
  - the scale control and zoom-through still work from it.
- Card facts need sources:
  - mass ≈ 4.15 million Suns (GRAVITY Collaboration 2019);
  - first image of its ring by the Event Horizon Telescope in 2022.
- Readout at Sagittarius A*: the live distance to the hole in AU (Rs ≈ 0.082 AU; arrival 30 Rs ≈ 2.4 AU; range about 0.5–6 AU).
- Short Thai comments, short English names. Tests with Vitest. The style scanner rules in tests/style.test.js still apply.
- Phone at 390 px: the where card, the search pill, Info and the card must not overlap.

## Approaches

Picked in conversation:

- **A. Smooth first:** soft sprites and baked haze, no bloom.
- **B. Beautiful first:** real bloom, fullscreen black-hole shader, quality tiers. **Picked by the owner.**
- **C. Hybrid:** A, with bloom only on strong machines.

For the black hole, the options were:

- reuse the home-page shader (**picked**: consistent with the home page and already tuned);
- a new mesh/sprite fake (rejected: looks flat).

## Calls left to the builder (marked as such)

- **Bloom placement (builder's call):** bloom runs per canvas through an `EffectComposer` on the galaxy canvas. The Sagittarius A* view is its own canvas with its own composer. The builder may share one renderer if that proves simpler.
- **Black-hole canvas lifecycle (builder's call):** create it on first arrival, pause it when hidden, dispose it on page leave.
- Exact tier thresholds, star counts per tier, and the label declutter rules (keep today's declutter logic).
- **S-stars (builder's call):** S2, S14, S29 and S62, at illustrative radii near the hole so they are on screen. The card adds "Star orbits are illustrative."
- **When the black hole appears (my call):** the galaxy warp lands at the usual Sagittarius A* framing, then the black-hole canvas cross-fades in at rest — a "settle" step after arrival, like the solar glide. `layers.js` and `ORDER` stay unchanged. A re-pick during the fade cancels it, and one scene stays visible at rest.
- **Shader sharing (my call):** extend `src/shaders/blackhole.frag.glsl` with defaulted uniforms/`#define`s (camera elevation, look offset, palette, Galactic-centre starfield, S-star directions), so the home page renders identically. A test pins the home defaults.
- **Star streak artefact:** the mockup's stars stretch into short streaks near the edges. Prefer round stars.
