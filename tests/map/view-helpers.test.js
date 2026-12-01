import { describe, it, expect } from "vitest";
import { toWorld, dirFrom, azEl, fitDistance, overviewDist, dist3 } from "../../src/map/frame.js";
import {
  fitRadius, drawRadius, arrivalDist, moonDrawDist, moonLongitude, moonOffset,
  bodyPos, distanceFromEarthKm, orbitPoints, MOON_KM, VISITOR_R,
} from "../../src/map/bodies.js";
import { declutter, labelPriority, labelSpots } from "../../src/map/declutter.js";
import { parseHash, hashFor } from "../../src/map/route.js";
import { cardInfo, JPL_POS, JPL_SBDB } from "../../src/map/card.js";
import { findDestination, DESTINATIONS } from "../../src/map/search.js";
import { PLANETS } from "../../src/map/data/planets.js";
import { AU_KM } from "../../src/map/units.js";

const D = new Date("2026-12-01T00:00:00Z");

describe("frame", () => {
  it("maps ecliptic north (z) to world up (y) and keeps lengths", () => {
    expect(toWorld({ x: 1, y: 2, z: 3 })).toEqual({ x: 1, y: 3, z: -2 });
    const p = { x: 0.3, y: -4, z: 1.2 };
    expect(dist3(toWorld(p), { x: 0, y: 0, z: 0 })).toBeCloseTo(Math.hypot(0.3, 4, 1.2), 12);
  });
  it("dirFrom and azEl are inverses and give unit vectors", () => {
    for (const [az, el] of [[0, 0], [1, 0.4], [-2, -0.3], [3, 1.2]]) {
      const d = dirFrom(az, el);
      expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 12);
      const back = azEl(d);
      expect(back.az).toBeCloseTo(az, 10);
      expect(back.el).toBeCloseTo(el, 10);
    }
    expect(dirFrom(0, Math.PI / 2).y).toBeCloseTo(1, 12);
  });
  it("fitDistance grows on narrow screens and with radius", () => {
    const wide = fitDistance(31, 50, 16 / 9, 25);
    const tall = fitDistance(31, 50, 0.5, 25);
    expect(tall).toBeGreaterThan(wide);
    expect(fitDistance(62, 50, 1, 25)).toBeCloseTo(2 * fitDistance(31, 50, 1, 25), 9);
    // 90° fov, ภาพจัตุรัส, มองจากระนาบ: ด้านข้างพอดี R
    expect(fitDistance(10, 90, 1, 0, 1)).toBeCloseTo(10, 9);
  });
});

describe("bodies", () => {
  it("draw radius follows fitRadius, Sun arrives at 2 AU", () => {
    expect(drawRadius(findDestination("mars"))).toBeCloseTo(fitRadius(3396), 12);
    expect(drawRadius(findDestination("oumuamua"))).toBe(VISITOR_R);
    expect(arrivalDist(findDestination("sun"))).toBe(2);
    expect(arrivalDist(findDestination("mars"))).toBeCloseTo(8 * fitRadius(3396), 12);
  });
  it("draws the Moon well outside Earth", () => {
    const e = fitRadius(6378), m = fitRadius(1740);
    expect(moonDrawDist()).toBeGreaterThan(e + m);
    const o = moonOffset(D, moonDrawDist());
    expect(Math.hypot(o.x, o.y, o.z)).toBeCloseTo(moonDrawDist(), 12);
  });
  it("moon longitude moves ~13.18°/day and stays in 0..2π", () => {
    const a = moonLongitude(D), b = moonLongitude(new Date(D.getTime() + 864e5));
    const step = (((b - a) * 180) / Math.PI + 360) % 360;
    expect(step).toBeCloseTo(13.176, 2);
    for (const y of [1800, 1999, 2050]) {
      const L = moonLongitude(new Date(Date.UTC(y, 0, 1)));
      expect(L).toBeGreaterThanOrEqual(0);
      expect(L).toBeLessThan(2 * Math.PI);
    }
  });
  it("gives positions for every destination and null for unknown ids", () => {
    for (const d of DESTINATIONS) expect(bodyPos(d.id, D)).not.toBeNull();
    expect(bodyPos("pluto", D)).toBeNull();
    expect(bodyPos("sun", D)).toEqual({ x: 0, y: 0, z: 0 });
  });
  it("distance from Earth: Sun ~1 AU, Earth 0, Moon average", () => {
    const s = distanceFromEarthKm("sun", D) / AU_KM;
    expect(s).toBeGreaterThan(0.98);
    expect(s).toBeLessThan(1.02);
    expect(distanceFromEarthKm("earth", D)).toBe(0);
    expect(distanceFromEarthKm("moon", D)).toBe(MOON_KM);
    expect(Number.isNaN(distanceFromEarthKm("pluto", D))).toBe(true);
  });
  it("orbit loop has n points at the orbit's radius", () => {
    const mars = PLANETS.find((p) => p.id === "mars");
    const pts = orbitPoints(mars.el, D, 256);
    expect(pts).toHaveLength(256);
    for (const p of pts) {
      const r = Math.hypot(p.x, p.y, p.z);
      expect(r).toBeGreaterThan(1.38);
      expect(r).toBeLessThan(1.67);
    }
    // ปิดวง: จุดถัดจากจุดสุดท้าย ≈ จุดแรก
    const gap = Math.hypot(pts[0].x - pts[255].x, pts[0].y - pts[255].y);
    expect(gap).toBeLessThan(0.06);
  });
});

describe("declutter", () => {
  const box = (id, x, pri) => ({ id, spots: [{ x, y: 0 }], w: 40, h: 14, pri });
  it("ranks sun > planet > moon > visitor", () => {
    const ks = ["star", "planet", "moon", "visitor"].map(labelPriority);
    expect([...ks].sort((a, b) => a - b)).toEqual(ks);
    expect(labelPriority("nebula")).toBeGreaterThan(labelPriority("visitor"));
  });
  it("hides lower-priority overlaps, keeps separate ones", () => {
    const out = declutter([box("moon", 10, 2), box("earth", 0, 1), box("mars", 200, 1)]);
    expect([...out.keys()].sort()).toEqual(["earth", "mars"]);
    expect(out.get("mars")).toEqual({ x: 200, y: 0 });
  });
  it("selected label always wins, hidden items are skipped", () => {
    const out = declutter([box("earth", 0, 1), box("moon", 10, 2)], "moon");
    expect([...out.keys()]).toEqual(["moon"]);
    const out2 = declutter([{ ...box("sun", 0, 0), show: false }, box("venus", 5, 1)]);
    expect([...out2.keys()]).toEqual(["venus"]);
  });
  it("tries the next spot when the first one is taken or off screen", () => {
    const a = { id: "sun", spots: [{ x: 0, y: 0 }], w: 40, h: 14, pri: 0 };
    const b = { id: "earth", spots: [{ x: 10, y: 0 }, { x: 0, y: 30 }], w: 40, h: 14, pri: 1 };
    expect(declutter([a, b]).get("earth")).toEqual({ x: 0, y: 30 });
    // ขวาหลุดจอ → ไปซ้าย
    const s = labelSpots(380, 100, 4, 60, 16);
    const out = declutter([{ id: "neptune", spots: s, w: 60, h: 16, pri: 1 }], null, 390, 800);
    expect(out.get("neptune").x + 60).toBeLessThanOrEqual(380);
  });
  it("avoids blocked areas such as other bodies' dots", () => {
    const out = declutter([box("venus", 0, 1)], null, Infinity, Infinity, [{ x: 20, y: 2, w: 6, h: 6 }]);
    expect(out.size).toBe(0);
  });
  it("labelSpots gives right, left, above, below around the body", () => {
    const [r, l, t, b] = labelSpots(100, 100, 10, 40, 14, 6);
    expect(r).toEqual({ x: 116, y: 93 });
    expect(l).toEqual({ x: 44, y: 93 });
    expect(t).toEqual({ x: 80, y: 70 });
    expect(b).toEqual({ x: 80, y: 116 });
  });
});

describe("route", () => {
  it("reads #/map/<id> and rejects anything else", () => {
    expect(parseHash("#/map/jupiter")).toBe("jupiter");
    expect(parseHash("#/map/3i-atlas/")).toBe("3i-atlas");
    expect(parseHash("#/map/Mars")).toBe("mars");
    for (const h of ["", "#", "#/map/", "#/map/a/b", "#mars", null, "#/map/<x>"]) expect(parseHash(h)).toBeNull();
    expect(hashFor("mars")).toBe("#/map/mars");
  });
});

describe("card", () => {
  it("shows distance for the clock date with JPL as a source", () => {
    const c = cardInfo(findDestination("mars"), D);
    const dist = c.rows.find((r) => r.key === "dist");
    expect(dist.value).toMatch(/AU$/);
    expect(dist.note).toBe("on Dec 1, 2026");
    expect(c.rows.find((r) => r.key === "radius").value).toBe("3,396 km");
    expect(c.sources.map((s) => s.url)).toContain(JPL_POS.url);
    expect(c.replay).toBe(false);
    expect(c.readMore).toBeNull();
  });
  it("distance changes with the date", () => {
    const a = cardInfo(findDestination("mars"), D).rows[0].value;
    const b = cardInfo(findDestination("mars"), new Date("2027-06-01T00:00:00Z")).rows[0].value;
    expect(a).not.toBe(b);
  });
  it("Earth and Moon need no computed-position source", () => {
    expect(cardInfo(findDestination("earth"), D).rows[0].value).toBe("You are here");
    const m = cardInfo(findDestination("moon"), D);
    expect(m.rows[0].value).toBe("384,400 km (average)");
    expect(m.note).toMatch(/not to scale/);
    expect(m.sources.map((s) => s.url)).not.toContain(JPL_POS.url);
  });
  it("Moon note matches the scale mode", () => {
    const moon = findDestination("moon");
    expect(cardInfo(moon, D, null, false).note).toMatch(/not to scale/);
    expect(cardInfo(moon, D, null, true).note).toBe("Shown at its real size and distance.");
    expect(cardInfo(findDestination("mars"), D, null, true).note).toBeNull();
  });
  it("'Oumuamua: live eccentricity, replay, read more", () => {
    const c = cardInfo(findDestination("oumuamua"), D, { name: "x", eccentricity: 1.2 });
    expect(c.rows.find((r) => r.key === "live").value).toBe("1.200");
    expect(c.sources.map((s) => s.url)).toContain(JPL_SBDB.url);
    expect(c.replay).toBe(true);
    expect(c.readMore).toBe("/explore/oumuamua/");
  });
  it("handles pending live data and visitors without size", () => {
    const c = cardInfo(findDestination("oumuamua"), D, { pending: true });
    expect(c.rows.find((r) => r.key === "live").pending).toBe(true);
    expect(c.rows.find((r) => r.key === "radius")).toBeUndefined();
    const a = cardInfo(findDestination("3i-atlas"), D, { eccentricity: 1.2 });
    expect(a.rows.find((r) => r.key === "live")).toBeUndefined();
  });
  it("every destination builds a card with unique sources", () => {
    for (const d of DESTINATIONS) {
      const c = cardInfo(d, D);
      expect(c.sources.length).toBeGreaterThan(0);
      expect(new Set(c.sources.map((s) => s.url)).size).toBe(c.sources.length);
      expect(c.rows[0].value).not.toBe("—");
    }
  });
});

describe("overviewDist", () => {
  const ins = { l: 0, r: 0, t: 0, b: 0 };
  it("portrait needs a larger distance than landscape", () => {
    const land = overviewDist(31, 50, 844, 390, ins);
    const port = overviewDist(31, 50, 390, 844, ins);
    expect(port).toBeGreaterThan(land);
  });
  it("shrinks the free area by the insets", () => {
    const free = overviewDist(31, 50, 800, 600, ins);
    const cut = overviewDist(31, 50, 800, 600, { l: 300, r: 0, t: 0, b: 0 });
    expect(cut).toBeGreaterThan(free);
  });
});

describe("fallbackNote", () => {
  it("uses a different message when the context was lost", async () => {
    const { fallbackNote } = await import("../../src/map/view/fallback.js");
    expect(fallbackNote(false)).toMatch(/can't show the 3D map smoothly/);
    const lost = fallbackNote(true);
    expect(lost).toMatch(/paused by the browser/);
    expect(lost).not.toMatch(/smoothly/);
  });
});
