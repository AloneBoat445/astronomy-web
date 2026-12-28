// วัตถุที่เพิ่ม 2026-12-28 นอกระบบสุริยะ: ทุกตัวมีภาพของตัวเอง ข้อมูลครบ และวางตรงที่
import { describe, it, expect } from "vitest";
import { GALAXY_ALL, galToXyz, galaxyDestinations } from "../../src/map/galaxy.js";
import { GALAXY_MORE, STRUCTURE } from "../../src/map/data/galaxy-more.js";
import { FAMOUS_PLANETS, FAMOUS_STARS } from "../../src/map/data/famous.js";
import { CLUSTERS, ODDS, modelLimits, modelR } from "../../src/map/models.js";
import { NEBULA } from "../../src/map/nebula.js";
import { SYSTEMS, STAR_DESTS, ALL } from "../../src/map/search.js";
import { cardInfo } from "../../src/map/card.js";
import { starType, keplerAu } from "../../src/map/stars.js";
import { labelPriority } from "../../src/map/declutter.js";
import { CENTRE_LY } from "../../src/map/galaxy.js";
import { DISC_LY, sunArmRotation } from "../../src/map/galaxy-geom.js";
import { armAngle } from "../../src/lib/sky.js";

describe("Milky Way additions", () => {
  it("every nebula, cluster, odd star and far planet has its own model, and no model is left without a destination", () => {
    const ids = new Set(GALAXY_ALL.map((g) => g.id));
    for (const g of GALAXY_MORE) expect(!!NEBULA[g.id] !== !!modelR(g.id), g.id).toBe(true);
    for (const id of [...Object.keys(NEBULA), ...Object.keys(CLUSTERS), ...Object.keys(ODDS)]) expect(ids.has(id), id).toBe(true);
  });
  it("nebula models have the parameters their shader needs", () => {
    for (const [id, k] of Object.entries(NEBULA)) {
      if (k.kind === "gas") expect(k.seed.length + k.squash.length, id).toBe(6);
      if (k.col) expect(k.col, id).toHaveLength(3);
      if (["shell", "pn"].includes(k.kind)) expect(k.par, id).toHaveLength(4);
    }
  });
  it("arm labels sit on the arms that are drawn", () => {
    const OFF = { "scutum-centaurus-arm": Math.PI, "sagittarius-arm": Math.PI / 2, "perseus-arm": Math.PI * 1.5 };
    for (const [id, off] of Object.entries(OFF)) {
      const g = STRUCTURE.find((x) => x.id === id), l = (g.l * Math.PI) / 180;
      const u = (g.distanceLy * Math.cos(l) - CENTRE_LY) / DISC_LY, v = (g.distanceLy * Math.sin(l)) / DISC_LY, r = Math.hypot(u, v);
      const d = Math.atan2(v, u) - (off + armAngle(r) + sunArmRotation());
      expect(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))), id).toBeLessThan(0.08);
    }
  });
  it("cards say where things are, and structures use words instead of a marker distance", () => {
    const by = Object.fromEntries(galaxyDestinations().map((d) => [d.id, d])), now = new Date("2026-12-28");
    expect(cardInfo(by["perseus-arm"], now).rows[0].value).toMatch(/nearest part/);
    expect(cardInfo(by["bright-stars"], now).rows[0].value).toBe("100 to 3,000 light-years");
    expect(cardInfo(by["gaia-bh1"], now).rows[0].value).toMatch(/1,570/);
  });
  it("zoom stays outside solid stars but can enter a star cluster", () => {
    const [near] = modelLimits("vy-canis-majoris", 5), [inC] = modelLimits("m13", 5);
    expect(near).toBeGreaterThan(1);
    expect(inC).toBeLessThan(near);
  });
});

describe("Nearby star additions", () => {
  it("famous hosts carry their planets, inner first", () => {
    const t = SYSTEMS.find((s) => s.id === "trappist-1");
    expect(t.planets).toHaveLength(7);
    expect(t.planets.map((p) => p.name.slice(-1)).join("")).toBe("bcdefgh");
    for (const f of new Set(FAMOUS_PLANETS.map((p) => p.hostStar))) expect(FAMOUS_STARS.some((s) => s.archiveHost === f), f).toBe(true);
  });
  it("orbits and periods agree with Kepler's third law", () => {
    for (const p of FAMOUS_PLANETS) expect(p.orbitAu / keplerAu(p.periodDays, p.starMassSun), p.name).toBeGreaterThan(0.85);
    for (const p of FAMOUS_PLANETS) expect(p.orbitAu / keplerAu(p.periodDays, p.starMassSun), p.name).toBeLessThan(1.15);
  });
  it("brown dwarfs are not called stars", () => {
    expect(starType("L7.5")).toBe("Brown dwarf");
    expect(starType("Y4")).toBe("Brown dwarf");
    expect(starType("M8 V")).not.toBe("Brown dwarf");
  });
  it("the Oort Cloud follows the Solar System in the list and has a card", () => {
    expect(STAR_DESTS[1].id).toBe("oort-cloud");
    expect(cardInfo(STAR_DESTS[1], new Date()).rows[0].value).toMatch(/AU/);
  });
});

describe("the whole map", () => {
  it("has no two destinations with one id", () => {
    const seen = new Set(), twice = [];
    for (const d of ALL) (seen.has(d.id) ? twice.push(d.id) : seen.add(d.id));
    expect(twice).toEqual([]);
  });
  it("keeps the big names ahead of the additions when labels collide", () => {
    const p = (id) => labelPriority(ALL.find((d) => d.id === id));
    expect(p("whirlpool-galaxy")).toBeLessThan(p("m74"));
  });
  it("uses https links only, never the same link twice on one card", () => {
    for (const d of ALL) {
      const u = d.sources.map((s) => s.url);
      expect(new Set(u).size, d.id).toBe(u.length);
      for (const x of u) expect(x, d.id).toMatch(/^https:\/\//);
    }
  });
});

// จากการตรวจงาน 2026-12-28
import { outside } from "../../src/map/frame.js";
import { searchDestinations } from "../../src/map/search.js";
describe("review fixes", () => {
  it("an exact name wins over another place's alias", () => {
    for (const [q, id] of [["asteroid belt", "asteroid-belt"], ["Kuiper Belt", "kuiper-belt"], ["Virgo Cluster", "virgo-cluster"]]) expect(searchDestinations(q, ALL)[0].id, q).toBe(id);
  });
  it("the camera is pushed out of a solid body, and left alone outside it", () => {
    const c = { x: 5, y: 0, z: 0 };
    expect(outside({ x: 8, y: 0, z: 0 }, c, 2)).toBe(null);
    expect(outside({ x: 6, y: 0, z: 0 }, c, 2)).toEqual({ x: 7, y: 0, z: 0 });
    const p = outside(c, c, 2); // ตรงกลางพอดี: ไม่ใช่ NaN
    expect(Math.hypot(p.x - 5, p.y, p.z)).toBeCloseTo(2);
  });
  it("a spacecraft has no distance before its path begins", () => {
    const v = ALL.find((d) => d.id === "voyager-1");
    expect(cardInfo(v, new Date("1960-01-01")).rows[0].value).toBe("Shown from Nov 14, 1980");
    expect(cardInfo(v, new Date("2026-12-28")).rows[0].value).toMatch(/km|AU|hours/);
  });
  it("close-up planets keep the camera out of their star", () => {
    for (const [id, k] of Object.entries(ODDS)) if (k.kind === "planet") expect(modelLimits(id, 3)[0], id).toBeGreaterThan(1.6);
  });
});
