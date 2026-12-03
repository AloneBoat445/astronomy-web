import { describe, it, expect } from "vitest";
import {
  LAYERS, toLayer, planCross, crossPoseAt, clipFor, mixAt, convertPose, crossDone, realKm,
} from "../../src/map/layers.js";
import { planWarp, poseAt } from "../../src/map/warp.js";
import { AU_PER_LY, AU_KM, LY_KM } from "../../src/map/units.js";
import { findDestination, ALL } from "../../src/map/search.js";
import { bodyPos } from "../../src/map/bodies.js";

const A = { target: { x: 5.2, y: 0, z: 0 }, dist: 0.5 };
const B = { target: { x: 3, y: 1, z: -2 }, dist: 4 };
const HAND = LAYERS.solar.extent * 40;
const rel = (a, b) => Math.abs(a - b) / Math.abs(b);

describe("layers", () => {
  it("has the layer table", () => {
    expect(LAYERS).toEqual({ solar: { unit: "AU", extent: 50 }, stars: { unit: "ly", extent: 100 } });
  });
  it("converts distances", () => {
    expect(toLayer(AU_PER_LY, "solar", "stars")).toBeCloseTo(1, 12);
    expect(toLayer(2, "stars", "solar")).toBeCloseTo(2 * AU_PER_LY, 6);
    expect(toLayer(7, "solar", "solar")).toBe(7);
  });
});

describe("planCross solar -> stars", () => {
  const c = planCross(A, "solar", B, "stars");
  it("has two legs handing off at the Sun", () => {
    expect(c.legs).toHaveLength(2);
    expect(c.legs[0].layer).toBe("solar");
    expect(c.legs[0].plan.to.dist).toBe(HAND);
    expect(c.legs[0].plan.to.target).toEqual({ x: 0, y: 0, z: 0 });
    expect(c.legs[1].layer).toBe("stars");
    expect(c.legs[1].plan.from.target).toEqual({ x: 0, y: 0, z: 0 });
    expect(c.legs[1].plan.from.dist).toBe(HAND / AU_PER_LY);
    expect(c.legs[1].plan.to).toEqual(B);
  });
  it("is continuous across the hand-off", () => {
    const e = 1e-9;
    const a = crossPoseAt(c, c.fadeAt - e);
    const b = crossPoseAt(c, c.fadeAt + e);
    expect(a.layer).toBe("solar");
    expect(b.layer).toBe("stars");
    expect(rel(toLayer(a.dist, "solar", "stars"), b.dist)).toBeLessThan(1e-9);
    expect(crossPoseAt(c, c.fadeAt).fade).toBe(1);
  });
  it("fade is 0 at the ends and peaks at hand-off", () => {
    expect(crossPoseAt(c, 0).fade).toBe(0);
    expect(crossPoseAt(c, c.duration).fade).toBe(0);
    expect(crossPoseAt(c, c.fadeAt - 0.2).fade).toBeGreaterThan(0);
    expect(crossPoseAt(c, c.fadeAt - 0.2).fade).toBeLessThan(1);
  });
  it("starts and ends on the given poses", () => {
    const a = crossPoseAt(c, 0);
    expect(a).toMatchObject({ layer: "solar", dist: A.dist, target: A.target });
    const z = crossPoseAt(c, c.duration);
    expect(z).toMatchObject({ layer: "stars", dist: B.dist, target: B.target });
  });
  it("lasts 2-7 s", () => {
    expect(c.duration).toBeGreaterThanOrEqual(2);
    expect(c.duration).toBeLessThanOrEqual(7);
    expect(c.legs[0].plan.duration + c.legs[1].plan.duration).toBeCloseTo(c.duration, 9);
  });
});

describe("planCross stars -> solar", () => {
  const c = planCross(B, "stars", A, "solar");
  it("mirrors", () => {
    expect(c.legs[0].layer).toBe("stars");
    expect(c.legs[0].plan.to.dist).toBe(HAND / AU_PER_LY);
    expect(c.legs[1].layer).toBe("solar");
    expect(c.legs[1].plan.from.dist).toBe(HAND);
    expect(c.legs[1].plan.to).toEqual(A);
    const e = 1e-9;
    const a = crossPoseAt(c, c.fadeAt - e);
    const b = crossPoseAt(c, c.fadeAt + e);
    expect(rel(toLayer(a.dist, "stars", "solar"), b.dist)).toBeLessThan(1e-9);
    expect(c.duration).toBeLessThanOrEqual(7);
    expect(c.duration).toBeGreaterThanOrEqual(2);
  });
});

describe("planCross reduced / same layer", () => {
  it("reduced lasts 0.8 s with one fade and a switch at the middle", () => {
    const c = planCross(A, "solar", B, "stars", { reduced: true });
    expect(c.duration).toBe(0.8);
    expect(c.fadeAt).toBeCloseTo(0.4, 12);
    expect(crossPoseAt(c, 0.39).layer).toBe("solar");
    expect(crossPoseAt(c, 0.41).layer).toBe("stars");
    expect(crossPoseAt(c, 0).fade).toBe(0);
    expect(crossPoseAt(c, 0.4).fade).toBe(1);
    expect(crossPoseAt(c, 0.8).fade).toBe(0);
    expect(crossPoseAt(c, 0.8)).toMatchObject({ layer: "stars", dist: B.dist });
  });
  it("same layer is one planWarp leg", () => {
    const c = planCross(A, "solar", { target: { x: 1, y: 0, z: 0 }, dist: 2 }, "solar");
    expect(c.legs).toHaveLength(1);
    expect(c.legs[0].layer).toBe("solar");
    expect(c.legs[0].plan).toEqual(planWarp(A, { target: { x: 1, y: 0, z: 0 }, dist: 2 }));
    expect(c.duration).toBe(c.legs[0].plan.duration);
    expect(c.fadeAt).toBeNull();
    expect(crossPoseAt(c, 0).layer).toBe("solar");
  });
});

describe("clipFor", () => {
  it("solar keeps today's rule", () => {
    expect(clipFor(0.1, "solar")).toEqual({ near: Math.max(1e-7, 0.1 * 0.01), far: Math.max(500, 0.1 * 1e5) });
    expect(clipFor(1e-9, "solar").near).toBe(1e-7);
  });
  it("stars gets a tiny floor", () => {
    const k = clipFor(8e-7, "stars");
    expect(k.near).toBeGreaterThan(0);
    expect(k.near).toBeLessThan(8e-7 * 0.02);
    expect(clipFor(1, "stars").far).toBe(1e5);
    expect(clipFor(1e-9, "stars").far).toBe(1000);
  });
});

describe("cross-fade helpers", () => {
  const c = planCross(A, "solar", B, "stars");
  it("mixAt: target weight 0 → 0.5 at hand-off → 1, monotonic", () => {
    expect(mixAt(c, 0)).toBe(0);
    expect(mixAt(c, c.fadeAt)).toBeCloseTo(0.5, 12);
    expect(mixAt(c, c.duration)).toBe(1);
    let last = -1;
    for (let t = 0; t <= c.duration; t += 0.05) {
      const m = mixAt(c, t);
      expect(m).toBeGreaterThanOrEqual(last);
      last = m;
    }
    expect(mixAt(c, c.fadeAt - 0.5)).toBe(0); // ก่อนหน้าต่างเฟด: เห็นชั้นเดียว
    expect(mixAt(c, c.fadeAt + 0.5)).toBe(1);
  });
  it("mixAt: reduced = cut at the middle, same layer = 1", () => {
    const r = planCross(A, "solar", B, "stars", { reduced: true });
    expect(mixAt(r, 0.39)).toBe(0);
    expect(mixAt(r, 0.41)).toBe(1);
    expect(mixAt(planCross(A, "solar", A, "solar"), 0.3)).toBe(1);
  });
  it("convertPose scales target and distance between layers", () => {
    const p = convertPose({ target: { x: AU_PER_LY, y: 0, z: -2 * AU_PER_LY }, dist: 2000 }, "solar", "stars");
    expect(p.target.x).toBeCloseTo(1, 12);
    expect(p.target.z).toBeCloseTo(-2, 12);
    expect(p.dist).toBeCloseTo(2000 / AU_PER_LY, 12);
    // ที่จุดส่งต่อ ท่ากล้องของสองชั้นตรงกัน
    const a = crossPoseAt(c, c.fadeAt - 1e-9), b = crossPoseAt(c, c.fadeAt + 1e-9);
    const q = convertPose(a, "solar", "stars");
    expect(rel(q.dist, b.dist)).toBeLessThan(1e-9);
    expect(q.target).toEqual(b.target);
  });
  it("crossDone: 0 → 1 by real km, tiny in the solar leg", () => {
    expect(crossDone(c, 0)).toBe(0);
    expect(crossDone(c, c.duration)).toBe(1);
    // ขาแรกเลื่อนแค่ ~5.7 AU จากทั้งหมด ~4 ly
    expect(crossDone(c, c.fadeAt - 1e-6)).toBeLessThan(1e-4);
    expect(crossDone(c, c.fadeAt - 1e-6)).toBeGreaterThan(0);
    let last = -1;
    for (let t = 0; t <= c.duration; t += 0.05) {
      const f = crossDone(c, t);
      expect(f).toBeGreaterThanOrEqual(last - 1e-12);
      last = f;
    }
    const same = planCross(A, "solar", { target: { x: 0, y: 0, z: 0 }, dist: 1 }, "solar");
    expect(crossDone(same, same.duration / 2)).toBeGreaterThan(0);
    expect(crossDone(planCross(A, "solar", A, "solar"), 0)).toBe(1); // ไม่ได้เลื่อน
    const r = planCross(A, "solar", B, "stars", { reduced: true });
    expect(crossDone(r, 0.39)).toBe(0);
    expect(crossDone(r, 0.41)).toBe(1);
  });
});

describe("realKm", () => {
  const D = new Date("2026-12-01T00:00:00Z");
  const find = (id) => findDestination(id, ALL);
  it("solar bodies in AU, stars by their real distance (edge star too)", () => {
    const m = realKm(find("mars"), D);
    const b = bodyPos("mars", D);
    expect(m.x).toBeCloseTo(b.x * AU_KM, 0);
    const px = realKm(find("proxima-centauri"), D);
    expect(Math.hypot(px.x, px.y, px.z) / LY_KM).toBeCloseTo(find("proxima-centauri").system.distanceLy, 9);
    const bt = realKm(find("betelgeuse"), D);
    expect(Math.hypot(bt.x, bt.y, bt.z) / LY_KM).toBeCloseTo(find("betelgeuse").system.distanceLy, 6);
    expect(Math.hypot(bt.x, bt.y, bt.z) / LY_KM).toBeGreaterThan(500);
    // ดาวเคราะห์ = ตำแหน่งดาวแม่
    expect(realKm(find("proxima-cen-b"), D)).toEqual(px);
    expect(realKm(find("solar-system"), D)).toEqual({ x: 0, y: 0, z: 0 });
    expect(realKm(null, D)).toEqual({ x: 0, y: 0, z: 0 });
  });
});

describe("smooth cross warp (log-distance zoom, no holds)", () => {
  // ท่าจริงแบบแอป: โลก → Proxima b และกลับ
  const earth = { target: { x: -0.2, y: 0, z: -0.98 }, dist: 0.0055 };
  const prox = { target: { x: -1.6, y: -2.9, z: 2.9 }, dist: 1.2e-5 };
  const mars = { target: { x: 1.3, y: 0.1, z: 0.6 }, dist: 0.0045 };
  const ov = { target: { x: 0, y: 0, z: 0 }, dist: 25.8 };
  const cases = {
    fwd: planCross(earth, "solar", prox, "stars"),
    back: planCross(prox, "stars", mars, "solar"),
    toOv: planCross(mars, "solar", ov, "stars"),
  };
  const lg = (p) => Math.log(p.dist);
  const change = (p, q) =>
    Math.max(Math.abs(lg(q) - lg(p)),
      Math.hypot(q.target.x - p.target.x, q.target.y - p.target.y, q.target.z - p.target.z) / Math.min(p.dist, q.dist));

  for (const [name, c] of Object.entries(cases)) {
    it(`${name}: lasts 2-7 s, legs add up`, () => {
      expect(c.duration).toBeGreaterThanOrEqual(2);
      expect(c.duration).toBeLessThanOrEqual(7);
      expect(c.legs[0].plan.duration + c.legs[1].plan.duration).toBeCloseTo(c.duration, 9);
    });
    it(`${name}: log(dist) is monotonic within each beat`, () => {
      c.legs.forEach((l, i) => {
        const t0 = i ? c.fadeAt : 0, D = l.plan.duration;
        const beats = l.plan.peak === Math.max(l.plan.from.dist, l.plan.to.dist) ? [[0, 1]] : [[0, 0.3], [0.3, 0.7], [0.7, 1]];
        for (const [a, b] of beats) {
          let sgn = 0, last = null;
          for (let k = 0; k <= 40; k++) {
            const t = t0 + D * (a + ((b - a) * k) / 40) * (1 - 1e-9) + (i ? 1e-9 : 0);
            const d = lg(crossPoseAt(c, t));
            if (last != null && Math.abs(d - last) > 1e-12) {
              const s = Math.sign(d - last);
              if (sgn) expect(s, `${name} leg ${i} beat ${a}`).toBe(sgn);
              sgn = s;
            }
            last = d;
          }
        }
      });
    });
    it(`${name}: no freeze — every 0.3 s outside the fade moves the camera ≥ 1 %`, () => {
      for (let t = 0; t + 0.3 <= c.duration + 1e-9; t += 0.05) {
        if (t + 0.3 > c.fadeAt - 0.4 && t < c.fadeAt + 0.4) continue;
        const ch = change(crossPoseAt(c, t), crossPoseAt(c, t + 0.3));
        expect(ch, `${name} at ${t.toFixed(2)}`).toBeGreaterThanOrEqual(0.01);
      }
    });
    it(`${name}: no pop — no 0.05 s step covers > 25 % of a leg's log range`, () => {
      c.legs.forEach((l, i) => {
        const p = l.plan;
        const range = Math.abs(Math.log(p.peak / p.from.dist)) + Math.abs(Math.log(p.peak / p.to.dist)) ||
          Math.abs(Math.log(p.to.dist / p.from.dist));
        const t0 = i ? c.fadeAt + 1e-9 : 0, t1 = i ? c.duration : c.fadeAt - 1e-9;
        for (let t = t0; t + 0.05 <= t1; t += 0.01) {
          const step = Math.abs(lg(crossPoseAt(c, t + 0.05)) - lg(crossPoseAt(c, t)));
          expect(step / range, `${name} leg ${i} at ${t.toFixed(2)}`).toBeLessThanOrEqual(0.25);
        }
      });
    });
  }
  it("hand-off side leg with an invisible pan has no hold (1.2 s)", () => {
    expect(cases.fwd.legs[0].plan.duration).toBeCloseTo(1.2, 9);
    expect(cases.back.legs[1].plan.duration).toBeCloseTo(1.2, 9);
  });
  it("reduced and same-layer warps are unchanged", () => {
    const r = planCross(earth, "solar", prox, "stars", { reduced: true });
    expect(crossPoseAt(r, 0.2)).toMatchObject({ layer: "solar", dist: earth.dist, target: earth.target });
    expect(crossPoseAt(r, 0.6)).toMatchObject({ layer: "stars", dist: prox.dist, target: prox.target });
    const s = planCross(earth, "solar", mars, "solar");
    for (const t of [0, 0.3, 1, 2]) {
      const a = crossPoseAt(s, t), b = poseAt(s.legs[0].plan, t);
      expect(a.dist).toBe(b.dist);
      expect(a.target).toEqual(b.target);
    }
  });
});
