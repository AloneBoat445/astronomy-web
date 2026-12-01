import { describe, it, expect } from "vitest";
import {
  fitRadius, trueRadius, radiusAt, drawRadius, moonDrawDist, arrivalDist, scaleStep,
} from "../../src/map/bodies.js";
import { findDestination } from "../../src/map/search.js";
import { PLANETS } from "../../src/map/data/planets.js";
import { AU_KM } from "../../src/map/units.js";

describe("sizes and true scale", () => {
  it("keeps believable fit proportions", () => {
    const e = fitRadius(6378), m = fitRadius(1740), j = fitRadius(71492);
    // ตามคำตัดสินผู้ประสานงาน: โลก 0.0125 AU (แผนเดิม 0.066 ขัดกับเพดานดวงอาทิตย์)
    expect(e).toBeCloseTo(0.0125, 4);
    expect(m / e).toBeGreaterThanOrEqual(0.25);
    expect(m / e).toBeLessThanOrEqual(0.3);
    for (const p of PLANETS) if (p.id !== "jupiter") expect(fitRadius(p.radiusKm)).toBeLessThan(j);
  });
  it("caps the Sun inside Mercury's orbit but above every planet", () => {
    const sun = drawRadius(findDestination("sun"), 0);
    expect(sun).toBeLessThanOrEqual(0.17);
    for (const p of PLANETS) expect(sun).toBeGreaterThan(fitRadius(p.radiusKm));
  });
  it("uses real sizes and distances at true scale", () => {
    expect(radiusAt(6378, 1)).toBeCloseTo(6378 / AU_KM, 12);
    expect(trueRadius(700000)).toBeCloseTo(700000 / AU_KM, 12);
    expect(drawRadius(findDestination("sun"), 1)).toBeCloseTo(700000 / AU_KM, 12);
    expect(moonDrawDist(1)).toBeCloseTo(384400 / AU_KM, 12);
    expect(moonDrawDist(0)).toBeCloseTo(7 * fitRadius(6378), 9);
  });
  it("frames Earth and Moon together at true scale", () => {
    const d = arrivalDist(findDestination("earth"), 1);
    expect(d).toBeGreaterThan(2 * moonDrawDist(1));
    expect(d).toBeLessThan(4 * moonDrawDist(1));
  });
  it("blends monotonically between modes", () => {
    const a = radiusAt(6378, 0), b = radiusAt(6378, 0.5), c = radiusAt(6378, 1);
    expect(a).toBeGreaterThan(b); expect(b).toBeGreaterThan(c);
    expect(radiusAt(6378, -1)).toBe(a); expect(radiusAt(6378, 2)).toBe(c);
  });
  it("animates the scale switch over about a second, instantly when reduced", () => {
    expect(scaleStep(0, 1, 500, false)).toBeCloseTo(0.5, 5);
    expect(scaleStep(0.9, 1, 500, false)).toBe(1);
    expect(scaleStep(1, 0, 250, false)).toBeCloseTo(0.75, 5);
    expect(scaleStep(0, 1, 16, true)).toBe(1);
  });
  it("visitors shrink to a tiny marker and arrival distances blend", () => {
    const o = findDestination("oumuamua");
    expect(drawRadius(o, 1)).toBeCloseTo(1e-6, 12);
    const sun = findDestination("sun"), moon = findDestination("moon");
    expect(arrivalDist(sun, 1)).toBeCloseTo(8 * 700000 / AU_KM, 12);
    expect(arrivalDist(moon, 1)).toBeCloseTo(8 * 1740 / AU_KM, 12);
    const mid = arrivalDist(sun, 0.5);
    expect(mid).toBeLessThan(arrivalDist(sun, 0));
    expect(mid).toBeGreaterThan(arrivalDist(sun, 1));
  });
});
