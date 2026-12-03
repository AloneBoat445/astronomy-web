# Space Map Phase 2 — Nearby Stars Layer & First Cross-Layer Warp

Status: draft for owner approval · 2026-12-03 · builds on `2026-12-01-space-map-design.md`
(the parent spec; everything there still holds unless this doc says otherwise).

## 1. Intent and why
The owner is building Astronomy Web as a personal portfolio for professors and companies, and
for his own enjoyment. Phase 1/1.1 gave a believable, detailed Solar System. Phase 2 opens the
door to the rest of the universe: the viewer zooms out of the Solar System until it is a single
point, keeps going into the neighbourhood of nearby stars, and warps to another star system,
where real exoplanets circle their star. This is the first moment the map "leaves home", so it
must feel continuous and look as detailed as phase 1.1. The owner chose (option ค) that every
star system shows its star as a coloured low-poly sphere **and** its known planets orbiting it,
and (route 2) that named planet-less stars are bundled while planet systems refresh daily from
the NASA Exoplanet Archive, in keeping with the site's "data refreshed daily" promise.

## 2. Goals
- P2-G1. New layer **Nearby stars**, units light-years (ly), origin at the Sun, extent ~100 ly.
- P2-G2. Contents:
  - Bundled named stars (with real RA/Dec/distance/temperature/radius and sources):
    - **Solar System** entry (id `solar-system`) at the origin: the doorway back. Clicking or
      searching it warps across layers into the Solar System overview. The solar-layer `sun`
      id is unchanged. [my call]
    - Alpha Centauri A + B drawn as one pair system; Sirius A + B likewise.
    - Proxima Centauri and Barnard's Star are bundled for their names and facts but **merge**
      with their archive systems (both have confirmed planets). Proxima is its own system (it is
      ~13,000 AU / 0.2 ly from A/B, clearly separate at layer scale). [my call]
    - Betelgeuse (≈550 ly, beyond the layer): drawn at the layer edge in its real sky direction;
      card states the real distance and that it is drawn at the edge.
  - Daily: the **12 nearest star systems that have confirmed planets** (within 30 pc), each with
    its host star and *all* its confirmed planets.
  - Decorative, seeded background star points to suggest density (not destinations, not clickable).
- P2-G3. **Star system view.** Arriving at a system shows the star as a low-poly icosphere with
  colour from its effective temperature and size relative to the Sun (exaggerated like phase 1
  "fit" sizes), a glow sprite, and its planets as small low-poly spheres on circular orbits
  (orbit lines drawn). Binary pairs with known separation (Alpha Cen A/B) are drawn as a pair.
- P2-G4. **First cross-layer warp** per parent spec §9.1/§9.2: Solar System ↔ Nearby stars in
  both directions, from any Solar System body to any star/planet and back, with the AU → ly
  read-out switch. Reduced motion → quick fade.
- P2-G5. Destination panel and search gain a "Nearby stars" group (stars, then their planets);
  hash links `#/map/<id>` work for stars and exoplanets.
- P2-G6. Info cards for stars (spectral type, distance, temperature, radius vs Sun, number of
  planets, 1–2 facts, sources) and exoplanets (radius vs Earth, orbital period, distance from
  its star, host, discovery facts when available, note "position along orbit is illustrative").
- P2-G7. Fix the exoplanet data: `src/data/exoplanets.json` currently holds 12 planets at
  315–4,127 ly instead of the nearest ones (Proxima b, 4.2 ly, is missing). The home page card
  "Nearest known exoplanets" shows the same wrong list.
- P2-G8. Add "Map" to the main nav and drop `noindex` from `/map/` (parent spec G1, §13).

## 3. Non-goals (phase 2)
- Milky Way / Local Group / Laniakea layers (phases 3–5).
- True-scale toggle outside the Solar System layer: in the Nearby stars layer the toggle is hidden
  and the note reads "Sizes and orbits not to scale". [my call — keeps scope; revisit later]
- Real orbital phase of exoplanets (the archive has no reliable "where is it today" for most).
- Full star catalogue; moons of exoplanets; habitable-zone shading; "View on map" links from
  Explore articles (phase 5).
- Time control does not change star positions (stars are fixed for our purposes).

## 4. Anti-goals (would be a failure even if it "works")
- The layer change feels like a hard cut or slideshow.
- Any number on screen that is invented or unsourced (illustrative positions must say so).
- Regressing phase 1.1 (sunlit close-ups, Moon framing, true scale, no page scrollbar, the
  replay flyby, fallback list).
- Jitter / flicker from floating-point precision when looking at a planet 0.05 AU from a star
  that is 4 ly from the origin.
- The home page LiveData card breaking when the exoplanet JSON shape changes.

## 5. Constraints
- No new dependencies; Three.js as already used; Astro static output; Cloudflare Workers deploy.
- Pure, unit-tested functions for every size/colour/position/path rule (as in phase 1.1).
- Home page and meteor game bundles unchanged in size; Three.js only loads on `/map/`.
- Daily pipeline keeps its "failure keeps the old JSON" behaviour; new parser fields tested with
  fixtures (the sandbox cannot reach the archive).
- Owner code style: short English names, short Thai comments, small testable steps, a commit
  per task.
- The phase-1 fallback (no WebGL / software GPU) lists the new destinations too.

## 6. Approaches considered
**Visual depth (owner chose ค):** (ก) glow sprite + card only — cheapest, but flatter than phase
1; (ข) low-poly coloured star sphere, binaries as pairs; (ค) ข plus known planets orbiting.
ค chosen; planets' orbital phase is illustrative and labelled.

**Data source (owner chose route 2):** (1) one curated JSON for everything — stable but never
updates; (2) named planet-less stars bundled + planet systems from the daily archive query —
matches the daily-data promise, needs a merge by host name; (3) archive only — loses Sirius and
Betelgeuse. Route 2 chosen.

**System rendering (my call):** a star system is a child group placed at the star's position in
the Nearby stars scene, whose contents are built in AU and scaled by 1/63,241 (AU → ly) with the
same exaggeration rules as phase 1 "fit" mode. Alternative considered: a separate scene per
system with its own cross-fade — rejected for phase 2 because it adds a third kind of transition
before the first one is proven. Precision: Three.js composes modelView on the CPU in float64, so
camera-relative matrices stay precise; but the camera near/far rule in `scene.js`
(`near = max(1e-7, dist*0.01)`) is tuned for AU and must become layer-aware (a 0.05 AU close-up
is ~8e-7 ly, below that floor); the builder must verify with a Chrome close-up at
Proxima b (no jitter) and fall back to re-centring the layer on the target (floating origin) if
not.

## 7. Data
### 7.1 Daily exoplanet query (fixes P2-G7)
Likely cause of the current bug (unconfirmed): the archive's TAP applies `top 12` before
`order by`, returning 12 arbitrary rows. The new query avoids `top` entirely:
`select pl_name,hostname,ra,dec,sy_dist,pl_rade,pl_orbsmax,pl_orbper,st_teff,st_rad,st_mass,st_spectype,disc_year,discoverymethod from pscomppars where sy_dist < 30`
The script sorts by `sy_dist`, groups by `hostname`, keeps the 12 nearest systems with all their
planets. `parseExoplanets` returns planet records with the old fields (`name`, `hostStar`,
`radiusEarth`, `distanceLy`) plus the new ones (`ra`, `dec`, `orbitAu`, `periodDays`,
`starTempK`, `starRadiusSun`, `starMassSun`, `spectralType`, `discYear`, `discMethod`).
The home LiveData card keeps showing the nearest 12 *planets* (sorted, sliced) so it stays the
same size. The archive cannot be reached from the build sandbox (verified: proxy 403), so:
- **Seed file:** the builder commits a seed `exoplanets.json` in the new shape, built from values
  on the archive's public overview pages (or other cited pages) found by web research, each
  planet's source URL kept in a dev note. The daily job overwrites it after merge. [my call]
- **Robust layer:** records without `ra`/`dec`, or beyond 100 ly, are ignored by the map (the
  LiveData card still lists them), so old-shape or partial data never breaks the layer.
- After merge, the owner can press "Run workflow" once to replace the seed with live data
  instead of waiting for 08:17. If the new query fails, the job logs it (it must not fail
  silently forever: log the archive's error text).

### 7.2 Bundled stars
`src/map/data/stars.js`: id, name, aliases, `ra`, `dec` (degrees), `distanceLy`, `tempK`,
`radiusSun`, spectral type, `hostname` (archive host name used to merge, e.g. Proxima's archive
name if it should merge), facts, sources (e.g. NASA/ESA pages or the HYG catalogue values). Real
values only; each number traceable to a listed source.

### 7.3 Merge and ids
`mergeSystems(bundled, exo)` → systems: bundled star wins for names/facts; archive supplies
planets and any missing stellar values. Star id = slug of the display name (e.g.
`proxima-centauri`); planet id = slug of `pl_name` (e.g. `proxima-cen-b`). A hash id that no longer
exists falls back to its host star, then to the layer overview (parent spec §8). Data only
changes at deploy (static site), so a system never vanishes under a viewer; a bundled star whose
archive planets disappear simply shows no planets. Merge matches by an explicit `archiveHost`
field on bundled stars (e.g. "Proxima Cen", "Barnard's star"), never by fuzzy name. [my call]

### 7.4 Missing values
- `pl_orbsmax` missing but `pl_orbper` and `st_mass` present → Kepler's third law.
- Neither → planet listed in the card but drawn at an illustrative orbit marked as such.
- `st_teff` missing → colour from spectral type letter; neither → neutral white, flagged.
- `pl_rade` missing → drawn at a default small size; card says radius unknown.

## 8. Positions, sizes, colours (pure functions)
- `raDecToXyz(raDeg, decDeg, distLy)` → equatorial to the map's ecliptic-aligned frame consistent
  with the Solar System layer (so the Sun-anchored layers line up), then `toWorld`.
- `starColor(tempK)` → 0xRRGGBB blackbody approximation (red dwarfs orange-red, Sun-like
  yellow-white, Sirius blue-white), tested at 3,000 / 5,800 / 9,900 K.
- Star "fit" radius: same power-law idea as phase 1.1 `fitRadius`, in the system's AU frame,
  capped so the star never swallows its innermost planet's drawn orbit.
- Planet orbit drawn radius: monotonic in real `orbitAu`, exaggerated so the closest-in planets
  are not inside the star (many nearby planets orbit at 0.01–0.05 AU).
- Planet phase: `phase0 = hash(pl_name)` + 2π·t/period, driven by the existing simulated clock.
- Overview layer: stars as glow sprites with constant minimum pixel size (clickable dots as in
  phase 1), labels decluttered by priority (named stars > planet hosts > others).

## 9. Cross-layer warp
- Layer stack: `solar` (AU) ⊂ `stars` (ly). Anchor: the Solar System is the point at the origin
  of the stars layer.
- `warpPath(from, to)` (pure) → sequence of beats: zoom out within solar until the system (≈50
  AU) is a few pixels → cross-fade into stars with the camera at the equivalent distance (AU /
  63,241) and the anchor at the same screen spot → pan → zoom in to the target system. Reverse for
  stars → solar. Same-layer warps unchanged.
- Timing: parent spec §9.2 (about 1.2 s per layer crossed + pan, cap ≈7 s). Distance read-out
  switches units AU → ly at the cross-fade.
- Mid-warp input ignored except Esc (skip to arrival), as in phase 1. Toggling or clicking during
  a cross-layer warp must not leave both scenes visible or the wrong one active.
- Clock: the time bar stays visible; in the stars layer it drives exoplanet orbits only.

## 10. UI
- Panel: new group "Nearby stars" listing systems by distance; planets indented under their star.
- Search: names, aliases, archive names (e.g. "GJ 887", "Proxima Cen b").
- Cards per P2-G6. "Sources" always present. Exoplanet card: "Position along the orbit is
  illustrative".
- Nav: "Map" added; `/map/` indexable.
- Phones: same bottom-sheet behaviour as phase 1.

## 11. Testing
Unit: `parseExoplanets` new fields + old consumers; query result grouping (12 nearest systems);
`mergeSystems`; `raDecToXyz` (Sirius/Proxima directions vs known values); `starColor`; orbit
radius rules (no planet inside its star); Kepler's-third-law fallback; `warpPath` beats and
timing; id fallback; search hits for new names. Chrome (SwiftShader + GPU spoof): Earth → Proxima
b warp and back, Sirius close-up, Alpha Cen pair, Betelgeuse edge marker, reduced motion, phone,
no jitter at a planet close-up, Solar System layer regressions, fallback list, page scrollbar.

## 12. Left to the builder
Exact star facts and source pages; decorative star count/seed; exaggeration constants; label
priorities; cross-fade implementation details; file layout inside `src/map/` (e.g.
`stars.js`, `systems.js`, `layers.js`); task breakdown.
