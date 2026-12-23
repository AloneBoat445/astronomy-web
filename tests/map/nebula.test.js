import { describe, it, expect } from "vitest";
import { NEBULA, screenPx, fadeFor, stepsFor, nebulaLimits, MAX_STEPS, PX_MIN } from "../../src/map/nebula.js";
import { GALAXY } from "../../src/map/data/galaxy.js";

describe("nebula volumes", () => {
  it("every nebula destination has a volume", () => {
    for (const g of GALAXY.filter((x) => x.kind === "nebula")) expect(NEBULA[g.id], g.id).toBeTruthy();
  });
  it("sizes follow the real extent", () => {
    expect(NEBULA["carina-nebula"].r * 2).toBeCloseTo(230, -1);
    expect(NEBULA["orion-nebula"].r * 2).toBeCloseTo(24, 0);
  });
  it("screen size shrinks with distance and is infinite inside", () => {
    expect(screenPx(10, 5, 50, 800)).toBe(Infinity);
    expect(screenPx(10, 100, 50, 800)).toBeGreaterThan(screenPx(10, 1000, 50, 800));
  });
  it("fades to zero under a few px", () => {
    expect(fadeFor(PX_MIN - 1)).toBe(0);
    expect(fadeFor(1000)).toBe(1);
    expect(fadeFor(30)).toBeGreaterThan(0);
  });
  it("uses fewer steps when small or on a low tier", () => {
    expect(stepsFor(1000)).toBe(MAX_STEPS);
    expect(stepsFor(50)).toBeLessThan(MAX_STEPS);
    expect(stepsFor(1000, { stars: 60000 })).toBeLessThan(MAX_STEPS);
  });
  it("lets the camera inside the cloud", () => {
    const [mn, mx] = nebulaLimits(115, 400);
    expect(mn).toBeLessThan(115);
    expect(mn).toBeGreaterThan(0.38 * 115); // พ้นโพรงมืดรอบดาวกลางเมฆ (shader: cav 0.38)
    expect(mx).toBe(1600);
  });
});
