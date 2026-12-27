import { describe, it, expect } from "vitest";
import {
  LAYERS, ORDER, toLayer, planCross, crossPoseAt, clipFor, mixAt, blendAt, canvasAlpha, convertPose, crossDone, realKm, srcKm,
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
    expect(LAYERS).toEqual({
      solar: { unit: "AU", extent: 50 },
      stars: { unit: "ly", extent: 100 },
      galaxy: { unit: "ly", extent: 60000 },
      group: { unit: "Mly", extent: 4 },
      cosmos: { unit: "Mly", extent: 300 },
    });
    expect(ORDER).toEqual(["solar", "stars", "galaxy", "group", "cosmos"]);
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

describe("canvasAlpha", () => {
  const on = (al) => ORDER.filter((L) => al[L] > 0);
  it("at rest: only that layer, fully opaque", () => {
    for (const L of ORDER) {
      const al = canvasAlpha({ a: L, b: L, m: 1 });
      expect(on(al)).toEqual([L]);
      expect(al[L]).toBe(1);
      expect(Object.keys(al).sort()).toEqual([...ORDER].sort());
    }
  });
  it("in a fade: lower canvas opaque, upper canvas carries its weight (either direction)", () => {
    expect(canvasAlpha({ a: "solar", b: "stars", m: 0.3 })).toMatchObject({ solar: 1, stars: 0.3, galaxy: 0, group: 0, cosmos: 0 });
    expect(canvasAlpha({ a: "galaxy", b: "stars", m: 0.3 })).toMatchObject({ solar: 0, stars: 1, galaxy: 0.7 });
    expect(canvasAlpha({ a: "stars", b: "galaxy", m: 0 })).toMatchObject({ solar: 0, stars: 1, galaxy: 0 });
    // ชั้นบนทึบเต็มแล้ว ไม่ต้องวาดชั้นล่าง
    expect(canvasAlpha({ a: "stars", b: "galaxy", m: 1 })).toMatchObject({ solar: 0, stars: 0, galaxy: 1 });
  });
  const far = { target: { x: 1, y: 0, z: 0 }, dist: 0.001 };
  const gal = { target: { x: 0, y: 0, z: 26700 }, dist: 120000 };
  it("solar → galaxy shows the Stars canvas on the way, never more than two canvases", () => {
    const c = planCross(far, "solar", gal, "galaxy");
    const seen = new Set();
    for (let t = 0; t <= c.duration + 1e-9; t += 0.01) {
      const vis = on(canvasAlpha(blendAt(c, t)));
      expect(vis.length).toBeGreaterThanOrEqual(1);
      expect(vis.length).toBeLessThanOrEqual(2);
      vis.forEach((L) => seen.add(L));
    }
    expect([...seen].sort()).toEqual(["galaxy", "solar", "stars"]);
    expect(on(canvasAlpha(blendAt(c, 0)))).toEqual(["solar"]);
    expect(on(canvasAlpha(blendAt(c, c.duration)))).toEqual(["galaxy"]);
    expect(on(canvasAlpha(blendAt(c, c.handoffs[0] + (c.handoffs[1] - c.handoffs[0]) / 2)))).toEqual(["stars"]);
  });
  it("reduced motion: one canvas at a time, the middle layer never shows", () => {
    const c = planCross(far, "solar", gal, "galaxy", { reduced: true });
    for (let t = 0; t <= c.duration + 1e-9; t += 0.01) {
      const vis = on(canvasAlpha(blendAt(c, t)));
      expect(vis.length).toBe(1);
      expect(vis).not.toContain("stars");
    }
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

// ต้นทางของ warp ที่เริ่มใหม่กลางทาง = ท่ากล้องปัจจุบัน (พิกัด Three) × กม.ต่อหน่วยของชั้น
describe("srcKm", () => {
  const D = new Date("2026-12-01T00:00:00Z");
  const find = (id) => findDestination(id, ALL);
  const w = (p) => ({ x: p.x, y: p.z, z: -p.y }); // toWorld
  const near = (a, b, rel = 1e-9) => {
    const s = Math.hypot(b.x, b.y, b.z) || 1;
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / s).toBeLessThan(rel);
  };
  it("solar pose target in AU → real km (same frame as realKm)", () => {
    const b = bodyPos("mars", D);
    near(srcKm({ target: w(b), dist: 1 }, "solar"), realKm(find("mars"), D));
  });
  it("stars and galaxy pose targets in ly → real km", () => {
    const px = realKm(find("proxima-centauri"), D);
    const t = { x: px.x / LY_KM, y: px.y / LY_KM, z: px.z / LY_KM };
    near(srcKm({ target: w(t), dist: 3 }, "stars"), px);
    const lmc = realKm(find("lmc"), D);
    const g = { x: lmc.x / LY_KM, y: lmc.y / LY_KM, z: lmc.z / LY_KM };
    near(srcKm({ target: w(g), dist: 3 }, "galaxy"), lmc);
  });
  it("mid-chain re-pick: Proxima reads light-years from the pose, not ~162,000", () => {
    // ท่ากล้องอยู่ใกล้ดวงอาทิตย์ในชั้นดาว (กำลังข้ามไป LMC) → ระยะถึง Proxima ≈ 4.2 ly
    const px = realKm(find("proxima-centauri"), D);
    const s = srcKm({ target: { x: 0.5, y: 0.1, z: -0.2 }, dist: 40 }, "stars");
    const ly = Math.hypot(px.x - s.x, px.y - s.y, px.z - s.z) / LY_KM;
    expect(ly).toBeLessThan(10);
    const o = srcKm({ target: { x: 0, y: 0, z: 0 }, dist: 1 }, "galaxy");
    expect(Math.hypot(o.x, o.y, o.z)).toBe(0);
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

describe("three layers (solar → stars → galaxy)", () => {
  const O = { x: 0, y: 0, z: 0 };
  const S = { target: O, dist: 2 }; // ภาพรวมระบบสุริยะ (AU)
  const G = { target: { x: 0, y: 0, z: 26700 }, dist: 150000 }; // ใจกลางทางช้างเผือก (ly)
  const N = { target: { x: 1, y: -2, z: 3 }, dist: 5 }; // ดาวใกล้ (ly)
  const H1 = 2000; // AU (solar|stars)
  const H2 = 2000; // ly (stars|galaxy)
  const c = planCross(S, "solar", G, "galaxy");
  const weight = (b, layer) => (b.a === b.b ? (b.a === layer ? 1 : 0) : (b.a === layer ? 1 - b.m : 0) + (b.b === layer ? b.m : 0));

  it("converts between stars and galaxy 1:1 (both light-years)", () => {
    expect(toLayer(5, "stars", "galaxy")).toBe(5);
    expect(toLayer(5, "galaxy", "stars")).toBe(5);
    expect(toLayer(AU_PER_LY, "solar", "galaxy")).toBeCloseTo(1, 12);
    expect(toLayer(2, "galaxy", "solar")).toBeCloseTo(2 * AU_PER_LY, 6);
    expect(toLayer(3, "galaxy", "galaxy")).toBe(3);
  });
  it("chains solar → galaxy through stars", () => {
    expect(c.legs.map((l) => l.layer)).toEqual(["solar", "stars", "galaxy"]);
    expect(c.handoffs).toHaveLength(2);
    expect(c.fadeAt).toBe(c.handoffs[0]);
    expect(c.duration).toBeLessThanOrEqual(7 + 1e-9);
    expect(c.duration).toBeGreaterThanOrEqual(2);
    const sum = c.legs.reduce((a, l) => a + l.plan.duration, 0);
    expect(sum).toBeCloseTo(c.duration, 9);
    expect(c.handoffs[0]).toBeCloseTo(c.legs[0].plan.duration, 12);
    expect(c.handoffs[1]).toBeCloseTo(c.legs[0].plan.duration + c.legs[1].plan.duration, 12);
  });
  it("hands off at the Sun at 2,000 AU and 2,000 ly", () => {
    const [a, b, g] = c.legs.map((l) => l.plan);
    expect(a.to).toEqual({ target: O, dist: H1 });
    expect(b.from).toEqual({ target: O, dist: H1 / AU_PER_LY });
    expect(b.to).toEqual({ target: O, dist: H2 });
    expect(g.from).toEqual({ target: O, dist: H2 });
    expect(g.to).toEqual(G);
  });
  it("is continuous across both hand-offs", () => {
    const e = 1e-9;
    c.handoffs.forEach((h, j) => {
      const p = crossPoseAt(c, h - e), q = crossPoseAt(c, h + e);
      expect(p.layer).toBe(c.legs[j].layer);
      expect(q.layer).toBe(c.legs[j + 1].layer);
      const r = convertPose(p, p.layer, q.layer);
      expect(rel(r.dist, q.dist)).toBeLessThan(1e-9);
      expect(crossPoseAt(c, h).fade).toBe(1);
    });
    expect(crossPoseAt(c, 0)).toMatchObject({ layer: "solar", dist: S.dist, target: S.target, fade: 0 });
    expect(crossPoseAt(c, c.duration)).toMatchObject({ layer: "galaxy", dist: G.dist, target: G.target, fade: 0 });
  });
  it("blendAt fades stars into galaxy at the second hand-off", () => {
    const b = blendAt(c, c.handoffs[1]);
    expect([b.a, b.b]).toEqual(["stars", "galaxy"]);
    expect(b.m).toBeCloseTo(0.5, 6);
    const a = blendAt(c, c.handoffs[0]);
    expect([a.a, a.b]).toEqual(["solar", "stars"]);
    expect(a.m).toBeCloseTo(0.5, 6);
  });
  it("blendAt shows one layer outside the fades", () => {
    expect(blendAt(c, 0)).toEqual({ a: "solar", b: "solar", m: 1 });
    expect(blendAt(c, c.duration)).toEqual({ a: "galaxy", b: "galaxy", m: 1 });
    const mid = (c.handoffs[0] + c.handoffs[1]) / 2;
    expect(blendAt(c, mid)).toEqual({ a: "stars", b: "stars", m: 1 });
  });
  it("blendAt never pops: every layer's weight changes smoothly", () => {
    for (const layer of ORDER) {
      let last = weight(blendAt(c, 0), layer);
      for (let t = 0.005; t <= c.duration; t += 0.005) {
        const w = weight(blendAt(c, t), layer);
        expect(Math.abs(w - last), `${layer} at ${t.toFixed(3)}`).toBeLessThan(0.05);
        last = w;
      }
    }
  });
  it("blendAt agrees with mixAt for two layers", () => {
    const two = planCross(A, "solar", B, "stars");
    for (let t = 0; t <= two.duration; t += 0.05) {
      const b = blendAt(two, t);
      expect(weight(b, "stars")).toBeCloseTo(mixAt(two, t), 12);
    }
    expect(blendAt(planCross(A, "solar", A, "solar"), 0.3)).toEqual({ a: "solar", b: "solar", m: 1 });
  });
  it("mixAt is the end layer's weight: 0 until the last fade, then → 1", () => {
    expect(mixAt(c, 0)).toBe(0);
    expect(mixAt(c, c.handoffs[0])).toBe(0);
    expect(mixAt(c, c.handoffs[1])).toBeCloseTo(0.5, 12);
    expect(mixAt(c, c.duration)).toBe(1);
    let last = -1;
    for (let t = 0; t <= c.duration; t += 0.05) {
      const m = mixAt(c, t);
      expect(m).toBeGreaterThanOrEqual(last);
      last = m;
    }
  });
  it("mirrors galaxy → solar", () => {
    const r = planCross(G, "galaxy", S, "solar");
    expect(r.legs.map((l) => l.layer)).toEqual(["galaxy", "stars", "solar"]);
    expect(r.legs[0].plan.to.dist).toBe(H2);
    expect(r.legs[1].plan.from.dist).toBe(H2);
    expect(r.legs[1].plan.to.dist).toBe(H1 / AU_PER_LY);
    expect(r.legs[2].plan.from.dist).toBe(H1);
    expect(r.duration).toBeLessThanOrEqual(7 + 1e-9);
    const b = blendAt(r, r.handoffs[0]);
    expect([b.a, b.b]).toEqual(["galaxy", "stars"]);
    expect(crossPoseAt(r, r.duration)).toMatchObject({ layer: "solar", dist: S.dist });
  });
  it("stars ↔ galaxy is two legs handing off at 2,000 ly", () => {
    const r = planCross(N, "stars", G, "galaxy");
    expect(r.legs.map((l) => l.layer)).toEqual(["stars", "galaxy"]);
    expect(r.handoffs).toEqual([r.fadeAt]);
    expect(r.legs[0].plan.to).toEqual({ target: O, dist: H2 });
    expect(r.legs[1].plan.from).toEqual({ target: O, dist: H2 });
    const p = crossPoseAt(r, r.fadeAt - 1e-9), q = crossPoseAt(r, r.fadeAt + 1e-9);
    expect(rel(p.dist, q.dist)).toBeLessThan(1e-9);
  });
  it("same layer in galaxy is one planWarp leg", () => {
    const r = planCross(G, "galaxy", { target: O, dist: 90000 }, "galaxy");
    expect(r.legs).toHaveLength(1);
    expect(r.handoffs).toEqual([]);
    expect(r.fadeAt).toBeNull();
  });
  it("caps the chain at 7 s even with long pans at both ends", () => {
    const far = { target: { x: 1400, y: 0, z: 0 }, dist: 0.001 }; // แพนยาวในชั้น solar
    const lmc = { target: { x: 100000, y: -50000, z: 100000 }, dist: 20000 };
    const r = planCross(far, "solar", lmc, "galaxy");
    expect(r.duration).toBeLessThanOrEqual(7 + 1e-9);
    expect(r.legs.reduce((a, l) => a + l.plan.duration, 0)).toBeCloseTo(r.duration, 9);
  });
  it("reduced motion is one fade between the end layers only", () => {
    const r = planCross(S, "solar", G, "galaxy", { reduced: true });
    expect(r.legs.map((l) => l.layer)).toEqual(["solar", "galaxy"]);
    expect(r.duration).toBe(0.8);
    expect(r.handoffs).toHaveLength(1);
    expect(r.fadeAt).toBeCloseTo(0.4, 12);
    expect(crossPoseAt(r, 0.39).layer).toBe("solar");
    expect(crossPoseAt(r, 0.41)).toMatchObject({ layer: "galaxy", dist: G.dist });
    expect(crossPoseAt(r, 0.4).fade).toBe(1);
    expect(blendAt(r, 0.39)).toEqual({ a: "solar", b: "solar", m: 1 });
    expect(blendAt(r, 0.41)).toEqual({ a: "galaxy", b: "galaxy", m: 1 });
    expect(mixAt(r, 0.39)).toBe(0);
    expect(mixAt(r, 0.41)).toBe(1);
    expect(crossDone(r, 0.39)).toBe(0);
    expect(crossDone(r, 0.41)).toBe(1);
  });
  it("crossDone runs 0 → 1 by real km across three legs", () => {
    expect(crossDone(c, 0)).toBe(0);
    expect(crossDone(c, c.duration)).toBe(1);
    let last = -1;
    for (let t = 0; t <= c.duration; t += 0.05) {
      const f = crossDone(c, t);
      expect(f).toBeGreaterThanOrEqual(last - 1e-12);
      last = f;
    }
  });
  it("clipFor knows galaxy", () => {
    expect(clipFor(1e-12, "galaxy").near).toBe(1e-9);
    expect(clipFor(1, "galaxy").far).toBe(1e7);
    expect(clipFor(150000, "galaxy")).toEqual({ near: 1500, far: 150000 * 1e5 });
  });
  it("convertPose stars ↔ galaxy is the identity scale", () => {
    const p = convertPose(G, "galaxy", "stars");
    expect(p).toEqual(G);
    const q = convertPose({ target: { x: 1, y: 0, z: 0 }, dist: 2 }, "galaxy", "solar");
    expect(q.target.x).toBeCloseTo(AU_PER_LY, 6);
    expect(q.dist).toBeCloseTo(2 * AU_PER_LY, 6);
  });
  it("realKm places galaxy destinations by their real distance", () => {
    const d = { id: "sgr-a-star", kind: "blackhole", layer: "galaxy", pos: { x: 3, y: 4, z: 12 }, distanceLy: 26700 };
    const k = realKm(d, new Date("2026-12-01T00:00:00Z"));
    expect(Math.hypot(k.x, k.y, k.z) / LY_KM).toBeCloseTo(26700, 6);
    expect(k.x / k.z).toBeCloseTo(3 / 12, 12);
    expect(realKm({ id: "x", kind: "arm", layer: "galaxy", pos: O, distanceLy: 0 })).toEqual(O);
  });
});
