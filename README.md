# Astronomy Web

A static website about the strangest and biggest things in the universe: a real-time ray-traced black
hole, explainers (black holes, Laniakea, 'Oumuamua, wormholes), space news with animations, daily data
from NASA/JPL, and a typing mini-game with a local Top 10.

## Run it

```bash
npm ci          # install (run this on your own computer, Windows/macOS/Linux)
npm run dev     # http://localhost:4321
npm test        # unit tests (Vitest)
npm run build   # static site in dist/
npm run fetch-data   # refresh src/data/*.json from the APIs (optional NASA_API_KEY env var)
```

## How it works

| Part | Where |
|---|---|
| Pages and layout | `src/pages`, `src/layouts`, `src/components` |
| Black hole shader | `src/shaders/blackhole.frag.glsl`, `src/components/blackhole.js`, quality tiers in `src/lib/quality.js` |
| Articles (Markdown) | `src/content/topics`, `src/content/news`, rules in `src/lib/schemas.js` |
| API data | `scripts/fetch-data.mjs` → `src/data/*.json`, parsers in `src/lib/parse.js` |
| Games | `src/games/<name>/` (pure logic + canvas view), scores in `src/lib/scores.js` |
| Illustrations | `tools/renders` (renders the MP4 loops and stills in `public/media`) |

Add an article: create a `.md` file in `src/content/news` with `title`, `date`, `summary`, `cover`,
`credit` and `media` (video + poster). The build fails if media is missing.

Add a game: add `src/games/<name>/logic.js` (with tests), a page in `src/pages/games/`, and one entry in
`src/pages/games/index.astro`. Save scores with `submitScore("<name>", nick, score)`.

## Deploy (Cloudflare Pages)

1. Cloudflare dashboard → Workers & Pages → Create → Pages → connect this GitHub repo.
2. Build command `npm run build`, output directory `dist`.
3. GitHub repo → Settings → Secrets → Actions: add `NASA_API_KEY` (free at api.nasa.gov).
4. The "Daily space data" workflow then refreshes the data every morning and Cloudflare rebuilds.

## Credits

Data: NASA APIs, NASA/JPL SSD, NASA Exoplanet Archive, Launch Library 2 (The Space Devs).
All illustrations are original renders. See `/credits` on the site.
