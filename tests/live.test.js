import { describe, it, expect } from "vitest";
import { upcomingOnly, notPassed } from "../src/lib/live.js";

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
