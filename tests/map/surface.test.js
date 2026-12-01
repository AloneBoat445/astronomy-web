import { it, expect } from "vitest";
import { noise3, surfaceColor, isLand, cloudAlpha, RING, ringColor, CLOUD } from "../../src/map/surface.js";

const sphere = (n) => Array.from({ length: n }, (_, i) => { // Fibonacci sphere
  const z = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - z * z), a = i * 2.39996;
  return { x: r * Math.cos(a), y: r * Math.sin(a), z };
});
it("is deterministic", () => {
  expect(noise3(0.3, 0.2, 0.9, 7)).toBe(noise3(0.3, 0.2, 0.9, 7));
  expect(surfaceColor("earth", { x: 1, y: 0, z: 0 })).toBe(surfaceColor("earth", { x: 1, y: 0, z: 0 }));
});
it("gives Earth roughly 25-40% land and icy poles", () => {
  const pts = sphere(4000), land = pts.filter((p) => Math.abs(p.z) < 0.85 && isLand(p, 1)).length;
  const mid = pts.filter((p) => Math.abs(p.z) < 0.85).length;
  expect(land / mid).toBeGreaterThan(0.25); expect(land / mid).toBeLessThan(0.4);
  const pole = surfaceColor("earth", { x: 0, y: 0, z: 1 });
  expect(((pole >> 16) & 255) + ((pole >> 8) & 255) + (pole & 255)).toBeGreaterThan(600); // near white
});
it("colours ocean blue-dominant and land green/brown", () => {
  const pts = sphere(2000).filter((p) => Math.abs(p.z) < 0.6);
  const sea = pts.find((p) => !isLand(p, 1)), ground = pts.find((p) => isLand(p, 1));
  const c1 = surfaceColor("earth", sea), c2 = surfaceColor("earth", ground);
  expect(c1 & 255).toBeGreaterThan((c1 >> 16) & 255);
  expect((c2 >> 8) & 255).toBeGreaterThan(c2 & 255);
});
it("bands Jupiter by latitude", () => {
  const a = surfaceColor("jupiter", { x: 1, y: 0, z: 0.0 }), b = surfaceColor("jupiter", { x: 0, y: 1, z: 0.0 });
  const c = surfaceColor("jupiter", { x: Math.sqrt(0.84), y: 0, z: 0.4 });
  const d = (u, v) => Math.abs(((u >> 16) & 255) - ((v >> 16) & 255)) + Math.abs(((u >> 8) & 255) - ((v >> 8) & 255)) + Math.abs((u & 255) - (v & 255));
  expect(d(a, c)).toBeGreaterThan(d(a, b));
});
it("keeps clouds partial and moving", () => {
  const pts = sphere(1000), cov = pts.filter((p) => cloudAlpha(p, 0, 1) > 0.5).length / pts.length;
  expect(cov).toBeGreaterThan(0.15); expect(cov).toBeLessThan(0.6);
  expect(pts.some((p) => cloudAlpha(p, 0, 1) !== cloudAlpha(p, 600, 1))).toBe(true);
});
it("returns a colour for every body", () => {
  for (const id of ["sun","mercury","venus","earth","moon","mars","jupiter","saturn","uranus","neptune"])
    expect(Number.isInteger(surfaceColor(id, { x: 0, y: 0.6, z: 0.8 }))).toBe(true);
});
it("shades Saturn's ring: inner brighter than outer, gap dark", () => {
  const sum = (c) => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255);
  const inner = ringColor((RING.inner + RING.gapIn) / 2, 1), outer = ringColor((RING.gapOut + RING.outer) / 2, 1);
  const gap = ringColor((RING.gapIn + RING.gapOut) / 2, 1);
  expect(ringColor(1.5, 3)).toBe(ringColor(1.5, 3));
  expect(sum(inner)).toBeGreaterThan(sum(outer));
  expect(sum(gap)).toBeLessThan(sum(outer) / 2);
  expect(CLOUD.alpha).toBeGreaterThan(0); expect(CLOUD.alpha).toBeLessThanOrEqual(1);
});
