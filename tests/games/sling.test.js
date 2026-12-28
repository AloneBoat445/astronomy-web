import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { advance, bodyAt, fly, launch, sincos } from "../../src/games/sling/sim.js";
import { LEVELS } from "../../src/games/sling/levels.js";
import { levelScore, replay, speedOf } from "../../src/games/sling/rules.js";
import solutions from "./sling-solutions.json";

const perfect = () => solutions.map((s) => ({ ...s, n: 1 }));
const wins = (level, { angles = 90, powers = 6 } = {}) => {
  let won = 0;
  const period = Math.max(0, ...level.bodies.map((b) => b.orbit?.period ?? 0));
  for (let k = 0; k < (period ? 6 : 1); k++) for (let i = 0; i < angles; i++) for (let j = 0; j < powers; j++) {
    if (fly(level, (i / angles) * 2 * Math.PI, speedOf(level, 0.4 + (0.6 * j) / (powers - 1)), Math.round(k * period * 20)).end === "home") won++;
  }
  return won;
};

describe("levels", () => {
  it.each(LEVELS.map((l, i) => [l.name, i]))("%s can be won with all three stars", (_, i) => {
    const s = solutions[i], p = fly(LEVELS[i], s.a, speedOf(LEVELS[i], s.p), s.s);
    expect([p.end, p.got]).toEqual(["home", [true, true, true]]);
  });
  it("Slingshot needs a planet that moves: no shot works when it stands still or is gone", () => {
    const L = LEVELS.find((l) => l.name === "Slingshot"), [sun, planet] = L.bodies;
    expect(wins(L, { angles: 180 })).toBeGreaterThan(0);
    expect(wins({ ...L, bodies: [sun] }, { angles: 180 })).toBe(0);
    for (const step of [0, 330, 660, 990]) {
      const { x, y } = bodyAt(planet, step);
      expect(wins({ ...L, bodies: [sun, { ...planet, orbit: undefined, x, y }] })).toBe(0);
    }
  });
  it("The dark one needs the black hole", () => {
    const L = LEVELS.at(-1), rocks = { ...L, bodies: L.bodies.filter((b) => b.kind !== "hole") };
    for (let i = 0; i < 360; i++) for (let j = 0; j <= 20; j++) expect(fly(rocks, (i * Math.PI) / 180, speedOf(L, j / 20)).end).not.toBe("home");
  });
});

describe("the same shot gives the same flight everywhere", () => {
  it("uses no function that browsers round differently", () => {
    const code = readFileSync("src/games/sling/sim.js", "utf8").replace(/\/\/.*$/gm, "");
    expect(code).not.toContain("**");
    expect(code.match(/Math\.\w+/g).filter((f) => !["Math.sqrt", "Math.round"].includes(f))).toEqual([]);
  });
  it("sincos is right for any angle", () => {
    for (let a = -40; a < 40; a += 0.0371) { const [s, c] = sincos(a); expect(s).toBeCloseTo(Math.sin(a), 9); expect(c).toBeCloseTo(Math.cos(a), 9); }
  });
  it("survives being sent as JSON", () => expect(replay(JSON.parse(JSON.stringify(perfect())))).toEqual(replay(perfect())));
  it("keeps energy around a planet that stands still", () => {
    const b = { x: 800, y: 450, r: 20, mu: 1e7 }, L = { from: [800, 250], to: [0, 0], toR: 1, stars: [], bodies: [b] };
    const energy = (p) => (p.vx ** 2 + p.vy ** 2) / 2 - b.mu / Math.hypot(p.x - b.x, p.y - b.y);
    const p = launch(L, 0, 220, 0), before = energy(p);
    for (let i = 0; i < 1200; i++) advance(L, p);
    expect(p.end).toBeNull();
    expect(Math.abs(energy(p) / before - 1)).toBeLessThan(0.01);
  });
});

describe("score check by replay", () => {
  it("a perfect game is 12800 plus the time bonus", () => {
    const { score } = replay(perfect());
    expect(score).toBeGreaterThan(12800);
    expect(score).toBeLessThan(12800 + 8 * 100);
  });
  it("a quicker flight is worth a little more", () => {
    expect(levelScore(1, 3, 600) - levelScore(1, 3, 720)).toBe(10);
    expect(levelScore(1, 0, 5000)).toBe(1000);
  });
  it("counts tries and skipped levels", () => {
    const shots = perfect();
    shots[0].n = 3;
    shots[1] = null;
    const s = solutions[1], p = fly(LEVELS[1], s.a, speedOf(LEVELS[1], s.p), s.s);
    expect(replay(shots).score).toBe(replay(perfect()).score - 200 - levelScore(1, 3, p.step - p.start));
    expect(levelScore(50, 0, 5000)).toBe(400);
  });
  it("refuses shots that miss, wrong lengths and broken values", () => {
    const bad = (change) => { const s = perfect(); Object.assign(s[0], change); return replay(s); };
    expect(bad({ a: 0 })).toBeNull();
    for (const c of [{ n: 0 }, { n: 1.5 }, { p: 1.2 }, { p: "0.5" }, { p: NaN }, { s: -1 }, { s: 1e12 }, { a: 1e9 }, { a: null }]) expect(bad(c)).toBeNull();
    for (const v of [null, {}, [], perfect().slice(1), Array(8).fill(5)]) expect(replay(v)).toBeNull();
  });
});
