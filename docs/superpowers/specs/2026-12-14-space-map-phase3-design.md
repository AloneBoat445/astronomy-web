# Space map phase 3: Milky Way layer and in-scene scale travel — design

Status: approved in conversation 2026-12-14 (approach C, design as proposed). Branch: `feat/map-scene`.

## Intent

The map is the portfolio's showpiece. A visitor should feel they can back away through the universe
on their own: from the Solar System out to the nearby stars and then to the whole Milky Way, without
hunting through the destinations panel. Phase 3 adds the third layer (Milky Way) and two in-scene
ways to move between layers.

## Goals

1. **Scale bar** at the top centre of the map, always visible: `Solar System › Nearby stars › Milky Way`.
   The current layer is blue (`--blue`, "you are here"); the others are buttons that warp to that
   layer's overview. Next to it, the layer's size as a power of ten in metres (10¹³ m, 10¹⁸ m, 10²¹ m).
2. **Zoom past the edge**: zooming out (wheel, pinch, keyboard) at a layer's maximum distance shows
   a small hint ("Keep zooming to leave the Solar System"). Continued zooming out, past a hold
   threshold, starts the existing cross-layer warp to the next layer's overview. Zooming in on the
   centre of a layer's overview, past its minimum, returns to the inner layer (Milky Way → Nearby
   stars → Solar System).
3. **Milky Way layer** (unit: light-years, extent about 100,000 ly):
   - A low-poly spiral galaxy made of a few thousand points (the same log-spiral generator as the
     home page's Milky Way drawing, `galaxyPoints` in `src/lib/sky.js`), warm bulge, cooler arms.
   - "You are here" marker at the Sun, about 26,700 ly from the centre.
   - Six destinations, each with an info card and sources like the other layers:
     | Destination | Distance from the Sun | Source |
     |---|---|---|
     | Sagittarius A* (centre) | ≈ 26,700 ly (8.18 kpc) | GRAVITY Collaboration 2019 |
     | Orion Arm (our arm) | the Sun lies in it | to cite in build |
     | Carina Nebula | ≈ 7,700 ly (2.35 kpc) | Shull et al. 2021, Gaia EDR3 |
     | Omega Centauri | ≈ 17,700 ly (5.43 kpc) | Baumgardt & Vasiliev 2021 |
     | Large Magellanic Cloud | ≈ 162,000 ly (49.6 kpc) | Pietrzyński et al. 2019 |
     | Small Magellanic Cloud | ≈ 204,000 ly (62.4 kpc) | Graczyk et al. 2020 |
     Positions from galactic longitude/latitude and distance. Every figure is re-checked against its
     source when the data file is written; the card shows the source.
   - The Magellanic Clouds lie outside the disc, so the layer's overview frames the disc and the
     Clouds are reached by warp within the layer.
4. **Cross-layer warp** extended from two layers to three (log-distance legs, cross-fade hand-off),
   so Solar System → Milky Way passes through Nearby stars.
5. **Destinations panel** gains a "Milky Way" group; URLs (`#…`) work for the new destinations.

## Non-goals

- Local Group and Laniakea layers (phases 4–5).
- Individual stars of the Milky Way beyond the existing Nearby stars layer.
- Changing the look of the Solar System and Nearby stars scenes.

## Anti-goals

- Accidental layer jumps: a single wheel flick or a small pinch at the edge must never leave a layer.
- Lag: the galaxy must stay light (point cloud, no per-frame CPU work); the LOD rule from this branch
  stays.
- A static picture: the galaxy rotates slowly like the other layers, and responds to orbit controls.

## Approaches considered

- A. Scale bar only — clear and easy on phones, but it is pressing a button, not flying.
- B. Zoom-through only — feels most like flight, but undiscoverable and risky on phones.
- **C. Both (chosen)** — the bar makes the feature discoverable; zoom-through rewards people who play,
  with a hold threshold so it is never accidental.

## Constraints

- Astro 5, plain JS, three.js, Vitest; tokens from MASTER.md; reduced motion respected
  (warps become short fades, the hint still shows).
- Keyboard: the scale bar items are buttons; zoom-through also works with the existing keyboard zoom.
- Touch targets ≥ 44 px on the bar; on phones the bar sits above the time bar and must not cover the
  readout or Info (the issue fixed in phase 2.5).

## Calls made after the builder check (owner can overrule)

1. **Hand-off anchor is the Sun.** Each layer keeps the Sun at its origin, as today. Cross-layer warps
   chain pairwise legs (Solar ↔ Stars ↔ Milky Way), each hand-off at the Sun, sharing the existing
   7 s cap (legs split evenly). The Milky Way **overview** targets the galactic centre; arriving from
   Nearby stars, the last leg pans from the Sun to the centre while zooming out.
2. **Milky Way coordinates:** light-years, Sun at origin, galactic centre at 26,700 ly towards
   galactic longitude 0°. The generated spiral (unit disc) is scaled to a 50,000 ly radius around the
   centre and rotated so that one arm passes through the Sun: the Sun's position is true; the arms are
   an illustration (said on the card).
3. **Zoom-through:** out = at `maxDistance`, accumulated extra zoom past a threshold within a short
   window (resets after ~0.6 s with no zoom input, trackpad inertia counts as input). In = only from a
   layer's overview, zooming in at `minDistance` past the same threshold; the camera lands on the
   inner layer's overview. The hint shows at the edge in both directions.
4. **Sagittarius A\*:** the card shows 26,700 ly; its scene position comes from l = 0°, b = 0° and that
   distance, so it sits at the galaxy's centre. The Orion Arm card cites a published source found and
   checked when the data file is written; if none can be confirmed, the card states only the
   textbook fact that the Sun lies in the Orion–Cygnus (Local) Arm, with a NASA page as source.
5. **Magellanic Clouds:** drawn as small point clouds; the layer's `maxDistance` and clip planes
   allow reaching them; the scale bar label is a fixed per-layer value (10¹³, 10¹⁸, 10²¹ m), not
   computed.
6. The galaxy is a point cloud, so the planet LOD rule does not apply to it.

## Left to the builder

The exact hold threshold (how much extra zoom), hint wording, point counts, the bar's look within the
tokens, and how the layer registry generalises from two layers to N.
