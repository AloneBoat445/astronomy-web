import { it, expect, describe } from "vitest";
import {
  planetLook, planetDrawR, systemDraw, lodDist, showDetail, glowSize, decorStars, overviewR, frameAu, LOD_K,
} from "../../src/map/sysdraw.js";
import { rng } from "../../src/map/rng.js";
import { systemLayout, EDGE_LY } from "../../src/map/stars.js";
import { SYSTEMS } from "../../src/map/search.js";
import { AU_PER_LY } from "../../src/map/units.js";
import { fitRadius, EARTH_KM } from "../../src/map/bodies.js";

const pl = (id, radiusEarth, orbitAu) => ({ id, name: `X ${id}`, radiusEarth, orbitAu, periodDays: 10 });
const sys = (planets, o = {}) => ({ id: "x", name: "X", star: { radiusSun: 0.3 }, planets, ...o });

describe("rng", () => {
  it("is seeded and in [0,1)", () => {
    const a = rng("s"), b = rng("s"), c = rng("t");
    const xs = Array.from({ length: 50 }, a);
    expect(xs).toEqual(Array.from({ length: 50 }, b));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(c()).not.toBe(xs[0]);
  });
});

describe("planetLook", () => {
  it("classes by radius: rocky ≤ 1.6, sub-Neptune ≤ 4, giant > 4", () => {
    expect(planetLook(1).cls).toBe("rocky");
    expect(planetLook(1.6).cls).toBe("rocky");
    expect(planetLook(1.61).cls).toBe("subneptune");
    expect(planetLook(4).cls).toBe("subneptune");
    expect(planetLook(4.01).cls).toBe("giant");
    expect(planetLook(null).cls).toBe("unknown");
    expect(planetLook(NaN).cls).toBe("unknown");
  });
  it("colours: rocky grey-brown, sub-Neptune cyan-blue, giant banded tan", () => {
    const ch = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
    const [r1, g1, b1] = ch(planetLook(1).color);
    expect(r1).toBeGreaterThanOrEqual(g1); expect(g1).toBeGreaterThanOrEqual(b1); // น้ำตาลเทา
    expect(r1 - b1).toBeLessThan(60); // ไม่อิ่มสีมาก
    const [r2, g2, b2] = ch(planetLook(3).color);
    expect(b2).toBeGreaterThan(r2); expect(g2).toBeGreaterThan(r2);
    const giant = planetLook(10);
    const [r3, , b3] = ch(giant.color);
    expect(r3).toBeGreaterThan(b3);
    expect(giant.bands).toBeGreaterThan(0);
    expect(planetLook(1).bands).toBe(0);
  });
});

describe("planetDrawR", () => {
  it("matches the solar fit size when there is room (Earth = fitRadius(Earth))", () => {
    expect(planetDrawR(1, 10)).toBeCloseTo(fitRadius(EARTH_KM), 12);
  });
  it("is monotonic in radiusEarth for a fixed gap", () => {
    const rs = [0.3, 0.7, 1, 1.6, 3, 10, 20].map((r) => planetDrawR(r, 1));
    for (let i = 1; i < rs.length; i++) expect(rs[i]).toBeGreaterThan(rs[i - 1]);
    const capped = [5, 10, 20].map((r) => planetDrawR(r, 0.05));
    for (let i = 1; i < capped.length; i++) expect(capped[i]).toBeGreaterThanOrEqual(capped[i - 1]);
  });
  it("uses a small default for unknown radius", () => {
    expect(planetDrawR(null, 10)).toBeCloseTo(planetDrawR(1, 10), 12);
    expect(planetDrawR(undefined, 10)).toBeGreaterThan(0);
  });
  it("stays below 0.4 of the gap", () => {
    expect(planetDrawR(13.8, 0.1)).toBeLessThanOrEqual(0.04 + 1e-12);
    expect(planetDrawR(1, 0.001)).toBeLessThan(0.001 / 2);
  });
});

describe("systemDraw", () => {
  it("gives every planet a size smaller than the gap to the star and neighbouring orbits", () => {
    for (const s of SYSTEMS) {
      const d = systemDraw(s);
      const L = systemLayout(s);
      expect(d.starR).toBe(L.starR);
      expect(d.planets.map((p) => p.id)).toEqual(L.orbits.map((o) => o.planetId));
      d.planets.forEach((p, i) => {
        const inner = i ? d.planets[i - 1] : null, outer = d.planets[i + 1];
        expect(p.drawAu - p.r).toBeGreaterThan(d.starR); // ไม่ชนดาว
        if (inner) expect(p.drawAu - p.r).toBeGreaterThan(inner.drawAu + inner.r); // ไม่ชนวงใน
        if (outer) expect(p.drawAu + p.r).toBeLessThan(outer.drawAu - outer.r);
        expect(p.r).toBeGreaterThan(0);
      });
    }
  });
  it("keeps planet sizes ordered by radius within a roomy system", () => {
    const d = systemDraw(sys([pl("a", 1, 1), pl("b", 10, 5), pl("c", 0.5, 25)]));
    const r = Object.fromEntries(d.planets.map((p) => [p.id, p.r]));
    expect(r.b).toBeGreaterThan(r.a); expect(r.a).toBeGreaterThan(r.c);
  });
  it("adds class/colour and the extent covers planets and companion", () => {
    const d = systemDraw(sys([pl("a", 1, 0.05), pl("b", 12, 3)]));
    expect(d.planets[1].cls).toBe("giant");
    const last = d.planets[1];
    expect(d.extent).toBeCloseTo(last.drawAu + last.r, 12);
    const pair = systemDraw(sys([], { companion: { name: "B", sepAu: 20, radiusSun: 0.9 } }));
    expect(pair.companion.offsetAu).toBe(20);
    expect(pair.extent).toBeCloseTo(20 + pair.companion.r, 12);
    const lone = systemDraw(sys([]));
    expect(lone.extent).toBe(lone.starR);
    expect(lone.planets).toEqual([]);
  });
  it("keeps planets clear of the companion", () => {
    const d = systemDraw(sys([pl("a", 20, 1)], { companion: { name: "B", sepAu: 1.3, radiusSun: 0.1 } }));
    const p = d.planets[0], c = d.companion;
    expect(Math.abs(c.offsetAu - p.drawAu)).toBeGreaterThan(p.r + c.r);
  });
});

describe("LOD", () => {
  it("lodDist scales with extent, in ly", () => {
    expect(lodDist(1)).toBeCloseTo(LOD_K / AU_PER_LY, 15);
    expect(lodDist(20)).toBeCloseTo(20 * lodDist(1), 15);
  });
  it("hides every system's details from the layer overview distance", () => {
    for (const s of SYSTEMS) expect(lodDist(systemDraw(s).extent)).toBeLessThan(0.2);
  });
  it("showDetail is true inside the threshold only", () => {
    expect(showDetail(lodDist(1) * 0.99, 1)).toBe(true);
    expect(showDetail(lodDist(1) * 1.01, 1)).toBe(false);
  });
  it("shows details at the framing distance (≈ 3× extent)", () => {
    for (const s of SYSTEMS) {
      const e = systemDraw(s).extent;
      expect(showDetail((4 * e) / AU_PER_LY, e)).toBe(true);
    }
  });
});

describe("frameAu", () => {
  it("frames a whole system, or a planet with its star", () => {
    const s = sys([pl("a", 1, 0.05), pl("b", 12, 3)]);
    const d = systemDraw(s);
    expect(frameAu(s, "x")).toBeCloseTo(d.extent, 12);
    expect(frameAu(s, "b")).toBeCloseTo(d.planets[1].drawAu + d.starR, 12);
    expect(frameAu(s, "nope")).toBeCloseTo(d.extent, 12);
  });
  it("leaves room around a star with nothing orbiting it", () => {
    const s = sys([]);
    expect(frameAu(s, "x")).toBeCloseTo(3 * systemDraw(s).starR, 12);
  });
});

describe("glowSize", () => {
  it("grows with radius and is bounded", () => {
    expect(glowSize(1)).toBeGreaterThan(glowSize(0.14));
    expect(glowSize(764)).toBeGreaterThan(glowSize(1.7));
    for (const r of [0, null, 0.01, 1, 1e4]) {
      expect(glowSize(r)).toBeGreaterThanOrEqual(0.025);
      expect(glowSize(r)).toBeLessThanOrEqual(0.07);
    }
  });
  it("halves when the system's details are shown", () => {
    expect(glowSize(1, true)).toBeCloseTo(glowSize(1) / 2, 12);
    expect(glowSize(764, false)).toBe(glowSize(764));
  });
});

describe("decorStars", () => {
  it("gives n seeded points within the layer, clear of the Sun", () => {
    const a = decorStars(400, "decor");
    expect(a).toHaveLength(400);
    expect(decorStars(400, "decor")).toEqual(a);
    for (const p of a) {
      const r = Math.hypot(p.x, p.y, p.z);
      expect(r).toBeLessThanOrEqual(EDGE_LY);
      expect(r).toBeGreaterThanOrEqual(3);
      expect(p.color).toBeGreaterThanOrEqual(0);
      expect(p.b).toBeGreaterThan(0); expect(p.b).toBeLessThanOrEqual(1);
    }
  });
});

describe("overviewR", () => {
  it("covers the nearest systems (≤ 15 ly) and leaves the far famous ones outside", () => {
    const R = overviewR(SYSTEMS);
    const far = Math.max(...SYSTEMS.filter((s) => !s.edge && s.distanceLy <= 15).map((s) => Math.hypot(s.pos.x, s.pos.y, s.pos.z)));
    expect(R).toBeGreaterThan(far);
    expect(R).toBeLessThan(EDGE_LY / 2);
    expect(overviewR([])).toBeGreaterThan(0);
  });
});
