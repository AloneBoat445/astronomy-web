import { describe, it, expect } from "vitest";
import { starfield, galaxyPoints, flowLines } from "../src/lib/sky.js";

describe("starfield", () => {
  it("scales the count with the area and stays inside", () => {
    const s = starfield(1000, 800, "a");
    expect(s.length).toBeGreaterThan(200);
    expect(s.length).toBeLessThan(600);
    expect(s.every((p) => p.x >= 0 && p.x <= 1000 && p.y >= 0 && p.y <= 800)).toBe(true);
  });
  it("keeps stars small and faint", () => {
    const s = starfield(1000, 800, "a");
    expect(Math.max(...s.map((p) => p.r))).toBeLessThanOrEqual(1.6);
    expect(Math.max(...s.map((p) => p.a))).toBeLessThanOrEqual(0.9);
  });
  it("is the same every time for one seed", () => {
    expect(starfield(300, 300, "x")).toEqual(starfield(300, 300, "x"));
  });
});

describe("galaxyPoints", () => {
  it("returns n points inside the unit disc", () => {
    const g = galaxyPoints(3000, "mw");
    expect(g).toHaveLength(3000);
    expect(g.every((p) => Math.hypot(p.x, p.y) <= 1.05)).toBe(true);
  });
  it("is denser near the centre", () => {
    const g = galaxyPoints(3000, "mw");
    const inner = g.filter((p) => Math.hypot(p.x, p.y) < 0.3).length;
    const outer = g.filter((p) => { const r = Math.hypot(p.x, p.y); return r > 0.7 && r < 1; }).length;
    expect(inner).toBeGreaterThan(outer * 0.5);
  });
});

describe("flowLines", () => {
  it("each line ends near the attractor", () => {
    const L = flowLines(24, "lk");
    expect(L).toHaveLength(24);
    for (const line of L) {
      const end = line.at(-1);
      expect(Math.hypot(end.x - 0.12, end.y + 0.05)).toBeLessThan(0.2);
    }
  });
});
