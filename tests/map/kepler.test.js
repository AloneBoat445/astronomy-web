import { describe, it, expect } from "vitest";
import { solveKepler, planetPosition, julianCenturies } from "../../src/map/kepler.js";
import { PLANETS } from "../../src/map/data/planets.js";

describe("kepler", () => {
  it("julianCenturies is 0 at J2000", () => {
    expect(julianCenturies(new Date("2000-01-01T12:00:00Z"))).toBeCloseTo(0, 9);
  });
  it("solves Kepler's equation", () => {
    const E = solveKepler(1.0, 0.5);
    expect(E - 0.5 * Math.sin(E)).toBeCloseTo(1.0, 9);
    expect(solveKepler(0, 0.2)).toBe(0);
  });
  it("puts Earth at its J2000 position", () => {
    const p = planetPosition(PLANETS.find((x) => x.id === "earth").el, new Date("2000-01-01T12:00:00Z"));
    expect(p.x).toBeCloseTo(-0.177, 2);
    expect(p.y).toBeCloseTo(0.967, 2);
    expect(Math.abs(p.z)).toBeLessThan(1e-3);
  });
  it("keeps every planet between perihelion and aphelion", () => {
    for (const pl of PLANETS) for (const d of ["1850-06-01", "2026-12-01", "2049-01-01"]) {
      const { x, y, z } = planetPosition(pl.el, new Date(d));
      const r = Math.hypot(x, y, z), { a, e } = pl.el;
      expect(r).toBeGreaterThan(a * (1 - e) * 0.98);
      expect(r).toBeLessThan(a * (1 + e) * 1.02);
    }
  });
  it("moves Earth half an orbit in half a year", () => {
    const e = PLANETS.find((x) => x.id === "earth").el;
    const a = planetPosition(e, new Date("2026-01-01")), b = planetPosition(e, new Date("2026-07-02"));
    expect(a.x * b.x + a.y * b.y).toBeLessThan(-0.9);
  });
});
