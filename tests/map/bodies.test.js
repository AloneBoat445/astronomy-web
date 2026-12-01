import { describe, it, expect } from "vitest";
import {
  fitRadius, trueRadius, radiusAt, drawRadius, moonDrawDist, arrivalDist, scaleStep, zoomLimits,
} from "../../src/map/bodies.js";
import { findDestination } from "../../src/map/search.js";
import { PLANETS } from "../../src/map/data/planets.js";
import { AU_KM } from "../../src/map/units.js";
import { moonSideAz, dirFrom, toWorld, litAz } from "../../src/map/frame.js";
import { moonOffset, bodyPos } from "../../src/map/bodies.js";

describe("sizes and true scale", () => {
  it("keeps believable fit proportions", () => {
    const e = fitRadius(6378), m = fitRadius(1740), j = fitRadius(71492);
    // ตามคำตัดสินผู้ประสานงาน: โลก 0.0125 AU (แผนเดิม 0.066 ขัดกับเพดานดวงอาทิตย์)
    expect(e).toBeCloseTo(0.0125, 4);
    expect(m / e).toBeGreaterThanOrEqual(0.25);
    expect(m / e).toBeLessThanOrEqual(0.3);
    for (const p of PLANETS) if (p.id !== "jupiter") expect(fitRadius(p.radiusKm)).toBeLessThan(j);
  });
  it("caps the Sun inside Mercury's orbit but above every planet", () => {
    const sun = drawRadius(findDestination("sun"), 0);
    expect(sun).toBeLessThanOrEqual(0.17);
    for (const p of PLANETS) expect(sun).toBeGreaterThan(fitRadius(p.radiusKm));
  });
  it("uses real sizes and distances at true scale", () => {
    expect(radiusAt(6378, 1)).toBeCloseTo(6378 / AU_KM, 12);
    expect(trueRadius(700000)).toBeCloseTo(700000 / AU_KM, 12);
    expect(drawRadius(findDestination("sun"), 1)).toBeCloseTo(700000 / AU_KM, 12);
    expect(moonDrawDist(1)).toBeCloseTo(384400 / AU_KM, 12);
    expect(moonDrawDist(0)).toBeCloseTo(7 * fitRadius(6378), 9);
  });
  it("frames Earth and Moon together at true scale", () => {
    const d = arrivalDist(findDestination("earth"), 1);
    expect(d).toBeGreaterThan(2 * moonDrawDist(1));
    expect(d).toBeLessThan(4 * moonDrawDist(1));
  });
  it("blends monotonically between modes", () => {
    const a = radiusAt(6378, 0), b = radiusAt(6378, 0.5), c = radiusAt(6378, 1);
    expect(a).toBeGreaterThan(b); expect(b).toBeGreaterThan(c);
    expect(radiusAt(6378, -1)).toBe(a); expect(radiusAt(6378, 2)).toBe(c);
  });
  it("animates the scale switch over about a second, instantly when reduced", () => {
    expect(scaleStep(0, 1, 500, false)).toBeCloseTo(0.5, 5);
    expect(scaleStep(0.9, 1, 500, false)).toBe(1);
    expect(scaleStep(1, 0, 250, false)).toBeCloseTo(0.75, 5);
    expect(scaleStep(0, 1, 16, true)).toBe(1);
  });
  it("visitors shrink to a tiny marker and arrival distances blend", () => {
    const o = findDestination("oumuamua");
    expect(drawRadius(o, 1)).toBeCloseTo(1e-6, 12);
    const sun = findDestination("sun"), moon = findDestination("moon");
    expect(arrivalDist(sun, 1)).toBeCloseTo(8 * 700000 / AU_KM, 12);
    expect(arrivalDist(moon, 1)).toBeCloseTo(8 * 1740 / AU_KM, 12);
    const mid = arrivalDist(sun, 0.5);
    expect(mid).toBeLessThan(arrivalDist(sun, 0));
    expect(mid).toBeGreaterThan(arrivalDist(sun, 1));
  });
  it("frames Earth and Moon together in both modes", () => {
    const e = findDestination("earth");
    for (const s of [0, 0.5, 1]) expect(arrivalDist(e, s)).toBeCloseTo(2.4 * moonDrawDist(s), 12);
  });
});

// ฉายจุด p (โลกอยู่ที่จุดกำเนิด) จากกล้องที่ dir·dist → { x, y } NDC + ความลึก
function proj(p, dir, dist, fov, aspect) {
  const c = { x: dir.x * dist, y: dir.y * dist, z: dir.z * dist };
  const f = { x: -dir.x, y: -dir.y, z: -dir.z };
  let r = { x: -f.z, y: 0, z: f.x }; // f × up
  const rl = Math.hypot(r.x, r.z); r = { x: r.x / rl, y: 0, z: r.z / rl };
  const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
  const v = { x: p.x - c.x, y: p.y - c.y, z: p.z - c.z };
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const d = dot(v, f), t = Math.tan((fov * Math.PI) / 360);
  return { x: dot(v, r) / d / (t * aspect), y: dot(v, u) / d / t, depth: d, perp: Math.hypot(dot(v, r), dot(v, u)) };
}

describe("Moon beside Earth on arrival", () => {
  const EL = (25 * Math.PI) / 180;
  const D0 = new Date("2026-12-01T00:00:00Z");
  // fov แนวตั้งแบบเดียวกับฉาก: ไม่ต่ำกว่า 50° และมุมแนวนอนไม่ต่ำกว่า 36°
  const fovFor = (a) => Math.max(50, (2 * Math.atan(Math.tan((18 * Math.PI) / 180) / a) * 180) / Math.PI);
  it("keeps the Moon in frame, not behind Earth, seen from the sunlit side, for every Moon longitude", () => {
    const earth = findDestination("earth");
    for (const aspect of [16 / 9, 390 / 844]) {
      const fov = fovFor(aspect);
      for (const s of [0, 1]) {
        const dist = arrivalDist(earth, s), R = moonDrawDist(s), er = radiusAt(6378, s);
        for (let deg = 0; deg < 360; deg += 15) {
          // วันที่ที่ลองจิจูดดวงจันทร์ต่างกันทีละ ~15°
          const date = new Date(D0.getTime() + (deg / 13.176396) * 864e5);
          const off = toWorld(moonOffset(date, R));
          // ทิศจากโลกไปดวงอาทิตย์ (แนวนอน)
          const ep = toWorld(bodyPos("earth", date)), el = Math.hypot(ep.x, ep.z);
          const sun = { x: -ep.x / el, z: -ep.z / el };
          const dir = dirFrom(moonSideAz(off, dist, aspect, fov, EL, sun), EL);
          // มองจากฝั่งกลางวันของโลก
          expect(dir.x * sun.x + dir.z * sun.z).toBeGreaterThan(0);
          const m = proj(off, dir, dist, fov, aspect);
          expect(m.depth).toBeGreaterThan(0);
          expect(Math.abs(m.x)).toBeLessThan(0.8);
          expect(Math.abs(m.y)).toBeLessThan(0.8);
          // ไม่ถูกโลกบัง: จานโลกกับจานดวงจันทร์บนจอห่างกันอย่างน้อย 0.1 ของครึ่งจอ
          const sep = Math.hypot(m.x * aspect, m.y);
          const t = Math.tan((fov * Math.PI) / 360);
          const earthR = er / dist / t, moonR = radiusAt(1740, s) / m.depth / t;
          expect(sep).toBeGreaterThan(earthR + moonR + 0.1);
        }
      }
    }
  });
});

describe("zoom limits", () => {
  it("lets true-scale Earth zoom in close enough to fill the view", () => {
    const earth = findDestination("earth");
    for (const s of [0, 0.5, 1]) {
      const [mn, mx] = zoomLimits(earth, s, 40);
      // ซูมเข้าได้ถึง 4 เท่ารัศมีวาด (โลกเต็มจอ)
      expect(mn).toBeLessThanOrEqual(4 * drawRadius(earth, s) * 1.0001);
      expect(mx).toBeCloseTo(4 * arrivalDist(earth, s), 12);
    }
    expect(zoomLimits(earth, 1, 40)[0]).toBeLessThan(2e-4); // ~0.0031 AU เดิม
  });
  it("keeps 0.5x-4x arrival for other bodies and the overview for the Sun", () => {
    for (const id of ["mars", "moon", "saturn", "oumuamua"]) {
      const d = findDestination(id);
      for (const s of [0, 1]) expect(zoomLimits(d, s, 40)).toEqual([0.5 * arrivalDist(d, s), 4 * arrivalDist(d, s)]);
    }
    const sun = findDestination("sun");
    expect(zoomLimits(sun, 0, 40)).toEqual([0.5 * arrivalDist(sun, 0), 40 * 1.15]);
  });
});

describe("sunlit close-ups", () => {
  const EL = (25 * Math.PI) / 180;
  it("views every planet from its day side, wherever it is around the Sun", () => {
    for (let deg = 0; deg < 360; deg += 10) {
      const a = (deg * Math.PI) / 180;
      for (const r of [0.4, 5.2, 30]) {
        const p = { x: r * Math.cos(a), y: 0.1, z: r * Math.sin(a) };
        const sun = { x: -p.x / r, z: -p.z / r };
        for (const az of [0, 1.3, -2.5, Math.PI]) {
          const dir = dirFrom(litAz(p, az), EL);
          expect(dir.x * sun.x + dir.z * sun.z).toBeGreaterThan(0.3);
        }
      }
    }
  });
  it("turns the short way: picks the lit side nearer the approach angle", () => {
    const p = { x: 0, y: 0, z: -10 }; // ดวงอาทิตย์อยู่ทาง +z → มุม 0
    expect(Math.abs(litAz(p, 1))).toBeCloseTo((35 * Math.PI) / 180, 6);
    expect(litAz(p, 1)).toBeGreaterThan(0);
    expect(litAz(p, -1)).toBeLessThan(0);
  });
});
