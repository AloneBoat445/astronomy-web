import { describe, it, expect } from "vitest";
import { DISC_LY, SUN_R, sunArmRotation, galBasis, fromDisc, galaxyDisc, cloudPoints, galView, GAL_MAX_POLAR, ovPoints } from "../../src/map/galaxy-geom.js";
import { toWorld } from "../../src/map/frame.js";
import { armAngle } from "../../src/lib/sky.js";
import { CENTRE, galToXyz } from "../../src/map/galaxy.js";

const gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

describe("galaxy geometry", () => {
  it("the Sun sits 26,700 / 50,000 of the disc radius from the centre", () => {
    expect(DISC_LY).toBe(50000);
    expect(SUN_R).toBeCloseTo(0.534, 12);
  });

  it("arm 0's spine passes through the Sun after sunArmRotation", () => {
    const t = sunArmRotation();
    const a = armAngle(SUN_R) + t;
    const spine = { x: Math.cos(a) * SUN_R, y: Math.sin(a) * SUN_R };
    // ดวงอาทิตย์ในกรอบดิสก์ (หน่วยรัศมี 1) อยู่ที่ (−SUN_R, 0)
    expect(Math.hypot(spine.x + SUN_R, spine.y)).toBeLessThan(0.02);
  });

  it("the basis is the three galactic unit axes in the scene frame", () => {
    const [X, Y, Z] = galBasis();
    expect(gap(X, galToXyz(0, 0, 1))).toBeLessThan(1e-12);
    expect(gap(Y, galToXyz(90, 0, 1))).toBeLessThan(1e-12);
    expect(gap(Z, galToXyz(0, 90, 1))).toBeLessThan(1e-12);
    expect(Math.abs(dot(X, Y)) + Math.abs(dot(Y, Z)) + Math.abs(dot(X, Z))).toBeLessThan(1e-12);
  });

  it("fromDisc puts the disc centre at CENTRE and (−SUN_R, 0) at the Sun", () => {
    const B = galBasis();
    expect(gap(fromDisc(0, 0, 0, B), CENTRE)).toBeLessThan(1e-6);
    expect(gap(fromDisc(-SUN_R, 0, 0, B), { x: 0, y: 0, z: 0 })).toBeLessThan(1e-6);
    // (0, v) = ทิศ l = 90° จากใจกลาง; h = เหนือระนาบ
    expect(gap(fromDisc(0, 0.1, 0, B), galToXyz(10.62, 0, Math.hypot(26700, 5000)))).toBeLessThan(50);
    const up = fromDisc(-SUN_R, 0, 1000, B);
    expect(gap(up, galToXyz(0, 90, 1000))).toBeLessThan(1e-6);
  });
});

describe("galaxyDisc", () => {
  const P = galaxyDisc(8000, "mw");
  const [, , Z] = galBasis();

  it("returns n points, deterministic", () => {
    expect(P).toHaveLength(8000);
    expect(galaxyDisc(200, "mw")).toEqual(galaxyDisc(200, "mw"));
  });

  it("stays a thin disc of 50,000 ly radius around CENTRE", () => {
    for (const p of P) {
      const v = { x: p.x - CENTRE.x, y: p.y - CENTRE.y, z: p.z - CENTRE.z };
      const h = dot(v, Z);
      expect(Math.abs(h)).toBeLessThanOrEqual(3000);
      expect(Math.sqrt(Math.max(0, dot(v, v) - h * h))).toBeLessThanOrEqual(DISC_LY * 1.001);
    }
  });

  it("the disc is thinner than the bulge", () => {
    const sd = (xs) => Math.sqrt(xs.reduce((s, x) => s + x * x, 0) / xs.length);
    const hOf = (p) => dot({ x: p.x - CENTRE.x, y: p.y - CENTRE.y, z: p.z - CENTRE.z }, Z);
    const rOf = (p) => gap(p, CENTRE);
    const bulge = P.filter((p) => rOf(p) < 3000).map(hOf);
    const outer = P.filter((p) => rOf(p) > 20000).map(hOf);
    expect(sd(bulge)).toBeGreaterThan(sd(outer) * 1.5);
  });

  it("an arm runs through the Sun: denser there than 90° round the same orbit", () => {
    const B = galBasis();
    const near = (c) => P.filter((p) => gap(p, c) < 3000).length;
    const sun = near({ x: 0, y: 0, z: 0 });
    const off = near(fromDisc(0, SUN_R, 0, B));
    expect(sun).toBeGreaterThan(off * 1.5);
  });

  it("marks warm (bulge) points with k < 0.35", () => {
    expect(P.every((p) => typeof p.k === "number")).toBe(true);
    expect(P.some((p) => p.k < 0.35) && P.some((p) => p.k >= 0.35)).toBe(true);
  });
});

describe("cloudPoints", () => {
  const C = { x: 10000, y: -150000, z: 40000 };
  const R = 7000;
  const P = cloudPoints(600, "lmc", C, R);

  it("returns n points around the centre, deterministic", () => {
    expect(P).toHaveLength(600);
    expect(cloudPoints(50, "lmc", C, R)).toEqual(cloudPoints(50, "lmc", C, R));
    const m = P.reduce((s, p) => ({ x: s.x + p.x / 600, y: s.y + p.y / 600, z: s.z + p.z / 600 }), { x: 0, y: 0, z: 0 });
    expect(gap(m, C)).toBeLessThan(R * 0.15);
  });

  it("most points lie within the radius, none far beyond", () => {
    const inside = P.filter((p) => gap(p, C) <= R).length;
    expect(inside / 600).toBeGreaterThan(0.6);
    expect(P.every((p) => gap(p, C) <= R * 1.5 * Math.sqrt(3))).toBe(true);
  });
});

describe("galView", () => {
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const [X, , Z] = galBasis().map(toWorld);
  it("is a unit world vector tilt° off the galactic pole, leaning to the Sun's side", () => {
    for (const tilt of [0, 25, 30, 35]) {
      const d = galView(tilt);
      expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 12);
      expect((Math.acos(dot(d, Z)) * 180) / Math.PI).toBeCloseTo(tilt, 9);
      if (tilt) expect(dot(d, X)).toBeLessThan(0); // ฝั่งดวงอาทิตย์ (ตรงข้ามใจกลาง)
    }
    expect(galView()).toEqual(galView(30));
  });
});

describe("GAL_MAX_POLAR", () => {
  const deg = (r) => (r * 180) / Math.PI;
  const Z = toWorld(galBasis()[2]);
  it("keeps the galaxy camera at least 14° from the ecliptic poles (no lookAt roll)", () => {
    const fromUp = deg(Math.acos(Z.y)); // ขั้วดาราจักร ห่างแกนขึ้นของโลก ~60.2°
    expect(fromUp).toBeCloseTo(60.19, 1);
    expect(fromUp - deg(GAL_MAX_POLAR)).toBeGreaterThanOrEqual(14);
    expect(GAL_MAX_POLAR).toBeCloseTo(0.8, 12);
  });
  it("lets every galaxy arrival (30° off the pole) rest inside the range with room to spare", () => {
    const d = galView(30);
    const polar = Math.acos(d.x * Z.x + d.y * Z.y + d.z * Z.z);
    expect(polar).toBeLessThan(GAL_MAX_POLAR - 0.2);
    expect(polar).toBeGreaterThan(0.15);
  });
});

describe("ovPoints", () => {
  const dests = [
    { id: "near", pos: galToXyz(0, 0, 30000) }, // ในดิสก์
    { id: "far", pos: galToXyz(280, -33, 162000) }, // นอกดิสก์ (แบบ LMC)
  ];
  it("gives n rim points on the 50,000 ly circle round the centre, in the disc plane", () => {
    const pts = ovPoints([], 16);
    expect(pts).toHaveLength(16);
    const [, , Z] = galBasis();
    for (const p of pts) {
      expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(DISC_LY, 6);
      expect(dot(p, Z)).toBeCloseTo(0, 6);
    }
  });
  it("adds destinations outside the disc, relative to the centre", () => {
    const pts = ovPoints(dests, 8);
    expect(pts).toHaveLength(9);
    const f = pts[8];
    expect(f.x).toBeCloseTo(dests[1].pos.x - CENTRE.x, 6);
    expect(f.y).toBeCloseTo(dests[1].pos.y - CENTRE.y, 6);
    expect(f.z).toBeCloseTo(dests[1].pos.z - CENTRE.z, 6);
  });
});
