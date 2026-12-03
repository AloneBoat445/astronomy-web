# Exoplanet seed (`src/data/exoplanets.json`)

Seed committed on 2026-12-03 so the "Nearby stars" map layer has data before the daily job
runs. The daily job (`scripts/fetch-data.mjs`) overwrites this file with live archive data.

## Exact archive host names (`hostname`) — use these to merge bundled stars

```
Proxima Cen
Barnard's star
GJ 411
eps Eri
GJ 887
Ross 128
Gl 725 B
Gl 725 A
GJ 15 A
tau Cet
eps Ind A
GJ 1061
```

Note the spellings: `Barnard's star` (lower-case "s"), `Gl 725 A` / `Gl 725 B` (not "GJ 725"),
`GJ 411` (Lalande 21185; its planets are named `GJ 411 b` and `HD 95735 c` — two catalogue
names for the same star). Planet names for Barnard's Star are `Barnard b` … `Barnard e`.
Gl 725 A and Gl 725 B (Struve 2398, a binary at 3.5 pc) are **separate archive hosts**, each
with its own position, stellar values and planets; the seed keeps them as two systems, as the
archive does.

## How the values were obtained

The build sandbox cannot reach the archive with curl (proxy 403), but the archive's TAP sync
endpoint was reachable through the WebFetch tool. The seed rows came from the `pscomppars`
table (Planetary Systems Composite Parameters), the same table the daily job queries:

`https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=csv&query=select … from pscomppars where sy_dist < 3.9`
plus, for the parallax ranking, `… where sy_plx > 250` (every host closer than 4 pc by parallax,
whatever its `sy_dist`).

Long queries (all columns at once) failed with a client error through WebFetch, so the same
rows were fetched in column groups and joined by `pl_name`:

1. `pl_name,hostname,ra,dec,sy_dist` (and `…,sy_plx` for `sy_plx > 250`)
2. `pl_name,pl_rade,pl_orbsmax,pl_orbper`
3. `pl_name,st_teff,st_rad,st_mass`
4. `pl_name,st_spectype,disc_year,discoverymethod`

Groups 1–3 were each fetched twice (CSV and JSON / different distance ranges) and matched.
Group 4 was fetched once for all rows (twice for Proxima Cen and Barnard's star). The rows were
then run through the real `parseExoplanets()` so the seed has exactly the job's shape and order.
Proxima Cen d's 2025 discovery year was cross-checked on
<https://exoplanetarchive.ipac.caltech.edu/overview/Proxima%20Cen> (Suárez Mascareño et al. 2025;
Proxima Cen c is listed there only as a *candidate*, so it is not in `pscomppars`).

All values come from the archive; nothing was taken from Wikipedia or estimated by hand.

## Distance rule

Distance in pc = `1000 / sy_plx` when `sy_plx` is a positive number, else `sy_dist`;
`distanceLy` = pc × 3.26156 rounded to 0.01. Systems are ranked by that distance. Reason: the
archive's `sy_dist` is wrong for some nearby hosts (see below), while its parallax is right.

## Seed table (25 planets, 12 systems, all discovered by radial velocity)

Source for every row: NASA Exoplanet Archive `pscomppars` via TAP (URL pattern above);
overview page `https://exoplanetarchive.ipac.caltech.edu/overview/<hostname>`.

| # | Host (`hostname`) | sy_plx mas → ly (sy_dist pc) | RA, Dec (deg) | Teff K / R☉ / M☉ / SpT | Planets: name (radius R⊕, a AU, P d, year) |
|---|---|---|---|---|---|
| 1 | Proxima Cen | 768.5 → 4.24 (1.30119) | 217.3934657, −62.6761821 | 2900 / 0.141 / 0.1221 / M5.5 V | d (0.692, 0.02881, 5.12338, 2025); b (1.02, 0.04848, 11.18465, 2016) |
| 2 | Barnard's star | 547.451 → 5.96 (1.82655) | 269.4486144, 4.7379808 | 3195 / 0.185 / 0.162 / M3.5-4 V | d (0.694, 0.0188, 2.3402, 2025); b (0.72, 0.0229, 3.1542, 2024); c (0.743, 0.0274, 4.1244, 2025); e (0.637, 0.0381, 6.7392, 2025) |
| 3 | GJ 411 | 392.4 → 8.31 (5.675773 — wrong) | 165.8344710, 35.9723170 | 3719 / 0.3685 / 0.3899 / M1.5 V | GJ 411 b (1.45, 0.07879, 12.9394, 2019); HD 95735 c (3.76, 2.94, 2946, 2021) |
| 4 | eps Eri | 312.219 → 10.45 (3.20260) | 53.2284306, −9.4581715 | 5020.38 / 0.759106 / 0.82 / K2 V | b (13.8, 3.53, 2680, 2000) |
| 5 | GJ 887 | 304.219 → 10.72 (3.28679) | 346.5027573, −35.8473489 | 3688 / 0.468 / 0.495 / M1 V | e (1.12, 0.0417, 4.4249, 2026); b (1.8, 0.0683, 9.2619, 2020); c (2.43, 0.121, 21.784, 2020); d (2.34, 0.212, 50.77, 2026) |
| 6 | Ross 128 | 296.307 → 11.01 (3.37454) | 176.9376036, 0.7992898 | 3192 / 0.1967 / 0.168 / M4 | b (1.11, 0.0496, 9.8658, 2017) |
| 7 | Gl 725 B | 285.2 → 11.44 (6.842357 — wrong) | 280.6953530, 59.6270600 | 3379 / 0.28 / 0.25 / M4 | c (1.66, 0.139, 37.9, 2026) |
| 8 | Gl 725 A | 283.949 → 11.49 (3.52140) | 280.6834312, 59.6381090 | 3433 / 0.351 / 0.33 / M3 | b (1.48, 0.068, 11.2201, 2025) |
| 9 | GJ 15 A | 280.69 → 11.62 (3.56228) | 4.6126677, 44.0247296 | 3607 / 0.38 / 0.38 / M1 | b (1.55, 0.072, 11.4407, 2014); c (6.67, 5.4, 7600, 2018) |
| 10 | tau Cet | 277.516 → 11.75 (3.60304) | 26.0093029, −15.9337987 | 5310 / 0.83 / 0.783 / G8.5V | g (1.18, 0.133, 20, 2017); h (1.19, 0.243, 49.41, 2017); f (1.81, 1.334, 636.13, 2017) |
| 11 | eps Ind A | 274.805 → 11.87 (3.63857) | 330.8714021, −56.7969023 | 4700 / 0.713 / 0.8 / K5 V | b (12.7, 15.76, 25450, 2019) |
| 12 | GJ 1061 | 272.245 → 11.98 (3.67278) | 54.0032486, −44.5143104 | 2953 / 0.156 / 0.12 / M5.5 V | b (1.04, 0.021, 3.2073, 2020); c (1.19, 0.0342, 6.6821, 2020); d (1.16, 0.054, 13.066, 2020) |

Next hosts by parallax (not in the seed): YZ Cet (269.363 mas, 12.11 ly), GJ 273 / Luyten's Star
(263.26 mas, 12.39 ly; `sy_dist` 5.921535 — wrong), Teegarden's Star (261.015 mas, 12.50 ly),
Kapteyn (254.226 mas, only `Kapteyn c`). YZ Cet and Teegarden's Star rows were fed to the parser
when building the seed and dropped by it (13th/15th system), as the daily job would.

## Things to know / not verified

- **No field is null in this seed**: every column had a value in `pscomppars` for all 25 planets.
- **Radii are mostly estimates.** All 25 planets were found by radial velocity, so their true
  radius is not measured; `pscomppars` fills `pl_rade` from a mass–radius relation. The values
  are archive values, but cards should not present them as measurements.
- **Archive distance errors (why parallax is used).** For three nearby hosts the archive's
  `sy_dist` disagrees with its own parallax `sy_plx` (distance = 1000 / plx):
  - `GJ 411` (Lalande 21185): `sy_dist` 5.675773 pc, `sy_plx` 392.40 mas → 2.548 pc.
    The overview page shows the same pair (5.6757730 pc, 392.40 mas).
  - `GJ 273` (Luyten's Star): `sy_dist` 5.921535 pc, `sy_plx` 263.26 mas → 3.799 pc.
  - `Gl 725 B`: `sy_dist` 6.842357 pc, `sy_plx` 285.2 mas → 3.506 pc. The overview page shows
    284.09 mas for Gl 725 B (→ 3.520 pc); the seed uses the TAP `pscomppars` value (285.2,
    fetched twice) because that is what the daily job reads. Either way it ranks 7th, just ahead of Gl 725 A.
- The query still filters `where sy_dist < 30`. A host whose wrong `sy_dist` is above 30 pc
  would be missed; for the nearest 12 this does not matter (the `sy_plx > 250` check found every
  host within 4 pc, and all have `sy_dist` < 7 pc).
- Gl 725 B also has a *candidate* planet `Gl 725 B b` (Ould-Elhkim et al. 2026, overview page);
  candidates are not in `pscomppars`, so it is not in the seed.
- Proxima Cen d's `disc_year` is 2025 in the archive (confirmation paper), although the planet
  was first reported in 2022. GJ 887 d and e and Gl 725 B c are 2026; Gl 725 A b is 2025.
- The values were read through a web-fetch tool that summarises pages; groups 1–3 were
  double-fetched and agreed, group 4 (spectral type, year, method) was fetched once for most
  rows. The first live run of the daily job will replace them with the archive's exact JSON.

## Why the old query returned far systems

Old query: `select top 12 pl_name,hostname,pl_rade,sy_dist from pscomppars where sy_dist is not
null order by sy_dist asc`.

Re-running it on 2026-12-03 returned exactly the 12 planets in the old file (TOI-1758 b 96.6 pc …
Kepler-374 b 1265.6 pc), sorted ascending. A query without `top` but with `order by sy_dist`
returns Proxima Cen first. So the archive's TAP service applies `top 12` **before** `order by`:
it takes 12 arbitrary rows and only sorts those (Oracle `ROWNUM`-style behaviour). The archive's
TAP guide (<https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html>) does not document
`top` at all. The new query avoids `top` and `order by`; `parseExoplanets()` sorts (by parallax distance)
and keeps the 12 nearest systems itself.
