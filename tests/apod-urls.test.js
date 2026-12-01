import { describe, it, expect } from "vitest";
import { apodUrls } from "../src/lib/apod.js";

describe("apodUrls", () => {
  it("tries today first, then the 3 previous days (UTC)", () => {
    const urls = apodUrls("KEY", new Date("2026-12-01T03:00:00Z"));
    expect(urls).toEqual([
      "https://api.nasa.gov/planetary/apod?api_key=KEY",
      "https://api.nasa.gov/planetary/apod?api_key=KEY&date=2026-11-30",
      "https://api.nasa.gov/planetary/apod?api_key=KEY&date=2026-11-29",
      "https://api.nasa.gov/planetary/apod?api_key=KEY&date=2026-11-28",
    ]);
  });
  it("handles month and year boundaries", () => {
    expect(apodUrls("K", new Date("2027-01-01T00:00:00Z"))[1]).toContain("date=2026-12-31");
  });
});
