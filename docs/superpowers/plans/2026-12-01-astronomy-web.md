# Astronomy Web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static, English-first space/universe website with a live Interstellar-style black hole hero, daily API-fed content, news with media, and typing mini-games with a local Top 10.

**Architecture:** Astro static site; hand-written Markdown content; a Node script plus scheduled GitHub Action writes API data to `src/data/*.json`; WebGL/canvas "islands" only on pages that need them; all scores go through one module (`src/lib/scores.js`) so a backend can replace it later.

**Tech Stack:** Astro, plain JavaScript (ES modules), Vitest, WebGL2/GLSL, GitHub Actions, Cloudflare Pages.

**Spec:** `docs/superpowers/specs/2026-12-01-astronomy-web-design.md`

## Global Constraints
- English UI and content; Thai is added later (not in this plan).
- Free hosting and free APIs only; no server, no database, no accounts.
- API keys only in GitHub secrets / env vars; never in browser code.
- No Interstellar film frames or fan art; credit every image/video; keep APOD `copyright` field when present.
- News articles must have a GIF or video (MP4/WebM preferred) with poster image.
- Beginner-friendly: short English names, short Thai comments, small steps, back up a file before editing it, tests for all logic.
- Leaderboard: nickname max 12 chars, Top 10 per game, localStorage in v1.
- Daily data refresh; if a fetch fails keep the previous JSON.

## Review Focus
- Nickname is empty, 40 chars, contains `<script>`, or emoji -> stored safely, shown as text, never as HTML.
- localStorage is blocked (private mode) or holds corrupt JSON -> games still play, leaderboard shows empty, no crash.
- APOD returns a video (no `hdurl`) or no `copyright` -> page renders correctly with right credit.
- WebGL2 unavailable or context lost, or `prefers-reduced-motion` -> static fallback image, no blank hero.
- Typing game receives Caps Lock, Backspace, wrong-case or non-Latin keyboard input -> no crash, sensible handling.

---

### Task 1: Scaffold, theme, layout
**Files:**
- Create: project via Astro (`package.json`, `astro.config.mjs`), `src/layouts/Base.astro`, `src/components/Nav.astro`, `src/styles/theme.css`, `src/lib/nav.js`, `src/pages/index.astro`, `src/pages/about.astro`, `src/pages/credits.astro`
- Test: `tests/nav.test.js`

**Interfaces:**
- Produces: `navItems: {label:string, href:string}[]` exported from `src/lib/nav.js` with labels Home, Explore, News, Games, About, Credits; `Base.astro` takes props `title`, `description`.

- [ ] **Step 1:** Write failing test `nav has unique hrefs and starts with Home` asserting `navItems[0].label === "Home"` and no duplicate `href`.
- [ ] **Step 2:** Run `npx vitest run tests/nav.test.js` -> FAIL (module missing).
- [ ] **Step 3:** Scaffold Astro (static output, `npm create astro@latest`), add Vitest, implement `src/lib/nav.js`, `Base.astro` (dark near-black-blue background, indigo-to-cyan accent tokens in `theme.css`, large sans headline font from Google Fonts), `Nav.astro` from `navItems`, stub pages.
- [ ] **Step 4:** Run vitest (PASS) and `npm run build` (completes with no errors).
- [ ] **Step 5:** Commit `feat: scaffold astro site with theme and layout`.

### Task 2: Scores module
**Files:**
- Create: `src/lib/scores.js`
- Test: `tests/scores.test.js`

**Interfaces:**
- Produces: `cleanName(raw: string): string`, `getTop(game: string, store?: StorageLike): {name:string, score:number}[]`, `submitScore(game: string, name: string, score: number, store?: StorageLike): {name:string, score:number}[]` (returns new Top 10). `store` defaults to `globalThis.localStorage`; `StorageLike` has `getItem/setItem`.

- [ ] **Step 1:** Write failing tests using an in-memory fake store: `cleanName strips tags and trims to 12 chars`, `cleanName falls back to "Anon" when empty`, `submitScore keeps top 10 sorted desc`, `submitScore ignores NaN, negative and non-number scores`, `getTop returns [] on corrupt JSON`, `getTop returns [] when store is undefined or throws`, `submitScore does not throw when setItem throws`.
- [ ] **Step 2:** Run `npx vitest run tests/scores.test.js` -> FAIL.
- [ ] **Step 3:** Implement the three functions; storage key `aw:scores:<game>`; swallow storage errors.
- [ ] **Step 4:** Run tests -> PASS.
- [ ] **Step 5:** Commit `feat: local leaderboard module`.

### Task 3: Data pipeline (APOD first) and fact of the day
**Files:**
- Create: `src/lib/parse.js`, `scripts/fetch-data.mjs`, `.github/workflows/daily-data.yml`, `src/data/apod.json` (committed sample), `tests/fixtures/apod-image.json`, `tests/fixtures/apod-video.json`
- Modify: `src/pages/index.astro` (fact-of-the-day card)
- Test: `tests/parse.test.js`

**Interfaces:**
- Consumes: `Base.astro` from Task 1.
- Produces: `parseApod(json: object): {date:string, title:string, mediaType:"image"|"video", url:string, credit:string, explanation:string}`; throws `Error("bad apod")` when `title` or `url` is missing. `credit` = `copyright` if present, else `"NASA"`.

- [ ] **Step 1:** Write failing tests: `parseApod maps an image response`, `parseApod handles video without hdurl`, `parseApod uses copyright as credit`, `parseApod throws on missing url`.
- [ ] **Step 2:** Run tests -> FAIL.
- [ ] **Step 3:** Implement `parseApod`; implement `scripts/fetch-data.mjs` that reads `NASA_API_KEY` (falls back to `DEMO_KEY`), fetches APOD, parses, writes `src/data/apod.json` only on success, exits 0 on failure after logging.
- [ ] **Step 4:** Run tests -> PASS; run `node scripts/fetch-data.mjs` once and confirm the file stays valid.
- [ ] **Step 5:** Add workflow (cron daily, runs script, commits changed JSON using the repo `GITHUB_TOKEN`); render the card on the home page with credit line and video support.
- [ ] **Step 6:** Commit `feat: daily apod data and fact of the day`.

### Task 4: Black hole hero
**Files:**
- Create: `src/lib/quality.js`, `src/components/blackhole.js`, `src/shaders/blackhole.frag.glsl`, `src/components/Hero.astro`, `public/blackhole-fallback.jpg` (own render)
- Modify: `src/pages/index.astro`
- Test: `tests/quality.test.js`

**Interfaces:**
- Produces: `chooseQuality({width:number, dpr:number, cores:number, reducedMotion:boolean}): {scale:number, steps:number, animate:boolean}`; `initBlackHole(canvas: HTMLCanvasElement, opts?: {quality?: object}): {destroy: () => void} | null` (null when WebGL2 is unavailable).

- [ ] **Step 1:** Write failing tests: `reducedMotion disables animation`, `low cores and narrow width lower scale and steps`, `desktop gets full quality`, with exact numeric tiers chosen and written in the test.
- [ ] **Step 2:** Run tests -> FAIL.
- [ ] **Step 3:** Implement `chooseQuality`; implement the fragment shader (bent rays around a shadow, thin bright ring, lensed disc above and below, soft glow), `initBlackHole` (resize handling, pause on `document.hidden`, handle `webglcontextlost` by showing the fallback image), and `Hero.astro` that shows the fallback image first and swaps to canvas on success.
- [ ] **Step 4:** Run tests -> PASS; manual check in browser on desktop and a phone-width window: hero renders, frame rate smooth, reduced-motion shows still image.
- [ ] **Step 5:** Commit `feat: realtime black hole hero`.

### Task 5: Content collections and starter pages
**Files:**
- Create: `src/content/config.ts`, `src/content/topics/black-holes.md`, `laniakea.md`, `oumuamua.md`, `wormholes.md`, `src/content/news/` (2 starter articles), `src/pages/explore/index.astro`, `src/pages/explore/[slug].astro`, `src/pages/news/index.astro`, `src/pages/news/[slug].astro`, `src/lib/schemas.js`
- Test: `tests/schemas.test.js`

**Interfaces:**
- Produces: `newsSchema` (zod) requiring `title`, `date`, `cover`, `credit`, `media: {type:"video"|"gif", src:string, poster:string}`; `topicSchema` requiring `title`, `summary`, `category`, `cover`, `credit`.

- [ ] **Step 1:** Write failing tests: `newsSchema rejects an article without media`, `newsSchema accepts video with poster`, `topicSchema rejects missing credit`.
- [ ] **Step 2:** Run tests -> FAIL.
- [ ] **Step 3:** Implement schemas and wire them into `src/content/config.ts`; write the four topics with sourced facts (cite Tully et al. 2014 for Laniakea) and two news articles with NASA/ESA media; build list and detail pages with lazy-loaded media.
- [ ] **Step 4:** Run tests -> PASS; `npm run build` succeeds.
- [ ] **Step 5:** Commit `feat: topics and news content`.

### Task 6: Meteor Typing game
**Files:**
- Create: `src/games/meteor/logic.js`, `src/games/meteor/words.js`, `src/games/meteor/game.js`, `src/pages/games/index.astro`, `src/pages/games/meteor.astro`
- Test: `tests/meteor.test.js`

**Interfaces:**
- Consumes: `getTop`, `submitScore`, `cleanName` from Task 2.
- Produces: `pickWord(level:number, used:Set<string>, rng?: () => number): string`; `scoreForWord(word:string, msLeft:number): number`; `step(state, dtMs): state`; `typeChar(state, ch:string): state`. State shape `{meteors:{word:string,y:number,typed:number}[], score:number, lives:number, level:number, over:boolean}`.

- [ ] **Step 1:** Write failing tests: `pickWord returns a word not in used`, `harder levels pick longer words`, `typeChar advances the targeted meteor and destroys it on the last letter`, `typeChar is case-insensitive and ignores non-letters`, `a wrong key does not change state`, `step removes a life when a meteor passes the bottom`, `lives 0 sets over true`, `scoreForWord grows with word length`.
- [ ] **Step 2:** Run tests -> FAIL.
- [ ] **Step 3:** Implement logic as pure functions; `game.js` draws on canvas, reads keyboard, ends with nickname prompt and calls `submitScore("meteor", ...)`, then shows `getTop("meteor")`; pause when the tab is hidden.
- [ ] **Step 4:** Run tests -> PASS; play one round manually on desktop and confirm keyboard works.
- [ ] **Step 5:** Commit `feat: meteor typing game`.

### Task 7: Remaining API data
**Files:**
- Modify: `src/lib/parse.js`, `scripts/fetch-data.mjs`, `.github/workflows/daily-data.yml`, `src/content/topics/oumuamua.md` (data block), add data-driven sections to Explore pages
- Create: `src/data/sbdb.json`, `exoplanets.json`, `neows.json`, `launches.json` (committed samples), fixtures per source
- Test: `tests/parse.test.js`

**Interfaces:**
- Produces: `parseSbdb(json): {name:string, orbitClass:string, eccentricity:number, diameterKm:number|null}`; `parseExoplanets(rows): {name:string, hostStar:string, radiusEarth:number|null, distanceLy:number|null}[]`; `parseNeo(json): {name:string, diameterMax:number, missKm:number, hazardous:boolean}[]`; `parseLaunches(json): {name:string, net:string, provider:string}[]`. Each throws `Error("bad <source>")` on unusable input.

- [ ] **Step 1:** Write failing tests per parser with fixture files, including missing optional fields -> `null`.
- [ ] **Step 2:** Run tests -> FAIL.
- [ ] **Step 3:** Implement parsers; extend the script to fetch SBDB for `'Oumuamua`, Exoplanet Archive TAP (JSON), NeoWs, Launch Library 2 (single daily call), each independent so one failure keeps the others; show the data on the relevant pages.
- [ ] **Step 4:** Run tests -> PASS; run the script and confirm every JSON file is valid.
- [ ] **Step 5:** Commit `feat: more space data sources`.

### Task 8: Scale of the Universe, polish, deploy
**Files:**
- Create: `src/pages/scale.astro`, `src/components/ScaleLevel.astro`
- Modify: `src/pages/about.astro`, `src/pages/credits.astro`, `README.md`

- [ ] **Step 1:** Build a scroll-driven section with five levels (observable universe, cosmic web, superclusters/Laniakea, galaxy clusters, voids) each with a short fact block, using own illustrations or NASA/ESA media.
- [ ] **Step 2:** Fill About (purpose, tech, GitHub link) and Credits (every source and license).
- [ ] **Step 3:** Run `npm run build`; run Lighthouse on Home, News and a game page; fix anything under 90 performance where practical.
- [ ] **Step 4:** Deploy to Cloudflare Pages (connect the repo, build command `npm run build`, output `dist`); add `NASA_API_KEY` as a GitHub secret.
- [ ] **Step 5:** Commit `feat: scale section, about, credits and deploy notes`.
