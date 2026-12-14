import { describe, it, expect } from "vitest";
import { lodPlan } from "../../src/map/lod.js";

describe("lodPlan", () => {
  it("gives Earth the finest close-up", () => {
    expect(lodPlan("earth", 1).map((l) => l.detail)).toEqual([14, 8, 4]);
  });
  it("gives patterned planets one step less", () => {
    expect(lodPlan("jupiter", 1).map((l) => l.detail)).toEqual([10, 6, 3]);
  });
  it("keeps plain bodies light", () => {
    expect(lodPlan("mercury", 1).map((l) => l.detail)).toEqual([7, 4, 2]);
  });
  it("stays low-poly: under 5,000 faces even close up", () => {
    // IcosahedronGeometry(r, n) มี 20 × (n + 1)² หน้า
    for (const id of ["earth", "jupiter", "moon"]) expect(20 * (lodPlan(id, 1)[0].detail + 1) ** 2).toBeLessThan(5000);
  });
  it("switches by distance in planet radii, nearest first", () => {
    const p = lodPlan("mars", 2);
    expect(p.map((l) => l.dist)).toEqual([0, 60, 240]);
  });
});
