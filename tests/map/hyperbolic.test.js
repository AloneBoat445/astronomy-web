import { describe, it, expect } from "vitest";
import { solveHyperbolic, visitorPosition, visitorPath } from "../../src/map/hyperbolic.js";
import { VISITORS } from "../../src/map/data/visitors.js";

describe("hyperbolic", () => {
  it("solves the hyperbolic Kepler equation", () => {
    const H = solveHyperbolic(2.0, 1.5);
    expect(1.5 * Math.sinh(H) - H).toBeCloseTo(2.0, 9);
  });
  it("is at distance q at perihelion", () => {
    for (const o of VISITORS) {
      const p = visitorPosition(o, new Date(o.tp));
      expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(o.q, 3);
    }
  });
  it("is far away and leaving by December 2026", () => {
    const o = VISITORS.find((v) => v.id === "oumuamua");
    const a = visitorPosition(o, new Date("2026-12-01")), b = visitorPosition(o, new Date("2027-12-01"));
    expect(Math.hypot(a.x, a.y, a.z)).toBeGreaterThan(20);
    expect(Math.hypot(b.x, b.y, b.z)).toBeGreaterThan(Math.hypot(a.x, a.y, a.z));
  });
  it("samples a path of n points", () => {
    const o = VISITORS[0];
    expect(visitorPath(o, new Date("2017-01-01"), new Date("2018-06-01"), 50)).toHaveLength(50);
  });
  it("has all three visitors", () => {
    expect(VISITORS.map((v) => v.id)).toEqual(["oumuamua", "3i-atlas", "borisov"]);
  });
});
