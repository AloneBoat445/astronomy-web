import { describe, it, expect } from "vitest";
import { navItems } from "../src/lib/nav.js";

describe("navItems", () => {
  it("nav has unique hrefs and starts with Home", () => {
    expect(navItems[0].label).toBe("Home");
    const hrefs = navItems.map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("lists the seven sections in order", () => {
    expect(navItems.map((i) => i.label)).toEqual([
      "Home", "Explore", "Map", "News", "Games", "About", "Credits",
    ]);
  });

  it("Map links to /map/ right after Explore", () => {
    const i = navItems.findIndex((x) => x.href === "/map/");
    expect(navItems[i]).toEqual({ label: "Map", href: "/map/" });
    expect(navItems[i - 1].label).toBe("Explore");
  });
});
