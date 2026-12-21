# Fix pass: 3D home journey + map navigation — design

Date: 2026-12-20 · Branch: `feat/fix-pass` · Approved mockup: `docs/superpowers/mockups/journey/` (artifact c04c262e)

## Why

The owner tested the live site and found the home page's "zoom out" strip looks cheap while it moves
(square glow edges, Proxima's brown square, the strip shaking before and after the pin) and `10⁰ m` reads
as noise. On the map, picking anything other than a layer's overview traps you in that layer, the galaxy
and the black hole only turn part way round, and zooming back into Sagittarius A* never re-enters the
black hole. They cannot test every object, so this pass must find and fix the same kind of break
everywhere, not only where they looked. The site is a portfolio piece: motion and polish are the point.

## Goals

1. The home strip becomes the approved 3D mockup: one WebGL renderer, soft glow with no visible edge,
   moving with the page text with no lag or shake.
2. Each step's exponent gets a plain reading next to it, and the intro sentence explains the notation.
3. On the map, zooming out to the limit from any object climbs to the next outer layer; zooming in to
   the limit on Sagittarius A* enters the black hole every time.
4. The galaxy layer and the black hole can be orbited all the way round, including edge-on and from
   below, without the view flipping at the poles.
5. An automated sweep proves goals 3–4 for every object in every layer, and the known deferred minors
   from the visual phase are fixed.

## Non-goals

- More stars/objects in the Milky Way layer, and nicer planet colours on the map (next phase).
- Phone-specific layout work beyond keeping the strip working as a vertical list (later, all at once).
- New layers past the Magellanic Clouds.

## Anti-goals

- A strip that drops below ~30 fps on the owner's laptop or makes phones hot: worse than the 2D version.
- Any glow, gradient or box edge that reads as a square.
- Asking for location permission, or sending anything off the device, to place "you".

## Home strip (from the approved mockup)

| Step | Object | Plain reading |
|---|---|---|
| 10⁰ m | Figure made of ~2,400 twinkling star points, a few drifting up and fading; blue ring at the feet | 1 metre |
| 10⁷ m | Earth: NASA Blue Marble texture, ocean-only sun glint (water mask), swirling cloud layer, atmosphere brightest at the limb fading to zero outward, "you" marker | 10,000 km |
| 10¹³ m | Sun with glow, 8 orbits, moving planets, asteroid belt, "Earth" label on the moving planet | 67 AU |
| 10¹⁶ m | Proxima: boiling red-dwarf shader surface, glow, Proxima b orbiting and hidden behind the star | 1 light-year |
| 10²¹ m | Spiral point galaxy, slow turn, dim core | 100,000 light-years |
| 10²⁴ m | Laniakea: ~170 flow lines converging on the Great Attractor with light pulses running along them, galaxy dots, dotted amber boundary, "Milky Way" and "Great Attractor" labels | 100 million light-years |

- Intro line: "Keep scrolling. Each step is the last one shrunk to a point. **10⁷ m** means a 1 followed
  by seven zeros, in metres."
- Rendering: one offscreen `WebGLRenderer` + bloom composer sized to one step's canvas. Each frame it
  renders only the visible steps, one at a time, and copies each into that step's own 2D canvas. The
  canvas sits inside the step (so it scrolls with the text), is 1.8× the orb box, and has a radial
  CSS mask so the edge always fades to the page colour.
- Motion: step enters at 2.4× and settles to 1× (as today); slight tilt toward the pointer; horizontal
  strip progress follows the scroll with smoothing (replaces the current GSAP scrub, same feel).
- "You" placement: time-zone → city table (~60 zones), else longitude from the UTC offset and a rough
  latitude per region. No permission, no network.
- Loading: Earth textures (≈450 KB) load only when the strip is near the viewport; until then the Earth
  slot shows its glow only.
- Phones / narrow screens: same 3D objects stacked vertically. Reduced motion: no strip pin, no drift,
  no spin; objects still render (static frame).
- Quality: reuse the site's tier logic — low tier drops bloom and halves the star-point counts; if
  WebGL is unavailable, fall back to the current 2D `sky.js` drawings.
- Credits page: add NASA Visible Earth (Blue Marble) and Natural Earth / world-atlas.

## Map navigation

- **Zoom out from anything.** At the zoom-out limit of any object, the usual 3-step edge gesture
  (hint, then cross) climbs: planet/moon → Solar System overview → nearby-stars layer → Milky Way.
  Today only a layer overview may cross. Every non-overview object first climbs to its own layer's
  overview (one rung at a time, same rule in every layer); the overview then crosses outward. Zoom-in crossing stays as today (overview only), except Sagittarius A* below.
- **Sagittarius A*.** Zooming in to the limit while focused on Sagittarius A* (galaxy layer) fades into
  the black hole, using the same edge gesture. Also fixes: re-entering during the fade-out starts at
  2.4 AU, not 6 AU; galaxy input is not swallowed for ~0.8 s after leaving.
- **Full orbit.** Galaxy layer: vertical orbit from just off the north pole to just off the south pole
  (edge-on and from below allowed); keep the frame stable at the poles (no lookAt flip). Black hole:
  elevation from −1.3 to +1.3 rad (above and below the disc); the shader already renders both sides.
- **Sweep.** A headless test walks every pickable object in every layer and checks: zoom in to limit,
  zoom out to limit, cross outward works, a full 360° drag returns to the start pose, leave and re-enter.
  Failures found by the sweep are in scope.
- **Deferred minors to fix:** `.m-label:hover` overriding the "you"/arm colours; Sagittarius A* label
  colour (should be `--disc`); Orion Arm label crowding "You are here"; phone pick losing focus;
  black-hole-only quality steps wasting time when no black hole is open; per-frame `offsetWidth` reads.
  The rest stay deferred.

## Approaches considered (home strip)

1. Patch the 2D drawings (fade glow, drop Proxima's square) — cheap, still flat. Rejected by owner.
2. **One renderer, per-step canvases (chosen).** Matches the map's look, no edge, no scroll lag.
3. One continuous zoom scene — most striking but duplicates the map and is a full phase on its own.

Inside approach 2, a single full-screen canvas was tried first in the mockup and dropped: it lags the
natively scrolled text by a frame and visibly shakes.

## Constraints

- Astro 5 static, plain JS, three.js, GSAP already present; no new runtime dependencies. world-atlas /
  three-globe are not dependencies — only their public-domain images are copied in.
- MASTER.md tokens and bans hold (no glass blur, no gradient text, no uppercase, no "→").
- `npm test` and `npm run build` stay green; existing home black-hole shader stays byte-identical.

## Left to the builder

File layout of the strip module, how the tier hooks in, test structure of the sweep, exact fps budget
per object (keep the mockup's counts unless the tier says lower).
