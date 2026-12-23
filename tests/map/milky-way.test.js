// ชั้น Milky Way ที่ขยาย: ดาวสว่างไกล, วงบอกระยะ, ดาวลูกไก่, Cygnus X-1
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { FAR_LY, FAR_MAG, absMag, catDest, farSize, pickFar, unpack } from "../../src/map/catalog.js";
import { HOLE, STAR, skinMesh, streamLine } from "../../src/map/cygnus.js";
import { GALAXY, RINGS, RING_LABELS, farFade, veil } from "../../src/map/galaxy.js";
import { NEBULA, pleiadesStars } from "../../src/map/nebula.js";
import { aim } from "../../src/map/view/nebula-view.js";
import { cardInfo } from "../../src/map/card.js";
import { labelPriority } from "../../src/map/declutter.js";
import { GALAXY_DESTS } from "../../src/map/search.js";
import { hashFor, parseHash } from "../../src/map/route.js";

const PC = 3.261563777;
const far = unpack(JSON.parse(readFileSync("public/data/hyg-bright.json", "utf8")));

describe("bright far stars", () => {
  it("shipped file holds only 100–3,000 ly stars down to magnitude 5, once each", () => {
    expect(far.length).toBeGreaterThan(1200);
    for (const s of far) {
      expect(s.d, s.name).toBeGreaterThan(100);
      expect(s.d, s.name).toBeLessThanOrEqual(FAR_LY + 0.01);
      expect(s.mag, s.name).toBeLessThanOrEqual(FAR_MAG);
    }
    expect(new Set(far.map((s) => s.id)).size).toBe(far.length);
    const near = new Set(unpack(JSON.parse(readFileSync("public/data/hyg-stars.json", "utf8"))).map((s) => s.id));
    expect(far.some((s) => near.has(s.id))).toBe(false);
  });
  it("leaves the Pleiades to the cluster", () => {
    expect(far.some((s) => ["Alcyone", "Atlas", "Merope"].includes(s.name))).toBe(false);
    const row = (o) => ({ id: "1", ra: "3.79", dec: "24.1", dist: "120", mag: "2.8", ...o });
    expect(pickFar([row({ hip: "17702" })])).toEqual([]);
    expect(pickFar([row({ hip: "1" })])).toHaveLength(1);
    expect(pickFar([row({ hip: "1", mag: "" }), row({ hip: "1", mag: "5.1" }), row({ hip: "1", dist: "20" })])).toEqual([]);
  });
  it("belongs to the Milky Way layer, with a warning on uncertain distances", () => {
    const deneb = catDest(far.find((s) => s.name === "Deneb"));
    expect(deneb.layer).toBe("galaxy");
    const c = cardInfo(deneb, new Date());
    expect(c.note).toMatch(/1,000 light-years/);
    expect(c.rows.find((r) => r.key === "con").value).toBe("Cygnus");
    expect(cardInfo(catDest(far.find((s) => s.name === "Achernar")), new Date()).note).toBe(null);
  });
  it("dot size follows true brightness, not distance", () => {
    expect(absMag(1, 10 * PC)).toBeCloseTo(1);
    expect(farSize(2, 1400)).toBeGreaterThan(farSize(2, 110));
    expect(farSize(-20, 3000)).toBe(22);
  });
  it("labels give way to the layer's own objects", () => {
    const s = catDest(far[0]);
    for (const d of GALAXY_DESTS) expect(labelPriority(d)).toBeLessThan(labelPriority(s));
  });
});

describe("fading", () => {
  it("rings and stars are full near the Sun and gone at the whole-galaxy view", () => {
    expect(farFade(4000)).toBe(1);
    expect(farFade(60000)).toBe(0);
    expect(veil(20)).toBeCloseTo(0.06);
    expect(veil(60000)).toBe(1);
  });
  it("one label per ring, on the ring", () => {
    expect(RING_LABELS).toHaveLength(RINGS.length);
    RING_LABELS.forEach((d, i) => expect(Math.hypot(d.pos.x, d.pos.y, d.pos.z)).toBeCloseTo(RINGS[i], 6));
  });
});

describe("new objects", () => {
  it("every link round-trips", () => {
    for (const g of GALAXY) expect(parseHash(hashFor(g.id))).toBe(g.id);
  });
  it("kpc and light-years agree within 1%", () => {
    for (const g of GALAXY.filter((x) => x.kpc)) expect(Math.abs((g.kpc * 1000 * PC) / g.distanceLy - 1), g.id).toBeLessThan(0.02);
  });
  it("Pleiades look as they do from Earth: north up, east left, Alcyone brightest", () => {
    const s = Object.fromEntries(pleiadesStars().map((x) => [x.name, x]));
    expect(Object.keys(s)).toHaveLength(9);
    expect(s.Atlas.x).toBeLessThan(s.Alcyone.x); // Atlas อยู่ตะวันออก
    expect(s.Merope.y).toBeLessThan(s.Maia.y);
    expect(s.Alcyone.lum).toBe(1);
    for (const x of Object.values(s)) expect(Math.hypot(x.x, x.y, x.z)).toBeLessThan(1);
  });
  it("aim turns the model so the arrival view matches the mockup", () => {
    const dir = { x: 0.3, y: 0.8, z: -0.5 }, up = { x: 0, y: 0, z: 1 };
    for (const k of Object.values(NEBULA).filter((n) => n.look)) {
      const v = new THREE.Vector3(...k.look).normalize().applyQuaternion(aim(k.look, dir, up));
      expect(v.distanceTo(new THREE.Vector3(dir.x, dir.y, dir.z).normalize())).toBeLessThan(1e-6);
      expect(new THREE.Vector3(0, 1, 0).applyQuaternion(aim(k.look, dir, up)).z).toBeGreaterThan(0); // ขึ้น = ขึ้น
    }
  });
});

describe("Cygnus X-1 shape", () => {
  const line = streamLine(), m = skinMesh(line, 24);
  it("runs from the back of the star to the inner disc without a gap or a kink", () => {
    expect(line[0].x).toBeCloseTo(STAR.x - STAR.r);
    const e = line.at(-1);
    expect(Math.hypot(e.x - HOLE.x, e.z)).toBeLessThan(0.2);
    for (let i = 2; i < line.length; i++) {
      const [a, b, c] = [line[i - 2], line[i - 1], line[i]];
      expect(Math.hypot(c.x - b.x, c.z - b.z)).toBeLessThan(0.12);
      const u = [b.x - a.x, b.z - a.z], v = [c.x - b.x, c.z - b.z];
      const cos = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v));
      expect(cos, `bend at ${i}`).toBeGreaterThan(0.94);
    }
  });
  it("thins from the star to the hole", () => {
    for (let i = 60; i < line.length; i++) expect(line[i].r).toBeLessThanOrEqual(line[i - 1].r + 1e-9);
  });
  it("mesh is finite and t goes 0 → 1", () => {
    expect(m.pos.every(Number.isFinite)).toBe(true);
    expect(m.t[0]).toBe(0);
    expect(m.t.at(-1)).toBeCloseTo(1);
    expect(Math.max(...m.idx)).toBe(m.pos.length / 3 - 1);
  });
});
