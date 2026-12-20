import { describe, it, expect } from "vitest";
import { guessHome, latLonToUnit } from "../src/lib/home-geo.js";

describe("guessHome", () => {
  it("uses the zone table", () => {
    expect(guessHome("Asia/Bangkok", -420)).toEqual([13.75, 100.5]);
    expect(guessHome("Asia/Tokyo", -540)).toEqual([35.7, 139.7]);
  });
  it("falls back to region lat + offset lon", () => {
    expect(guessHome("Europe/Unknown_City", -60)).toEqual([50, 15]);
    expect(guessHome("", 300)).toEqual([20, -75]);
  });
  it("clamps lon to 180", () => {
    expect(guessHome("Etc/GMT", -900)[1]).toBe(180);
    expect(guessHome("Etc/GMT", 900)[1]).toBe(-180);
  });
});

describe("latLonToUnit", () => {
  it("matches the sphere uv convention", () => {
    const p = latLonToUnit(0, -180);
    expect(p.x).toBeCloseTo(-1);
    expect(p.y).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(0);
    expect(latLonToUnit(90, 0).y).toBeCloseTo(1);
  });
  it("has unit length", () => {
    for (const [a, o] of [[13, 100], [-40, 170], [77, -33], [0, 0]]) {
      const p = latLonToUnit(a, o);
      expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(1);
    }
  });
});
