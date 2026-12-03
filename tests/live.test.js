import { describe, it, expect } from "vitest";
import { upcomingOnly, notPassed, nearestPlanets } from "../src/lib/live.js";

const now = new Date("2026-12-05T12:00:00Z");

describe("upcomingOnly", () => {
  it("drops launches that already happened", () => {
    const list = [
      { name: "old", net: "2026-12-01T10:00:00Z" },
      { name: "soon", net: "2026-12-06T10:00:00Z" },
      { name: "bad", net: "not a date" },
    ];
    expect(upcomingOnly(list, now).map((l) => l.name)).toEqual(["soon"]);
  });
});

describe("notPassed", () => {
  it("keeps asteroid approaches from today onward", () => {
    const list = [
      { name: "a", date: "2026-12-04" },
      { name: "b", date: "2026-12-05" },
      { name: "c", date: "2026-12-07" },
    ];
    expect(notPassed(list, now).map((a) => a.name)).toEqual(["b", "c"]);
  });
});

describe("nearestPlanets", () => {
  it("works with old-shape data: sorted by distance, sliced, input untouched", () => {
    const list = [
      { name: "far b", distanceLy: 40, radiusEarth: 2 },
      { name: "near b", distanceLy: 4.24, radiusEarth: 1.07 },
      { name: "unknown b", distanceLy: null, radiusEarth: null },
      { name: "mid b", distanceLy: 10.5, radiusEarth: null },
    ];
    expect(nearestPlanets(list, 2).map((p) => p.name)).toEqual(["near b", "mid b"]);
    expect(nearestPlanets(list, 12).map((p) => p.name)).toEqual(["near b", "mid b", "far b", "unknown b"]);
    expect(list[0].name).toBe("far b");
  });
  it("lists planets of one star by name (Proxima Cen b before d)", () => {
    const list = [
      { name: "Proxima Cen d", distanceLy: 4.24, periodDays: 5.1 },
      { name: "Proxima Cen b", distanceLy: 4.24, periodDays: 11.2 },
    ];
    expect(nearestPlanets(list)[0].name).toBe("Proxima Cen b");
  });
});
