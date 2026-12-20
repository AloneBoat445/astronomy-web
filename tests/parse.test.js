import { describe, it, expect } from "vitest";
import { parseApod, parseSbdb, parseExoplanets, nearestSystems, exoQuery, parseNeo, parseLaunches } from "../src/lib/parse.js";
import apodImage from "./fixtures/apod-image.json";
import apodVideo from "./fixtures/apod-video.json";
import sbdb from "./fixtures/sbdb.json";
import sbdbPhys from "./fixtures/sbdb-phys.json";
import { mergeSystems } from "../src/map/stars.js";
import { STARS } from "../src/map/data/stars.js";
import exoRows from "./fixtures/exoplanets.json";
import proximaB from "./fixtures/exo-proxima-b.json";
import neo from "./fixtures/neows.json";
import launches from "./fixtures/launches.json";

describe("parseApod", () => {
  it("parseApod maps an image response", () => {
    expect(parseApod(apodImage)).toEqual({
      date: "2024-10-04",
      title: "Test Nebula",
      mediaType: "image",
      url: "https://apod.nasa.gov/apod/image/2410/test_small.jpg",
      hd: "https://apod.nasa.gov/apod/image/2410/test_big.jpg",
      credit: "NASA",
      copyrighted: false,
      explanation: "Fixture text for an image day.",
    });
  });

  it("parseApod handles video without hdurl", () => {
    const r = parseApod(apodVideo);
    expect(r.mediaType).toBe("video");
    expect(r.url).toBe("https://www.youtube.com/embed/abc123?rel=0");
  });

  it("parseApod uses copyright as credit", () => {
    expect(parseApod(apodVideo).credit).toBe("Jane Doe");
  });

  it("parseApod flags media that has a copyright owner", () => {
    expect(parseApod(apodVideo).copyrighted).toBe(true);
    expect(parseApod(apodImage).copyrighted).toBe(false);
  });

  it("parseApod throws on missing url", () => {
    const { url, ...noUrl } = apodImage;
    expect(() => parseApod(noUrl)).toThrow("bad apod");
  });

  it("parseApod prefers the sharper hdurl for images", () => {
    expect(parseApod(apodImage).hd).toBe("https://apod.nasa.gov/apod/image/2410/test_big.jpg");
    expect(parseApod(apodVideo).hd).toBeNull();
  });

  it("parseApod rejects a site logo instead of the real picture", () => {
    const broken = { ...apodImage, title: "NASA Science",
      url: "https://science.nasa.gov/wp-content/themes/nasa-child/assets/images/nasa-logo@2x.png" };
    expect(() => parseApod(broken)).toThrow("bad apod");
    expect(() => parseApod({ ...apodImage, url: broken.url })).toThrow("bad apod");
  });

  it("parseApod removes the trailing 'Tomorrow's picture' note", () => {
    const r = parseApod({ ...apodImage, explanation: "A supermoon.Tomorrow's picture: open space" });
    expect(r.explanation).toBe("A supermoon.");
  });

  it("parseApod throws on missing title or unknown media type", () => {
    expect(() => parseApod({ ...apodImage, title: "" })).toThrow("bad apod");
    expect(() => parseApod({ ...apodImage, media_type: "other" })).toThrow("bad apod");
    expect(() => parseApod(null)).toThrow("bad apod");
  });
});

describe("parseSbdb", () => {
  it("maps name, orbit class and eccentricity", () => {
    expect(parseSbdb(sbdb)).toEqual({
      name: "1I/'Oumuamua (A/2017 U1)", orbitClass: "Hyperbolic Comet", eccentricity: 1.20113, diameterKm: null,
    });
  });
  it("reads diameter from phys_par when present", () => {
    expect(parseSbdb(sbdbPhys).diameterKm).toBe(16.84);
  });
  it("throws on an error response", () => {
    expect(() => parseSbdb({ message: "specified object was not found" })).toThrow("bad sbdb");
  });
});

describe("parseExoplanets", () => {
  it("maps a real Proxima Cen b row to the full record", () => {
    expect(parseExoplanets([proximaB])).toEqual([{
      name: "Proxima Cen b", hostStar: "Proxima Cen", radiusEarth: 1.02, distanceLy: 4.24,
      ra: 217.3934657, dec: -62.6761821, orbitAu: 0.04848, periodDays: 11.18465,
      starTempK: 2900, starRadiusSun: 0.141, starMassSun: 0.1221, spectralType: "M5.5 V",
      discYear: 2016, discMethod: "Radial Velocity",
    }]);
  });
  it("maps rows and converts parsecs to light-years", () => {
    const [a, b] = parseExoplanets(exoRows);
    expect(a).toMatchObject({ name: "Test b", hostStar: "Test Star", radiusEarth: 1.07, distanceLy: 4.24 });
    expect(b.radiusEarth).toBeNull();
    expect(b.distanceLy).toBeNull();
  });
  it("turns missing numbers into null, never NaN or 0", () => {
    const row = { ...proximaB, pl_rade: null, pl_orbsmax: "", st_teff: undefined, ra: "abc", st_spectype: "", discoverymethod: null };
    delete row.disc_year;
    // แถวดีอีกแถวให้ผ่านเงื่อนไขขั้นต่ำ
    const p = parseExoplanets([row, { ...proximaB, pl_name: "Good b" }]).find((x) => x.name === "Proxima Cen b");
    for (const k of ["radiusEarth", "orbitAu", "starTempK", "ra", "discYear", "spectralType", "discMethod"]) {
      expect(p[k]).toBeNull();
    }
    expect(p.dec).toBe(-62.6761821);
  });
  it("keeps only the 12 nearest systems, sorted by distance then period", () => {
    const rows = [];
    for (let h = 1; h <= 15; h++) {
      rows.push({ ...proximaB, hostname: `H${h}`, pl_name: `H${h} b`, sy_dist: h, sy_plx: null, pl_orbper: 10 });
      if (h % 2) rows.push({ ...proximaB, hostname: `H${h}`, pl_name: `H${h} c`, sy_dist: h, sy_plx: null, pl_orbper: 5 });
    }
    const out = parseExoplanets(rows.reverse());
    expect(new Set(out.map((p) => p.hostStar)).size).toBe(12);
    expect(out[0].name).toBe("H1 c");
    expect(out[1].name).toBe("H1 b");
    expect(out.at(-1).hostStar).toBe("H12");
  });
  it("uses parallax for distance when both values exist", () => {
    // GJ 411: archive sy_dist 5.675773 pc แต่ sy_plx 392.4 mas -> 2.548 pc
    const [p] = parseExoplanets([{ ...proximaB, pl_name: "GJ 411 b", hostname: "GJ 411", sy_dist: 5.675773, sy_plx: 392.4 }]);
    expect(p.distanceLy).toBe(8.31);
  });
  it("falls back to sy_dist when parallax is null, 0 or negative", () => {
    for (const sy_plx of [null, 0, -3, "", undefined]) {
      expect(parseExoplanets([{ ...proximaB, sy_plx }])[0].distanceLy).toBe(4.24);
    }
  });
  it("ranks systems by parallax distance", () => {
    const rows = [
      { ...proximaB, pl_name: "Far b", hostname: "Far", sy_dist: 1.0, sy_plx: 100 },
      ...Array.from({ length: 12 }, (_, i) => ({ ...proximaB, pl_name: `N${i} b`, hostname: `N${i}`, sy_dist: 2 + i / 10, sy_plx: null })),
    ];
    const out = parseExoplanets(rows);
    expect(out.map((p) => p.hostStar)).not.toContain("Far");
  });
  it("throws on non-array or empty input", () => {
    expect(() => parseExoplanets({})).toThrow("bad exoplanets");
    expect(() => parseExoplanets([])).toThrow("bad exoplanets");
    expect(() => parseExoplanets([{ pl_name: "" }])).toThrow("bad exoplanets");
  });
  it("throws when no row has finite ra, dec and distance", () => {
    const { ra, dec, ...noPos } = proximaB;
    expect(() => parseExoplanets([noPos])).toThrow("bad exoplanets");
    expect(() => parseExoplanets([{ ...proximaB, ra: "abc" }])).toThrow("bad exoplanets");
    expect(() => parseExoplanets([{ ...proximaB, sy_dist: null, sy_plx: null }])).toThrow("bad exoplanets");
    expect(parseExoplanets([noPos, proximaB])).toHaveLength(2); // มีแถวดีอย่างน้อย 1 แถวก็ผ่าน
  });
  it("end to end: junk rows never reach the map as NaN", () => {
    const { ra, ...noRa } = proximaB;
    const rows = [
      { pl_name: "Old b", hostname: "Old", distance: 5 }, // รูปแบบเก่า
      { ...noRa, pl_name: "NoRa b", hostname: "NoRa" },
      { ...proximaB, pl_name: "Nan b", hostname: "Nan", ra: "NaN", dec: "NaN", sy_dist: "NaN", sy_plx: "NaN" },
      proximaB,
    ];
    const sys = mergeSystems(STARS, parseExoplanets(rows));
    expect(JSON.stringify(sys)).not.toMatch(/NaN|Infinity/);
    const px = sys.find((s) => s.id === "proxima-centauri");
    expect(px.planets.map((p) => p.name)).toEqual(["Proxima Cen b"]);
    for (const s of sys) for (const k of ["x", "y", "z"]) expect(Number.isFinite(s.pos[k]), `${s.id} ${k}`).toBe(true);
  });
});

describe("nearestSystems", () => {
  // 15 ระบบ ระบบละ 1-3 ดวง สลับลำดับ
  const hosts = [7.1, 3.3, 12.5, 1.3, 9.9, 4.2, 15.0, 2.2, 6.6, 11.1, 5.5, 13.4, 8.8, 14.2, 10.4];
  const list = [];
  hosts.forEach((d, i) => {
    for (let k = 0; k <= i % 3; k++) {
      list.push({ name: `S${i} ${"bcd"[k]}`, hostStar: `S${i}`, distanceLy: d, periodDays: 30 - k * 10 });
    }
  });
  const shuffled = list.filter((_, i) => i % 2).concat(list.filter((_, i) => !(i % 2)).reverse());

  it("returns every planet of the 12 nearest hosts", () => {
    const out = nearestSystems(shuffled);
    const near = [...hosts].sort((a, b) => a - b).slice(0, 12);
    expect([...new Set(out.map((p) => p.distanceLy))]).toEqual(near);
    const want = list.filter((p) => near.includes(p.distanceLy));
    expect(out).toHaveLength(want.length);
    expect(out.map((p) => p.name).sort()).toEqual(want.map((p) => p.name).sort());
  });
  it("sorts by distance, then by period", () => {
    const out = nearestSystems(shuffled);
    for (let i = 1; i < out.length; i++) {
      const [a, b] = [out[i - 1], out[i]];
      expect(a.distanceLy < b.distanceLy || (a.distanceLy === b.distanceLy && a.periodDays <= b.periodDays)).toBe(true);
    }
  });
  it("respects n and puts unknown distances last", () => {
    const out = nearestSystems([{ name: "x b", hostStar: "x", distanceLy: null, periodDays: 1 }, ...shuffled], 2);
    expect(new Set(out.map((p) => p.hostStar))).toEqual(new Set(["S3", "S7"]));
  });
});

describe("exoQuery", () => {
  it("asks for the nearby systems without top/order by", () => {
    expect(exoQuery).toBe(
      "select pl_name,hostname,ra,dec,sy_dist,sy_plx,pl_rade,pl_orbsmax,pl_orbper,st_teff,st_rad,st_mass,st_spectype,disc_year,discoverymethod from pscomppars where sy_dist < 30",
    );
  });
});

describe("parseNeo", () => {
  it("flattens all days and sorts by closest approach", () => {
    expect(parseNeo(neo)).toEqual([
      { name: "99942 Apophis (2004 MN4)", diameterMax: 340, missKm: 1200000, hazardous: true, date: "2026-12-01" },
      { name: "(2026 AB1)", diameterMax: 45, missKm: 7400000.5, hazardous: false, date: "2026-12-02" },
    ]);
  });
  it("throws when near_earth_objects is missing", () => {
    expect(() => parseNeo({ error: "x" })).toThrow("bad neo");
  });
});

describe("parseLaunches", () => {
  it("maps name, time and provider in normal and list mode", () => {
    expect(parseLaunches(launches)).toEqual([
      { name: "Test Rocket | Demo Sat", net: "2026-12-05T10:00:00Z", provider: "Test Space" },
      { name: "Other Rocket | Probe", net: "2026-12-09T02:30:00Z", provider: "List Mode Agency" },
    ]);
  });
  it("throws when results are missing (e.g. rate limited)", () => {
    expect(() => parseLaunches({ detail: "Request was throttled." })).toThrow("bad launches");
  });
});
