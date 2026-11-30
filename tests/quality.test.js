import { describe, it, expect } from "vitest";
import { chooseQuality } from "../src/lib/quality.js";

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
      .toEqual({ scale: 0.75, steps: 200, animate: true });
  });

  it("low cores and narrow width lower scale and steps", () => {
    expect(chooseQuality({ width: 390, dpr: 3, cores: 8, reducedMotion: false }))
      .toEqual({ scale: 0.5, steps: 140, animate: true });
    expect(chooseQuality({ width: 1440, dpr: 1, cores: 2, reducedMotion: false }))
      .toEqual({ scale: 0.5, steps: 140, animate: true });
  });

  it("reducedMotion disables animation", () => {
    expect(chooseQuality({ width: 1440, dpr: 1, cores: 8, reducedMotion: true }).animate).toBe(false);
  });

  it("missing values fall back to the low tier", () => {
    expect(chooseQuality({})).toEqual({ scale: 0.5, steps: 140, animate: true });
  });
});
