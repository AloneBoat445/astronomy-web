import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { pagePaths, sitemapXml } from "../src/lib/sitemap.js";

// ขนาดภาพ JPEG จากหัวไฟล์
function jpegSize(file) {
  const b = readFileSync(file);
  for (let i = 2; i < b.length;) {
    const mark = b[i + 1];
    if (mark >= 0xc0 && mark <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

describe("sitemap", () => {
  it("turns page files into addresses, without [slug] and 404", () =>
    expect(pagePaths(["./index.astro", "./games/index.astro", "./games/meteor.astro", "./explore/[slug].astro", "./404.astro"])).toEqual(["/", "/games/", "/games/meteor/"]));
  it("writes full links", () => expect(sitemapXml(["/map/"], new URL("https://a.test"))).toContain("<loc>https://a.test/map/</loc>"));
});

describe("pictures shown when a link is shared", () => {
  const pages = readdirSync("src", { recursive: true }).filter((f) => f.endsWith(".astro")).map((f) => readFileSync(`src/${f}`, "utf8")).join("\n");
  const used = [...new Set(pages.match(/\/share\/[\w-]+\.jpg/g))];
  it("exist and are 1200 x 630", () => {
    expect(used.length).toBeGreaterThanOrEqual(5);
    for (const f of used) { expect(existsSync(`public${f}`), f).toBe(true); expect(jpegSize(`public${f}`), f).toEqual([1200, 630]); }
  });
  it("every article cover exists", () => {
    for (const dir of ["topics", "news"]) for (const f of readdirSync(`src/content/${dir}`)) {
      const cover = readFileSync(`src/content/${dir}/${f}`, "utf8").match(/^cover: "(.+)"/m)[1];
      expect(existsSync(`public${cover}`), f).toBe(true);
    }
  });
});
