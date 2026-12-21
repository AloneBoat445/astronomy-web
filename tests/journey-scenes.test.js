import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { buildScenes, sceneParts, figureInside, cloudMask, noiseOf, seeded, SEED, CLOUD_W } from "../src/lib/journey-scenes.js";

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
  it("sceneParts pauses between steps (short tasks) and ends with the same six", () => {
    const it2 = sceneParts({ THREE, dot: tex(), halo: tex(), sun: new THREE.Vector3(-0.6, 0.45, 0.7), rnd: lcg(), home: [13.75, 100.5], lite: true });
    let r, pauses = 0;
    while (!(r = it2.next()).done) pauses++;
    expect(pauses).toBe(5);
    expect(Object.keys(r.value).sort()).toEqual(Object.keys(make()).sort());
    expect(count(r.value.milky.g)).toBe(count(make().milky.g));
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

// ชั้นเมฆของโลก (alphaMap บน mesh ที่โปร่งใส)
const cloudsOf = (s) => { let m; s.earth.g.traverse((o) => { if (o.isMesh && o.material.alphaMap) m = o; }); return m; };
// ถอด PNG เทา 8 บิต (ตัวกรอง None/Sub/Up) → ไบต์ต่อพิกเซล
function readGray(file) {
  const b = readFileSync(file);
  let at = 8, w = 0, h = 0, type = -1;
  const idat = [];
  while (at < b.length) {
    const n = b.readUInt32BE(at), k = b.toString("ascii", at + 4, at + 8), d = b.subarray(at + 8, at + 8 + n);
    if (k === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9] * 100 + d[8]; }
    if (k === "IDAT") idat.push(d);
    at += 12 + n;
  }
  expect(type).toBe(8); // เทา (0) 8 บิต
  const raw = inflateSync(Buffer.concat(idat)), px = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (w + 1)], row = raw.subarray(y * (w + 1) + 1, (y + 1) * (w + 1));
    expect(f).toBeLessThanOrEqual(2);
    for (let x = 0; x < w; x++) {
      const a = x ? px[y * w + x - 1] : 0, u = y ? px[(y - 1) * w + x] : 0;
      px[y * w + x] = (row[x] + (f === 1 ? a : f === 2 ? u : 0)) & 255;
    }
  }
  return { w, h, px };
}

describe("clouds", () => {
  it("without a baked texture: a tiny one (cheap), same pattern", () => {
    const c = cloudsOf(make());
    expect(c).toBeTruthy();
    expect(c.material.alphaMap.image.width).toBeLessThanOrEqual(128);
  });
  it("uses textures.clouds when given (no generated texture)", () => {
    const t = tex();
    expect(cloudsOf(make({ textures: { clouds: t } })).material.alphaMap).toBe(t);
  });
  it("setTextures swaps the clouds in", () => {
    const s = make(), t = tex();
    s.earth.setTextures({ clouds: t });
    expect(cloudsOf(s).material.alphaMap).toBe(t);
  });
  it("cloudMask: opacity 0–205, north row first, deterministic", () => {
    const a = cloudMask(noiseOf(seeded()), 64), b = cloudMask(noiseOf(seeded()), 64);
    expect(a.length).toBe(64 * 32);
    expect(Array.from(a)).toEqual(Array.from(b));
    expect(Math.max(...a)).toBeLessThanOrEqual(205);
    expect(Math.max(...a)).toBeGreaterThan(0);
  });
  it("the page seed is the old inline one (11, Park–Miller)", () => {
    const r = seeded();
    let s = 11;
    for (let i = 0; i < 5; i++) expect(r()).toBe(((s = (s * 16807) % 2147483647) - 1) / 2147483646);
    expect(SEED).toBe(11);
  });
  it("public/textures/clouds.png is the baked mask of the page seed", () => {
    const { w, h, px } = readGray("public/textures/clouds.png");
    expect([w, h]).toEqual([CLOUD_W, CLOUD_W / 2]);
    const want = cloudMask(noiseOf(seeded()), CLOUD_W);
    let diff = 0;
    for (let i = 0; i < want.length; i++) if (want[i] !== px[i]) diff++;
    expect(diff).toBe(0);
  });
});

describe("thin (runtime step-down to lite)", () => {
  const drawn = (g) => { let n = 0; g.traverse((o) => { if (o.isPoints || o.isLineSegments) n += Math.min(o.geometry.drawRange.count, o.geometry.attributes.position.count); }); return n; };
  it("draws about as many points as a lite build", () => {
    const full = make({ lite: false }), lite = make({ lite: true });
    for (const k of ["you", "milky", "lani"]) {
      full[k].thin();
      const a = drawn(full[k].g), b = drawn(lite[k].g);
      expect(Math.abs(a - b) / b).toBeLessThan(0.2);
    }
  });
  it("is safe to call on every object, twice", () => {
    const s = make({ lite: false });
    for (const o of Object.values(s)) { o.thin?.(); o.thin?.(); }
    expect(drawn(s.you.g)).toBeGreaterThan(0);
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
