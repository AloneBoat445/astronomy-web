import { describe, it, expect } from "vitest";
import {
  raDecToXyz, starColor, mergeSystems, systemLayout, planetAngle,
  starDestinations, resolveId, slug, keplerAu, EDGE_LY,
} from "../../src/map/stars.js";
import { STARS } from "../../src/map/data/stars.js";
import { AU_PER_LY } from "../../src/map/units.js";
import live from "../../src/data/exoplanets.json";
import { parseExoplanets } from "../../src/lib/parse.js";
import proximaB from "../fixtures/exo-proxima-b.json";

// ข้อมูลคงที่จาก fixture (ไม่พึ่งไฟล์ที่บอตเขียนทับรายวัน)
const exo = parseExoplanets([
  proximaB,
  { ...proximaB, pl_name: "Proxima Cen d", pl_rade: 0.692, pl_orbsmax: 0.02881, pl_orbper: 5.12338, disc_year: 2025 },
  { ...proximaB, pl_name: "Barnard's star b", hostname: "Barnard's star", ra: 269.45, dec: 4.69, sy_dist: 1.83, sy_plx: 546.98, pl_orbper: 3.15 },
]);

const RAD = Math.PI / 180;
const EPS = 23.4393 * RAD;
const len = (p) => Math.hypot(p.x, p.y, p.z);
const rgb = (c) => ({ r: (c >> 16) & 255, g: (c >> 8) & 255, b: c & 255 });

// สูตรอิสระ: ละติจูด/ลองจิจูดสุริยวิถีจาก RA/Dec
function eclIndep(ra, dec) {
  const a = ra * RAD, d = dec * RAD;
  const beta = Math.asin(Math.sin(d) * Math.cos(EPS) - Math.cos(d) * Math.sin(EPS) * Math.sin(a));
  let lam = Math.atan2(Math.sin(a) * Math.cos(EPS) + Math.tan(d) * Math.sin(EPS), Math.cos(a));
  if (lam < 0) lam += 2 * Math.PI;
  return { lat: beta / RAD, lon: lam / RAD };
}
// ละติจูด/ลองจิจูดจากเวกเตอร์ที่ได้
function eclOf(p) {
  let lon = Math.atan2(p.y, p.x) / RAD;
  if (lon < 0) lon += 360;
  return { lat: Math.asin(p.z / len(p)) / RAD, lon };
}

const rec = (o) => ({
  name: "X b", hostStar: "X", radiusEarth: 1, distanceLy: 10, ra: 10, dec: 10,
  orbitAu: 0.05, periodDays: 10, starTempK: 3500, starRadiusSun: 0.3, starMassSun: 0.3,
  spectralType: "M2 V", discYear: 2020, discMethod: "Radial Velocity", ...o,
});
const prox = { id: "proxima-centauri", name: "Proxima Centauri", aliases: ["Proxima"], archiveHost: "Proxima Cen",
  ra: 217.39, dec: -62.68, distanceLy: 4.24, tempK: 2900, radiusSun: 0.141, spectralType: "M5.5 V",
  facts: ["f"], sources: [{ label: "s", url: "https://example.org/p" }] };
const betel = { id: "betelgeuse", name: "Betelgeuse", aliases: [], edge: true, ra: 88.79, dec: 7.41,
  distanceLy: 548, tempK: 3600, radiusSun: 764, spectralType: "M1–M2 Ia–ab", facts: [], sources: [{ label: "s", url: "https://example.org/b" }] };

describe("raDecToXyz", () => {
  for (const [n, ra, dec, d, lat, lon] of [
    ["Sirius", 101.287, -16.716, 8.6, -39.61, 104.08],
    ["Proxima", 217.429, -62.680, 4.24, -44.76, 239.12],
  ]) {
    it(`${n}: length = distance, ecliptic direction`, () => {
      const p = raDecToXyz(ra, dec, d);
      expect(Math.abs(len(p) - d)).toBeLessThan(1e-9);
      const e = eclOf(p), ind = eclIndep(ra, dec);
      expect(Math.abs(e.lat - lat)).toBeLessThan(0.05);
      expect(Math.abs(e.lon - lon)).toBeLessThan(0.05);
      expect(Math.abs(e.lat - ind.lat)).toBeLessThan(1e-9);
      expect(Math.abs(e.lon - ind.lon)).toBeLessThan(1e-9);
    });
  }
  it("vernal equinox lies on +x", () => {
    const p = raDecToXyz(0, 0, 1);
    expect(p.x).toBeCloseTo(1, 12);
    expect(Math.abs(p.y) + Math.abs(p.z)).toBeLessThan(1e-12);
  });
});

describe("starColor", () => {
  it("red dwarfs red, Sun-like yellow-white, hot stars blue-white", () => {
    const c3 = rgb(starColor(3000)), c58 = rgb(starColor(5800)), c99 = rgb(starColor(9900));
    expect(c3.r).toBeGreaterThan(c3.b);
    expect(c58.r).toBeGreaterThanOrEqual(c58.g);
    expect(c58.g).toBeGreaterThanOrEqual(c58.b);
    expect(Math.min(c58.r, c58.g, c58.b)).toBeGreaterThan(200);
    expect(c99.b).toBeGreaterThanOrEqual(c99.r);
  });
  it("falls back to spectral letter, then white; never NaN", () => {
    const m = rgb(starColor(null, "M5.5V"));
    expect(m.r).toBeGreaterThan(m.b);
    expect(starColor(null, "M5.5V")).toBe(starColor(null, "M5.5 V"));
    expect(starColor(null, null)).toBe(0xffffff);
    expect(starColor(null, "DA2")).toBe(0xffffff);
    for (const t of [NaN, 0, -5, 500, 1e6, undefined]) {
      const c = starColor(t);
      expect(Number.isInteger(c)).toBe(true);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(0xffffff);
    }
  });
});

describe("mergeSystems", () => {
  const planets = [
    rec({ name: "Proxima Cen b", hostStar: "Proxima Cen", distanceLy: 4.24, orbitAu: 0.0485, starMassSun: 0.12 }),
    rec({ name: "Proxima Cen d", hostStar: "Proxima Cen", distanceLy: 4.24, orbitAu: 0.0288, starMassSun: 0.12 }),
    rec({ name: "Ross 128 b", hostStar: "Ross 128", distanceLy: 11 }),
    { name: "Old b", hostStar: "Old", radiusEarth: 1, distanceLy: 20 }, // รูปแบบเก่า ไม่มี ra/dec
    rec({ name: "Far b", hostStar: "Far", distanceLy: 150 }),
  ];
  const sys = mergeSystems([prox, betel], planets, {});

  it("bundled star takes its archive planets by archiveHost", () => {
    const p = sys.find((s) => s.id === "proxima-centauri");
    expect(p.name).toBe("Proxima Centauri");
    expect(p.kind).toBe("system");
    expect(p.planets.map((x) => x.id)).toEqual(["proxima-cen-d", "proxima-cen-b"]); // เรียงตามวงโคจร
    expect(p.planets.every((x) => x.hostId === "proxima-centauri")).toBe(true);
    expect(p.facts).toEqual(["f"]);
    expect(p.sources.map((s) => s.url)).toContain("https://example.org/p");
    expect(p.sources.some((s) => s.url.includes("exoplanetarchive"))).toBe(true);
    expect(p.star.massSun).toBe(0.12); // ค่าที่ขาดเอามาจาก archive
    expect(p.star.color).toBe(starColor(2900, "M5.5 V"));
    expect(Math.abs(len(p.pos) - 4.24)).toBeLessThan(1e-9);
  });
  it("archive host without a bundled entry becomes its own system", () => {
    const r = sys.find((s) => s.id === "ross-128");
    expect(r.name).toBe("Ross 128");
    expect(r.archiveHost).toBe("Ross 128");
    expect(r.planets).toHaveLength(1);
    expect(r.planets[0].sources[0].url).toBe("https://exoplanetarchive.ipac.caltech.edu/overview/Ross%20128");
  });
  it("drops old-shape and far records, keeps edge stars", () => {
    expect(sys.find((s) => s.name === "Old")).toBeUndefined();
    expect(sys.find((s) => s.name === "Far")).toBeUndefined();
    const b = sys.find((s) => s.id === "betelgeuse");
    expect(b.edge).toBe(true);
    expect(b.distanceLy).toBe(548);
    expect(len(b.pos)).toBeCloseTo(EDGE_LY, 9);
    expect(sys.map((s) => s.id)).toEqual(["proxima-centauri", "ross-128", "betelgeuse"]); // ใกล้→ไกล
  });
  it("uses common names from NAMES with the archive host as alias", () => {
    const s = mergeSystems([], [rec({ name: "GJ 411 b", hostStar: "GJ 411" })],
      { "GJ 411": { name: "Lalande 21185", aliases: ["HD 95735"], sources: [{ label: "n", url: "https://example.org/n" }] } });
    expect(s[0].id).toBe("lalande-21185");
    expect(s[0].aliases).toEqual(expect.arrayContaining(["GJ 411", "HD 95735"]));
  });
  it("Kepler fallback for a missing orbit", () => {
    const s = mergeSystems([], [rec({ orbitAu: null, periodDays: 11.19, starMassSun: 0.12 })], {});
    const p = s[0].planets[0];
    expect(p.orbitEstimated).toBe(true);
    expect(Math.abs(p.orbitAu - 0.0485)).toBeLessThan(0.002);
    expect(keplerAu(11.19, 0.12)).toBeCloseTo(p.orbitAu, 12);
    const n = mergeSystems([], [rec({ orbitAu: null, periodDays: null })], {})[0].planets[0];
    expect(n.orbitAu).toBeNull();
    expect(n.orbitEstimated).toBe(false);
  });
  it("handles missing or junk input", () => {
    expect(mergeSystems([], null, {})).toEqual([]);
    expect(mergeSystems([], [null, 5, {}], {})).toEqual([]);
  });
  it("real data: bundled + seed merge into unique, sourced systems", () => {
    const all = mergeSystems(STARS, exo);
    const ids = all.flatMap((s) => [s.id, ...s.planets.map((p) => p.id)]);
    expect(new Set(ids).size).toBe(ids.length);
    const px = all.find((s) => s.id === "proxima-centauri");
    expect(px.planets.map((p) => p.name)).toContain("Proxima Cen b");
    expect(all.find((s) => s.id === "barnards-star").planets.length).toBeGreaterThan(0);
    expect(all.find((s) => s.id === "alpha-centauri").companion.sepAu).toBeCloseTo(23.3, 1);
    expect(all.find((s) => s.id === "sirius").companion.name).toBe("Sirius B");
    expect(all.find((s) => s.id === "solar-system").anchor).toBe(true);
    // ทุกโฮสต์ใน seed กลายเป็นระบบ (ไม่มีดาวเคราะห์หาย)
    expect(all.reduce((n, s) => n + s.planets.length, 0)).toBe(exo.length);
    for (const s of all) {
      expect(s.sources.length, s.id).toBeGreaterThan(0);
      for (const p of s.planets) expect(p.sources.length, p.id).toBeGreaterThan(0);
    }
    // archiveHost ของดาวรวมมาต้องสะกดตรงกับโฮสต์จริง
    const hosts = new Set(exo.map((r) => r.hostStar));
    for (const b of STARS.filter((x) => x.archiveHost)) expect(hosts.has(b.archiveHost), b.id).toBe(true);
  });
});

describe("live archive file (shape only)", () => {
  it("rows are usable and merge into unique ids", () => {
    expect(live.length).toBeGreaterThan(0);
    for (const r of live) {
      expect(r.name).toBeTruthy();
      for (const k of ["ra", "dec", "distanceLy"]) expect(Number.isFinite(r[k]), `${r.name} ${k}`).toBe(true);
    }
    const all = mergeSystems(STARS, live);
    const ids = all.flatMap((s) => [s.id, ...s.planets.map((p) => p.id)]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(all.reduce((n, s) => n + s.planets.length, 0)).toBe(live.length);
  });
});

describe("systemLayout", () => {
  const sys = mergeSystems([], [
    rec({ name: "F b", hostStar: "F", orbitAu: 0.0485, starRadiusSun: 0.15 }),
    rec({ name: "F c", hostStar: "F", orbitAu: null, periodDays: null, starRadiusSun: 0.15 }),
    rec({ name: "F d", hostStar: "F", orbitAu: 0.03, starRadiusSun: 0.15 }),
  ], {})[0];
  const L = systemLayout(sys);

  it("no orbit inside the star; increasing with real distance; unknown last", () => {
    expect(L.starR).toBeGreaterThan(0);
    for (const o of L.orbits) expect(o.drawAu).toBeGreaterThan(L.starR * 1.6);
    expect(L.starR).toBeLessThan(0.6 * Math.min(...L.orbits.map((o) => o.drawAu)));
    expect(L.orbits.map((o) => o.planetId)).toEqual(["f-d", "f-b", "f-c"]);
    expect(L.orbits.map((o) => o.estimated)).toEqual([false, false, true]);
    for (let i = 1; i < L.orbits.length; i++) expect(L.orbits[i].drawAu).toBeGreaterThan(L.orbits[i - 1].drawAu);
  });
  it("star size grows with real radius and is never below the real size", () => {
    const a = systemLayout({ star: { radiusSun: 0.1 }, planets: [] }).starR;
    const b = systemLayout({ star: { radiusSun: 1 }, planets: [] }).starR;
    const c = systemLayout({ star: { radiusSun: 764 }, planets: [] }).starR;
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
    expect(c).toBeGreaterThanOrEqual(764 * 0.00465);
    expect(systemLayout({ star: { radiusSun: null }, planets: [] }).starR).toBeGreaterThan(0);
  });
  it("binary pair: companion at the real separation, outside the star", () => {
    const all = mergeSystems(STARS, exo);
    for (const id of ["alpha-centauri", "sirius"]) {
      const s = all.find((x) => x.id === id), l = systemLayout(s);
      expect(l.companion.offsetAu).toBeCloseTo(s.companion.sepAu, 9);
      expect(l.companion.r).toBeGreaterThan(0);
      expect(l.starR + l.companion.r).toBeLessThan(l.companion.offsetAu);
    }
    expect(systemLayout(all.find((x) => x.id === "proxima-centauri")).companion).toBeUndefined();
  });
  it("every real system obeys the rules", () => {
    for (const s of mergeSystems(STARS, exo)) {
      const l = systemLayout(s);
      expect(l.orbits).toHaveLength(s.planets.length);
      const known = s.planets.filter((p) => p.orbitAu != null);
      for (const o of l.orbits) expect(o.drawAu, s.id).toBeGreaterThanOrEqual(1.6 * l.starR);
      for (let i = 1; i < known.length; i++) expect(l.orbits[i].drawAu).toBeGreaterThan(l.orbits[i - 1].drawAu);
    }
  });
});

describe("planetAngle", () => {
  const p = { name: "Proxima Cen b", periodDays: 11.18465 };
  const d = new Date(Date.UTC(2026, 11, 3));
  it("deterministic and one turn per period", () => {
    expect(planetAngle(p, d)).toBe(planetAngle({ ...p }, new Date(+d)));
    const later = new Date(+d + p.periodDays * 864e5);
    expect(planetAngle(p, later) - planetAngle(p, d)).toBeCloseTo(2 * Math.PI, 9);
    expect(planetAngle(p, d)).not.toBe(planetAngle({ ...p, name: "Proxima Cen d" }, d));
  });
  it("fixed angle without a period", () => {
    const q = { name: "X c", periodDays: null };
    const a = planetAngle(q, d);
    expect(Number.isFinite(a)).toBe(true);
    expect(planetAngle(q, new Date(+d + 1e10))).toBe(a);
  });
});

describe("starDestinations + resolveId", () => {
  // ชุดทดสอบคงที่ (ไม่ขึ้นกับข้อมูลรายวัน)
  const fix = [
    rec({ name: "Proxima Cen b", hostStar: "Proxima Cen", distanceLy: 4.24, orbitAu: 0.0485 }),
    rec({ name: "Proxima Cen d", hostStar: "Proxima Cen", distanceLy: 4.24, orbitAu: 0.0288 }),
    rec({ name: "GJ 411 b", hostStar: "GJ 411", distanceLy: 8.31, orbitAu: 0.0788 }),
    rec({ name: "HD 95735 c", hostStar: "GJ 411", distanceLy: 8.31, orbitAu: 2.94 }),
    rec({ name: "Gl 725 A b", hostStar: "Gl 725 A", distanceLy: 11.49 }),
  ];
  const dests = starDestinations(mergeSystems(STARS, fix));
  const solar = [{ id: "sun", name: "Sun", aliases: [], layer: "solar" }];
  const all = [...solar, ...dests];

  it("destinations: systems then their planets, anchor first", () => {
    expect(dests[0]).toMatchObject({ id: "solar-system", kind: "anchor", layer: "stars" });
    for (const d of dests) {
      expect(d.layer).toBe("stars");
      expect(["system", "exoplanet", "anchor"]).toContain(d.kind);
      expect(typeof d.type).toBe("string");
      expect(Array.isArray(d.aliases)).toBe(true);
      expect(d.sources.length).toBeGreaterThan(0);
    }
    const i = dests.findIndex((d) => d.id === "proxima-centauri");
    expect(dests[i + 1]).toMatchObject({ id: "proxima-cen-d", kind: "exoplanet", hostId: "proxima-centauri" });
    expect(dests.find((d) => d.id === "proxima-cen-b").aliases).toContain("Proxima Centauri b");
    expect(dests.find((d) => d.id === "hd-95735-c").aliases).toEqual(expect.arrayContaining(["GJ 411 c", "Lalande 21185 c"]));
  });
  it("resolves ids", () => {
    expect(resolveId("sun", all)).toBe("sun");
    expect(resolveId("sun", dests)).toBe("sun");
    expect(resolveId("proxima-cen-b", all)).toBe("proxima-cen-b");
    expect(resolveId("stars-overview", all)).toBe("stars-overview");
    expect(resolveId("proxima-cen-z", all)).toBe("proxima-centauri"); // ดาวเคราะห์ที่หายไป → ดาวแม่
    expect(resolveId("gl-725-a-c", all)).toBe("struve-2398-a");
    expect(resolveId("hd-95735-d", all)).toBe("lalande-21185");
    expect(resolveId("does-not-exist-b", all)).toBe("stars-overview");
    expect(resolveId("nothing", all)).toBe("stars-overview");
    expect(resolveId(null, all)).toBe("stars-overview");
  });
  it("slug", () => {
    expect(slug("Barnard's star")).toBe("barnards-star");
    expect(slug("Proxima Cen b")).toBe("proxima-cen-b");
    expect(slug("  Gl 725 A b ")).toBe("gl-725-a-b");
    expect(slug("Struve 2398 A")).toBe("struve-2398-a");
  });
});

describe("bundled data", () => {
  it("every bundled star is complete and sourced", () => {
    for (const s of STARS) {
      for (const k of ["ra", "dec", "distanceLy", "tempK", "radiusSun"]) expect(Number.isFinite(s[k]), `${s.id}.${k}`).toBe(true);
      expect(s.spectralType, s.id).toBeTruthy();
      expect(s.sources.length, s.id).toBeGreaterThan(0);
      expect(s.facts.length, s.id).toBeGreaterThan(0);
      expect(s.facts.length, s.id).toBeLessThanOrEqual(2);
    }
    expect(AU_PER_LY).toBeCloseTo(63241.077, 3);
  });
});
