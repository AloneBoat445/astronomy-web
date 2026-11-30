# Astronomy Web — Design Document

Status: DRAFT, waiting for owner approval. Nothing has been built yet.
Date: 2026-12-01
Owner: solo builder, Computer Engineering student (beginner, learns by vibe coding)

## 1. Intent (the why)
A personal, free, static website about space and the universe: strange and
enormous things (black holes, Laniakea, 'Oumuamua, wormholes, dimensions,
odd stars). It is built for the owner's enjoyment and as a PORTFOLIO piece to
show professors and companies. It teaches and entertains; it is not a business.

The standout feature is a realistic, Interstellar-style black hole
(gravitational lensing) rendered live in the browser. Every news item has a
GIF or video so a reader understands at a glance.

## 2. Goals
- G1. "Wow" first impression: full-screen real-time black hole on the home page.
- G2. Content hub: strange/huge cosmic topics (concepts, theories, images,
  odd stars, new discoveries) readable by non-experts.
- G3. News section: short articles, each with a GIF/video, partly fed by free
  public APIs refreshed daily.
- G4. Mini-games section. First game: typing-meteors (type the word on the
  falling meteor to destroy it). More games added later, one file each.
- G5. Simple score keeping like .io games: player types a nickname, Top 10
  per game (local to the browser in v1).
- G6. Portfolio-ready: English UI, mobile friendly, fast, clean code, About
  page with GitHub link, credits page.

## 3. Non-goals (v1)
- No user accounts, sign-up, login, comments, or profiles.
- No server, no database, no global leaderboard (planned for a later
  Full-Stack version).
- No Thai UI yet (owner adds it later once fonts are chosen).
- No payments, ads, or analytics requirements.
- Not a scientific tool: no research-grade accuracy claims.

## 4. Anti-goals (failure even if it "works")
- Slow or janky on a normal phone because of the black hole shader.
- Leaking an API key in browser code.
- Using copyrighted film images or copied branding from reference sites.
- A wall of text with no visuals; an unreadable dark-on-dark design.
- Games and articles that are hard to add (adding one should be one new file).

## 5. Constraints
- Free hosting only (Cloudflare Pages or GitHub Pages). Static output.
- Free APIs only; respect their rate limits (see section 8).
- Builder is a beginner: prefer simple, readable code, small testable steps,
  short comments, tests for logic (score storage, word picker, data parsing).
- English primary language.

## 6. Approaches considered
A. Static site + daily data-fetch script (CHOSEN by owner).
   Astro for pages/Markdown, WebGL/Three.js for visuals, GitHub Actions cron
   to fetch API data into JSON files. Pros: no server, no rate-limit risk,
   cheap, fits content site, easy to add articles. Cons: data refreshes daily,
   not real-time.
B. Plain HTML/JS files, no build tool. Simple at first, gets messy with many
   articles and games. Rejected.
C. Full-Stack (Next.js + Supabase). Gives global leaderboard/accounts but is
   heavy for a personal site. Deferred to a future version.

Leaderboard sub-decision (owner's idea, builder's call on mechanism):
localStorage Top 10 in v1 behind a small `scores` module, so swapping to a
real backend later changes one file. A global leaderboard now would need a
backend (Cloudflare Worker/Supabase), which the owner postponed.

## 7. Design direction (from owner's reference images)
References are AI-generated mockups and sites; take the MOOD, never the
text, logos, or brand names.
- "Uzay Keşif" space-app mockup: deep navy/black background, indigo-purple
  accent, rounded cards with photo on top and icon badge, hero banner with
  carousel dots, "Fact of the day" strip, "Popular topics" cards with tags.
  -> use for home layout, category cards, fact-of-the-day, topic cards.
- "DOMAIN" landing page: black hole hero, neon purple-to-blue gradient text,
  glassy bordered cards, glow on the highlighted card.
  -> use for gradient headline style and glass card look.
- "Observable Universe" infographic: stacked zoom levels from largest to
  smallest scale with a short fact block per level.
  -> use for a "Scale of the Universe" explainer (observable universe -> cosmic
  web -> Laniakea -> Virgo cluster) as a scroll-driven section.
- "Dala" hero: huge clean sans-serif headline beside a glowing particle object.
  -> use for typographic confidence and whitespace in the hero.
- Interstellar black hole stills: target for the shader look (thin bright ring,
  lensed disc over and under the shadow). Look only; do not use the film frames.

Style tokens (builder may tune): background near-black blue, accent
indigo/violet to cyan gradient, warm orange only for the black hole disc,
generous spacing, large sans headline font (font choice deferred; pick a free
Google font for now so Thai font can be paired later).

## 8. Data sources (free, verified Dec 2026)
| Source | Use | Limits / notes |
|---|---|---|
| NASA APOD | Picture/video of the day, "strange thing of the day" | free key at api.nasa.gov; DEMO_KEY ~30 req/hr, personal key ~1000/hr. Some APOD images carry a third-party copyright field: show credit, and do not reuse without it |
| NASA Image & Video Library | Photos/videos for articles | no key needed for search |
| NASA NeoWs | Near-Earth asteroids section | same key as above |
| NASA Exoplanet Archive (TAP) | Odd exoplanets list | free, SQL-like query (ADQL), JSON output |
| JPL SBDB API | 'Oumuamua (query name "'Oumuamua" / 1I/2017 U1) and any comet/asteroid | free, JSON, no key |
| Launch Library 2 (Space Devs) | Launch news | free but only 15 calls/hour per IP: fetch from the daily script only |
| Solar System OpenData | Planet/moon facts | needs a free token; fetch once and cache |
No API exists for Laniakea, wormholes, or extra dimensions: those pages are
hand-written Markdown with sourced facts (e.g. Tully et al. 2014 for Laniakea).

## 9. Architecture
- Site: Astro, static output; pages in .astro, articles in Markdown with
  frontmatter (title, date, tags, cover, video/gif).
- Interactive islands: black hole hero (WebGL), games (canvas/JS), each loaded
  only on its own page so the rest stays light.
- Data pipeline: a Node script `scripts/fetch-data.mjs` calls the APIs, validates
  the response shape, and writes `src/data/*.json`. A scheduled GitHub Action
  runs it daily, commits changed JSON, and the host rebuilds. API keys live in
  GitHub secrets, never in the browser bundle. If a fetch fails, keep the old
  JSON (site never breaks).
- Scores: module `src/lib/scores.js` with `getTop(game)` and
  `submitScore(game, name, score)`. v1 backs it with localStorage, keeps top 10
  per game, trims nicknames (e.g. max 12 chars, strip HTML). Games only call
  these two functions.

## 10. Pages
- Home: black hole hero, fact of the day (APOD/hand-picked), category cards
  (Black Holes, Galaxies & Structure, Stars, Solar System & Small Bodies,
  Theories & Dimensions), popular topics.
- Explore: category pages + topic pages (Gargantua-style black hole explainer,
  Laniakea, 'Oumuamua with live SBDB numbers, wormhole concept, etc.).
- Scale of the Universe: scroll-zoom section inspired by the infographic.
- News: list + article page; every article requires a GIF or video.
- Games: arcade page listing games; first game "Meteor Typing" with nickname
  entry and Top 10.
- About (purpose, tech, GitHub link) and Credits (NASA/ESA/JPL attribution,
  image licenses).

## 11. Black hole hero
Real-time GLSL fragment shader: ray bending around a Schwarzschild-like black
hole, thin accretion disc seen lensed above and below the shadow, soft bloom.
Simplified approximation, not research-grade physics. Quality tiers: detect
low-end/mobile and reduce resolution or ray steps; pause when tab is hidden;
honor prefers-reduced-motion by showing a static render. Fallback: pre-rendered
image if WebGL is unavailable.

## 12. Media and legal
- Use NASA/ESA/JPL media (check each item's rights), own renders, or public-
  domain material. Do not use Interstellar film frames or fan art.
- Credit line on every image/video; Credits page lists sources.
- GIFs/videos: prefer short MP4/WebM loops (smaller than GIF), with poster
  image and lazy loading.

## 13. Quality bar
- Responsive from phone to desktop; keyboard-playable games; readable contrast.
- Lighthouse performance target (suggested): 90+ on content pages.
- Tests for: score module, word selection/scoring logic, JSON data parsers.

## 14. Suggested build order (builder may refine)
1. Project scaffold, theme, layout, nav, About/Credits shell.
2. Data script + one API (APOD) -> fact of the day on home.
3. Black hole hero shader with quality tiers.
4. Content pages (hand-written) + first news articles with media.
5. Scores module + Meteor Typing game.
6. Remaining APIs (SBDB for 'Oumuamua, Exoplanet Archive, NeoWs, Launch Library).
7. Scale-of-the-Universe section, polish, performance pass, deploy.
Later: Thai language, more games, global leaderboard (Full-Stack).

## 15. Left to the builder
Exact color values, font pair, shader math details, word list for the typing
game, difficulty curve, article topics beyond the starter set, folder naming.

## 16. Open items for the owner
- Site name/brand (placeholder: "Astronomy Web").
- Hosting choice (Cloudflare Pages vs GitHub Pages); default Cloudflare Pages.
