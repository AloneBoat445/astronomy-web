// ชั้นนอกทางช้างเผือก: กลุ่มท้องถิ่น + ลาเนียเคีย
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cardInfo } from "../../src/map/card.js";
import { labelPriority } from "../../src/map/declutter.js";
import { toWorld } from "../../src/map/frame.js";
import { GALAXY_OV, galToXyz } from "../../src/map/galaxy.js";
import { convertPose, planCross, realKm, toLayer } from "../../src/map/layers.js";
import { galType, packGalaxies, pickGalaxies, unpackGalaxies } from "../../src/map/ngc.js";
import { COSMOS_OV, GROUP_OV, LANI_R, OUT_UP, OUTER_RINGS, createFlow, fromSg, outerAe, outerExtent, outerLimits, toSg, wideAt } from "../../src/map/outer.js";
import { layerOf, routeId } from "../../src/map/route.js";
import { ALL, COSMOS_DESTS, GROUP_DESTS, searchDestinations } from "../../src/map/search.js";
import { bestView, diskNormal, growAt, spiralSteps } from "../../src/map/spiral.js";
import { raDecToXyz } from "../../src/map/stars.js";
import { LY_KM, formatDistance } from "../../src/map/units.js";
import { stepDownMap, mapTier } from "../../src/lib/quality.js";

import { COSMOS_MORE } from "../../src/map/data/outer-more.js";

const OUT = [...GROUP_DESTS, ...COSMOS_DESTS], by = Object.fromEntries(OUT.map((d) => [d.id, d]));
const len = (p) => Math.hypot(p.x, p.y, p.z), dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const gap = (a, b) => len({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

describe("outer destinations", () => {
  it("each has facts, sources with links, and a position at its stated distance", () => {
    expect(new Set(OUT.map((d) => d.id)).size).toBe(OUT.length); // ไม่มี id ซ้ำ
    for (const d of OUT) {
      expect(d.facts.length, d.id).toBeGreaterThanOrEqual(1);
      for (const s of d.sources) expect(s.url, d.id).toMatch(/^https:\/\//);
      if (d.kind === "region" || d.beside) continue;
      expect(len(d.pos) * 1e6 / d.distanceLy, d.id).toBeCloseTo(1, 6);
      expect(Math.abs(d.distanceLy / (d.mpc * 3.26156e6) - 1), d.id).toBeLessThan(0.007); // ปัดแล้วไม่เพี้ยน
    }
  });
  it("galactic l/b agree with each disc's RA/Dec", () => {
    const src = readFileSync("src/map/data/outer.js", "utf8");
    const rows = [...src.matchAll(/id: "([^"]+)"[\s\S]*?l: ([\d.]+), b: (-?[\d.]+)[^\n]*?(?:disc: \[([\d.]+), (-?[\d.]+))?/g)];
    expect(rows.length).toBeGreaterThan(10);
    for (const d of OUT.filter((x) => x.normal)) {
      const g = COSMOS_MORE.find((x) => x.id === d.id);
      const m = g ? [0, g.l, g.b, ...g.disc] : src.match(new RegExp(`id: "${d.id}"[\\s\\S]*?l: ([\\d.]+), b: (-?[\\d.]+)[^\\n]*disc: \\[([\\d.]+), (-?[\\d.]+)`));
      expect(gap(galToXyz(+m[1], +m[2], 1), raDecToXyz(+m[3], +m[4], 1)), d.id).toBeLessThan(0.003);
    }
  });
  it("Andromeda is tilted 77° from our line of sight, and is about 130,000 ly wide", () => {
    const m = by["andromeda-galaxy"], u = toWorld(m.pos), c = Math.abs(dot(m.normal, u)) / len(u);
    expect((Math.acos(c) * 180) / Math.PI).toBeCloseTo(77, 0);
    expect(m.r * 2e6).toBeGreaterThan(120000);
    expect(m.r * 2e6).toBeLessThan(140000);
  });
  it("the near edge of Andromeda and the Sculptor Galaxy is their north-west side", () => {
    for (const [id, ra, dec] of [["andromeda-galaxy", 10.6847, 41.269], ["sculptor-galaxy", 11.888, -25.2882]]) {
      const n = by[id].normal, u = toWorld(raDecToXyz(ra, dec, 1)), k = dot(n, u);
      const near = { x: n.x * k - u.x, y: n.y * k - u.y, z: n.z * k - u.z }; // ทิศในจานที่เข้าหาเรามากสุด
      const N = toWorld(raDecToXyz(ra, dec + 0.01, 1)), E = toWorld(raDecToXyz(ra + 0.01, dec, 1)), d = (p) => dot(near, { x: p.x - u.x, y: p.y - u.y, z: p.z - u.z });
      expect(d(N), id).toBeGreaterThan(0);
      expect(d(E), id).toBeLessThan(0);
    }
  });
  it("Andromeda's satellites stay beside it", () => {
    for (const id of ["m32", "m110"]) expect(gap(by[id].pos, by["andromeda-galaxy"].pos)).toBeLessThan(by["andromeda-galaxy"].r);
  });
  it("routes, layers and search know them", () => {
    expect(routeId(GROUP_OV, ALL)).toBe(GROUP_OV);
    expect(layerOf(GROUP_OV, ALL)).toBe("group");
    expect(layerOf(COSMOS_OV, ALL)).toBe("cosmos");
    expect(layerOf(GALAXY_OV, ALL)).toBe("galaxy");
    expect(layerOf("andromeda-galaxy", ALL)).toBe("group");
    expect(layerOf("constructor", ALL)).toBe("solar");
    expect(searchDestinations("m31", ALL)[0].id).toBe("andromeda-galaxy");
    expect(searchDestinations("laniakea", ALL)[0].id).toBe("laniakea");
    expect(searchDestinations("norma", ALL)[0].id).toBe("great-attractor");
  });
  it("cards and the distance readout say the same thing", () => {
    const row = (id) => cardInfo(by[id], new Date()).rows[0];
    expect(row("andromeda-galaxy")).toMatchObject({ value: "2.48 million light-years", note: "761 kpc" });
    expect(row("leo-dwarf-1").value).toBe("828,000 light-years");
    expect(row("coma-cluster")).toMatchObject({ value: "321 million light-years", note: "98.5 Mpc" });
    expect(formatDistance(len(realKm(by["leo-dwarf-1"], new Date())))).toBe("828,000 light-years");
    expect(formatDistance(len(realKm(by["coma-cluster"], new Date())))).toBe("321 million light-years");
    expect(row("laniakea").value).toBe("The Sun lies inside it");
    expect(cardInfo(by.laniakea, new Date()).rows.map((r) => r.key)).toEqual(["dist", "size", "mass"]);
    expect(realKm(by.laniakea, new Date())).toEqual({ x: 0, y: 0, z: 0 });
  });
  it("big galaxies win label space over dwarfs", () => {
    expect(labelPriority(by["andromeda-galaxy"])).toBeLessThan(labelPriority(by.m32));
    expect(labelPriority(by.m32)).toBeLessThan(labelPriority(by["draco-dwarf"]));
    expect(labelPriority(by["draco-dwarf"])).toBeLessThan(labelPriority(OUTER_RINGS.group[0]));
  });
});

describe("units across the outer layers", () => {
  it("a million light-years is one unit", () => {
    expect(toLayer(400000, "galaxy", "group")).toBeCloseTo(0.4, 12);
    expect(toLayer(2, "group", "stars")).toBeCloseTo(2e6, 6);
    expect(toLayer(3, "group", "cosmos")).toBe(3);
    expect(len(realKm(by["andromeda-galaxy"], new Date())) / LY_KM).toBeCloseTo(2.48e6, 0);
    expect(convertPose({ target: { x: 1, y: 0, z: 0 }, dist: 2 }, "group", "galaxy")).toEqual({ target: { x: 1e6, y: 0, z: 0 }, dist: 2e6 });
  });
  it("Earth → Laniakea passes every layer within 7 seconds", () => {
    const O = { x: 0, y: 0, z: 0 };
    const c = planCross({ target: O, dist: 1e-4 }, "solar", { target: O, dist: 700 }, "cosmos");
    expect(c.legs.map((l) => l.layer)).toEqual(["solar", "stars", "galaxy", "group", "cosmos"]);
    expect(c.duration).toBeLessThanOrEqual(7 + 1e-9);
  });
});

describe("cameras", () => {
  it("arrival distance is always inside the zoom range; views never look along the pole", () => {
    for (const id of [GROUP_OV, COSMOS_OV, ...OUT.map((d) => d.id)]) {
      const d = by[id], L = d?.layer ?? layerOf(id, ALL), r = outerExtent(id, d), a = r * 2.3, [mn, mx] = outerLimits(id, a, d);
      expect(r, id).toBeGreaterThan(0);
      expect(mn, id).toBeLessThan(a);
      expect(mx, id).toBeGreaterThan(a);
      const { az, el } = outerAe(id, L, d), c = Math.cos(el), v = { x: c * Math.sin(az), y: Math.sin(el), z: c * Math.cos(az) };
      expect(Math.abs(dot(v, OUT_UP)), id).toBeLessThan(0.97);
    }
  });
  it("bestView sits el° above the disc", () => {
    const n = diskNormal(10, 41, 35, 77), v = bestView(n, { x: 0, y: 1, z: 0 }, 17);
    expect((Math.asin(Math.abs(dot(n, v))) * 180) / Math.PI).toBeCloseTo(17, 4);
  });
  it("galaxies are drawn at real size up close and enlarged from afar", () => {
    expect(growAt(0.2, 0.064, 4)).toBe(1);
    expect(growAt(3, 0.064, 4)).toBeCloseTo(4, 6);
    expect(growAt(1, 0.064, 1)).toBe(1);
  });
  it("wideAt goes from nearby galaxies (0) to all of Laniakea (1)", () => {
    expect(wideAt(97)).toBe(0);
    expect(wideAt(700)).toBe(1);
    expect(wideAt(260)).toBeGreaterThan(0);
  });
});

describe("Laniakea flow lines", () => {
  it("our own line ends at the Great Attractor, and home lines start inside the edge", () => {
    const f = createFlow(COSMOS_DESTS), me = f.next();
    expect(me.first && me.home).toBe(true);
    expect(me.pts[0]).toEqual({ x: 0, y: 0, z: 0 });
    let home = 0;
    for (let i = 0; i < 400; i++) {
      const l = f.next();
      if (!l?.home) continue;
      home++;
      expect(gap(l.pts[0], f.c)).toBeLessThan(LANI_R + 60);
    }
    expect(home).toBeGreaterThan(30);
  });
  it("is the same on every visit", () => {
    const a = createFlow(COSMOS_DESTS), b = createFlow(COSMOS_DESTS);
    for (let i = 0; i < 20; i++) expect(a.next()).toEqual(b.next());
  });
  it("supergalactic axes round-trip", () => {
    const p = { x: 3, y: -4, z: 5 }, q = toSg(fromSg(p));
    expect(gap(p, q)).toBeLessThan(1e-9);
  });
});

describe("OpenNGC galaxies", () => {
  const file = JSON.parse(readFileSync("public/data/ngc-galaxies.json", "utf8")), list = unpackGalaxies(file);
  it("shipped file names its source and licence, within range", () => {
    expect(file.source).toMatch(/OpenNGC/);
    expect(file.licence).toBe("CC BY-SA 4.0");
    expect(list.length).toBeGreaterThan(9000);
    for (const g of list) if (!(len(g) < 562) || ![0, 1, 2].includes(g.type) || g.lum < 0 || g.lum > 9) throw new Error(JSON.stringify(g));
  });
  it("the Virgo cluster is where the destination is", () => {
    expect(list.filter((g) => gap(g, by["virgo-cluster"].pos) < 9).length).toBeGreaterThan(150);
  });
  it("skips unusable rows, repeats, and galaxies the map draws itself", () => {
    const r = { Name: "NGC1", Type: "G", RA: "00:07:15.8", Dec: "+27:42:29", Redshift: "0.0152", "B-Mag": "13.6", Hubble: "Sb" };
    const out = pickGalaxies([r, { ...r, Name: "NGC1b" }, { ...r, Name: "NGC5194", RA: "13:29:52" }, { ...r, RA: "01:00:00", Redshift: "" }, { ...r, RA: "02:00:00", Redshift: "0.0001" }, { ...r, RA: "03:00:00", Type: "OCl" }]);
    expect(out).toHaveLength(1);
    expect(len(out[0])).toBeGreaterThan(190);
    expect(len(out[0])).toBeLessThan(215);
    expect(out[0].type).toBe(1);
    expect(unpackGalaxies(packGalaxies(out))[0].type).toBe(1);
  });
  it("sorts Hubble types", () => {
    expect(["E", "S0-a", "Sb", "SABc", "Sc", "I", "IB", ""].map(galType)).toEqual([0, 0, 1, 2, 2, 2, 2, 1]);
  });
});

describe("quality in the outer layers", () => {
  it("never spends a step on the Milky Way's star disc", () => {
    let t = mapTier({ width: 1920, cores: 16 });
    const top = t.stars;
    for (let i = 0; i < 12; i++) t = stepDownMap(t, 100, { hasBh: false, disc: false });
    expect(t.stars).toBe(top);
    expect(t.bloom).toBe(false);
  });
  it("galaxy light steps stay between 12 and 30", () => {
    expect([72, 40, 16].map(spiralSteps)).toEqual([30, 18, 12]);
  });
});
