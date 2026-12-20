import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { buildScenes, figureInside } from "../src/lib/journey-scenes.js";

const tex = () => new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
const lcg = (s = 11) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const make = (o = {}) => buildScenes({
  THREE, dot: tex(), halo: tex(), sun: new THREE.Vector3(-0.6, 0.45, 0.7),
  rnd: lcg(), home: [13.75, 100.5], textures: { earth: null, water: null }, lite: true, ...o,
});
const count = (g) => { let n = 0; g.traverse((o) => { if ((o.isPoints || o.isLineSegments) && o.geometry.attributes.position) n += o.geometry.attributes.position.count; }); return n; };
const texts = (o) => o.labels.map((l) => l.text);

describe("buildScenes", () => {
  it("returns six objects that tick", () => {
    const s = make();
    expect(Object.keys(s).sort()).toEqual(["earth", "lani", "milky", "proxima", "solar", "you"]);
    for (const o of Object.values(s)) {
      expect(o.g).toBeInstanceOf(THREE.Group);
      expect(typeof o.base).toBe("number");
      expect(() => o.tick(1.5, 1)).not.toThrow();
    }
  });
  it("lite has fewer points", () => {
    const a = make({ lite: true }), b = make({ lite: false });
    for (const k of ["you", "milky", "lani"]) expect(count(a[k].g)).toBeLessThan(count(b[k].g));
  });
  it("has the labels", () => {
    const s = make();
    expect(texts(s.earth)).toEqual(["you"]);
    expect(texts(s.lani)).toEqual(["Milky Way", "Great Attractor"]);
    expect(texts(s.solar)).toEqual(["Earth"]);
    expect(texts(s.proxima)).toEqual(["Proxima b"]);
  });
  it("is deterministic for a seeded rnd", () => {
    const first = (s) => { let a; s.milky.g.traverse((o) => { if (o.isPoints && !a) a = Array.from(o.geometry.attributes.position.array.slice(0, 30)); }); return a; };
    expect(first(make())).toEqual(first(make()));
  });
  it("earth swaps textures and shows the you label when facing", () => {
    const s = make();
    s.earth.tick(0, 1);
    s.earth.g.updateMatrixWorld(true);
    expect(() => s.earth.setTextures({ earth: tex(), water: tex() })).not.toThrow();
    s.earth.labels[0].at();
  });
});

describe("figureInside", () => {
  it("is inside head, torso, legs, feet", () => {
    expect(figureInside(100, 36)).toBe(true);
    expect(figureInside(100, 130)).toBe(true);
    expect(figureInside(85, 300)).toBe(true);
    expect(figureInside(80, 386)).toBe(true);
    expect(figureInside(57, 150)).toBe(true);   // แขน
  });
  it("is outside empty space", () => {
    expect(figureInside(10, 10)).toBe(false);
    expect(figureInside(100, 300)).toBe(false); // ช่องระหว่างขา
    expect(figureInside(190, 390)).toBe(false);
    expect(figureInside(100, 5)).toBe(false);
  });
});
