# Astronomy Web — design system (MASTER)

Single source of truth for the redesign. Every implementation decision references this file.
Validated in browser mockups on 2026-12-14 (identity A "Starlight and disc", interaction thesis, system).

## Visual thesis

The site is lit only by what is in it: a near-black ground, starlight-coloured type, and one warm
colour taken from the black hole's own disc. Nothing glows that the universe would not light.
Redesign mode: replaces the whole visual layer, previous tokens included.

- The black hole is the live ray-traced render: round shadow, lensed disc arcing over and under it.
  Never drawn as a flat ellipse. The static fallback is a still of the same render.
- First screen: headline and copy at the left reading measure, the black hole filling the right,
  a scale ruler (10^0 m to 10^24 m) along the bottom of the hero.
- Phone (390px): black hole on top at no more than half the screen height, copy below it, never
  overlapping; headline ~40px; nav collapses to one menu button; ruler shows 3 marks; 24px side
  gutters; generous vertical rhythm. Nothing overflows or crowds at 390px.

Allowed patterns: the live black-hole render looping in the hero; a faint starfield behind every page (fixed, moves only with scroll and pointer parallax; user request 2026-12-14); the scale journey's objects (You, Earth, Solar System, Proxima Centauri, Milky Way, Laniakea), drawn in 3D with bloom and gentle ambient loops on the home strip (revision 2026-12-20 below; the hand-drawn 2D versions are the fallback);
tabular figures for distances; one ripple ring per click; magnetic pull up to 6px; pinned
horizontal scroll on the home scale journey.
Forbidden: glass blur, gradient text, neon/glow shadows, fade-up on every section, bounce,
looping motion other than the black hole and the home zoom-out strip (revision 2026-12-20).

Set aside: dark space site with neon purple glow; plain white science page; mission-control HUD;
glowing nebula backdrop. Kept: long-exposure light and the logarithmic scale ruler.

## Interaction thesis

The page is still until you touch it, then everything answers like mass does: links lean toward
the pointer, a click sends out one ripple, and scrolling the home page zooms out through the scales
of the universe sideways while you scroll down. Big moves are slow (600–900ms, expo out),
feedback is fast (120–180ms).

The one motion: the home scale journey. Trigger: vertical scroll; the section pins and the steps
(Earth 10^7 m → Solar System 10^13 m → Milky Way 10^21 m → Laniakea 10^24 m) travel sideways.
At rest it shows the first step. Reduced motion: the steps sit as a normal vertical list, no pin.
Revised after LOAD (accepted 2026-12-14, superseded 2026-12-20): the pinned scroll tween used `ease: "none"` with `scrub: 0.8` (the weight comes from the scrub lag) - gsap and motion-principles: scroll-synced motion is linear and maps 1:1 to input. 800ms expo out stays for moves that are not scroll-linked.

Revision 2026-12-20 (owner-approved, the 3D home strip from the fix pass):
- The home zoom-out strip may use bloom (soft glow with no visible edge) and gentle ambient loops:
  twinkling star points, orbiting planets and Proxima b, a slow galaxy turn, flow pulses along
  Laniakea's lines. Everywhere else the rules above still hold. Reduced motion: one still frame.
- The strip pin no longer uses GSAP. Its sideways progress follows the scroll with a smoothed follow
  (time constant about 0.11 s, `follow()` in `src/lib/journey.js`), the same weight as the old scrub.
- Object labels on the strip (12.5 px) and on the map (13 px) may be smaller than 14 px, because they
  carry a `--void` halo (`text-shadow`) that keeps them readable over bright objects.

## Tokens

| Token | Value | Role |
|---|---|---|
| `--void` | `#07080b` | background |
| `--plate` | `#101217` | surface (panels, map HUD) |
| `--edge` | `#262a33` | borders, rules |
| `--ink` | `#ece6da` | text (starlight) |
| `--dust` | `#9a9488` | muted text |
| `--disc` | `#e3a15c` | accent: every action (buttons, links, hover) |
| `--on-disc` | `#1a1206` | text on a filled disc button |
| `--blue` | `#8fb0db` | "you are here": current nav item, selected, focus ring, distances |
| `--red` | `#e07a6a` | errors |

Type: display/headings **Archivo** 700 (600 for small headings), body **IBM Plex Sans** 400/500,
tabular figures for numbers. Google Fonts with `display=swap`; fallback `system-ui, sans-serif`.
Scale (px): 72 / 36 / 22 / 18 / 14 (phone display ~40). Nothing below 14px except sup/sub, and the
object labels on the home strip and the map (12.5 / 13 px with a void halo, revision 2026-12-20).

Space (px): 4, 8, 16, 24, 40, 64, 128 — spacious.
Radius: `--r-control: 2px` (inputs, controls), `--r-pill: 999px` (primary buttons, tags).
Shadows: none. Depth comes from light, not elevation.

Motion tokens:
| Name | Duration | Easing (CSS) | GSAP |
|---|---|---|---|
| feedback | 160ms | `cubic-bezier(.25,.46,.45,.94)` | `power2.out` |
| press | 120ms | `cubic-bezier(.25,.46,.45,.94)` | `power2.out` |
| ripple | 700ms | `cubic-bezier(.16,1,.3,1)` | `expo.out` |
| travel | 800ms | `cubic-bezier(.16,1,.3,1)` | `expo.out` |

All motion is off under `prefers-reduced-motion: reduce` (instant state changes, no pin, no ripple).

## Components

- **Primary button**: 48px tall pill, 1px disc border, disc text; hover fills disc with on-disc text;
  press scale .96 (120ms); focus 2px blue ring offset 3px; disabled edge border, dust text.
- **Text link**: ink text over a 1px edge underline; hover draws a disc underline left→right (180ms);
  press turns disc. Magnetic pull up to 6px toward the pointer (fine pointers only).
- **Nav item**: dust text; hover ink; current page ink with a blue 1px underline.
- **Topic row**: category in dust 14px, Archivo 22px title, dust summary, top rule in edge; hover
  slides 6px right, rule and title turn disc.
- **Search field**: 44px, 2px radius, plate fill, edge border; hover dust border; focus blue border.
- **Distance tag**: pill, edge border, blue tabular figures.

## Dials (search.py)

motion 7 (from "everything answers like mass does", ripple, pinned sideways scroll);
density 3 (from spacing up to 64/128px). variance not set: the theses don't settle layout variance.
Taken from the lookup: Archivo, OLED-dark style, visible focus, reduced motion. Dropped: light
palette and blue CTA (contradict the thesis), Space Grotesk, text glow, back.out stagger (bounce is
forbidden), masonry grid.
