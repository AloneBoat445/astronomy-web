import { describe, it, expect } from "vitest";
import { starfield, galaxyPoints, flowLines, armAngle } from "../src/lib/sky.js";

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

describe("galaxyPoints options", () => {
  it("rotates every point by rotate radians", () => {
    const a = galaxyPoints(500, "mw"), t = 0.7;
    const b = galaxyPoints(500, "mw", { rotate: t });
    const c = Math.cos(t), s = Math.sin(t);
    b.forEach((q, i) => {
      const p = a[i];
      expect(q.x).toBeCloseTo(p.x * c - p.y * s, 12);
      expect(q.y).toBeCloseTo(p.x * s + p.y * c, 12);
      expect(q.k).toBe(p.k);
    });
  });
  it("rotate 0 gives the same points as no option", () => {
    expect(galaxyPoints(500, "mw", { rotate: 0 })).toEqual(galaxyPoints(500, "mw"));
  });
  it("armAngle is the spiral spine: 0 at d = 0.12, growing outwards", () => {
    expect(armAngle(0.12)).toBe(0);
    expect(armAngle(0.534)).toBeCloseTo(Math.log(0.534 / 0.12) * 2.4, 12);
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
