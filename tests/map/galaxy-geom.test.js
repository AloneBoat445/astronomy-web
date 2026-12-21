import { describe, it, expect } from "vitest";
import { DISC_LY, SUN_R, sunArmRotation, galBasis, fromDisc, galaxyDisc, cloudPoints, galView, GAL_SIDE, GAL_MAX_POLAR, ovPoints, ovLimits, edgeFade, innerDim, richDisc, dustLanes, haze, toLinear } from "../../src/map/galaxy-geom.js";
import { toWorld, fitPoints, dirFrom, azEl } from "../../src/map/frame.js";
import { armAngle } from "../../src/lib/sky.js";
import { CENTRE, galToXyz } from "../../src/map/galaxy.js";
import { GALAXY_DESTS } from "../../src/map/search.js";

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
    expect(galView(30, 0)).toEqual(galView(30));
  });
  it("side turns the lean round the pole: GAL_SIDE (90°) leans to −Y, the Magellanic Clouds' side", () => {
    const [, Y] = galBasis().map(toWorld);
    const d = galView(30, GAL_SIDE);
    expect(GAL_SIDE).toBe(90);
    expect((Math.acos(dot(d, Z)) * 180) / Math.PI).toBeCloseTo(30, 9);
    expect(dot(d, Y)).toBeCloseTo(-0.5, 9);
    expect(dot(d, X)).toBeCloseTo(0, 9);
  });
  it("with screen up = galactic north, GAL_SIDE puts both Clouds below the centre and the Sun level with it", () => {
    const d = galView(30, GAL_SIDE);
    const f = { x: -d.x, y: -d.y, z: -d.z };
    const cr = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
    const r0 = cr(f, Z), l = Math.hypot(r0.x, r0.y, r0.z), r = { x: r0.x / l, y: r0.y / l, z: r0.z / l };
    const u = cr(r, f);
    const C = toWorld(CENTRE);
    const rel = (p) => { const w = toWorld(p); return { x: w.x - C.x, y: w.y - C.y, z: w.z - C.z }; };
    for (const id of ["lmc", "smc"]) {
      const q = rel(GALAXY_DESTS.find((x) => x.id === id).pos);
      expect(dot(q, u)).toBeLessThan(-100000); // ใต้ดิสก์บนจอ
      expect(Math.abs(dot(q, r))).toBeLessThan(Math.abs(dot(q, u)) / 2); // ไม่ไปชิดขอบข้าง
    }
    const sun = rel({ x: 0, y: 0, z: 0 });
    expect(Math.abs(dot(sun, u))).toBeLessThan(2000);
    expect(dot(sun, r)).toBeLessThan(0); // ดวงอาทิตย์อยู่ซ้ายใจกลาง (เหมือนภาพเดิม)
  });
});

describe("GAL_MAX_POLAR", () => {
  const deg = (r) => (r * 180) / Math.PI;
  const Z = toWorld(galBasis()[2]);
  it("is π − 0.15: the galaxy can be orbited edge-on and from below (up = galactic pole, so no ecliptic-pole limit)", () => {
    const fromUp = deg(Math.acos(Z.y)); // ขั้วดาราจักร ห่างแกนขึ้นของโลก ~60.2°
    expect(fromUp).toBeCloseTo(60.19, 1);
    expect(GAL_MAX_POLAR).toBeCloseTo(Math.PI - 0.15, 12);
    expect(GAL_MAX_POLAR).toBeGreaterThan(Math.PI / 2); // ผ่านด้านข้างดิสก์ไปด้านล่างได้
  });
  it("lets every galaxy arrival (30° off the pole) rest inside the range with room to spare", () => {
    const d = galView(30, GAL_SIDE);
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

describe("edgeFade / innerDim", () => {
  it("edgeFade is 1 inside 0.55, 0 from 1.45, never rises", () => {
    expect(edgeFade(0.5)).toBe(1);
    expect(edgeFade(0.55)).toBe(1);
    expect(edgeFade(1.45)).toBe(0);
    expect(edgeFade(2)).toBe(0);
    let prev = 1;
    for (let r = 0; r <= 2; r += 0.01) { const f = edgeFade(r); expect(f).toBeLessThanOrEqual(prev + 1e-12); prev = f; }
  });
  it("innerDim is 0.3 at the centre and 1 from 0.35 radii", () => {
    expect(innerDim(0)).toBeCloseTo(0.3, 6);
    expect(innerDim(0.4)).toBeCloseTo(1, 6);
    expect(innerDim(0.08)).toBeCloseTo(0.3, 6);
  });
});

describe("richDisc", () => {
  it("parts = [arms, between arms, bulge] in buffer order, summing to n", () => {
    const d = richDisc(1000, "p");
    expect(d.parts).toEqual([577, 256, 167]);
    expect(d.parts.reduce((a, b) => a + b, 0)).toBe(d.count);
  });
  const N = 20000;
  const D = richDisc(N, "t");
  const B = galBasis();
  const [, , Z] = B;
  const rel = (i) => ({ x: D.pos[3 * i] - CENTRE.x, y: D.pos[3 * i + 1] - CENTRE.y, z: D.pos[3 * i + 2] - CENTRE.z });
  const rad = (i) => { const v = rel(i); const h = dot(v, Z); return Math.sqrt(Math.max(0, dot(v, v) - h * h)) / DISC_LY; };
  const lum = (i) => D.col[3 * i] + D.col[3 * i + 1] + D.col[3 * i + 2];
  const mean = (lo, hi) => {
    let s = 0, n = 0;
    for (let i = 0; i < D.count; i++) { const r = rad(i); if (r >= lo && r < hi) { s += lum(i); n++; } }
    return n ? s / n : 0;
  };

  it("has the right shape and is deterministic", () => {
    expect(D.count).toBe(N);
    expect(D.pos).toBeInstanceOf(Float32Array);
    expect(D.col).toBeInstanceOf(Float32Array);
    expect(D.pos).toHaveLength(N * 3);
    expect(D.col).toHaveLength(N * 3);
    expect(richDisc(500, "t").pos).toEqual(richDisc(500, "t").pos);
    expect(richDisc(500, "a").pos).not.toEqual(richDisc(500, "b").pos);
  });
  it("beyond 1.45 disc radii every colour is 0", () => {
    let far = 0;
    for (let i = 0; i < D.count; i++) if (rad(i) > 1.45) { far++; expect(lum(i)).toBe(0); }
    expect(far).toBeGreaterThan(0);
  });
  it("fades softly: 1.2-1.45 is under 25% of 0.5-0.7", () => {
    expect(mean(1.2, 1.45)).toBeLessThan(mean(0.5, 0.7) * 0.25);
  });
  it("an arm runs through the Sun: denser there than 90 deg round", () => {
    const near = (c) => { let n = 0; for (let i = 0; i < D.count; i++) if (gap({ x: D.pos[3 * i], y: D.pos[3 * i + 1], z: D.pos[3 * i + 2] }, c) < 0.05 * DISC_LY) n++; return n; };
    expect(near({ x: 0, y: 0, z: 0 })).toBeGreaterThan(near(fromDisc(0, SUN_R, 0, B)));
  });
  it("is thin in the disc and thicker in the bulge", () => {
    const sd = (xs) => Math.sqrt(xs.reduce((s, x) => s + x * x, 0) / xs.length);
    const hs = (lo, hi) => { const o = []; for (let i = 0; i < D.count; i++) { const r = rad(i); if (r >= lo && r < hi) o.push(dot(rel(i), Z)); } return o; };
    expect(sd(hs(0, 0.06))).toBeGreaterThan(sd(hs(0.4, 0.9)) * 1.5);
  });
});

describe("dustLanes / haze", () => {
  for (const [name, fn] of [["dustLanes", dustLanes], ["haze", haze]]) {
    it(`${name}: same shape, deterministic, finite`, () => {
      const a = fn(800, "s");
      expect(a.count).toBe(800);
      expect(a.pos).toHaveLength(2400);
      expect(a.col).toHaveLength(2400);
      expect(Array.from(a.pos).every(Number.isFinite)).toBe(true);
      expect(fn(100, "s").pos).toEqual(fn(100, "s").pos);
    });
  }
  it("haze fades to 0 colour beyond 1.45 radii", () => {
    const h = haze(3000, "s");
    const [, , Z] = galBasis();
    for (let i = 0; i < h.count; i++) {
      const v = { x: h.pos[3 * i] - CENTRE.x, y: h.pos[3 * i + 1] - CENTRE.y, z: h.pos[3 * i + 2] - CENTRE.z };
      const k = dot(v, Z);
      if (Math.sqrt(Math.max(0, dot(v, v) - k * k)) / DISC_LY > 1.45) expect(h.col[3 * i] + h.col[3 * i + 1] + h.col[3 * i + 2]).toBe(0);
    }
  });
});

describe("toLinear (sRGB → linear ให้ตรงกับ THREE.Color ของ mockup)", () => {
  it("plain: converts each channel with the sRGB curve", () => {
    const out = toLinear(new Float32Array([0, 1, 0.5, 0.02, 0, 0]));
    expect(out[0]).toBe(0);
    expect(out[1]).toBeCloseTo(1, 6);
    expect(out[2]).toBeCloseTo(0.214, 3);
    expect(out[3]).toBeCloseTo(0.02 / 12.92, 6);
  });
  it("peak: keeps each triple's brightest channel, converts the tint", () => {
    // สี (1, 0.5, 0) × 0.4
    const out = toLinear(new Float32Array([0.4, 0.2, 0, 0, 0, 0]), true);
    expect(out[0]).toBeCloseTo(0.4, 6);
    expect(out[1]).toBeCloseTo(0.4 * 0.214, 3);
    expect(out[2]).toBe(0);
    expect(Array.from(out.slice(3))).toEqual([0, 0, 0]); // ดำยังดำ
  });
  it("returns a new array and leaves the input alone", () => {
    const a = new Float32Array([0.5, 0.5, 0.5]);
    const b = toLinear(a);
    expect(b).not.toBe(a);
    expect(a[0]).toBe(0.5);
  });
});

// ภาพรวม Milky Way: จัดกรอบแค่ดิสก์ (กลางจอ) ส่วนเมฆแมเจลแลนเห็นเมื่อซูมออกถึงขอบ
describe("ovLimits", () => {
  it("min is the in-crossing point (2% of the overview); max is at least 2.5×", () => {
    expect(ovLimits(100, 50)).toEqual([2, 250]);
  });
  it("max always backs off far enough to fit the clouds too", () => {
    const [, mx] = ovLimits(100, 400);
    expect(mx).toBeGreaterThanOrEqual(400);
  });
  it("on real screens the disc fit is closer than the clouds fit, and the max still shows the clouds", () => {
    const ae = azEl(galView(30, GAL_SIDE));
    const dir = dirFrom(ae.az, ae.el), up = toWorld(galBasis()[2]);
    const disc = ovPoints([]).map(toWorld), all = ovPoints(GALAXY_DESTS).map(toWorld);
    // กรอบตามแผง/แถบสเกลโดยประมาณ (px) + ขอบ 24
    for (const [w, h, fov, box] of [
      [1280, 748, 50, { l: 24, r: 24, t: 80, b: 170 }],
      [390, 748, 64, { l: 24, r: 24, t: 80, b: 200 }],
    ]) {
      const d = fitPoints(disc, dir, fov, w, h, box, up, true).dist;
      const a = fitPoints(all, dir, fov, w, h, box, up, true).dist;
      expect(d).toBeLessThan(a);
      expect(ovLimits(d, a)[1]).toBeGreaterThanOrEqual(a);
    }
  });
});
