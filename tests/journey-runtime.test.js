import { describe, it, expect } from "vitest";
import { canUse3d, stripTier } from "../src/components/journey-track.js";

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
