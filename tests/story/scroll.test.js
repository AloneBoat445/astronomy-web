import { describe, it, expect } from "vitest";
import { storyAt, mixLog, veilAt } from "../../src/story/scroll.js";

const C = [100, 300, 700];
describe("storyAt", () => {
  it("starts and ends exactly on the chapters", () => {
    expect(storyAt(0, C)).toEqual({ i: 0, f: 0 });
    expect(storyAt(9999, C)).toEqual({ i: 1, f: 1 });
  });
  it("rests around the middle of a chapter", () => {
    expect(storyAt(115, C).f).toBe(0);
    expect(storyAt(290, C).f).toBe(1);
    expect(storyAt(320, C)).toEqual({ i: 1, f: 0 });
  });
  it("is halfway between two chapters", () => expect(storyAt(500, C).f).toBeCloseTo(0.5));
  it("never goes backwards while scrolling down", () => {
    let last = -1;
    for (let y = 0; y <= 800; y += 5) { const p = storyAt(y, C); expect(p.i + p.f).toBeGreaterThanOrEqual(last); last = p.i + p.f; }
  });
});
it("mixLog moves by equal ratios", () => expect(mixLog(1, 100, 0.5)).toBeCloseTo(10));
it("veil stays open on the last chapter and closes after it", () => {
  expect(veilAt(700, 700, 800)).toBe(0);
  expect(veilAt(700 + 800, 700, 800)).toBe(1);
});
