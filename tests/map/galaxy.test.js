import { describe, it, expect } from "vitest";
import { galToXyz, GALAXY_OV, CENTRE, galaxyDestinations } from "../../src/map/galaxy.js";
import { raDecToXyz } from "../../src/map/stars.js";
import { routeId, layerOf } from "../../src/map/route.js";
import { ALL } from "../../src/map/search.js";
import { realKm } from "../../src/map/layers.js";
import { LY_KM } from "../../src/map/units.js";

const gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
const LY_PER_KPC = 3261.56; // 1 kpc ≈ 3,261.56 ปีแสง

describe("galactic coordinates", () => {
  it("Sgr A* lies towards RA 266.4°, Dec −28.9°", () => {
    const p = galToXyz(0, 0, 26700), q = raDecToXyz(266.405, -28.936, 26700);
    expect(gap(p, q)).toBeLessThan(26700 * 0.002);
  });
  it("the north galactic pole is RA 192.86°, Dec 27.13°", () => {
    const p = galToXyz(0, 90, 1000), q = raDecToXyz(192.85948, 27.12825, 1000);
    expect(gap(p, q)).toBeLessThan(1000 * 1e-6);
  });
  it("the north celestial pole is at l 122.93°, b 27.13°", () => {
    const p = galToXyz(122.93192, 27.12825, 1000), q = raDecToXyz(0, 90, 1000);
    expect(gap(p, q)).toBeLessThan(1000 * 1e-6);
  });
  it("keeps the distance", () => {
    const p = galToXyz(280.5, -32.9, 162000);
    expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(162000, 3);
  });
  it("CENTRE is Sgr A* at 26,700 ly towards l = 0°, b = 0°", () => {
    expect(gap(CENTRE, galToXyz(0, 0, 26700))).toBeLessThan(1e-9);
    expect(GALAXY_OV).toBe("galaxy-overview");
  });
});

describe("galaxy destinations", () => {
  const D = galaxyDestinations();
  const byId = Object.fromEntries(D.map((x) => [x.id, x]));

  it("has every destination at its distance", () => {
    const d = Object.fromEntries(D.map((x) => [x.id, x.distanceLy]));
    expect(d).toMatchObject({ "sgr-a-star": 26700, "carina-nebula": 7700, "omega-centauri": 17700, "orion-nebula": 1350, lmc: 162000, smc: 204000,
      "pillars-of-creation": 5560, "crab-nebula": 6200, "ring-nebula": 2580, pleiades: 444, "cygnus-x-1": 7240, "bright-stars": 0 });
    expect(D.map((x) => x.id).sort()).toEqual(["bright-stars", "sgr-a-star", "orion-arm", "carina-nebula", "orion-nebula", "pillars-of-creation", "crab-nebula", "ring-nebula", "pleiades", "cygnus-x-1", "omega-centauri", "lmc", "smc"].sort());
  });
  it("every destination has the galaxy shape", () => {
    for (const x of D) {
      expect(x.layer, x.id).toBe("galaxy");
      expect(typeof x.name).toBe("string");
      expect(typeof x.kind).toBe("string");
      expect(Array.isArray(x.aliases)).toBe(true);
      for (const k of ["x", "y", "z"]) expect(Number.isFinite(x.pos[k]), `${x.id}.${k}`).toBe(true);
      expect(x.facts.length, x.id).toBeGreaterThanOrEqual(2);
      expect(x.facts.length, x.id).toBeLessThanOrEqual(3);
    }
  });
  it("every destination has at least one source with a URL", () => {
    for (const x of D) {
      expect(x.sources.length, x.id).toBeGreaterThan(0);
      for (const s of x.sources) {
        expect(s.label, x.id).toBeTruthy();
        expect(s.url, x.id).toMatch(/^https:\/\//);
      }
    }
  });
  it("kinds do not collide with Solar System list groups", () => {
    for (const x of D) expect(["star", "planet", "moon", "visitor", "stars"]).not.toContain(x.kind);
  });
  it("positions sit at the stated distance in the stated direction", () => {
    expect(gap(byId["sgr-a-star"].pos, CENTRE)).toBeLessThan(1e-9);
    expect(gap(byId.lmc.pos, galToXyz(280.5, -32.9, 162000))).toBeLessThan(1e-6);
    for (const x of D) expect(Math.hypot(x.pos.x, x.pos.y, x.pos.z), x.id).toBeCloseTo(x.distanceLy, 3);
  });
  it("light-years match the papers' kpc to within rounding", () => {
    for (const x of D.filter((v) => v.kpc != null)) {
      expect(Math.abs(x.distanceLy - x.kpc * LY_PER_KPC) / x.distanceLy, x.id).toBeLessThan(0.005);
    }
  });
  it("the Orion Arm marker sits 1,000 ly from the Sun along the arm", () => {
    const a = byId["orion-arm"];
    expect(Math.hypot(a.pos.x, a.pos.y, a.pos.z)).toBeCloseTo(1000, 6);
    expect(a.distanceLy).toBe(1000);
    expect(a.here).toBe(true);
  });
  it("realKm reads pos and distanceLy", () => {
    const k = realKm(byId.lmc, new Date());
    expect(Math.hypot(k.x, k.y, k.z) / LY_KM).toBeCloseTo(162000, 0);
  });
});

describe("routes", () => {
  it("routes #/map/lmc and #/map/galaxy-overview to the galaxy layer", () => {
    expect(layerOf("lmc", ALL)).toBe("galaxy");
    expect(layerOf(GALAXY_OV, ALL)).toBe("galaxy");
    expect(layerOf("sgr-a-star", ALL)).toBe("galaxy");
  });
  it("routeId knows the overview and the galaxy ids", () => {
    expect(routeId("galaxy-overview", ALL)).toBe("galaxy-overview");
    expect(routeId("GALAXY-OVERVIEW", ALL)).toBe("galaxy-overview");
    expect(routeId("smc", ALL)).toBe("smc");
    expect(routeId("orion-arm", ALL)).toBe("orion-arm");
    expect(layerOf("mars", ALL)).toBe("solar");
    expect(layerOf("stars-overview", ALL)).toBe("stars");
  });
});
