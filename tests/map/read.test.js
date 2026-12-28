// ลิงก์ระหว่างแผนที่กับบทความต้องไปถึงที่จริงทั้งสองทาง
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { ALL } from "../../src/map/search.js";
import { readLink } from "../../src/map/read.js";
import { cardInfo } from "../../src/map/card.js";
import { parseHash, routeId } from "../../src/map/route.js";

const files = ["news", "topics"].flatMap((d) => readdirSync(`src/content/${d}`).map((f) => [d, f, readFileSync(`src/content/${d}/${f}`, "utf8")]));

describe("map ↔ articles", () => {
  it("every Read more link on the map opens a page that exists", () => {
    const links = new Set(ALL.map(readLink).filter(Boolean));
    expect(links.size).toBeGreaterThan(8);
    for (const l of links) {
      const [, where, slug] = l.split("/");
      const ok = existsSync(`src/content/${where === "news" ? "news" : "topics"}/${slug}.md`) || existsSync(`src/pages/${where}/${slug}.astro`);
      expect(ok, l).toBe(true);
    }
  });
  it("cards of every layer carry the link", () => {
    const by = (id) => cardInfo(ALL.find((d) => d.id === id), new Date("2026-12-28"));
    expect(by("oumuamua").readMore).toBe("/explore/oumuamua/");
    expect(by("vela-pulsar").readMore).toBe("/explore/neutron-stars/");
    expect(by("lhs-1140-b").readMore).toBe("/news/lhs-1140-b-helium/");
    expect(by("laniakea").readMore).toBe("/explore/laniakea/");
    expect(by("vega").readMore).toBe(null);
  });
  it("every map link in an article leads to a place on the map", () => {
    let n = 0;
    for (const [, f, t] of files) for (const m of t.matchAll(/\/map\/(#\/map\/[a-z0-9-]+)/g)) {
      const id = parseHash(m[1]);
      n++;
      expect(routeId(id, ALL), `${f}: ${id}`).toBe(id);
    }
    expect(n).toBeGreaterThan(15);
  });
  it("every article has its video, its cover and at least two sources", () => {
    for (const [, f, t] of files) {
      for (const m of t.matchAll(/(?:cover|src|poster): "(\/media\/[^"]+)"/g)) expect(existsSync(`public${m[1]}`), `${f}: ${m[1]}`).toBe(true);
      expect([...t.matchAll(/url: "https:\/\//g)].length, f).toBeGreaterThan(1);
    }
  });
});
