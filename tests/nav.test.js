import { describe, it, expect } from "vitest";
import { navItems } from "../src/lib/nav.js";

describe("navItems", () => {
  it("nav has unique hrefs and starts with Home", () => {
    expect(navItems[0].label).toBe("Home");
    const hrefs = navItems.map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("lists the six sections in order", () => {
    expect(navItems.map((i) => i.label)).toEqual([
      "Home", "Explore", "News", "Games", "About", "Credits",
    ]);
  });

  it("map stays hidden in phase 1", () => {
    expect(navItems.some((i) => i.href === "/map/")).toBe(false);
  });
});
