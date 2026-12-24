import { describe, it, expect } from "vitest";
import { chooseQuality, isSoftwareGpu, adjustQuality, shouldAnimate, nextAction, mapTier, stepDownMap, frameAvg, canMeasure } from "../src/lib/quality.js";

describe("chooseQuality", () => {
  it("desktop gets full quality", () => {
    expect(chooseQuality({ width: 1440, dpr: 1, cores: 8, reducedMotion: false }))
      .toEqual({ scale: 1, steps: 300, animate: true });
  });

  it("retina desktop renders sharper but caps at 1.5", () => {
    expect(chooseQuality({ width: 1440, dpr: 2, cores: 8, reducedMotion: false }).scale).toBe(1.5);
  });

  it("mid devices get a middle tier", () => {
    expect(chooseQuality({ width: 900, dpr: 2, cores: 6, reducedMotion: false }))
      .toEqual({ scale: 0.9, steps: 170, animate: true });
  });

  it("low cores and narrow width lower scale and steps", () => {
    expect(chooseQuality({ width: 390, dpr: 3, cores: 8, reducedMotion: false }))
      .toEqual({ scale: 0.75, steps: 120, animate: true });
    expect(chooseQuality({ width: 1440, dpr: 1, cores: 2, reducedMotion: false }))
      .toEqual({ scale: 0.75, steps: 120, animate: true });
  });

  it("reducedMotion disables animation", () => {
    expect(chooseQuality({ width: 1440, dpr: 1, cores: 8, reducedMotion: true }).animate).toBe(false);
  });

  it("missing values fall back to the low tier", () => {
    expect(chooseQuality({})).toEqual({ scale: 0.75, steps: 120, animate: true });
  });
});

describe("isSoftwareGpu", () => {
  it("detects CPU renderers", () => {
    expect(isSoftwareGpu("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)")).toBe(true);
    expect(isSoftwareGpu("llvmpipe (LLVM 15.0.7, 256 bits)")).toBe(true);
    expect(isSoftwareGpu("Microsoft Basic Render Driver")).toBe(true);
  });
  it("accepts real GPUs and unknown names", () => {
    expect(isSoftwareGpu("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)")).toBe(false);
    expect(isSoftwareGpu("Apple GPU")).toBe(false);
    expect(isSoftwareGpu("")).toBe(false);
    expect(isSoftwareGpu(undefined)).toBe(false);
  });
});

describe("adjustQuality", () => {
  const q = { scale: 1, steps: 300, animate: true };
  it("keeps quality when frames are fast", () => {
    expect(adjustQuality(q, 16)).toBe(q);
  });
  it("drops light steps first, keeping the picture sharp", () => {
    expect(adjustQuality(q, 60)).toEqual({ scale: 1, steps: 225, animate: true });
  });
  it("lowers resolution only once steps are at the floor", () => {
    expect(adjustQuality({ scale: 1, steps: 90, animate: true }, 60)).toEqual({ scale: 0.8, steps: 90, animate: true });
  });
  it("stops animating when already at the lowest quality", () => {
    expect(adjustQuality({ scale: 0.5, steps: 90, animate: true }, 80)).toEqual({ scale: 0.5, steps: 90, animate: false });
  });
  it("never goes below the floor", () => {
    expect(adjustQuality({ scale: 0.55, steps: 90, animate: true }, 80)).toEqual({ scale: 0.5, steps: 90, animate: true });
  });
});

describe("shouldAnimate", () => {
  it("runs only when animating, tab visible and hero on screen", () => {
    expect(shouldAnimate({ animate: true, tabHidden: false, onScreen: true })).toBe(true);
    expect(shouldAnimate({ animate: true, tabHidden: false, onScreen: false })).toBe(false);
    expect(shouldAnimate({ animate: true, tabHidden: true, onScreen: true })).toBe(false);
    expect(shouldAnimate({ animate: false, tabHidden: false, onScreen: true })).toBe(false);
  });
});

describe("nextAction", () => {
  const q = { scale: 1, steps: 300, animate: true };
  it("keeps going when quality did not change", () => {
    expect(nextAction(q, q)).toBe("keep");
  });
  it("resizes when quality dropped but still animating", () => {
    expect(nextAction(q, { scale: 0.6, steps: 210, animate: true })).toBe("resize");
  });
  it("shows the fallback image when giving up (never a blank or blurry hero)", () => {
    expect(nextAction(q, { ...q, animate: false })).toBe("fallback");
  });
});

describe("mapTier", () => {
  it("strong desktop gets the top tier", () => {
    expect(mapTier({ width: 1440, dpr: 1, cores: 8, reducedMotion: false }))
      .toEqual({ bloomRes: 1, bloom: true, stars: 150000, bhSteps: 260, bhScale: 0.75, nebSteps: 72, nebScale: 0.75 });
  });
  it("weaker devices start lower, never above the top tier", () => {
    const top = mapTier({ width: 1440, cores: 8 });
    for (const env of [{ width: 900, cores: 6 }, { width: 390, cores: 8 }, { width: 1440, cores: 2 }, {}]) {
      const t = mapTier(env);
      expect(t.stars).toBeGreaterThanOrEqual(60000);
      expect(t.stars).toBeLessThan(top.stars);
      expect(t.bhSteps).toBeLessThan(top.bhSteps);
      expect(t.bloom).toBe(true);
    }
    expect(mapTier({}).stars).toBeLessThanOrEqual(mapTier({ width: 900, cores: 6 }).stars);
  });
});

describe("stepDownMap", () => {
  const top = mapTier({ width: 1440, cores: 8 });
  it("fast frames keep the same object", () => {
    expect(stepDownMap(top, 20)).toBe(top);
    expect(stepDownMap(top, 33)).toBe(top);
  });
  it("walks bloomRes, bhSteps, bhScale, stars, then bloom off", () => {
    const a = stepDownMap(top, 50);
    expect(a.bloomRes).toBeLessThan(top.bloomRes);
    expect({ ...a, bloomRes: top.bloomRes }).toEqual(top);
    const b = stepDownMap(a, 50);
    expect(b.bhSteps).toBeLessThan(a.bhSteps);
    expect({ ...b, bhSteps: a.bhSteps }).toEqual(a);
    const c = stepDownMap(b, 50);
    expect(c.bhScale).toBeLessThan(b.bhScale);
    expect({ ...c, bhScale: b.bhScale }).toEqual(b);
    const d = stepDownMap(c, 50);
    expect(d.stars).toBe(60000);
    expect({ ...d, stars: c.stars }).toEqual(c);
    const e = stepDownMap(d, 50);
    expect(e.bloom).toBe(false);
    expect({ ...e, bloom: true }).toEqual(d);
  });
  it("floors hold and the end is stable", () => {
    let t = top;
    for (let i = 0; i < 5; i++) t = stepDownMap(t, 50);
    expect(stepDownMap(t, 50)).toBe(t);
    expect(t.stars).toBeGreaterThanOrEqual(60000);
  });
  it("without a black hole view it skips bhSteps and bhScale", () => {
    const a = stepDownMap(top, 50, { hasBh: false });
    expect(a.bloomRes).toBeLessThan(top.bloomRes);
    const b = stepDownMap(a, 50, { hasBh: false });
    expect(b.stars).toBe(60000); // ข้ามขั้นของหลุมดำ
    expect(b.bhSteps).toBe(top.bhSteps);
    expect(b.bhScale).toBe(top.bhScale);
    const c = stepDownMap(b, 50, { hasBh: false });
    expect(c.bloom).toBe(false);
    expect(stepDownMap(c, 50, { hasBh: false })).toBe(c);
  });
  it("hasBh defaults to true (black hole steps stay in order)", () => {
    const a = stepDownMap(top, 50);
    expect(stepDownMap(a, 50).bhSteps).toBeLessThan(top.bhSteps);
    expect(stepDownMap(a, 50, { hasBh: true })).toEqual(stepDownMap(a, 50));
  });
  it("from a weak start it skips stages already at the floor", () => {
    let t = mapTier({});
    for (let i = 0; i < 6; i++) t = stepDownMap(t, 50);
    expect(t.bloom).toBe(false);
  });
});

describe("frameAvg", () => {
  it("averages and keeps the last 60", () => {
    let r = { buf: [], avg: 0 };
    r = frameAvg(r.buf, 10);
    expect(r.avg).toBe(10);
    r = frameAvg(r.buf, 30);
    expect(r.avg).toBe(20);
    for (let i = 0; i < 100; i++) r = frameAvg(r.buf, 50);
    expect(r.buf.length).toBe(60);
    expect(r.avg).toBe(50);
  });
  it("does not mutate the old buffer", () => {
    const a = [1, 2];
    frameAvg(a, 3);
    expect(a).toEqual([1, 2]);
  });
  it("ignores bad samples", () => {
    expect(frameAvg([5], NaN).buf).toEqual([5]);
    expect(frameAvg([5], -1).avg).toBe(5);
  });
});

describe("canMeasure", () => {
  const ok = { hidden: false, paused: false, active: true, sinceMs: 1500 };
  it("measures only when everything is fine", () => {
    expect(canMeasure(ok)).toBe(true);
    expect(canMeasure({ ...ok, hidden: true })).toBe(false);
    expect(canMeasure({ ...ok, paused: true })).toBe(false);
    expect(canMeasure({ ...ok, active: false })).toBe(false);
    expect(canMeasure({ ...ok, sinceMs: 999 })).toBe(false);
  });
});

describe("stepDownMap 5 times from top", () => {
  it("ends with bloom off and 60k stars", () => {
    let t = mapTier({ width: 1920, cores: 16 });
    for (let i = 0; i < 5; i++) t = stepDownMap(t, 50);
    expect(t.bloom).toBe(false);
    expect(t.stars).toBe(60000);
  });
});

describe("stepDownMap near a nebula", () => {
  it("cuts the nebula to its floor before touching anything else: resolution first, grain last", () => {
    const top = mapTier({ width: 1440, cores: 8 });
    let t = top;
    const seen = [];
    for (let i = 0; i < 5; i++) { t = stepDownMap(t, 50, { hasBh: false, neb: true }); seen.push([t.nebScale, t.nebSteps]); }
    expect(seen).toEqual([[0.5, 72], [0.5, 40], [0.5, 24], [0.35, 24], [0.35, 16]]);
    expect({ ...t, nebSteps: top.nebSteps, nebScale: top.nebScale }).toEqual(top);
    expect(stepDownMap(t, 50, { hasBh: false, neb: true }).bloomRes).toBeLessThan(top.bloomRes);
  });
  it("a weak machine starts low and still steps down", () => {
    const low = mapTier({ width: 1440, cores: 4 });
    expect(stepDownMap(low, 50, { hasBh: false, neb: true }).nebSteps).toBe(24);
  });
});
