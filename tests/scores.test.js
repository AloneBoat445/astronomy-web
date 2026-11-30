import { describe, it, expect } from "vitest";
import { cleanName, getTop, submitScore } from "../src/lib/scores.js";

// ที่เก็บข้อมูลจำลองแทน localStorage
function fakeStore() {
  const data = {};
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
}

describe("cleanName", () => {
  it("cleanName strips tags and trims to 12 chars", () => {
    expect(cleanName("<b>Neil</b>")).toBe("Neil");
    expect(cleanName("  <script>alert(1)</script>Ann  ")).toBe("alert(1)Ann");
    expect(cleanName("ABCDEFGHIJKLMNOP")).toBe("ABCDEFGHIJKL");
  });

  it("cleanName falls back to \"Anon\" when empty", () => {
    expect(cleanName("")).toBe("Anon");
    expect(cleanName("   ")).toBe("Anon");
    expect(cleanName("<i></i>")).toBe("Anon");
    expect(cleanName(undefined)).toBe("Anon");
  });

  it("cleanName keeps emoji whole and counts them as one char", () => {
    expect(cleanName("🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀")).toBe("🚀".repeat(12));
  });

  it("cleanName removes stray angle brackets", () => {
    expect(cleanName("a<b")).toBe("ab");
  });
});

describe("submitScore / getTop", () => {
  it("submitScore keeps top 10 sorted desc", () => {
    const s = fakeStore();
    for (let i = 1; i <= 12; i++) submitScore("meteor", `p${i}`, i * 10, s);
    const top = getTop("meteor", s);
    expect(top).toHaveLength(10);
    expect(top[0]).toEqual({ name: "p12", score: 120 });
    expect(top[9]).toEqual({ name: "p3", score: 30 });
  });

  it("submitScore returns the new top list", () => {
    const s = fakeStore();
    expect(submitScore("meteor", "Ann", 50, s)).toEqual([{ name: "Ann", score: 50 }]);
  });

  it("submitScore ignores NaN, negative and non-number scores", () => {
    const s = fakeStore();
    submitScore("meteor", "a", NaN, s);
    submitScore("meteor", "b", -5, s);
    submitScore("meteor", "c", "100", s);
    submitScore("meteor", "d", Infinity, s);
    expect(getTop("meteor", s)).toEqual([]);
  });

  it("keeps games separate", () => {
    const s = fakeStore();
    submitScore("meteor", "Ann", 5, s);
    expect(getTop("other", s)).toEqual([]);
    expect(s.data["aw:scores:meteor"]).toBeDefined();
  });

  it("getTop returns [] on corrupt JSON", () => {
    const s = fakeStore();
    s.setItem("aw:scores:meteor", "{not json");
    expect(getTop("meteor", s)).toEqual([]);
    s.setItem("aw:scores:meteor", JSON.stringify({ a: 1 }));
    expect(getTop("meteor", s)).toEqual([]);
  });

  it("getTop drops malformed entries from stored data", () => {
    const s = fakeStore();
    s.setItem("aw:scores:meteor", JSON.stringify([
      { name: "ok", score: 10 }, { name: "<b>x</b>", score: 5 }, { score: "9" }, null,
    ]));
    expect(getTop("meteor", s)).toEqual([{ name: "ok", score: 10 }, { name: "x", score: 5 }]);
  });

  it("getTop returns [] when store is undefined or throws", () => {
    expect(getTop("meteor", null)).toEqual([]);
    const bad = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
    expect(getTop("meteor", bad)).toEqual([]);
  });

  it("submitScore does not throw when setItem throws", () => {
    const s = fakeStore();
    s.setItem = () => { throw new Error("quota"); };
    expect(() => submitScore("meteor", "Ann", 10, s)).not.toThrow();
    expect(submitScore("meteor", "Ann", 10, s)).toEqual([{ name: "Ann", score: 10 }]);
  });
});
