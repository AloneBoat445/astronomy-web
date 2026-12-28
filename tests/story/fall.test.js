import { describe, it, expect } from "vitest";
import { shadowEdge, timeLeft, tideG, trace, buildTables, clockRate, radiusKm, rowPsi } from "../../src/story/fall/physics.js";
import { HOLES, readout, storyText, signalText, duration, kilometres, bodyPull } from "../../src/story/fall/text.js";

const DEG = 180 / Math.PI;
const shadow = (r) => 180 - shadowEdge(r) * DEG; // รัศมีเงา (องศา)

describe("what the falling person sees", () => {
  it("the shadow is 84 degrees across at the horizon", () => expect(2 * shadow(1)).toBeCloseTo(2 * 42.1, 0));
  it("the shadow only grows on the way in and never passes half the sky", () => {
    let last = 0;
    for (const r of [30, 12, 3, 1.6, 1.5, 1.4, 1, 0.25, 0.0225]) { expect(shadow(r)).toBeGreaterThan(last); last = shadow(r); }
    expect(last).toBeLessThan(90);
  });
  it("far away, light bends as general relativity predicts", () => {
    const r = 2000, psi = Math.PI - Math.asin(20 / r), n = 256;
    const b = (r * Math.sin(psi)) / (1 + Math.sqrt(1 / r) * Math.cos(psi));
    const bent = trace(r, psi, new Float32Array(n), 0, n) - psi;
    expect(bent).toBeCloseTo(2 / b + (15 * Math.PI) / 16 / b ** 2, 2);
  });
});

describe("tables for the shader", () => {
  it.each([30, 3, 1.5, 1, 0.25, 0.0225])("have only finite numbers at r = %s", (r) => {
    const t = buildTables(r, 64, 64);
    expect(t.path.every(Number.isFinite) && t.ends.every(Number.isFinite)).toBe(true);
    expect(rowPsi(0.5, t.edge)).toBeCloseTo(t.edge);
  });
});

describe("numbers quoted in the story", () => {
  it("28 seconds from the horizon, 77 minutes in all, for Sagittarius A*", () => {
    expect(storyText("sgr").horizonLeft).toBe("28 s");
    expect(storyText("sgr").whole).toBe("77 min");
  });
  it("the pull reaches 10 g a tenth of a second before the end, for every size", () => {
    for (const { mass } of Object.values(HOLES)) {
      let lo = 1e-6, hi = 1e4;
      for (let i = 0; i < 80; i++) { const m = Math.sqrt(lo * hi); if (tideG(m, mass) > 10) lo = m; else hi = m; }
      expect(timeLeft(lo, mass)).toBeCloseTo(0.095, 2);
    }
  });
  it("a 10-Sun hole passes 10 g thousands of kilometres out, before the story even starts", () => {
    const r = 3000 / radiusKm(10);
    expect(tideG(r, 10)).toBeGreaterThan(10);
    expect(tideG(30, 10)).toBeGreaterThan(10);
  });
  it("M87* does not stretch you at the last stop, and leaves hours after the horizon", () => {
    expect(bodyPull(tideG(0.0225, HOLES.m87.mass))).toBe(0);
    expect(storyText("m87").horizonLeft).toBe("12 hours");
  });
});

describe("readout", () => {
  it("shows the clock outside and no signal from the horizon on", () => {
    expect(readout(12, 4.3e6).clock).toBe("71% speed");
    expect(readout(1, 4.3e6).clock).toBe("no signal");
    expect(clockRate(0.5)).toBe(0);
  });
  it("formats every scale", () => {
    expect([duration(6.6e-5), duration(0.011), duration(0.095), duration(28), duration(1200), duration(43000)]).toEqual(["66 µs", "11 ms", "0.10 s", "28 s", "20 min", "12 hours"]);
    expect([kilometres(0.66), kilometres(354), kilometres(285703), kilometres(12.7e6), kilometres(2.3e11)]).toEqual(["0.66", "354", "286,000", "12.7 million", "230 billion"]);
  });
  it("signals get out only from outside", () => {
    expect(signalText(12)).toMatch(/1\.4 times/);
    expect(signalText(1)).toMatch(/never arrives/);
  });
});
