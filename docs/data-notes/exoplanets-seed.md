# Exoplanet seed (`src/data/exoplanets.json`)

Seed committed on 2026-12-03 so the "Nearby stars" map layer has data before the daily job
runs. The daily job (`scripts/fetch-data.mjs`) overwrites this file with live archive data.

## Exact archive host names (`hostname`) — use these to merge bundled stars

```
Proxima Cen
Barnard's star
eps Eri
GJ 887
Ross 128
Gl 725 A
GJ 15 A
tau Cet
eps Ind A
GJ 1061
YZ Cet
Teegarden's Star
```

Note the spellings: `Barnard's star` (lower-case "s"), `Gl 725 A` (not "GJ 725 A"),
`Teegarden's Star` (capital "S"). Planet names for Barnard's Star are `Barnard b` … `Barnard e`.

## How the values were obtained

The build sandbox cannot reach the archive with curl (proxy 403), but the archive's TAP sync
endpoint was reachable through the WebFetch tool. The seed rows came from the `pscomppars`
table (Planetary Systems Composite Parameters), the same table the daily job queries:

`https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=csv&query=select … from pscomppars where sy_dist < 3.9`

Long queries (all 14 columns at once) failed with a client error through WebFetch, so the same
rows were fetched in column groups and joined by `pl_name`:

1. `pl_name,hostname,ra,dec,sy_dist`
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

## Seed table (28 planets, 12 systems, all discovered by radial velocity)

Source for every row: NASA Exoplanet Archive `pscomppars` via TAP (URL pattern above);
overview page `https://exoplanetarchive.ipac.caltech.edu/overview/<hostname>`.

| # | Host (`hostname`) | sy_dist pc → ly | RA, Dec (deg) | Teff K / R☉ / M☉ / SpT | Planets: name (radius R⊕, a AU, P d, year) |
|---|---|---|---|---|---|
| 1 | Proxima Cen | 1.30119 → 4.24 | 217.3934657, −62.6761821 | 2900 / 0.141 / 0.1221 / M5.5 V | d (0.692, 0.02881, 5.12338, 2025); b (1.02, 0.04848, 11.18465, 2016) |
| 2 | Barnard's star | 1.82655 → 5.96 | 269.4486144, 4.7379808 | 3195 / 0.185 / 0.162 / M3.5-4 V | d (0.694, 0.0188, 2.3402, 2025); b (0.72, 0.0229, 3.1542, 2024); c (0.743, 0.0274, 4.1244, 2025); e (0.637, 0.0381, 6.7392, 2025) |
| 3 | eps Eri | 3.20260 → 10.45 | 53.2284306, −9.4581715 | 5020.38 / 0.759106 / 0.82 / K2 V | b (13.8, 3.53, 2680, 2000) |
| 4 | GJ 887 | 3.28679 → 10.72 | 346.5027573, −35.8473489 | 3688 / 0.468 / 0.495 / M1 V | e (1.12, 0.0417, 4.4249, 2026); b (1.8, 0.0683, 9.2619, 2020); c (2.43, 0.121, 21.784, 2020); d (2.34, 0.212, 50.77, 2026) |
| 5 | Ross 128 | 3.37454 → 11.01 | 176.9376036, 0.7992898 | 3192 / 0.1967 / 0.168 / M4 | b (1.11, 0.0496, 9.8658, 2017) |
| 6 | Gl 725 A | 3.52140 → 11.49 | 280.6834312, 59.6381090 | 3433 / 0.351 / 0.33 / M3 | b (1.48, 0.068, 11.2201, 2025) |
| 7 | GJ 15 A | 3.56228 → 11.62 | 4.6126677, 44.0247296 | 3607 / 0.38 / 0.38 / M1 | b (1.55, 0.072, 11.4407, 2014); c (6.67, 5.4, 7600, 2018) |
| 8 | tau Cet | 3.60304 → 11.75 | 26.0093029, −15.9337987 | 5310 / 0.83 / 0.783 / G8.5V | g (1.18, 0.133, 20, 2017); h (1.19, 0.243, 49.41, 2017); f (1.81, 1.334, 636.13, 2017) |
| 9 | eps Ind A | 3.63857 → 11.87 | 330.8714021, −56.7969023 | 4700 / 0.713 / 0.8 / K5 V | b (12.7, 15.76, 25450, 2019) |
| 10 | GJ 1061 | 3.67278 → 11.98 | 54.0032486, −44.5143104 | 2953 / 0.156 / 0.12 / M5.5 V | b (1.04, 0.021, 3.2073, 2020); c (1.19, 0.0342, 6.6821, 2020); d (1.16, 0.054, 13.066, 2020) |
| 11 | YZ Cet | 3.71207 → 12.11 | 18.1330792, −16.9962434 | 3151 / 0.157 / 0.142 / M4.5 V | b (0.913, 0.01634, 2.02087, 2017); c (1.05, 0.02156, 3.05989, 2017); d (1.03, 0.02851, 4.65626, 2017) |
| 12 | Teegarden's Star | 3.83078 → 12.49 | 43.2691449, 16.8649024 | 3034 / 0.12 / 0.097 / M7.0 V | b (1.05, 0.0259, 4.90634, 2019); c (1.02, 0.0455, 11.416, 2019); d (0.954, 0.0791, 26.13, 2024) |

Next hosts by archive `sy_dist` (not in the seed): Kapteyn (3.93305 pc, only `Kapteyn c`),
Wolf 1061 (4.30592), GJ 9066 (4.471).

## Things to know / not verified

- **No field is null in this seed**: every one of the 14 columns had a value in `pscomppars`
  for all 28 planets.
- **Radii are mostly estimates.** All 28 planets were found by radial velocity, so their true
  radius is not measured; `pscomppars` fills `pl_rade` from a mass–radius relation. The values
  are archive values, but cards should not present them as measurements.
- **Archive distance errors (important).** For three nearby hosts the archive's `sy_dist`
  disagrees with its own parallax `sy_plx` (distance = 1000 / plx):
  - `GJ 411` (Lalande 21185): `sy_dist` 5.675773 pc, `sy_plx` 392.40 mas → 2.548 pc.
    The overview page shows the same pair (5.6757730 pc, 392.40 mas).
  - `GJ 273` (Luyten's Star): `sy_dist` 5.921535 pc, `sy_plx` 263.26 mas → 3.799 pc.
  - `Gl 725 B`: `sy_dist` 6.842357 pc, `sy_plx` 285.2 mas → 3.506 pc.
  Because the job ranks by `sy_dist` (as specified), these systems are **not** in the 12
  nearest, although by parallax GJ 411 is the 3rd-nearest planet host and Gl 725 B the 7th.
  By parallax the 12 nearest would drop YZ Cet and Teegarden's Star and add GJ 411 and
  Gl 725 B. The seed follows the archive's `sy_dist` so it matches what the daily job will
  write; changing the ranking (e.g. adding `sy_plx` to the query) is a design decision.
- Proxima Cen d's `disc_year` is 2025 in the archive (confirmation paper), although the planet
  was first reported in 2022. GJ 887 d and e are 2026; Gl 725 A b is 2025.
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
`top` at all. The new query avoids `top` and `order by`; `parseExoplanets()` sorts and keeps the
12 nearest systems itself.
