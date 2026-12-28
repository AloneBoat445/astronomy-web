import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { FALL_FROM, FRAMES, frameAt, labelAt } from "../src/components/home/scrub.js";
import { aimFrom } from "../src/games/sling/aim.js";

describe("story pictures on the home page", () => {
  it("cover all frames, and never ask for one that does not exist", () => {
    expect(frameAt(0)).toEqual({ i: 0, mix: 0 });
    expect(frameAt(1)).toEqual({ i: FRAMES - 2, mix: 1 });
    for (let at = -0.2; at < 1.2; at += 0.01) expect(frameAt(at).i + 1).toBeLessThan(FRAMES);
  });
  it("move forward only", () => {
    let last = -1;
    for (let at = 0; at <= 1; at += 0.004) { const { i, mix } = frameAt(at); expect(i + mix).toBeGreaterThanOrEqual(last); last = i + mix; }
  });
  it("label the distance the frame was drawn at", () => {
    expect(labelAt("fall", 0)).toBe(`${FALL_FROM} × horizon`);
    expect(labelAt("fall", 0.5)).toBe("5.1 × horizon"); // √26
    expect(labelAt("fall", 1)).toBe("The horizon");
  });
  it("name the first and last stage of the star", () => expect([labelAt("star", 0), labelAt("star", 1)]).toEqual(["A cold cloud", "A black hole is left"]));
  it("have their picture sheets", () => { for (const n of ["star", "fall"]) expect(existsSync(`public/media/${n}-frames.webp`)).toBe(true); });
});

describe("aimFrom", () => {
  it("ignores tiny pulls, caps power, points opposite to the pull", () => {
    expect(aimFrom(5, 5)).toBeNull();
    expect(aimFrom(9999, 0)).toEqual({ a: 0, p: 1 });
    expect(aimFrom(0, 162)).toEqual({ a: Math.PI / 2, p: 0.5 });
  });
});
