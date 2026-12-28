import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { rowStar, pickRows, nameOf, packCatalog, unpack, ciColor, ciTemp, magSize, dedup, nearestPx, catDest, named, catRows, isCatId, PC_LY, brightest, catType, conName } from "../../src/map/catalog.js";
import { splitCsv } from "../../tools/catalog/build-stars.mjs";
import { STARS, mergeSystems, starColor } from "../../src/map/stars.js";
import { cardInfo } from "../../src/map/card.js";
import { realKm } from "../../src/map/layers.js";
import { STAR_DESTS, SYSTEMS, addCatalog, searchCatalog, searchDestinations } from "../../src/map/search.js";
import { labelPriority } from "../../src/map/declutter.js";

// แถว HYG v4.2 จริง (ค่าตัดมาจาก hygdata_v42.csv)
const SIRIUS = { id: "32263", hip: "32349", hd: "48915", gl: "Gl 244A", proper: "Sirius", ra: "6.752481", dec: "-16.716116", dist: "2.6371", mag: "-1.44", ci: "0.009", spect: "A0m...", bayer: "Alp", flam: "9", con: "CMa" };
const RIGIL = { id: "71456", hip: "71683", proper: "Rigil Kentaurus", ra: "14.660765", dec: "-60.833976", dist: "1.3248", mag: "-0.01", ci: "0.710", spect: "G2V", bayer: "Alp-1", con: "Cen" };
const SOL = { id: "0", proper: "Sol", ra: "0", dec: "0", dist: "0", mag: "-26.7" };
const BAD = { id: "9", ra: "1", dec: "1", dist: "100000", mag: "9" };
const FAR = { id: "10", ra: "1", dec: "1", dist: "40", mag: "5" };

const byId = (id) => mergeSystems(STARS, []).find((s) => s.id === id);
const ang = (a, b) => Math.acos((a.x * b.x + a.y * b.y + a.z * b.z) / (Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z))) * 180 / Math.PI;

describe("converter maths", () => {
  it("Sirius lands at the same distance and direction as stars.js's entry", () => {
    const c = rowStar(SIRIUS), s = byId("sirius");
    expect(c.d).toBeCloseTo(2.6371 * PC_LY, 3);
    expect(Math.abs(c.d - s.distanceLy)).toBeLessThan(0.05);
    expect(ang(c.pos, s.pos)).toBeLessThan(0.01);
  });
  it("Rigil Kentaurus (Alpha Centauri A) matches too", () => {
    const c = rowStar(RIGIL), s = byId("alpha-centauri");
    expect(Math.abs(c.d - s.distanceLy)).toBeLessThan(0.05);
    expect(ang(c.pos, s.pos)).toBeLessThan(0.01);
  });
  it("selection drops Sol, bad parallax and stars past the layer edge", () => {
    const out = pickRows([FAR, SIRIUS, SOL, BAD, RIGIL]);
    expect(out.map((s) => s.id)).toEqual([71456, 32263]); // ใกล้ → ไกล
  });
  it("pack round-trips through unpack", () => {
    const p = packCatalog(pickRows([SIRIUS, RIGIL]));
    expect(p.license).toMatch(/CC BY-SA 4\.0/);
    const u = unpack(p);
    expect(u[1].name).toBe("Sirius");
    expect(u[1].hip).toBe(32349);
    expect(u[1].d).toBeCloseTo(2.6371 * PC_LY, 2);
    expect(p.named).toEqual([71456, 32263]);
  });
  it("splits quoted CSV fields", () => {
    expect(splitCsv('1,"a,b","",x,"q""t"')).toEqual(["1", "a,b", "", "x", 'q"t']);
  });
});

describe("name table", () => {
  it("prefers proper → Bayer → Flamsteed → Gliese → HIP → HD → HYG", () => {
    expect(nameOf(SIRIUS)).toBe("Sirius");
    expect(nameOf({ bayer: "Eps", con: "Eri" })).toBe("ε Eri");
    expect(nameOf({ bayer: "Alp1", con: "Cen" })).toBe("α1 Cen");
    expect(nameOf({ flam: "61", con: "Cyg" })).toBe("61 Cyg");
    expect(nameOf({ gl: "Gl 411" })).toBe("Gliese 411");
    expect(nameOf({ hip: "123" })).toBe("HIP 123");
    expect(nameOf({ hd: "456" })).toBe("HD 456");
    expect(nameOf({ id: "7" })).toBe("HYG 7");
  });
  it("shares repeated names in one table", () => {
    const p = packCatalog([...pickRows([SIRIUS]), ...pickRows([{ ...SIRIUS, id: "5" }])]);
    expect(p.names).toEqual(["Sirius"]);
  });
});

describe("colour and size", () => {
  it("B−V → temperature → the same colour helper as stars.js", () => {
    expect(ciTemp(0.656)).toBeGreaterThan(5500); // ดวงอาทิตย์ ~5800 K
    expect(ciTemp(0.656)).toBeLessThan(6000);
    expect(ciColor(0.656)).toBe(starColor(ciTemp(0.656)));
    const blue = ciColor(-0.3), red = ciColor(1.8);
    expect(blue & 0xff).toBeGreaterThan(red & 0xff); // ร้อน = ฟ้ากว่า
    expect(ciColor(null, "M3V")).toBe(starColor(null, "M3V"));
  });
  it("brighter stars draw bigger, within bounds", () => {
    expect(magSize(-1.4)).toBeGreaterThan(magSize(5));
    expect(magSize(-27)).toBeLessThanOrEqual(7);
    expect(magSize(20)).toBeGreaterThanOrEqual(1.6);
  });
});

describe("dedup + pick", () => {
  it("skips catalogue twins of curated stars by HIP or position", () => {
    const systems = mergeSystems(STARS, []);
    const cat = pickRows([SIRIUS, RIGIL, { ...FAR, dist: "10" }]);
    const kept = dedup(cat, systems);
    expect(kept.map((s) => s.id)).toEqual([10]);
    expect(dedup(pickRows([{ id: "70666", hip: "70890", ra: "1", dec: "1", dist: "5" }]), systems)).toEqual([]); // Proxima ตาม HIP
  });
  it("nearest projected point within 10 px, front only", () => {
    const pts = [{ i: 0, x: 100, y: 100, front: true }, { i: 1, x: 105, y: 100, front: true }, { i: 2, x: 103, y: 100, front: false }];
    expect(nearestPx(pts, 104, 100)).toBe(1);
    expect(nearestPx(pts, 130, 100)).toBe(-1);
    expect(nearestPx(pts, 103, 100, 1)).toBe(-1);
  });
});

describe("destination + card", () => {
  const d = catDest(unpack(packCatalog(pickRows([{ ...SIRIUS, proper: "" }])))[0]);
  it("id is linkable and lives on the stars layer", () => {
    expect(d.id).toBe("hyg-32263");
    expect(isCatId(d.id)).toBe(true);
    expect(isCatId("sirius")).toBe(false);
    expect(d.layer).toBe("stars");
    expect(d.name).toBe("α CMa");
  });
  it("card shows the basic data and the HYG source", () => {
    const c = cardInfo(d, new Date());
    const v = Object.fromEntries(c.rows.map((r) => [r.key, r.value]));
    expect(v.dist).toBe("8.6 light-years");
    expect(v.spec).toBe("A0m...");
    expect(v.mag).toBe("-1.44");
    expect(v.con).toBe("Canis Major");
    expect(v.src).toBe("HYG Database v4.2 (CC BY-SA 4.0)");
    expect(c.sources[0].url).toBe("https://codeberg.org/astronexus/hyg");
  });
  it("realKm works for catalogue stars", () => {
    const k = realKm(d, new Date());
    expect(Math.hypot(k.x, k.y, k.z) / 9.4607e12).toBeCloseTo(8.6, 1);
  });
  it("search list holds only proper-named stars", () => {
    const pack = packCatalog(pickRows([SIRIUS, { ...FAR, dist: "10", proper: "" }]));
    const ds = unpack(pack).map(catDest);
    expect(named(ds, pack).map((x) => x.name)).toEqual(["Sirius"]);
  });
  it("catRows formats far stars without decimals", () => {
    expect(catRows({ d: 99.6, spect: "", mag: null, con: "" })[0].value).toBe("99.6 light-years");
  });
});

describe("shipped data file", () => {
  const pack = JSON.parse(readFileSync(new URL("../../public/data/hyg-stars.json", import.meta.url)));
  it("carries the licence and thousands of stars within 100 ly", () => {
    expect(pack.license).toMatch(/CC BY-SA 4\.0/);
    expect(pack.source).toMatch(/codeberg\.org\/astronexus\/hyg/);
    const s = unpack(pack);
    expect(s.length).toBeGreaterThan(3000);
    expect(Math.max(...s.map((x) => x.d))).toBeLessThanOrEqual(100.01);
    expect(s.some((x) => x.name === "Vega")).toBe(true);
    expect(s.some((x) => x.name === "Sol")).toBe(false);
  });
  it("licence notice ships next to it", () => {
    const t = readFileSync(new URL("../../public/data/HYG-LICENSE.txt", import.meta.url), "utf8");
    expect(t).toMatch(/CC BY-SA 4\.0/);
    expect(t).toMatch(/separately from the rest/);
  });
});

describe("catalogue labels", () => {
  const d = (id, name, mag) => ({ id: `hyg-${id}`, name, layer: "stars", kind: "catalog", cat: { id, mag } });
  it("labels only the brightest named stars, brightest first", () => {
    const ds = [d(1, "Dim", 5), d(2, "Vega", 0.03), d(3, "NoMag", null), d(4, "Altair", 0.76)];
    expect(brightest(ds, 2).map((x) => x.name)).toEqual(["Vega", "Altair"]);
    expect(ds[0].name).toBe("Dim"); // ไม่แก้อาร์เรย์เดิม
  });
  it("catalogue labels give way to every curated star and planet", () => {
    const worst = Math.max(...STAR_DESTS.map(labelPriority));
    expect(labelPriority(d(2, "Vega", 0.03))).toBeGreaterThan(worst);
    expect(labelPriority(d(2, "Vega", 0.03))).toBeLessThan(labelPriority(d(4, "Altair", 0.76)));
    expect(Number.isFinite(labelPriority(d(3, "NoMag", null)))).toBe(true);
  });
});

describe("shipped catalogue vs curated stars", () => {
  const pack = JSON.parse(readFileSync("public/data/hyg-stars.json", "utf8"));
  const kept = dedup(unpack(pack), SYSTEMS);
  it("drops GJ 1061's twin and the two impossible supergiants", () => {
    expect(kept.some((s) => s.id === 118236)).toBe(false);
    expect(kept.some((s) => s.hip === 58910 || s.hip === 43177)).toBe(false);
    expect(kept.length).toBeGreaterThan(4000);
  });
  it("names removed with their twin still find Alpha Centauri", () => {
    for (const n of ["Toliman", "Rigil Kentaurus"]) expect(searchDestinations(n, STAR_DESTS)[0].id).toBe("alpha-centauri");
  });
  it("search finds named stars first, and unnamed ones by HIP number", () => {
    const ds = kept.map(catDest);
    addCatalog(ds, named(ds, pack));
    expect(searchCatalog("pollux")[0].name).toBe("Pollux");
    expect(searchCatalog("HIP 37826")[0].name).toBe("Pollux");
    expect(searchCatalog("")).toEqual([]);
  });
  it("reads catalogue spectral shorthand and constellation codes", () => {
    expect(catType("dM4")).toBe(catType("M4 V"));
    expect(catType("m")).toBe("M-type star");
    expect(catType("DA5")).toBe("White dwarf");
    expect(conName("CMa")).toBe("Canis Major");
  });
});
