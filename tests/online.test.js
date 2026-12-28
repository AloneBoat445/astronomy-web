import { describe, it, expect } from "vitest";
import { worldTop, beginPlay, sendScore } from "../src/lib/online.js";
import { publicName, cleanName } from "../src/lib/names.js";
import { maxScore } from "../src/games/meteor/limits.js";
import { createState, step, typeChar } from "../src/games/meteor/logic.js";

const json = (body, status = 200) => async () => Response.json(body, { status });

describe("online board from the browser", () => {
  it("returns null when the board is off, offline, or answers with a web page", async () => {
    expect(await worldTop("meteor", json({ error: "off" }, 503))).toBeNull();
    expect(await worldTop("meteor", async () => { throw new TypeError("offline"); })).toBeNull();
    expect(await worldTop("meteor", async () => new Response("<html>", { headers: { "content-type": "text/html" } }))).toBeNull();
    expect(await beginPlay("meteor", json({ error: "off" }, 503))).toBeNull();
  });
  it("drops broken rows", async () =>
    expect(await worldTop("meteor", json({ top: [{ name: "A", score: 5 }, { name: 1, score: 5 }, null] }))).toEqual([{ name: "A", score: 5 }]));
  it("sends nothing without a play, and passes refusals on", async () => {
    let calls = 0;
    expect(await sendScore({ game: "meteor", play: null, name: "A", score: 5 }, async () => { calls++; })).toBeNull();
    expect(calls).toBe(0);
    expect(await sendScore({ game: "meteor", play: "x", name: "A", score: 5 }, json({ error: "score not possible" }, 422))).toEqual({ error: "score not possible" });
  });
});

describe("names on the public board", () => {
  it("keeps normal names", () => { for (const n of ["Ann", "โบ๊ท", "Class 101", "🚀 Neil", "Pornchai", "Siriporn", "Nazim", "Sushi Tom", "Yoshi T", "สัสดี", "หีบ", "Ashita"]) expect(publicName(n)).toBe(n); });
  it("hides rude names, also when disguised", () => { for (const n of ["FUCK", "sh1t", "f.u.c.k", "S H I T", "big porn", "หี"]) expect(publicName(n)).toBe("Anon"); });
  it("removes invisible and direction-changing characters", () => expect(cleanName("A\u202eB\u200b\n")).toBe("AB"));
});

describe("maxScore", () => {
  it("is never below what a perfect player really gets", () => {
    for (const seed of [0, 0.3, 0.7, 0.999]) {
      let s = createState(), t = 0;
      while (t < 180000) {
        s = step(s, 16, () => seed);
        t += 16;
        while (s.meteors.length) { const m = s.meteors.find((x) => x.typed > 0) ?? s.meteors[0]; s = typeChar(s, m.word[m.typed]); }
        if (t % 8000 === 0) expect(s.score).toBeLessThanOrEqual(maxScore(t));
      }
      expect(s.score).toBeGreaterThan(1000);
    }
  });
});
