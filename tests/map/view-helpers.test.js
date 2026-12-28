import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { toWorld, dirFrom, azEl, fitDistance, overviewDist, dist3, sideAz, fitPoints, upMix, warpView } from "../../src/map/frame.js";
import { galView, galBasis, GAL_SIDE } from "../../src/map/galaxy-geom.js";
import {
  fitRadius, drawRadius, arrivalDist, moonDrawDist, moonLongitude, moonOffset,
  bodyPos, distanceFromEarthKm, orbitPoints, MOON_KM, VISITOR_R,
} from "../../src/map/bodies.js";
import { declutter, labelPriority, labelSpots, skyFlux } from "../../src/map/declutter.js";
import { parseHash, hashFor, routeId, layerOf } from "../../src/map/route.js";
import { cardInfo, JPL_POS, JPL_SBDB } from "../../src/map/card.js";
import { findDestination, DESTINATIONS, ALL, STAR_DESTS, GALAXY_DESTS } from "../../src/map/search.js";
import { galaxyDestinations } from "../../src/map/galaxy.js";
import { listGroups, layerGroup, SCALE_NAME, whereCard, scaleBar, slashKey } from "../../src/map/view/ui.js";
import { viewSpan, bhSpan, spanText, SPAN_UNIT } from "../../src/map/where.js";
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

describe("sideAz", () => {
  const ang = (az, off) => {
    const d = dirFrom(az, 0), l = Math.hypot(off.x, off.z);
    return (Math.acos((d.x * off.x + d.z * off.z) / l) * 180) / Math.PI;
  };
  it("puts the camera 75° from the direction to the object, on the side nearer the current az", () => {
    const off = { x: 1, y: 0.2, z: 1 };
    for (const az of [0, 1, 2, -2.5]) expect(ang(sideAz(off, az), off)).toBeCloseTo(75, 9);
    const base = Math.atan2(1, 1);
    expect(sideAz(off, base + 1)).toBeCloseTo(base + (75 * Math.PI) / 180, 12);
    expect(sideAz(off, base - 1)).toBeCloseTo(base - (75 * Math.PI) / 180, 12);
    expect(ang(sideAz(off, 0, 90), off)).toBeCloseTo(90, 9);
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
    expect(bodyPos("planet-nine", D)).toBeNull();
    expect(bodyPos("sun", D)).toEqual({ x: 0, y: 0, z: 0 });
  });
  it("distance from Earth: Sun ~1 AU, Earth 0, Moon average", () => {
    const s = distanceFromEarthKm("sun", D) / AU_KM;
    expect(s).toBeGreaterThan(0.98);
    expect(s).toBeLessThan(1.02);
    expect(distanceFromEarthKm("earth", D)).toBe(0);
    expect(distanceFromEarthKm("moon", D)).toBe(MOON_KM);
    expect(Number.isNaN(distanceFromEarthKm("planet-nine", D))).toBe(true);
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
  it("stars layer: anchor > named bundled stars > planet hosts (proper names first) > planets", () => {
    const f = (id) => labelPriority(findDestination(id, ALL));
    expect(f("solar-system")).toBeLessThan(f("sirius"));
    expect(Math.floor(f("sirius"))).toBe(Math.floor(f("alpha-centauri")));
    expect(Math.floor(f("betelgeuse"))).toBe(Math.floor(f("sirius")));
    expect(f("sirius")).toBeLessThan(f("proxima-centauri")); // ดาวรวมมาที่มีดาวเคราะห์ = กลุ่มดาวมีดาวเคราะห์
    expect(Math.floor(f("proxima-centauri"))).toBe(Math.floor(f("epsilon-eridani")));
    expect(Math.floor(f("epsilon-eridani"))).toBe(Math.floor(f("tau-ceti")));
    expect(f("epsilon-eridani")).toBeLessThan(f("lalande-21185"));
    expect(f("gj-1061")).toBeLessThan(f("gj-1061-b"));
    expect(f("lalande-21185")).toBeLessThan(f("proxima-cen-b"));
    // กลุ่มเดียวกัน: สว่างบนฟ้ากว่าได้ก่อน แต่ไม่ข้ามกลุ่ม
    expect(f("sirius")).toBeLessThan(f("alpha-centauri"));
    expect(f("alpha-centauri")).toBeLessThan(2);
    expect(f("epsilon-eridani")).toBeLessThan(f("proxima-centauri"));
    expect(f("proxima-centauri")).toBeLessThan(3);
    expect(Math.floor(f("gj-1061"))).toBe(3);
  });
  it("skyFlux: R²T⁴/d², 0 when a value is missing", () => {
    expect(skyFlux({ star: { radiusSun: 1, tempK: 5772 }, distanceLy: 1 })).toBeCloseTo(1, 12);
    expect(skyFlux({ star: { radiusSun: 2, tempK: 5772 }, distanceLy: 2 })).toBeCloseTo(1, 12);
    expect(skyFlux({ star: { radiusSun: null, tempK: 5772 }, distanceLy: 2 })).toBe(0);
    expect(skyFlux(null)).toBe(0);
    // วัตถุชั้นสุริยะยังเรียงแบบเดิม
    expect(labelPriority(findDestination("sun"))).toBe(labelPriority("star"));
    expect(labelPriority(findDestination("moon"))).toBe(labelPriority("moon"));
  });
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
  it("labelSpots can add four diagonal spots after the usual four", () => {
    expect(labelSpots(100, 100, 10, 40, 14, 6)).toHaveLength(4);
    const s = labelSpots(100, 100, 10, 40, 14, 6, true);
    expect(s).toHaveLength(8);
    expect(s.slice(0, 4)).toEqual(labelSpots(100, 100, 10, 40, 14, 6));
    const k = 16 * 0.7;
    expect(s[4]).toEqual({ x: 100 + k, y: 100 - k - 14 }); // ขวาบน
    expect(s[7]).toEqual({ x: 100 - k - 40, y: 100 + k }); // ซ้ายล่าง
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
  it("routeId: known ids, planet-like ids fall back to host then overview, others to the solar view", () => {
    expect(routeId("mars", ALL)).toBe("mars");
    expect(routeId("sun", ALL)).toBe("sun");
    expect(routeId("solar-system", ALL)).toBe("solar-system");
    expect(routeId("proxima-cen-b", ALL)).toBe("proxima-cen-b");
    expect(routeId("stars-overview", ALL)).toBe("stars-overview");
    expect(routeId("proxima-cen-z", ALL)).toBe("proxima-centauri"); // ดาวเคราะห์หายไป → ดาวแม่
    expect(routeId("does-not-exist-b", ALL)).toBe("stars-overview");
    expect(routeId("planet-nine", ALL)).toBeNull(); // แบบเฟส 1: ภาพรวมระบบสุริยะ
    expect(routeId(null, ALL)).toBeNull();
    expect(routeId("", ALL)).toBeNull();
  });
  it("layerOf: stars ids and the stars overview are in the stars layer; solar-system opens the solar overview", () => {
    expect(layerOf("mars", ALL)).toBe("solar");
    expect(layerOf("sun", ALL)).toBe("solar");
    expect(layerOf("solar-system", ALL)).toBe("solar");
    expect(layerOf("stars-overview", ALL)).toBe("stars");
    expect(layerOf("sirius", ALL)).toBe("stars");
    expect(layerOf("proxima-cen-b", ALL)).toBe("stars");
    expect(layerOf("planet-nine", ALL)).toBe("solar");
  });
});

// แผงเลื่อนไปกลุ่มของชั้นปัจจุบัน (ไม่ต้องเลื่อนผ่าน ~53 แถว)
describe("layerGroup", () => {
  const g = listGroups(ALL);
  it("galaxy layer panel shows the Milky Way group", () => {
    expect(g[layerGroup("galaxy")].title).toBe("Milky Way");
    expect(g[layerGroup("galaxy")].items.map((i) => i.id)).toContain("lmc");
  });
  it("stars layer → Nearby stars; solar → the top of the list", () => {
    expect(g[layerGroup("stars")].title).toBe("Nearby stars");
    expect(layerGroup("solar")).toBe(0);
    expect(layerGroup("nope")).toBe(0);
  });
});

describe("listGroups", () => {
  const g = listGroups(ALL);
  it("adds Nearby stars after Interstellar visitors, then the Milky Way", () => {
    expect(g.map((x) => x.title)).toEqual(["Star", "Planets", "Dwarf planets", "Moons", "Asteroids", "Comets", "Interstellar visitors", "Spacecraft", "Belts", "Nearby stars", "Milky Way", "Nebulae", "Star clusters", "Extreme stars", "Distant planets", "Local Group", "Nearby universe"]);
    const solar = g.slice(0, 9).flatMap((x) => x.items.map((i) => i.id));
    expect(solar.sort()).toEqual(DESTINATIONS.map((d) => d.id).sort());
  });
  it("lists systems by distance with their planets indented under them", () => {
    const n = g[9].items;
    expect(n.map((i) => i.id)).toEqual(STAR_DESTS.map((d) => d.id));
    expect(n[0]).toMatchObject({ id: "solar-system", sub: false });
    const sys = STAR_DESTS.filter((d) => d.system && d.kind !== "exoplanet");
    const dist = sys.map((d) => d.system.distanceLy);
    expect([...dist].sort((a, b) => a - b)).toEqual(dist);
    n.forEach((it, i) => {
      const d = STAR_DESTS[i];
      expect(it.sub).toBe(d.kind === "exoplanet");
      if (it.sub) {
        // อยู่ใต้ดาวแม่ของตัวเอง
        const host = STAR_DESTS.slice(0, i).reverse().find((x) => x.kind !== "exoplanet");
        expect(host.id).toBe(d.hostId);
      }
    });
  });
  it("lists the Milky Way by theme, and every destination of the layer appears once", () => {
    const n = g.slice(10, 15).flatMap((x) => x.items);
    expect(n.map((i) => i.id).sort()).toEqual(galaxyDestinations().map((d) => d.id).sort());
    expect(g[11].items.map((i) => i.id)).toContain("crab-nebula");
    expect(g[13].items.map((i) => i.id)).toContain("cygnus-x-1");
    expect(n.every((i) => i.sub === false)).toBe(true);
    // จุดหมาย galaxy ไม่หลุดไปอยู่กลุ่มอื่น
    const rest = g.slice(0, 10).flatMap((x) => x.items.map((i) => i.id));
    for (const d of GALAXY_DESTS) expect(rest).not.toContain(d.id);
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
  it("takes the camera elevation (default 25°): a steeper view of a disc needs more distance", () => {
    expect(overviewDist(31, 50, 800, 600, ins, 25)).toBe(overviewDist(31, 50, 800, 600, ins));
    expect(overviewDist(31, 50, 800, 600, ins, 60)).toBeCloseTo(fitDistance(31, 50, 800 / 600, 60), 9);
    expect(overviewDist(31, 50, 800, 600, ins, 60)).toBeGreaterThan(overviewDist(31, 50, 800, 600, ins));
  });
});

describe("fallbackId", () => {
  it("shows the routed card, the Sun for overviews and unknown ids", async () => {
    const { fallbackId } = await import("../../src/map/view/fallback.js");
    expect(fallbackId("sirius")).toBe("sirius");
    expect(fallbackId("proxima-cen-z")).toBe("proxima-centauri");
    expect(fallbackId("does-not-exist-b")).toBe("sun");
    expect(fallbackId("stars-overview")).toBe("sun");
    expect(fallbackId("planet-nine")).toBe("sun");
    expect(fallbackId(null)).toBe("sun");
    expect(fallbackId("solar-system")).toBe("solar-system");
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

describe("fitPoints", () => {
  // กล้องมองลงแกน -z (ทิศเป้า→กล้อง = +z), จอ 800×400, fov แนวตั้ง 90°
  const dir = { x: 0, y: 0, z: 1 };
  const none = { l: 0, r: 0, t: 0, b: 0 };
  // ฉายจุดลงจอ (px จากกลางจอ, y ลง) ตามระยะ + การเลื่อนที่ได้
  const px = (p, f, w = 800, h = 400, fov = 90) => {
    const ty = Math.tan((fov / 2) * Math.PI / 180), tx = ty * w / h;
    const dep = f.dist - p.z;
    return { x: (p.x / (dep * tx)) * w / 2 + f.x, y: (-p.y / (dep * ty)) * h / 2 + f.y };
  };
  it("a symmetric square fits its height with no shift", () => {
    const pts = [{ x: -1, y: -1, z: 0 }, { x: 1, y: 1, z: 0 }];
    const f = fitPoints(pts, dir, 90, 800, 400, none);
    expect(f.dist).toBeCloseTo(1, 4); // tan 45° = 1 → ขอบบน/ล่างพอดี
    expect(f.x).toBeCloseTo(0, 6);
    expect(f.y).toBeCloseTo(0, 6);
  });
  it("points below the target shift the picture up and keep everything inside the free box", () => {
    const pts = [{ x: 0, y: 1, z: 0 }, { x: 0, y: -3, z: 0 }];
    const box = { l: 100, r: 0, t: 60, b: 80 };
    const f = fitPoints(pts, dir, 90, 800, 400, box);
    expect(f.y).toBeLessThan(0); // ภาพเลื่อนขึ้น
    const ys = pts.map((p) => px(p, f).y + 200);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(60 - 0.5);
    expect(Math.max(...ys)).toBeLessThanOrEqual(400 - 80 + 0.5);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(400 - 60 - 80, 0); // พอดีความสูงว่าง
    expect(px(pts[0], f).x + 400).toBeCloseTo(100 + 700 / 2, 4); // กลางแนวนอนของกรอบว่าง
  });
  it("centre = true keeps the target mid-screen and shrinks to fit the free box", () => {
    const pts = [{ x: 0, y: 1, z: 0 }, { x: 0, y: -3, z: 0 }, { x: 2, y: 0, z: 0 }];
    const box = { l: 100, r: 0, t: 60, b: 80 };
    const f = fitPoints(pts, dir, 90, 800, 400, box, undefined, true);
    expect(f.x).toBe(0);
    expect(f.y).toBe(0);
    const s = pts.map((p) => px(p, f));
    for (const p of s) {
      expect(p.x + 400).toBeGreaterThanOrEqual(100 - 0.5);
      expect(p.y + 200).toBeGreaterThanOrEqual(60 - 0.5);
      expect(p.y + 200).toBeLessThanOrEqual(400 - 80 + 0.5);
    }
    // กลางจอ: ล่างสุดชิดกรอบล่าง (จุดล่างไกลกว่า) และไกลกว่าแบบเลื่อนภาพ
    expect(Math.max(...s.map((p) => p.y + 200))).toBeCloseTo(320, 0);
    expect(f.dist).toBeGreaterThan(fitPoints(pts, dir, 90, 800, 400, box).dist);
  });
  it("centre = true survives a box wider than half the screen", () => {
    const f = fitPoints([{ x: -1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }], dir, 90, 800, 400, { l: 500, r: 0, t: 0, b: 0 }, undefined, true);
    expect(Number.isFinite(f.dist)).toBe(true);
    expect(f.x).toBe(0);
  });
  it("takes perspective into account (nearer points spread more)", () => {
    const flat = fitPoints([{ x: 0, y: 2, z: 0 }, { x: 0, y: -2, z: 0 }], dir, 90, 800, 400, none);
    const near = fitPoints([{ x: 0, y: 2, z: 1 }, { x: 0, y: -2, z: 1 }], dir, 90, 800, 400, none);
    expect(near.dist).toBeCloseTo(flat.dist + 1, 4);
  });
  it("an up vector turns the frame: with up = +x a horizontal spread is bound by the height", () => {
    const pts = [{ x: -2, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }];
    const dflt = fitPoints(pts, dir, 90, 800, 400, none);
    const side = fitPoints(pts, dir, 90, 800, 400, none, { x: 1, y: 0, z: 0 });
    expect(dflt.dist).toBeCloseTo(1, 4); // กว้าง 4 / tx 2 / 2
    expect(side.dist).toBeCloseTo(2, 4); // สูง 4 / ty 1 / 2
    expect(fitPoints(pts, dir, 90, 800, 400, none, { x: 0, y: 1, z: 0 }).dist).toBeCloseTo(dflt.dist, 9);
  });
  it("a wide spread is bound by the width", () => {
    const f = fitPoints([{ x: -10, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }], dir, 90, 800, 400, none);
    expect(f.dist).toBeCloseTo(5, 4); // tx = 2 → 10 / 2
  });
});

// DOM จำลองเล็ก ๆ (ไม่มี jsdom): พอสำหรับ el() และ whereCard
function fakeDom() {
  class N {
    constructor(tag) { this.tagName = tag.toUpperCase(); this.attrs = {}; this.kids = []; this.on = {}; this.className = ""; this.hidden = false; this._t = ""; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    hasAttribute(k) { return k in this.attrs; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(t, f) { (this.on[t] ??= []).push(f); }
    click() { for (const f of this.on.click ?? []) f({ currentTarget: this }); }
    append(...c) { for (const k of c) this.kids.push(typeof k === "string" ? { text: k } : k); }
    replaceChildren(...c) { this.kids = []; this.append(...c); }
    get textContent() { return this.kids.length ? this.kids.map((k) => (k instanceof N ? k.textContent : k.text)).join("") : this._t; }
    set textContent(v) { this.kids = []; this._t = String(v); }
    get classList() {
      const set = () => new Set(this.className.split(" ").filter(Boolean));
      return {
        contains: (c) => set().has(c),
        add: (c) => { const s = set(); s.add(c); this.className = [...s].join(" "); },
        remove: (c) => { const s = set(); s.delete(c); this.className = [...s].join(" "); },
        toggle: (c, on) => { const s = set(); const v = on ?? !s.has(c); if (v) s.add(c); else s.delete(c); this.className = [...s].join(" "); return v; },
      };
    }
    all(fn, out = []) { for (const k of this.kids) if (k instanceof N) { if (fn(k)) out.push(k); k.all(fn, out); } return out; }
  }
  globalThis.document = { createElement: (t) => new N(t) };
  return () => { delete globalThis.document; };
}

describe("SCALE_NAME", () => {
  it("names the three layers", () => {
    expect(SCALE_NAME).toEqual({ solar: "Solar System scale", stars: "Stellar neighbourhood scale", galaxy: "Galactic scale", group: "Local Group scale", cosmos: "Supercluster scale" });
  });
});

describe("whereCard", () => {
  let off, picked, skips, w;
  const layerBtns = () => w.node.all((n) => n.attrs["data-layer"]);
  const cls = (c) => w.node.all((n) => n.classList.contains(c))[0];
  beforeEach(() => {
    off = fakeDom();
    picked = []; skips = 0;
    w = whereCard((id) => picked.push(id), () => skips++);
  });
  afterEach(() => off());
  it("lists the three layers and marks the current one with aria-current", () => {
    expect(layerBtns().map((b) => b.attrs["data-layer"])).toEqual(["solar", "stars", "galaxy", "group", "cosmos"]);
    w.set("stars");
    expect(layerBtns().map((b) => b.getAttribute("aria-current"))).toEqual([null, "true", null, null, null]);
    expect(cls("m-wsc").textContent).toContain("Stellar neighbourhood scale");
    expect(cls("m-wsc").textContent).toContain("Change scale");
  });
  it("open(true) shows the list, open(false) hides it", () => {
    const list = cls("m-wl");
    expect(list.hidden).toBe(true);
    w.open(true);
    expect(list.hidden).toBe(false);
    expect(cls("m-wsc").getAttribute("aria-expanded")).toBe("true");
    w.open(false);
    expect(list.hidden).toBe(true);
    cls("m-wsc").click(); // แถวสเกลสลับเปิด/ปิด
    expect(list.hidden).toBe(false);
  });
  it("a layer button calls onLayer and folds the list", () => {
    w.open(true);
    layerBtns()[2].click();
    expect(picked).toEqual(["galaxy"]);
    expect(cls("m-wl").hidden).toBe(true);
  });
  it("readout: label + value, Skip only while warping, null hides", () => {
    w.setReadout({ k: "Distance to Sagittarius A*", v: "2.4 AU" });
    expect(cls("m-wk").textContent).toBe("Distance to Sagittarius A*");
    expect(cls("m-wv").textContent).toBe("2.4 AU");
    expect(cls("m-wskip").hidden).toBe(true);
    w.setReadout({ k: "Mars · 1.5 AU", v: "0.3 AU travelled", skip: true });
    expect(cls("m-wskip").hidden).toBe(false);
    cls("m-wskip").click();
    expect(skips).toBe(1);
    w.setReadout(null);
    expect(cls("m-wk").hidden && cls("m-wv").hidden && cls("m-wskip").hidden).toBe(true);
  });
  it("span line shows text and hides on null", () => {
    w.setSpan("View spans 64 AU");
    expect(cls("m-ws").textContent).toBe("View spans 64 AU");
    expect(cls("m-ws").hidden).toBe(false);
    w.setSpan(null);
    expect(cls("m-ws").hidden).toBe(true);
  });
  it("scaleBar stays as an alias", () => expect(scaleBar).toBe(whereCard));
});

describe("view span", () => {
  it("is the visible width at the camera distance", () => {
    expect(viewSpan(10, 90, 200, 100)).toBeCloseTo(40, 9); // 2·10·tan45°·2
    expect(viewSpan(0, 50, 100, 100)).toBeNaN();
  });
  it("black hole width uses the shader focal scale", () => {
    // จอกว้าง 1600×900: base = 900 → กว้าง = d·1600/(2.2·900)
    expect(bhSpan(2.4, 1600, 900)).toBeCloseTo((2.4 * 1600) / (2.2 * 900), 9);
    expect(bhSpan(NaN, 1600, 900)).toBeNaN();
  });
  it("text keeps two significant digits; missing values give null", () => {
    expect(spanText(150123, "ly")).toBe("View spans 150,000 ly");
    expect(spanText(12.34, "AU")).toBe("View spans 12 AU");
    expect(spanText(0.634, "AU")).toBe("View spans 0.63 AU");
    expect(spanText(NaN, "AU")).toBeNull();
    expect(spanText(0, "ly")).toBeNull();
    expect(SPAN_UNIT).toEqual({ solar: "AU", stars: "ly", galaxy: "ly", group: "million ly", cosmos: "million ly", bh: "AU" });
    expect(spanText(3.62, "million ly")).toBe("View spans 3.6 million ly");
    expect(spanText(0.24, "million ly")).toBe("View spans 240,000 ly");
  });
});

describe("slashKey", () => {
  const ev = (o = {}) => ({ key: "/", ctrlKey: false, metaKey: false, altKey: false, target: { tagName: "CANVAS" }, ...o });
  it("opens search from the page", () => expect(slashKey(ev())).toBe(true));
  it("ignores other keys and modifiers", () => {
    expect(slashKey(ev({ key: "a" }))).toBe(false);
    expect(slashKey(ev({ ctrlKey: true }))).toBe(false);
    expect(slashKey(ev({ metaKey: true }))).toBe(false);
    expect(slashKey(ev({ altKey: true }))).toBe(false);
  });
  it("ignores typing in inputs, textareas and editable text", () => {
    expect(slashKey(ev({ target: { tagName: "INPUT" } }))).toBe(false);
    expect(slashKey(ev({ target: { tagName: "TEXTAREA" } }))).toBe(false);
    expect(slashKey(ev({ target: { tagName: "DIV", isContentEditable: true } }))).toBe(false);
  });
});

describe("upMix (camera up during a warp)", () => {
  const Y = { x: 0, y: 1, z: 0 };
  const A = toWorld({ x: 0, y: -0.868, z: 0.497 }); // ประมาณแกนดาราจักร (ห่าง 60°)
  const len = (v) => Math.hypot(v.x, v.y, v.z);
  const ang = (a, b) => Math.acos(Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / (len(a) * len(b))));
  it("ends at each up and turns evenly between them", () => {
    expect(ang(upMix(Y, A, 0), Y)).toBeLessThan(1e-9);
    expect(ang(upMix(Y, A, 1), A)).toBeLessThan(1e-9);
    const m = upMix(Y, A, 0.5);
    expect(len(m)).toBeCloseTo(1, 12);
    expect(ang(m, Y)).toBeCloseTo(ang(A, Y) / 2, 9);
    expect(ang(m, A)).toBeCloseTo(ang(A, Y) / 2, 9);
  });
  it("opposite ups turn about a perpendicular axis (no snap)", () => {
    const N = { x: 0, y: -1, z: 0 };
    const m = upMix(Y, N, 0.5);
    expect(len(m)).toBeCloseTo(1, 12);
    expect(Math.abs(m.y)).toBeLessThan(1e-9); // ครึ่งทาง = ตั้งฉาก
    expect(ang(upMix(Y, N, 0.25), Y)).toBeCloseTo(Math.PI / 4, 9);
    expect(ang(upMix(Y, N, 1), N)).toBeLessThan(1e-9);
  });
  it("clamps k and handles equal ups", () => {
    expect(ang(upMix(Y, A, -1), Y)).toBeLessThan(1e-9);
    expect(ang(upMix(Y, A, 2), A)).toBeLessThan(1e-9);
    expect(ang(upMix(Y, Y, 0.3), Y)).toBeLessThan(1e-9);
  });
});

describe("warpView (warp direction goes round the up pole, never over it)", () => {
  const len = (v) => Math.hypot(v.x, v.y, v.z);
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b)))));
  const GU = toWorld(galBasis()[2]);
  const Y = { x: 0, y: 1, z: 0 };
  // ทิศที่ห่าง up เป็นมุม p ที่มุมราบ a (ฐานใด ๆ ที่ตั้งฉาก up)
  const around = (up, p, a) => {
    const t = Math.abs(up.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: 1 };
    const e0 = { x: t.x - up.x * dot(t, up), y: t.y - up.y * dot(t, up), z: t.z - up.z * dot(t, up) };
    const l = len(e0), e = { x: e0.x / l, y: e0.y / l, z: e0.z / l };
    const f = { x: up.y * e.z - up.z * e.y, y: up.z * e.x - up.x * e.z, z: up.x * e.y - up.y * e.x };
    const c = Math.cos(a) * Math.sin(p), s = Math.sin(a) * Math.sin(p), u = Math.cos(p);
    return { x: up.x * u + e.x * c + f.x * s, y: up.y * u + e.y * c + f.y * s, z: up.z * u + e.z * c + f.z * s };
  };
  // มุมน้อยสุดระหว่างทิศกล้องกับ up ตลอดทาง
  const minPolar = (d0, d1, u0, u1) => {
    let m = Infinity;
    for (let i = 0; i <= 400; i++) {
      const v = warpView(d0, d1, u0, u1, i / 400);
      expect(len(v.dir)).toBeCloseTo(1, 9);
      m = Math.min(m, ang(v.dir, v.up));
    }
    return m;
  };
  it("ends exactly at both directions and ups", () => {
    const d0 = around(GU, 0.15, 4.6), d1 = galView(30, GAL_SIDE);
    const a = warpView(d0, d1, GU, Y, 0), b = warpView(d0, d1, GU, Y, 1);
    expect(ang(a.dir, d0)).toBeLessThan(1e-9);
    expect(ang(b.dir, d1)).toBeLessThan(1e-9);
    expect(ang(a.up, GU)).toBeLessThan(1e-9);
    expect(ang(b.up, Y)).toBeLessThan(1e-9);
  });
  it("galaxy top view (polar 0.15) → GAL_AE, every start azimuth: never dips toward the pole", () => {
    const d1 = galView(30, GAL_SIDE);
    for (let deg = 0; deg < 360; deg += 5) {
      const d0 = around(GU, 0.15, (deg * Math.PI) / 180);
      expect(minPolar(d0, d1, GU, GU)).toBeGreaterThan(0.15 - 1e-6);
    }
  });
  it("galaxy top view → stars layer (up blends to world up): never dips toward the up", () => {
    for (let deg = 0; deg < 360; deg += 5) {
      const d0 = around(GU, 0.15, (deg * Math.PI) / 180);
      const d1 = dirFrom((deg * 1.7 * Math.PI) / 180, 0.35); // ชั้นดาว: มุมเงยปกติ
      const p1 = ang(d1, Y);
      expect(minPolar(d0, d1, GU, Y)).toBeGreaterThan(Math.min(0.15, p1) - 1e-6);
    }
  });
  it("stars → galaxy and same-layer warps keep the old az/el path (world up)", () => {
    const d0 = dirFrom(0.3, 0.35), d1 = dirFrom(2.0, 0.6);
    for (const k of [0.25, 0.5, 0.75]) {
      const v = warpView(d0, d1, Y, Y, k);
      const ae = azEl(v.dir);
      expect(ae.el).toBeCloseTo(0.35 + 0.25 * k, 9);
      expect(ae.az).toBeCloseTo(0.3 + 1.7 * k, 9);
    }
    expect(minPolar(dirFrom(1, 0.4), galView(30, GAL_SIDE), Y, GU)).toBeGreaterThan(0.5);
  });
});
