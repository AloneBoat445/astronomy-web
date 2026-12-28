import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { scanStyle } from "../src/lib/stylecheck.js";

const rules = (t, file = "x.astro") => scanStyle(t, { file }).map((v) => v.rule);

describe("scanStyle", () => {
  it("flags uppercase labels", () => expect(rules("<style>.a{text-transform: uppercase}</style>")).toContain("caps"));
  it("flags arrows in text but not in comments", () => {
    expect(rules('<a href="/x">See all →</a>')).toContain("arrow");
    expect(rules("// a → b\n/* c → d */\n<!-- e → f -->")).not.toContain("arrow");
  });
  it("does not treat https:// as a comment", () => expect(rules('<a href="https://x">Go →</a>')).toContain("arrow"));
  it("flags old fonts and colours", () => {
    expect(rules('<style>h1{font-family:"Space Grotesk"}</style>')).toContain("oldFont");
    expect(rules("<style>a{color:#38bdf8}</style>")).toContain("oldColor");
  });
  it("flags partial gradient text", () => expect(rules('<h1>The <span class="grad-text">x</span></h1>')).toContain("gradText"));
  it("flags hex only inside style blocks of .astro files", () => {
    expect(rules("<style>a{color:#fff}</style>")).toContain("hex");
    expect(rules("<script>const c = '#fff'</script>")).not.toContain("hex");
    expect(rules("a{color:#fff}", "src/styles/theme.css")).not.toContain("hex");
  });
  it("returns nothing for clean text", () => expect(rules("<style>a{color:var(--ember)}</style>")).toEqual([]));
});

// ไฟล์ที่ย้ายเข้าธีมใหม่แล้ว ต้องสะอาดตลอด
const CLEAN = [
  "src/styles/theme.css", "src/layouts/Base.astro",
  "src/components/Nav.astro", "src/components/Hero.astro", "src/components/TopicCard.astro",
  "src/components/ApodCard.astro", "src/pages/index.astro",
  "src/layouts/Article.astro", "src/components/LiveData.astro", "src/components/Media.astro",
  "src/components/SbdbPanel.astro", "src/components/ScaleLevel.astro", "src/pages/about.astro",
  "src/pages/credits.astro", "src/pages/scale.astro", "src/pages/explore/index.astro",
  "src/pages/explore/[slug].astro", "src/pages/news/index.astro", "src/pages/news/[slug].astro",
  "src/pages/games/index.astro", "src/pages/games/meteor.astro", "src/pages/games/slingshot.astro",
  "src/pages/map.astro", "src/map/view/ui.js",
  "src/pages/explore/falling-into-a-black-hole.astro", "src/story/fall/text.js", "src/lib/stories.js",
  "src/pages/explore/the-life-of-a-star.astro", "src/story/star/text.js", "src/story/story.css",
  "src/pages/404.astro", "src/components/home/TryShot.astro", "src/components/home/StoryPair.astro",
];

describe("migrated files stay clean", () => {
  for (const f of CLEAN) it(f, () => expect(scanStyle(readFileSync(f, "utf8"), { file: f })).toEqual([]));
});

describe("theme tokens", () => {
  const css = readFileSync("src/styles/theme.css", "utf8");
  it.each([["--void", "#07080b"], ["--plate", "#101217"], ["--edge", "#262a33"], ["--ink", "#ece6da"], ["--dust", "#9a9488"], ["--disc", "#e3a15c"], ["--on-disc", "#1a1206"], ["--blue", "#8fb0db"], ["--r-control", "2px"]])(
    "%s is %s", (k, v) => expect(css).toMatch(new RegExp(`${k}:\\s*${v}`)),
  );
  it("has no gradient text, glass blur or glow", () => {
    expect(css).not.toMatch(/background-clip:\s*text/);
    expect(css).not.toMatch(/backdrop-filter/);
  });
  it("reduced motion is handled", () => expect(css).toMatch(/prefers-reduced-motion/));
});

describe("nebula palette is gone", () => {
  it.each(["#0e0830", "#3a2a7a", "#ff6fb5", "#7b5cff"])("%s flagged as old", (c) =>
    expect(rules(`<style>a{color:${c}}</style>`)).toContain("oldColor"));
});

// เงา/เบลอ: ห้ามทุกแบบ ยกเว้น text-shadow รัศมี --void (0 0 Npx var(--void), ไม่เกิน 2 ชั้น) บนป้าย .m-label (แผนที่) และ .mk (แถบหน้าแรก) เท่านั้น
const HALO = /^0 0 \d+px var\(--void\)(\s*,\s*0 0 \d+px var\(--void\))?$/;
function shadowIssues(src) {
  const css = src.replace(/\/\*[\s\S]*?\*\//g, "");
  const bad = [];
  if (/box-shadow|backdrop-filter|drop-shadow/.test(css)) bad.push("box/backdrop/drop");
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const d of m[2].matchAll(/text-shadow\s*:\s*([^;}]*)/g)) {
      const onLabel = m[1].trim().split(",").every((x) => /^\.m-label\b|^\.orb :global\(\.mk\)$/.test(x.trim()));
      if (!onLabel || !HALO.test(d[1].trim())) bad.push(`text-shadow: ${d[1].trim()}`);
    }
  }
  if (/text-shadow/.test(css) && !/text-shadow\s*:/.test(css)) bad.push("text-shadow?");
  return bad;
}

// HUD เงียบ (เฟสภาพ): ป้ายไม่มีกล่อง, ไม่มีเงา/เบลอ, nav หน้าแผนที่จาง 55%
describe("quiet HUD styles", () => {
  const map = readFileSync("src/pages/map.astro", "utf8");
  const rule = (sel) => map.match(new RegExp(`\\n\\s*${sel.replace(/[.*]/g, "\\$&")}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
  it("labels are ring + text with no box", () => {
    const lb = rule(".m-label");
    expect(lb).not.toBe("");
    expect(lb).not.toMatch(/background:\s*rgba|border:\s*1px|border-radius|padding:\s*3px 8px/);
    expect(rule(".m-label::before")).toMatch(/width:\s*7px/);
  });
  it("no glow, shadow or blur on the map page", () => expect(shadowIssues(map)).toEqual([]));
  it("labels carry the void halo for legibility over the core", () =>
    expect(rule(".m-label")).toMatch(/text-shadow:\s*0 0 4px var\(--void\),\s*0 0 8px var\(--void\)/));
  describe("shadowIssues guard", () => {
    it("allows the void halo on .m-label", () =>
      expect(shadowIssues(".m-label { text-shadow: 0 0 4px var(--void), 0 0 8px var(--void); }")).toEqual([]));
    it("allows the void halo on the home strip's .mk labels", () =>
      expect(shadowIssues(".orb :global(.mk) { text-shadow: 0 0 4px var(--void), 0 0 8px var(--void); }")).toEqual([]));
    it("rejects a light-coloured text-shadow", () =>
      expect(shadowIssues(".m-label { text-shadow: 0 0 6px var(--disc); }")).not.toEqual([]));
    it("rejects the void halo on other selectors", () =>
      expect(shadowIssues(".hud { text-shadow: 0 0 4px var(--void); }")).not.toEqual([]));
    it("rejects offset or three-layer shadows", () => {
      expect(shadowIssues(".m-label { text-shadow: 1px 1px 4px var(--void); }")).not.toEqual([]);
      expect(shadowIssues(".m-label { text-shadow: 0 0 1px var(--void), 0 0 2px var(--void), 0 0 3px var(--void); }")).not.toEqual([]);
    });
    it("always rejects box-shadow, backdrop-filter, drop-shadow", () => {
      for (const d of ["box-shadow: 0 0 4px var(--void)", "backdrop-filter: blur(4px)", "filter: drop-shadow(0 0 4px var(--void))"])
        expect(shadowIssues(`.m-label { ${d}; }`)).not.toEqual([]);
    });
  });
  it("no glow, shadow or blur on the home page", () =>
    expect(shadowIssues(readFileSync("src/pages/index.astro", "utf8"))).toEqual([]));
  it("the map-page nav sits at 55% and comes back on hover or focus", () => {
    const nav = readFileSync("src/components/Nav.astro", "utf8");
    expect(nav).toMatch(/html\.fs\)\s*\.nav\s*\{[^}]*opacity:\s*\.55/);
    expect(nav).toMatch(/\.nav:hover[^{]*\.nav:focus-within|\.nav:focus-within[^{]*\.nav:hover/);
  });
});
