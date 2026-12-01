import { describe, it, expect } from "vitest";
import { AU_KM, LY_KM, formatDistance } from "../../src/map/units.js";

describe("units", () => {
  it("constants", () => {
    expect(AU_KM).toBe(149597870.7);
    expect(LY_KM).toBeCloseTo(9.4607304725808e12, -3);
  });
  it("formatDistance", () => {
    expect(formatDistance(384400)).toBe("384,400 km");
    expect(formatDistance(AU_KM * 5.2)).toBe("5.20 AU");
    expect(formatDistance(LY_KM * 4.24)).toBe("4.24 light-years");
    expect(formatDistance(LY_KM * 2.5e6)).toBe("2.5 million light-years");
    expect(formatDistance(0)).toBe("0 km");
    expect(formatDistance(NaN)).toBe("—");
  });
});
