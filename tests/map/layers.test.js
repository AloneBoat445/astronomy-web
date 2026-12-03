import { describe, it, expect } from "vitest";
import { LAYERS, toLayer, planCross, crossPoseAt, clipFor } from "../../src/map/layers.js";
import { planWarp } from "../../src/map/warp.js";
import { AU_PER_LY } from "../../src/map/units.js";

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
