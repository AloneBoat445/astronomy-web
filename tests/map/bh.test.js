import { describe, it, expect } from "vitest";
import { RS_AU, BH_MIN, BH_MAX, BH_START, BH_EL, auToRs, zoomBh, atBhEdge, withMode, S_STARS, sStarPos } from "../../src/map/bh.js";

describe("constants", () => {
  it("match the brief", () => {
    expect([RS_AU, BH_MIN, BH_MAX, BH_START, BH_EL]).toEqual([0.082, 0.5, 6, 2.4, 0.42]);
  });
  it("auToRs(2.4) is about 29.3", () => {
    expect(auToRs(2.4)).toBeCloseTo(29.27, 1);
  });
});

describe("zoomBh", () => {
  it("clamps to [0.5, 6]", () => {
    expect(zoomBh(6, "out")).toBe(6);
    expect(zoomBh(0.5, "in")).toBe(0.5);
    expect(zoomBh(5.9, "out", 10)).toBe(6);
    expect(zoomBh(0.6, "in", 10)).toBe(0.5);
  });
  it("moves the right way by k", () => {
    expect(zoomBh(2.4, "in")).toBeLessThan(2.4);
    expect(zoomBh(2.4, "out")).toBeGreaterThan(2.4);
    expect(zoomBh(2.4, "in")).toBeCloseTo(2.4 / 1.15, 10);
    expect(zoomBh(2.4, "out", 2)).toBeCloseTo(4.8, 10);
  });
});

describe("atBhEdge", () => {
  it("is true only for out at the far limit", () => {
    expect(atBhEdge(6, "out")).toBe(true);
    expect(atBhEdge(6 - 1e-9, "out")).toBe(true);
    expect(atBhEdge(5.9, "out")).toBe(false);
    expect(atBhEdge(6, "in")).toBe(false);
    expect(atBhEdge(0.5, "in")).toBe(false);
    expect(atBhEdge(0.5, "out")).toBe(false);
  });
});

describe("withMode", () => {
  const src = "#version 300 es\nprecision highp float;\nvoid main(){}\n";
  it("home leaves the source unchanged", () => {
    expect(withMode(src, "home")).toBe(src);
    expect(withMode(src)).toBe(src);
  });
  it("sgr inserts one define on line 2", () => {
    const out = withMode(src, "sgr").split("\n");
    expect(out[0]).toBe("#version 300 es");
    expect(out[1]).toBe("#define SGR 1");
    expect(out.slice(2)).toEqual(src.split("\n").slice(1));
  });
  it("handles CRLF and a missing #version", () => {
    expect(withMode("#version 300 es\r\nx\r\n", "sgr").split("\n")[1]).toBe("#define SGR 1\r");
    expect(withMode("x\n", "sgr")).toBe("#define SGR 1\nx\n");
  });
});

describe("S stars", () => {
  it("lists S2, S14, S29, S62", () => {
    expect(S_STARS.map((s) => s.n)).toEqual(["S2", "S14", "S29", "S62"]);
  });
  it("sStarPos fills out, is finite, stays within a*(1±e) and moves with t", () => {
    for (const o of S_STARS) {
      const out = { x: 0, y: 0, z: 0 };
      expect(sStarPos(o, 0, out)).toBe(out);
      const r = Math.hypot(out.x, out.y, out.z);
      expect(r).toBeGreaterThanOrEqual(o.a * (1 - o.e) - 1e-9);
      expect(r).toBeLessThanOrEqual(o.a * (1 + o.e) + 1e-9);
      const p = { ...out };
      sStarPos(o, 10, out);
      expect(out.x !== p.x || out.z !== p.z).toBe(true);
    }
  });
});
