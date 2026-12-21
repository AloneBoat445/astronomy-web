import { describe, it, expect } from "vitest";
import { SMALL } from "../../src/map/data/smallbodies.js";
import { MOONS } from "../../src/map/data/moons.js";
import { DESTINATIONS, findDestination, searchDestinations, ALL } from "../../src/map/search.js";
import { keplerPosition, smallPosition, smallOrbit } from "../../src/map/kepler.js";
import {
  bodyPos, drawRadius, arrivalDist, zoomLimits, satDrawDist, satOffset, distanceFromEarthKm,
} from "../../src/map/bodies.js";
import { cardInfo } from "../../src/map/card.js";
import { pickDot } from "../../src/map/frame.js";
import { labelPriority } from "../../src/map/declutter.js";
import { AU_KM } from "../../src/map/units.js";

const NEW = [
  "ceres", "pluto", "charon", "eris", "haumea", "makemake", "vesta", "bennu", "halley", "67p",
  "io", "europa", "ganymede", "callisto", "titan", "enceladus", "triton", "phobos", "deimos",
];
const DATES = [new Date("1986-02-09T00:00:00Z"), new Date("2000-01-01T12:00:00Z"), new Date("2026-12-21T00:00:00Z"), new Date("2061-07-28T00:00:00Z")];
const len = (p) => Math.hypot(p.x, p.y, p.z);

describe("keplerPosition (a, e, i, node, peri, M form)", () => {
  it("circular, zero tilt: r = a and M advances the angle", () => {
    const o = { a: 2, e: 0, i: 0, node: 0, peri: 0 };
    const p = keplerPosition(o, Math.PI / 2);
    expect(p.x).toBeCloseTo(0, 9); expect(p.y).toBeCloseTo(2, 9); expect(p.z).toBeCloseTo(0, 9);
  });
  it("perihelion at M = 0 is at distance a(1-e)", () => {
    const p = keplerPosition({ a: 10, e: 0.5, i: 30, node: 40, peri: 50 }, 0);
    expect(len(p)).toBeCloseTo(5, 9);
  });
  it("aphelion at M = pi is at distance a(1+e) and inclination lifts z", () => {
    const o = { a: 10, e: 0.5, i: 90, node: 0, peri: 90 };
    const p = keplerPosition(o, Math.PI);
    expect(len(p)).toBeCloseTo(15, 9);
    expect(Math.abs(p.z)).toBeCloseTo(15, 6);
  });
  it("smallPosition: M0 at epoch is honoured, mean motion from Gauss constant", () => {
    const o = { epoch: 2451545.0, a: 1, e: 0, i: 0, node: 0, peri: 0, M: 0 };
    const t0 = new Date("2000-01-01T12:00:00Z");
    const p0 = smallPosition(o, t0);
    expect(p0.x).toBeCloseTo(1, 6);
    const p1 = smallPosition(o, new Date(t0.getTime() + 365.25 * 864e5 / 4));
    expect(p1.y).toBeGreaterThan(0.99); // ~ หนึ่งในสี่รอบ (a = 1)
  });
  it("smallPosition with tp: at tp the body is at perihelion", () => {
    const o = { tp: 2446469.974, a: 17.9, e: 0.968, i: 162, node: 59.1, peri: 112 };
    const t = new Date((2446469.974 - 2440587.5) * 864e5);
    expect(len(smallPosition(o, t))).toBeCloseTo(17.9 * (1 - 0.968), 6);
  });
  it("high eccentricity (Halley, e = 0.968) solves for negative and positive M: r follows r = a(1 - e cos E)", () => {
    const o = { a: 17.9, e: 0.968, i: 0, node: 0, peri: 0 };
    for (let k = -170; k <= 170; k += 10) {
      const M = (k * Math.PI) / 180;
      const r = len(keplerPosition(o, M));
      // ตรวจกับสมการเคปเลอร์: ถ้า E ถูก ต้องได้ M = E - e sin E จาก r
      const cosE = (1 - r / o.a) / o.e;
      const E = Math.sign(M) * Math.acos(Math.max(-1, Math.min(1, cosE)));
      expect(E - o.e * Math.sin(E)).toBeCloseTo(M, 6);
    }
  });
  it("Halley's distance from the Sun rises smoothly to aphelion and falls again (no jumps between years)", () => {
    const o = SMALL.find((s) => s.id === "halley");
    let prev = len(smallPosition(o, new Date("2010-01-01T00:00:00Z")));
    for (let y = 2011; y <= 2040; y++) {
      const r = len(smallPosition(o, new Date(`${y}-01-01T00:00:00Z`)));
      expect(Math.abs(r - prev)).toBeLessThan(1.5); // ไม่เกินความเร็วสูงสุดใกล้จุดไกลสุด
      prev = r;
    }
  });
  it("smallOrbit samples a closed loop between perihelion and aphelion", () => {
    const o = SMALL.find((s) => s.id === "halley");
    const pts = smallOrbit(o, 128);
    expect(pts).toHaveLength(128);
    const r = pts.map(len);
    expect(Math.min(...r)).toBeCloseTo(o.a * (1 - o.e), 1);
    expect(Math.max(...r)).toBeLessThanOrEqual(o.a * (1 + o.e) + 1e-6);
    expect(Math.max(...r)).toBeGreaterThan(o.a * (1 + o.e) * 0.98);
  });
});

describe("data integrity", () => {
  it("every new destination exists, is solar layer, has sources and an id join", () => {
    for (const id of NEW) {
      const d = findDestination(id);
      expect(d, id).toBeTruthy();
      expect(d.layer).toBe("solar");
      expect(d.sources.length).toBeGreaterThan(0);
      for (const s of d.sources) expect(s.url).toMatch(/^https:\/\/(science\.nasa\.gov|ssd\.jpl\.nasa\.gov|ssd-api\.jpl\.nasa\.gov|nssdc\.gsfc\.nasa\.gov)\//);
      expect(d.facts.length).toBeGreaterThan(0);
      expect(d.facts.length).toBeLessThanOrEqual(2);
      expect(typeof d.type).toBe("string");
      const orbit = SMALL.find((s) => s.id === id) || MOONS.find((m) => m.id === id);
      expect(orbit, `orbit for ${id}`).toBeTruthy();
    }
  });
  it("ids are unique across all layers and every small body / moon has a destination", () => {
    const ids = ALL.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SMALL) expect(findDestination(s.id)).toBeTruthy();
    for (const m of MOONS) expect(findDestination(m.id)).toBeTruthy();
  });
  it("small-body elements are finite and cite JPL SBDB in sources", () => {
    for (const s of SMALL) {
      for (const k of ["a", "e", "i", "node", "peri"]) expect(Number.isFinite(s[k]), `${s.id}.${k}`).toBe(true);
      expect(s.e).toBeGreaterThanOrEqual(0); expect(s.e).toBeLessThan(1);
      expect(Number.isFinite(s.M) || Number.isFinite(s.tp)).toBe(true);
      const d = findDestination(s.id);
      expect(d.sources.some((x) => /ssd(-api)?\.jpl\.nasa\.gov/.test(x.url)), s.id).toBe(true);
    }
  });
  it("moons have parent, a (km), period and a real parent destination", () => {
    for (const m of MOONS) {
      expect(findDestination(m.parent)).toBeTruthy();
      expect(m.aKm).toBeGreaterThan(0);
      expect(m.P).toBeGreaterThan(0);
      expect(findDestination(m.id).kind).toBe("moon");
      expect(findDestination(m.id).parent).toBe(m.parent);
    }
  });
  it("kinds: dwarf / asteroid / comet / moon", () => {
    for (const id of ["ceres", "pluto", "eris", "haumea", "makemake"]) expect(findDestination(id).kind).toBe("dwarf");
    for (const id of ["vesta", "bennu"]) expect(findDestination(id).kind).toBe("asteroid");
    for (const id of ["halley", "67p"]) expect(findDestination(id).kind).toBe("comet");
  });
});

describe("positions", () => {
  it("small bodies: finite, inside [q, Q] from the Sun, at several dates", () => {
    for (const s of SMALL) for (const d of DATES) {
      const p = bodyPos(s.id, d);
      expect(Number.isFinite(p.x + p.y + p.z), s.id).toBe(true);
      const r = len(p);
      expect(r).toBeGreaterThanOrEqual(s.a * (1 - s.e) * 0.999);
      expect(r).toBeLessThanOrEqual(s.a * (1 + s.e) * 1.001);
    }
  });
  it("known anchor: Halley is near aphelion (~35 AU) in 2026 and back inside Jupiter's orbit in 2061", () => {
    expect(len(bodyPos("halley", new Date("2026-12-21T00:00:00Z")))).toBeGreaterThan(30);
    expect(len(bodyPos("halley", new Date("1986-02-09T00:00:00Z")))).toBeLessThan(1);
    // คาบที่ปัดเป็น 3 หลัก (27,700 วัน) ทำให้เลื่อนไปราว 3 เดือน → ยังอยู่ใกล้ดวงอาทิตย์ (< 3 AU)
    expect(len(bodyPos("halley", new Date("2061-07-28T00:00:00Z")))).toBeLessThan(3);
  });
  it("moons stay at their real distance from the planet (true positions)", () => {
    for (const m of MOONS) for (const d of DATES) {
      const p = bodyPos(m.id, d), q = bodyPos(m.parent, d);
      expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
      const off = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) * AU_KM;
      expect(off).toBeCloseTo(m.aKm, -1);
    }
  });
  it("moons move: period brings Io back to the same place", () => {
    const m = MOONS.find((x) => x.id === "io");
    const t0 = new Date("2026-12-21T00:00:00Z");
    const t1 = new Date(t0.getTime() + m.P * 864e5);
    const a = satOffset(m, t0, 1), b = satOffset(m, t1, 1);
    expect(b.x).toBeCloseTo(a.x, 6); expect(b.y).toBeCloseTo(a.y, 6);
    const h = satOffset(m, new Date(t0.getTime() + m.P * 432e5), 1);
    expect(h.x).toBeCloseTo(-a.x, 3);
  });
  it("Triton orbits retrograde (inclination > 90 deg in the source)", () => {
    const m = MOONS.find((x) => x.id === "triton");
    const t0 = new Date("2026-12-21T00:00:00Z"), t1 = new Date(t0.getTime() + 864e5 / 2);
    const a = satOffset(m, t0, 1), b = satOffset(m, t1, 1);
    expect(a.x * b.y - a.y * b.x).toBeLessThan(0); // หมุนตามเข็ม
    const io = MOONS.find((x) => x.id === "io");
    const c = satOffset(io, t0, 1), d = satOffset(io, t1, 1);
    expect(c.x * d.y - c.y * d.x).toBeGreaterThan(0);
  });
  it("distance from Earth is finite for every new destination", () => {
    for (const id of NEW) expect(Number.isFinite(distanceFromEarthKm(id, DATES[2])), id).toBe(true);
  });
});

describe("drawing rules for moons", () => {
  const planetR = (id, s) => drawRadius(findDestination(id), s);
  it("draw distance is outside the planet, ordered by real distance, and tends to the real one", () => {
    for (const m of MOONS) {
      const d0 = satDrawDist(m.id, 0), d1 = satDrawDist(m.id, 1);
      expect(d0).toBeGreaterThan(1.5 * planetR(m.parent, 0));
      expect(d0).toBeLessThan(10 * planetR(m.parent, 0));
      expect(d1).toBeCloseTo(m.aKm / AU_KM, 12);
    }
    const g = ["io", "europa", "ganymede", "callisto"].map((id) => satDrawDist(id, 0));
    expect([...g].sort((a, b) => a - b)).toEqual(g);
  });
  it("moon is drawn smaller than its planet, but visible", () => {
    for (const m of MOONS) {
      for (const s of [0, 1]) {
        const r = drawRadius(findDestination(m.id), s);
        expect(r).toBeGreaterThan(0);
        expect(r).toBeLessThan(planetR(m.parent, s));
      }
    }
  });
  it("arrival distance frames the moon together with its planet; zoom limits are sane", () => {
    for (const m of MOONS) for (const s of [0, 1]) {
      const d = findDestination(m.id);
      const a = arrivalDist(d, s);
      expect(a).toBeGreaterThan(satDrawDist(m.id, s));
      const [lo, hi] = zoomLimits(d, s, 40);
      expect(lo).toBeGreaterThan(0); expect(lo).toBeLessThan(a); expect(hi).toBeGreaterThan(a);
    }
  });
  it("small bodies are drawn with a finite positive radius in both modes", () => {
    for (const s of SMALL) for (const k of [0, 0.5, 1]) {
      const r = drawRadius(findDestination(s.id), k);
      expect(r).toBeGreaterThan(0); expect(Number.isFinite(r)).toBe(true);
      expect(arrivalDist(findDestination(s.id), k)).toBeGreaterThan(r);
    }
  });
  it("Pluto's arrival distance shows Charon", () => {
    expect(arrivalDist(findDestination("pluto"), 0)).toBeGreaterThan(2 * satDrawDist("charon", 0));
  });
});

describe("search and card", () => {
  it("finds by name and alias", () => {
    expect(searchDestinations("pluto")[0].id).toBe("pluto");
    expect(searchDestinations("halley")[0].id).toBe("halley");
    expect(searchDestinations("1P")[0].id).toBe("halley");
    expect(searchDestinations("churyumov")[0].id).toBe("67p");
    expect(searchDestinations("101955")[0].id).toBe("bennu");
    expect(searchDestinations("europa")[0].id).toBe("europa");
    expect(searchDestinations("4 vesta")[0].id).toBe("vesta");
  });
  it("card: sources include JPL data pages, notes for moons, radius row formats small values", () => {
    const date = DATES[2];
    const eu = cardInfo(findDestination("europa"), date, null, false);
    expect(eu.sources.some((s) => s.url.includes("sats/elem"))).toBe(true);
    expect(eu.note).toMatch(/Jupiter/);
    expect(cardInfo(findDestination("europa"), date, null, true).note).toMatch(/real/);
    const be = cardInfo(findDestination("bennu"), date, null, false);
    expect(be.sources.some((s) => s.url.includes("sbdb"))).toBe(true);
    expect(be.rows.find((r) => r.key === "radius").value).not.toBe("0 km");
    const ha = cardInfo(findDestination("halley"), date, null, false);
    expect(ha.rows.find((r) => r.key === "dist").value).toMatch(/km|AU|million/);
  });
});

describe("fix pass", () => {
  it("true-scale note does not claim real size for bodies inflated by the minimum radius", () => {
    const D0 = new Date("2026-12-21T00:00:00Z");
    for (const id of ["phobos", "deimos", "bennu"]) {
      const n = cardInfo(findDestination(id), D0, null, true).note;
      expect(n, id).not.toMatch(/real size and distance/);
      expect(n, id).toMatch(/minimum size/);
    }
    expect(cardInfo(findDestination("europa"), D0, null, true).note).toMatch(/real size and distance/);
    expect(cardInfo(findDestination("pluto"), D0, null, true).note).toBeNull();
  });
  it("67P has a short label, full name kept", () => {
    const d = findDestination("67p");
    expect(d.label).toBe("67P");
    expect(d.name).toMatch(/Churyumov/);
  });
  it("small bodies rank below planets and moons in label priority", () => {
    const f = (k) => labelPriority(k);
    for (const k of ["dwarf", "asteroid", "comet"]) { expect(f(k)).toBeGreaterThan(f("planet")); expect(f(k)).toBeGreaterThan(f("moon")); }
  });
  it("pickDot prefers the parent planet when the click is within its reach, not a moon dot", () => {
    const items = [
      { id: "jupiter", x: 100, y: 100, r: 4, front: true },
      { id: "io", x: 112, y: 100, r: 1, front: true },
    ];
    const parents = new Map([["io", "jupiter"]]);
    expect(pickDot(items, 111, 100, 14, parents)).toBe("jupiter"); // ใกล้ Io กว่า แต่เลือกแม่
    expect(pickDot(items, 112, 100, 14)).toBe("io"); // ไม่มี parents = พฤติกรรมเดิม
    expect(pickDot(items, 112.5, 100, 14, parents)).toBe("io"); // คลิกในจุดบริวารเอง
    expect(pickDot(items, 300, 300, 14, parents)).toBeNull();
  });
});
