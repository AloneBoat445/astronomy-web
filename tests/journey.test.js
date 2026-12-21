import { describe, it, expect } from "vitest";
import { entryZoom, follow } from "../src/lib/journey.js";

describe("entryZoom", () => {
  it("is 2.4 at the edge and 1 at 70%", () => {
    expect(entryZoom(1000, 1000)).toBeCloseTo(2.4);
    expect(entryZoom(700, 1000)).toBe(1);
    expect(entryZoom(1500, 1000)).toBeCloseTo(2.4);
    expect(entryZoom(-50, 1000)).toBe(1);
  });
  it("is between and monotonic", () => {
    const m = entryZoom(850, 1000);
    expect(m).toBeGreaterThan(1);
    expect(m).toBeLessThan(2.4);
    expect(entryZoom(900, 1000)).toBeGreaterThan(entryZoom(800, 1000));
  });
});

describe("follow", () => {
  it("eases toward target", () => {
    expect(follow(0, 1, 0.05)).toBeCloseTo(0.45);
  });
  it("snaps when close", () => {
    expect(follow(0.99995, 1, 0.016)).toBe(1);
  });
  it("never overshoots", () => {
    expect(follow(0, 1, 1)).toBe(1);
  });
});
