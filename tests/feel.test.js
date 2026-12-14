import { describe, it, expect } from "vitest";
import { magnetOffset } from "../src/lib/feel.js";

describe("magnetOffset", () => {
  it("pulls toward the pointer, at most 6px", () => {
    const o = magnetOffset(40, 0, { max: 6, reach: 80 });
    expect(o.x).toBeGreaterThan(0);
    expect(Math.hypot(o.x, o.y)).toBeLessThanOrEqual(6);
  });
  it("is zero at the centre and beyond reach", () => {
    expect(magnetOffset(0, 0, { max: 6, reach: 80 })).toEqual({ x: 0, y: 0 });
    expect(magnetOffset(200, 0, { max: 6, reach: 80 })).toEqual({ x: 0, y: 0 });
  });
  it("keeps the pull's direction", () => {
    const o = magnetOffset(-30, 30, { max: 6, reach: 80 });
    expect(o.x).toBeLessThan(0);
    expect(o.y).toBeGreaterThan(0);
  });
});
