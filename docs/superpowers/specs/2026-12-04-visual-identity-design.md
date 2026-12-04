# Visual identity pass (phase 2.5) — design

Approved mockup: https://claude.ai/artifact/KrpuEcC3zcoaCC3vcCc9uV
(artboards "Home page" and "Space map with info card"). The mockup is the visual
reference; this document records the decisions behind it.

## Why

A design audit (2026-12-04) found the site reads as a generic space/AI template:
near-black + purple→cyan gradient, Space Grotesk + Inter, a one-word gradient
accent in the hero, ALL-CAPS eyebrow labels with 8 different letter-spacings,
no type scale (h1 max ranges 2.6–4.2rem, labels down to .68rem), 7 radii,
~30 hard-coded hex colours, "→" on most links, and identical cards everywhere.
The owner wants the site to look like itself, with colour and nebula/star
atmosphere rather than a flat palette, and tactile hover/press feedback.

## Goals

- One token system in `src/styles/theme.css`; no hard-coded colours outside it
  (scene colours inside the 3D map code are data, not UI, and stay).
- Nebula-violet identity drawn from the hero's black-hole disc colours.
- Readable type: one scale, nothing below 0.8rem in UI text.
- Pop feedback on cards and buttons; card open/close motion on the map.
- Accessibility floor kept: focus-visible, reduced motion, 4.5:1 text contrast,
  44px touch targets on the map.

## Non-goals

- No change to the 3D map scene (stars, planets, lighting, glows). The owner
  will style the scene separately. Only the HTML UI over it changes.
- No change to the black-hole shader, article content, or game logic.
- No new pages or features.

## Anti-goals

- Visible seams between sections when scrolling (each section must not carry
  its own background; atmosphere is one page-level layer).
- Everything bouncing: pop is for cards and buttons only, not nav or text links.

## Approaches considered

1. Token cleanup only — low risk, but the site would still look templated.
2. **Token cleanup + identity pass (chosen)** — new palette, type and motion
   rules, applied to shared components; scene untouched.
3. Full redesign — not worth it before the remaining map layers exist.

## Tokens

| Token | Value | Use |
|---|---|---|
| `--bg` | `#0e0830` | page ground (deep indigo-violet) |
| `--surface` | `rgba(28,18,80,.88)` | panels, cards, map HUD |
| `--surface-solid` | `#1c1250` | where blur is unavailable / list mode |
| `--line` | `#3a2a7a` | borders, dividers |
| `--line-hi` | `#7b5cff` | hover border |
| `--text` | `#f3eefe` | primary text |
| `--soft` | `#c9bfe8` | secondary body text |
| `--muted` | `#b3a8d9` | labels, metadata |
| `--ember` | `#ffb36b` | accent: links, active nav, focus ring |
| `--rose` | `#ff6fb5` | accent end of the gradient |
| `--grad` | `linear-gradient(90deg, var(--ember), var(--rose))` | primary buttons only |
| `--ink` | `#1a0a3a` | text on gradient/light buttons |
| `--teal`, `--lilac` | `#5fe0d0`, `#c9b8ff` | category colours only |
| `--warm` | `#ffb36b` | kept (black hole) |

Radius: `--r-sm: 6px` (inputs, small controls), `--r-md: 12px` (panels, map card),
`--r-lg: 16px` (content cards), `999px` only for pill buttons and toggles.

## Type

- Headings: **Spectral** (600/700). Body and UI: **Atkinson Hyperlegible** (400/700).
- Scale (rem): 0.875 / 1 / 1.25 / 1.6 / 2.4 / 3.6 (h1 = `clamp(2.4rem, 5vw, 3.75rem)`).
- Names of real celestial objects (map labels, card titles of stars/planets,
  object names in news titles) are set in Spectral italic — it marks "this is
  a named object", the convention of printed star atlases.
- No `text-transform: uppercase` anywhere; sentence case labels.
- No "→" appended to link or button text.
- The hero headline is gradient text over the whole line, never one word.

## Atmosphere

- One page-level layer behind all content: soft radial nebula glows
  (violet, rose) at fixed vertical positions plus a tiled multi-colour star
  pattern (white, lilac, ember, teal, rose). Sections are transparent.
- The hero fades into `--bg` over its bottom 40% so there is no seam.
- Not applied to the map page (fullscreen scene).

## Layout changes

- Home: hero copy left over the live render; topics become one large feature
  card (first topic) + a stack of compact rows; news in a panel; the game teaser
  is a panel with its own nebula ground.
- Nav: active item marked by an ember underline, not a pill.
- Map HUD: same structure as today, restyled with the tokens; group headings
  and the card type label lose caps; card title in Spectral (italic for named
  objects); close button and list items reach 44px tap height on touch.

## Motion

- `.pop` (cards): hover `translateY(-4px) scale(1.015)`, border `--line-hi`,
  violet shadow; image inside scales 1.06; press `scale(.98)`.
- `.press` (buttons): hover `scale(1.05)` + brightness 1.1; press `scale(.94)`.
- Easing `cubic-bezier(.34,1.56,.64,1)`, 160–200 ms; press 80–90 ms.
- Map info card: slides in from 24px right with fade, 180 ms ease-out; closes
  the same way in reverse before it is removed. A new card opening during the
  close replaces it immediately.
- `prefers-reduced-motion: reduce` turns all of the above into instant changes.

## Left to the builder

Exact copy edits beyond the hero and "→" removal; per-page spacing within the
scale; whether small components share a `.panel` class.
