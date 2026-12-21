import { describe, it, expect } from "vitest";
import { canUse3d, stripTier, stepDownStrip, focusScroll } from "../src/components/journey-track.js";

describe("canUse3d", () => {
  it("needs WebGL2 and a real GPU", () => {
    expect(canUse3d({ webgl2: true, software: false })).toBe(true);
    expect(canUse3d({ webgl2: true, software: true })).toBe(false);
    expect(canUse3d({ webgl2: false, software: false })).toBe(false);
    expect(canUse3d({ webgl2: false, software: true })).toBe(false);
  });
});

describe("stripTier", () => {
  it("full quality on a wide, strong machine", () =>
    expect(stripTier({ width: 1366, cores: 8 })).toMatchObject({ bloom: true, lite: false }));
  it("lite on a narrow screen, bloom kept", () =>
    expect(stripTier({ width: 390, cores: 8 })).toMatchObject({ bloom: true, lite: true }));
  it("lite on 4 cores", () => expect(stripTier({ width: 1366, cores: 4 })).toMatchObject({ bloom: true, lite: true }));
  it("no bloom on 2 cores", () =>
    expect(stripTier({ width: 1366, cores: 2 })).toMatchObject({ bloom: false, lite: true }));
  it("760 is narrow, 761 is wide", () => {
    expect(stripTier({ width: 760, cores: 8 }).lite).toBe(true);
    expect(stripTier({ width: 761, cores: 8 }).lite).toBe(false);
  });
  it("caps the pixel ratio at 1.5", () => {
    expect(stripTier({ width: 1366, cores: 8, dpr: 3 }).dpr).toBe(1.5);
    expect(stripTier({ width: 1366, cores: 8, dpr: 1 }).dpr).toBe(1);
  });
});

describe("stepDownStrip", () => {
  const top = { bloom: true, lite: false, dpr: 1.5 };
  it("keeps the tier while frames are fast (≤ 40 ms; a 30 fps cap is not slow)", () => {
    expect(stepDownStrip(top, 16)).toBe(top);
    expect(stepDownStrip(top, 33.4)).toBe(top);
    expect(stepDownStrip(top, 40)).toBe(top);
  });
  it("drops bloom first, then goes lite, then stays", () => {
    const a = stepDownStrip(top, 45);
    expect(a).toEqual({ bloom: false, lite: false, dpr: 1.5 });
    const b = stepDownStrip(a, 45);
    expect(b).toEqual({ bloom: false, lite: true, dpr: 1.5 });
    expect(stepDownStrip(b, 90)).toBe(b);
  });
  it("lite already but bloom on: bloom goes first", () =>
    expect(stepDownStrip({ bloom: true, lite: true, dpr: 1 }, 50)).toEqual({ bloom: false, lite: true, dpr: 1 }));
  it("does not change the input", () => {
    const t = { ...top };
    stepDownStrip(t, 99);
    expect(t).toEqual(top);
  });
});

describe("focusScroll", () => {
  // แถบยาว 3000 px, จอ 1000 px → เลื่อนได้ 2000 px; .pin เริ่มที่ y = 800
  const base = { width: 300, vw: 1000, dist: 2000, pinTop: 800 };
  it("centres the focused step: page y = pin top + progress × dist", () =>
    expect(focusScroll({ ...base, left: 1350 })).toBe(800 + 1000));
  it("first steps clamp to the start of the pin", () => expect(focusScroll({ ...base, left: 40 })).toBe(800));
  it("last steps clamp to the end", () => expect(focusScroll({ ...base, left: 2900 })).toBe(800 + 2000));
  it("no sideways room: stays at the pin top", () => expect(focusScroll({ ...base, left: 500, dist: 0 })).toBe(800));
});

describe("module split", () => {
  it("the light module never imports three.js statically", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/components/journey-track.js", "utf8");
    expect(src).not.toMatch(/^\s*import[^;]*["']three/m);
    expect(src).toMatch(/import\(["']\.\/journey3d\.js["']\)/);
  });
  it("journey3d still re-exports the pure helpers", async () => {
    const m = await import("../src/components/journey3d.js");
    expect(m.canUse3d).toBe(canUse3d);
    expect(m.stripTier).toBe(stripTier);
  });
});
