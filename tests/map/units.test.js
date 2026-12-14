import { describe, it, expect } from "vitest";
import { AU_KM, LY_KM, AU_PER_LY, formatDistance, formatIn } from "../../src/map/units.js";

describe("units", () => {
  it("constants", () => {
    expect(AU_KM).toBe(149597870.7);
    expect(LY_KM).toBeCloseTo(9.4607304725808e12, -3);
    expect(AU_PER_LY).toBe(LY_KM / AU_KM);
    expect(AU_PER_LY).toBeCloseTo(63241.077, 3);
  });
  it("formatDistance", () => {
    expect(formatDistance(384400)).toBe("384,400 km");
    expect(formatDistance(AU_KM * 5.2)).toBe("5.20 AU");
    expect(formatDistance(LY_KM * 4.24)).toBe("4.24 light-years");
    expect(formatDistance(LY_KM * 2.5e6)).toBe("2.5 million light-years");
    expect(formatDistance(0)).toBe("0 km");
    expect(formatDistance(NaN)).toBe("—");
  });
  // ไกลกว่า 1,000 ปีแสง: ไม่มีทศนิยม (ไม่แสร้งแม่น)
  it("formatDistance has no decimals from 1,000 light-years", () => {
    expect(formatDistance(LY_KM * 162000)).toBe("162,000 light-years");
    expect(formatDistance(LY_KM * 26700.4)).toBe("26,700 light-years");
    expect(formatDistance(LY_KM * 1000)).toBe("1,000 light-years");
    expect(formatDistance(LY_KM * 999.5)).toBe("999.50 light-years");
    expect(formatDistance(LY_KM * 548.71)).toBe("548.71 light-years");
  });
  it("formatIn (stars layer) follows the same rule", () => {
    expect(formatIn(LY_KM * 1500.25, "stars")).toBe("1,500 light-years");
    expect(formatIn(LY_KM * 4.24, "stars")).toBe("4.24 light-years");
    expect(formatIn(AU_KM * 5, "stars")).toBe("0.00 light-years");
  });
  it("formatIn: stars layer always in light-years, solar as before", () => {
    expect(formatIn(AU_KM * 1.5, "stars")).toBe("0.00 light-years");
    expect(formatIn(LY_KM * 4.2, "stars")).toBe("4.20 light-years");
    expect(formatIn(AU_KM * 1.5, "solar")).toBe("1.50 AU");
    expect(formatIn(LY_KM * 4.2, "solar")).toBe("4.20 light-years");
    expect(formatIn(NaN, "stars")).toBe("—");
  });
});
