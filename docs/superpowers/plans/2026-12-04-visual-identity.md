# Visual Identity (phase 2.5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Re-skin the site with the approved nebula-violet identity (tokens, type, atmosphere, pop motion) and restyle the map HUD, without touching the 3D scene.

**Architecture:** All values live as CSS custom properties in `src/styles/theme.css`, with old token names kept as aliases so pages keep working while each is migrated. A tiny pure scanner (`src/lib/stylecheck.js`) finds banned patterns; `tests/style.test.js` grows a list of migrated files that must stay clean. Map card motion is CSS keyframes plus one delayed removal in `ui.js`.

**Tech Stack:** Astro 5 static, plain JS, Vitest, Google Fonts (Spectral, Atkinson Hyperlegible).

**Spec:** `docs/superpowers/specs/2026-12-04-visual-identity-design.md` (visual reference: mockup https://claude.ai/artifact/KrpuEcC3zcoaCC3vcCc9uV)

## Global Constraints

- Tokens exactly as the spec's table: `--bg #0e0830`, `--surface rgba(28,18,80,.88)`, `--surface-solid #1c1250`, `--line #3a2a7a`, `--line-hi #7b5cff`, `--text #f3eefe`, `--soft #c9bfe8`, `--muted #b3a8d9`, `--ember #ffb36b`, `--rose #ff6fb5`, `--grad linear-gradient(90deg, var(--ember), var(--rose))`, `--ink #1a0a3a`, `--teal #5fe0d0`, `--lilac #c9b8ff`, `--warm #ffb36b`.
- Radius tokens `--r-sm 6px`, `--r-md 12px`, `--r-lg 16px`; `999px` only on pill buttons/toggles.
- Fonts: `--font-head: "Spectral", Georgia, serif` (600/700, italic 600); `--font-body: "Atkinson Hyperlegible", system-ui, sans-serif` (400/700).
- Type scale rem: 0.875 / 1 / 1.25 / 1.6 / 2.4 / 3.6; h1 `clamp(2.4rem, 5vw, 3.75rem)`; no UI text below 0.8rem.
- No `text-transform: uppercase`; no "→" in visible text; no `grad-text` on part of a heading.
- Motion: easing `cubic-bezier(.34,1.56,.64,1)`; `.pop` hover `translateY(-4px) scale(1.015)`, press `scale(.98)`; `.press` hover `scale(1.05)`, press `scale(.94)`; map card in/out 180 ms. All disabled under `prefers-reduced-motion: reduce`.
- Do not change files under `src/map/view/` except `ui.js`; do not change scene colours in `src/map/**` JS; do not change `src/components/blackhole.js` or `src/games/**` logic.
- Short Thai comments, short English names; back up nothing by hand (git is the backup); every task ends with `npm test` green and `npm run build` succeeding.

## Review Focus

1. Section seams: scrolling the home page shows no hard colour edge between hero, topics, news and footer (one page-level atmosphere layer, transparent sections).
2. Map card refresh: `refreshCard` (distance/date updates) must not replay the slide-in animation every update.
3. Close-then-open race: clicking another destination while a card is closing shows the new card at once and never leaves an empty slot or two cards.
4. Mobile map (≤759px): bottom-sheet card and panel still fit and scroll; the slide-in uses a vertical offset there, not a horizontal one.
5. Contrast: `--muted` and `--soft` text on `--surface` panels and on the image overlay of the feature card stays ≥4.5:1.

---

### Task 1: Tokens, fonts, motion utilities and the style scanner

**Files:**
- Modify: `src/styles/theme.css`
- Modify: `src/layouts/Base.astro` (font `<link>`, atmosphere layer)
- Create: `src/lib/stylecheck.js`
- Test: `tests/style.test.js`

**Interfaces:**
- Produces: `scanStyle(text: string, { file: string }) -> Array<{ rule: string, match: string }>`; rules `"caps"`, `"arrow"`, `"oldFont"`, `"oldColor"`, `"gradText"`, `"hex"`.
- Produces: `CLEAN` array in `tests/style.test.js` that later tasks append file paths to.
- Produces CSS classes: `.pop`, `.press`, `.zoom`, `.panel`, `.atmos`, `.stars`; aliases `--accent`, `--accent-2` → `var(--ember)`, `--surface-2` → `var(--surface-solid)`, `--border` → `var(--line)`, `--radius` → `var(--r-lg)`.

- [ ] **Step 1: Write the failing scanner tests**

```js
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { scanStyle } from "../src/lib/stylecheck.js";

const rules = (t, file = "x.astro") => scanStyle(t, { file }).map((v) => v.rule);

describe("scanStyle", () => {
  it("flags uppercase labels", () => expect(rules("<style>.a{text-transform: uppercase}</style>")).toContain("caps"));
  it("flags arrows in text but not in comments", () => {
    expect(rules('<a href="/x">See all →</a>')).toContain("arrow");
    expect(rules("// a → b\n/* c → d */\n<!-- e → f -->")).not.toContain("arrow");
  });
  it("does not treat https:// as a comment", () => expect(rules('<a href="https://x">Go →</a>')).toContain("arrow"));
  it("flags old fonts and colours", () => {
    expect(rules('<style>h1{font-family:"Space Grotesk"}</style>')).toContain("oldFont");
    expect(rules("<style>a{color:#38bdf8}</style>")).toContain("oldColor");
  });
  it("flags partial gradient text", () => expect(rules('<h1>The <span class="grad-text">x</span></h1>')).toContain("gradText"));
  it("flags hex only inside style blocks of .astro files", () => {
    expect(rules("<style>a{color:#fff}</style>")).toContain("hex");
    expect(rules("<script>const c = '#fff'</script>")).not.toContain("hex");
    expect(rules("a{color:#fff}", "src/styles/theme.css")).not.toContain("hex");
  });
  it("returns nothing for clean text", () => expect(rules("<style>a{color:var(--ember)}</style>")).toEqual([]));
});

// ไฟล์ที่ย้ายเข้าธีมใหม่แล้ว ต้องสะอาดตลอด
export const CLEAN = ["src/styles/theme.css", "src/layouts/Base.astro"];

describe("migrated files stay clean", () => {
  for (const f of CLEAN) it(f, () => expect(scanStyle(readFileSync(f, "utf8"), { file: f })).toEqual([]));
});

describe("theme tokens", () => {
  const css = readFileSync("src/styles/theme.css", "utf8");
  it.each([["--bg", "#0e0830"], ["--line", "#3a2a7a"], ["--ember", "#ffb36b"], ["--rose", "#ff6fb5"], ["--r-md", "12px"]])(
    "%s is %s", (k, v) => expect(css).toMatch(new RegExp(`${k}:\\s*${v}`)),
  );
  it("reduced motion covers pop and press", () => expect(css).toMatch(/prefers-reduced-motion[\s\S]*\.pop[\s\S]*\.press/));
});
```

- [ ] **Step 2: Run to verify it fails** — `npx vitest run tests/style.test.js` → FAIL (module `stylecheck.js` not found).

- [ ] **Step 3: Implement `scanStyle` in `src/lib/stylecheck.js`.** Strip `/* */`, `<!-- -->`, and `//` comments only where `//` is at line start or after whitespace (so `https://` survives) before the arrow/caps/font/colour checks. `hex` rule: skip when `file` ends `.css`; for other files only search inside `<style …>…</style>` blocks. `oldColor` list: `#7c6cff #38bdf8 #05060f #9aa0c3 #e8eaf6 #0c0f22 #121634` (case-insensitive). `oldFont`: `Space Grotesk`, `"Inter"`.

- [ ] **Step 4: Rewrite `theme.css` tokens and utilities** per Global Constraints: new tokens + aliases; body font/size 1rem/line-height 1.6; `h1,h2,h3` Spectral 700 (h3 600); `.panel` (surface, line border, `--r-md`, backdrop blur 10px); `.atmos` (page ground: radial violet/rose glows at fixed px heights as in the mockup, `--bg`); `.stars` (tiled radial dots, 360×300 tile, colours white/lilac/ember/teal/rose); `.pop`, `.zoom`, `.press` and focus ring `2px solid var(--ember)`; reduced-motion block disabling transitions and transforms for `.pop,.press,.zoom`. Remove `.grad-text` partial use: keep a `.glow-text` class (whole-heading gradient white→ember→rose). Update `.btn` (gradient pill, `--ink` text, bold) and `.btn.ghost`; `.tag` becomes sentence-case `color: var(--lilac)` text, no background.

- [ ] **Step 5: Base.astro** — swap the Google Fonts link to `family=Atkinson+Hyperlegible:wght@400;700&family=Spectral:ital,wght@0,600;0,700;1,600&display=swap`; wrap `<main>` and footer in `<div class="atmos">` with a `<div class="stars" aria-hidden="true">` layer behind (absolute, inset 0, opacity .55, `pointer-events:none`); skip both when `fullscreen`.

- [ ] **Step 6: Run** `npx vitest run tests/style.test.js` → PASS; `npm test` → all pass; `npm run build` → succeeds.

- [ ] **Step 7: Commit** `feat(theme): nebula tokens, fonts, motion utilities and style scanner`.

### Task 2: Nav, hero and home page

**Files:** Modify `src/components/Nav.astro`, `src/components/Hero.astro`, `src/components/TopicCard.astro`, `src/components/ApodCard.astro`, `src/pages/index.astro`; Test: `tests/style.test.js` (append to `CLEAN`).

**Interfaces:** Consumes Task 1 classes/tokens. Produces `TopicCard` prop `feature?: boolean` (large image-ground variant).

- [ ] **Step 1: Append the five files to `CLEAN`.** Run `npx vitest run tests/style.test.js` → FAIL listing their violations.
- [ ] **Step 2: Nav** — logo: small black-hole disc mark (CSS radial gradient span, `aria-hidden`) + "Astronomy Web" in Spectral 700; links `--muted`, active `--text` with `border-bottom: 2px solid var(--ember)`; no pill background.
- [ ] **Step 3: Hero** — headline "Light bends around a black hole." with `.glow-text` on the whole `h1`; lead copy from the mockup; buttons "Open the space map" (`.btn press`, href `/map/`) and text link "Read the topics" (`/explore/`); remove the kicker; overlay gradients as mockup with bottom fade `linear-gradient(0deg, var(--bg) 0%, rgba(14,8,48,.6) 18%, transparent 40%)`; keep the canvas/fallback logic untouched.
- [ ] **Step 4: Home + TopicCard** — topics: first topic `feature` (min-height 440px, image fills card with `.zoom`, bottom overlay, Spectral 2rem title), the next three as compact rows (128×108 image, `.panel`-style ground) in a flex column; all `.pop`. Category text colour per topic is `--ember`/`--lilac`/`--teal`/`--rose` by index. News: one `.panel` with date + Spectral title rows; game teaser panel with its own nebula ground and `.btn press` "Play Meteor Typing". Remove "See all →"/"All news →" arrows (text "See all topics", "All news"). Sections have no background of their own.
- [ ] **Step 5: ApodCard** — replace hex and old tokens with tokens; title Spectral.
- [ ] **Step 6: Run** `npm test` → PASS; `npm run build` → succeeds.
- [ ] **Step 7: Commit** `feat(home): nebula hero, feature topic card, pop motion`.

### Task 3: Remaining pages and shared components

**Files:** Modify `src/layouts/Article.astro`, `src/components/LiveData.astro`, `src/components/Media.astro`, `src/components/SbdbPanel.astro`, `src/components/ScaleLevel.astro`, `src/pages/about.astro`, `src/pages/credits.astro`, `src/pages/scale.astro`, `src/pages/explore/index.astro`, `src/pages/explore/[slug].astro`, `src/pages/news/index.astro`, `src/pages/news/[slug].astro`, `src/pages/games/index.astro`, `src/pages/games/meteor.astro` (style blocks only); Test: append all to `CLEAN`.

- [ ] **Step 1: Append to `CLEAN`; run → FAIL.**
- [ ] **Step 2: Migrate** — hex → tokens (game-specific colours such as lives `#ff6b81` become a local custom property declared in `theme.css` as `--danger: #ff6b81`); kickers/tags lose caps; arrows removed from text; headings use the scale; explore/news/games grids use `TopicCard` with `.pop`. No script or game logic changes.
- [ ] **Step 3: Run** `npm test` → PASS; `npm run build` → succeeds.
- [ ] **Step 4: Commit** `feat(pages): apply nebula theme to all pages`.

### Task 4: Map HUD restyle and card motion

**Files:** Modify `src/pages/map.astro` (style block only), `src/map/view/ui.js`; Test: `tests/map/ui-motion.test.js`, append `src/pages/map.astro` and `src/map/view/ui.js` to `CLEAN`.

**Interfaces:**
- Produces in `ui.js`: `export function cardCloseMs(reduced: boolean) -> number` (0 when reduced, else 180).
- `showCard` adds class `m-in` to the new card node; `refreshCard` does not. `hideCard` adds `m-out`, waits `cardCloseMs(matchMedia("(prefers-reduced-motion: reduce)").matches)` ms, then empties the slot — unless `showCard` ran meanwhile (keep a pending timer id; `showCard` clears it and replaces immediately). `cardOpen` returns false as soon as `hideCard` is called.

- [ ] **Step 1: Write failing tests**

```js
import { describe, it, expect } from "vitest";
import { cardCloseMs } from "../../src/map/view/ui.js";

describe("cardCloseMs", () => {
  it("animates for 180 ms normally", () => expect(cardCloseMs(false)).toBe(180));
  it("is instant with reduced motion", () => expect(cardCloseMs(true)).toBe(0));
});
```
Append the two files to `CLEAN`. Run `npx vitest run tests/map/ui-motion.test.js tests/style.test.js` → FAIL.

- [ ] **Step 2: Implement `cardCloseMs` and the show/hide changes in `ui.js`;** change "Read more →" to "Read more"; card `h2` gets class `m-name`.
- [ ] **Step 3: Restyle `map.astro` CSS** — panels use `--surface`, `--line`, `--r-md`; `.m-type` and `.m-group h3` and `.m-src p`: no caps, 0.875rem, `--muted`; `.m-card h2.m-name` and `.m-label`: Spectral italic 600; label pill ground `rgba(14,8,48,.6)`, border `--line`, selected border `--ember`; `.m-btn` gradient pill with `--ink` text + `.press` behaviour via the same transitions; `.m-x`, `.m-item`, `.m-rate`, `.m-now`, `.m-tog` min-height 44px on `(pointer: coarse)`; keyframes `m-in` (from `translateX(24px)`, opacity 0) and `m-out` (reverse), 180 ms ease-out; under `max-width: 759px` they use `translateY(24px)`; reduced motion: `animation: none`. Label kind colours become tokens (`--ember` star, `--lilac` exoplanet, `--teal` visitor). Do not touch `.m-canvas` or scene-related rules.
- [ ] **Step 4: Run** `npm test` → PASS; `npm run build` → succeeds. Headless check (Playwright + GPU spoof, as in phase 2): open `/map/`, click a destination, confirm the card appears, click × and confirm the slot is empty after 250 ms, open two destinations quickly and confirm exactly one `.m-card`.
- [ ] **Step 5: Commit** `feat(map): nebula HUD, italic object names, card slide motion`.
