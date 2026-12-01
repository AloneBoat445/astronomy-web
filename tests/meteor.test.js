import { describe, it, expect } from "vitest";
import { pickWord, scoreForWord, step, typeChar, createState, cancelTarget } from "../src/games/meteor/logic.js";
import { labelY, isInteractive, newChars, hashWord, meteorShape } from "../src/games/meteor/view.js";

// rng แบบกำหนดผลได้ เพื่อให้เทสต์ซ้ำได้
function seq(...vals) { let i = 0; return () => vals[i++ % vals.length]; }
function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const meteor = (word, y = 0.2, typed = 0) => ({ word, y, typed, x: 0.5, speed: 0.1 });
const withMeteors = (...m) => ({ ...createState(), meteors: m });

describe("pickWord", () => {
  it("pickWord returns a word not in used", () => {
    const r = mulberry(1);
    const used = new Set();
    for (let i = 0; i < 20; i++) {
      const w = pickWord(1, used, r);
      expect(used.has(w)).toBe(false);
      used.add(w);
    }
  });

  it("harder levels pick longer words", () => {
    const avg = (level) => {
      const r = mulberry(7); let sum = 0;
      for (let i = 0; i < 200; i++) sum += pickWord(level, new Set(), r).length;
      return sum / 200;
    };
    expect(avg(6)).toBeGreaterThan(avg(1) + 1.5);
  });

  it("returns lowercase letters only", () => {
    const r = mulberry(3);
    for (let i = 0; i < 50; i++) expect(pickWord(1 + (i % 8), new Set(), r)).toMatch(/^[a-z]+$/);
  });

  it("still returns a word when every word is used", () => {
    const r = mulberry(2); const used = new Set();
    for (let i = 0; i < 500; i++) used.add(pickWord(1, used, r));
    expect(typeof pickWord(1, used, r)).toBe("string");
  });
});

describe("scoreForWord", () => {
  it("scoreForWord grows with word length", () => {
    expect(scoreForWord("nebula", 0)).toBeGreaterThan(scoreForWord("sun", 0));
  });
  it("gives a bonus for destroying meteors early and never goes negative", () => {
    expect(scoreForWord("star", 5000)).toBeGreaterThan(scoreForWord("star", 0));
    expect(scoreForWord("star", -999)).toBe(scoreForWord("star", 0));
  });
});

describe("typeChar", () => {
  it("typeChar advances the targeted meteor and destroys it on the last letter", () => {
    let s = withMeteors(meteor("sun"), meteor("moon"));
    s = typeChar(s, "s");
    expect(s.meteors[0].typed).toBe(1);
    s = typeChar(s, "u");
    s = typeChar(s, "n");
    expect(s.meteors.map((m) => m.word)).toEqual(["moon"]);
    expect(s.score).toBeGreaterThan(0);
    expect(s.destroyed).toBe(1);
  });

  it("keeps typing the meteor already started", () => {
    let s = withMeteors(meteor("star"), meteor("sun", 0.9));
    s = typeChar(s, "s"); // lowest meteor (sun) is closest to the ground -> chosen first
    expect(s.meteors[1].typed).toBe(1);
    s = typeChar(s, "u");
    expect(s.meteors[1].typed).toBe(2);
    expect(s.meteors[0].typed).toBe(0);
  });

  it("typeChar is case-insensitive and ignores non-letters", () => {
    let s = withMeteors(meteor("sun"));
    s = typeChar(s, "S");
    expect(s.meteors[0].typed).toBe(1);
    const before = s;
    expect(typeChar(s, "Backspace")).toBe(before);
    expect(typeChar(s, "1")).toBe(before);
    expect(typeChar(s, "ส")).toBe(before);
    expect(typeChar(s, "")).toBe(before);
  });

  it("a wrong key does not change state", () => {
    const s = withMeteors(meteor("sun", 0.2, 1));
    expect(typeChar(s, "x")).toBe(s);
    const none = withMeteors(meteor("moon"));
    expect(typeChar(none, "z")).toBe(none);
  });

  it("does nothing after game over", () => {
    const s = { ...withMeteors(meteor("sun")), over: true };
    expect(typeChar(s, "s")).toBe(s);
  });
});

describe("step", () => {
  it("moves meteors down by speed * time", () => {
    const s = step(withMeteors(meteor("sun", 0.2)), 1000, seq(0.5));
    expect(s.meteors[0].y).toBeCloseTo(0.3);
  });

  it("step removes a life when a meteor passes the bottom", () => {
    const s = step(withMeteors(meteor("sun", 0.99)), 200, seq(0.5));
    expect(s.lives).toBe(2);
    expect(s.meteors.find((m) => m.word === "sun")).toBeUndefined();
  });

  it("lives 0 sets over true", () => {
    let s = { ...withMeteors(meteor("sun", 0.99)), lives: 1 };
    s = step(s, 200, seq(0.5));
    expect(s.lives).toBe(0);
    expect(s.over).toBe(true);
    expect(step(s, 1000, seq(0.5))).toBe(s);
  });

  it("spawns new meteors over time and levels up after destroying words", () => {
    let s = createState();
    s = step(s, 50, mulberry(4));
    expect(s.meteors.length).toBe(1);
    s = { ...s, destroyed: 8 };
    s = step(s, 10, mulberry(4));
    expect(s.level).toBe(2);
  });

  it("clamps very large time steps (tab was hidden)", () => {
    const s = step(withMeteors(meteor("sun", 0.2)), 60000, seq(0.5));
    expect(s.lives).toBe(3);
  });
});

describe("cancelTarget", () => {
  it("drops the current target so another meteor can be chosen", () => {
    let s = withMeteors(meteor("star"), meteor("sun", 0.9));
    s = typeChar(s, "s");
    s = cancelTarget(s);
    expect(s.meteors.every((m) => m.typed === 0)).toBe(true);
    s = typeChar(s, "s");
    expect(s.meteors[1].typed).toBe(1);
  });
  it("returns the same state when nothing is targeted", () => {
    const s = withMeteors(meteor("sun"));
    expect(cancelTarget(s)).toBe(s);
  });
});

describe("labelY", () => {
  it("puts the word under the meteor normally", () => {
    expect(labelY(100, 15, 600)).toBe(135);
  });
  it("keeps the word visible near the bottom of the screen", () => {
    expect(labelY(590, 15, 600)).toBeLessThanOrEqual(600 - 8);
    expect(labelY(590, 15, 600)).toBeLessThan(590);
  });
});

describe("isInteractive", () => {
  const el = (match) => ({ closest: (sel) => (match && sel.includes(match) ? {} : null) });
  it("is true for links, buttons and form fields", () => {
    expect(isInteractive(el("a"))).toBe(true);
    expect(isInteractive(el("button"))).toBe(true);
  });
  it("is false for the page body or missing targets", () => {
    expect(isInteractive(el(null))).toBe(false);
    expect(isInteractive(null)).toBe(false);
    expect(isInteractive({})).toBe(false);
  });
});

describe("newChars", () => {
  it("returns only what was added since last input (Android composition)", () => {
    expect(newChars("", "e")).toBe("e");
    expect(newChars("e", "ec")).toBe("c");
    expect(newChars("ec", "ecl")).toBe("l");
  });
  it("returns the whole value when it does not extend the previous one", () => {
    expect(newChars("ecl", "x")).toBe("x");
    expect(newChars("abc", "")).toBe("");
  });
});

describe("hashWord / meteorShape", () => {
  it("gives the same rock shape for the same word", () => {
    expect(hashWord("comet")).toBe(hashWord("comet"));
    expect(hashWord("comet")).not.toBe(hashWord("orbit"));
    expect(meteorShape(hashWord("comet"), 12)).toEqual(meteorShape(hashWord("comet"), 12));
  });
  it("makes a bumpy but round-ish outline", () => {
    const s = meteorShape(hashWord("asteroid"), 14);
    expect(s).toHaveLength(14);
    expect(Math.min(...s)).toBeGreaterThanOrEqual(0.72);
    expect(Math.max(...s)).toBeLessThanOrEqual(1.08);
    expect(new Set(s.map((v) => v.toFixed(3))).size).toBeGreaterThan(5);
  });
});
