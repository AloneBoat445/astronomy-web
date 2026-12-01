import { describe, it, expect } from "vitest";
import { warpDuration, planWarp, poseAt, skipWarp } from "../../src/map/warp.js";

const A = { target: { x: 1, y: 0, z: 0 }, dist: 0.01 };
const B = { target: { x: 5.2, y: 0, z: 0 }, dist: 0.05 };

describe("warp", () => {
  it("lasts 2-4 s and grows with distance", () => {
    expect(warpDuration(0.003, false)).toBeGreaterThanOrEqual(2);
    expect(warpDuration(30, false)).toBeLessThanOrEqual(4);
    expect(warpDuration(30, false)).toBeGreaterThan(warpDuration(0.5, false));
    expect(warpDuration(30, true)).toBe(0.6);
  });
  it("never returns NaN for bad distances", () => {
    for (const d of [NaN, -5, Infinity, 0, undefined]) {
      const s = warpDuration(d, false);
      expect(Number.isFinite(s)).toBe(true);
      expect(s).toBeGreaterThanOrEqual(2);
      expect(s).toBeLessThanOrEqual(4);
    }
  });
  it("starts at from, ends at to", () => {
    const p = planWarp(A, B, { reduced: false });
    expect(poseAt(p, 0)).toMatchObject(A);
    expect(poseAt(p, p.duration)).toMatchObject(B);
    expect(poseAt(p, p.duration + 5)).toMatchObject(B);
    expect(poseAt(p, -3)).toMatchObject(A);
  });
  it("zooms out in the middle", () => {
    const p = planWarp(A, B, { reduced: false });
    expect(poseAt(p, p.duration / 2).dist).toBeCloseTo(p.peak, 5);
    expect(p.peak).toBeGreaterThan(5);
    expect(poseAt(p, p.duration / 2).fade).toBe(0);
  });
  it("reduced motion fades instead of flying", () => {
    const p = planWarp(A, B, { reduced: true });
    expect(p.fade).toBe(true);
    expect(poseAt(p, p.duration * 0.25).target).toEqual(A.target);
    expect(poseAt(p, p.duration * 0.75).target).toEqual(B.target);
    expect(poseAt(p, p.duration / 2).fade).toBeCloseTo(1, 5);
  });
  it("can restart from a mid-warp pose and be skipped", () => {
    const p = planWarp(A, B, { reduced: false });
    const mid = poseAt(p, p.duration * 0.4);
    const q = planWarp(mid, A, { reduced: false });
    expect(poseAt(q, 0)).toMatchObject({ target: mid.target, dist: mid.dist });
    expect(skipWarp(q)).toEqual(A);
  });
  it("returns fresh objects and does not mutate inputs", () => {
    const p = planWarp(A, B, { reduced: false });
    const r = poseAt(p, 0);
    r.target.x = 99;
    expect(A.target.x).toBe(1);
    expect(poseAt(p, 0).target.x).toBe(1);
  });
});
