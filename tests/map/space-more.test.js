// ของเพิ่มในแผนที่: แถบวัตถุ ยานสำรวจ รูปทรงดาวเคราะห์น้อย มุมมองตอนถึงดวงจันทร์
import { describe, expect, it } from "vitest";
import { TILT, bodyPos, satOffset, arrivalDist } from "../../src/map/bodies.js";
import { GAPS, JUP_A, beltElements, inGap } from "../../src/map/belts.js";
import { MOONS } from "../../src/map/data/moons.js";
import { SOLAR_MORE } from "../../src/map/data/solar-more.js";
import { cardInfo } from "../../src/map/card.js";
import { moonAz } from "../../src/map/frame.js";
import { hasLook, lookOf, shapeRadius } from "../../src/map/rocks.js";
import { findDestination, searchDestinations } from "../../src/map/search.js";

const len = (p) => Math.hypot(p.x, p.y, p.z);
const NOW = new Date("2026-12-28T00:00:00Z");

describe("spacecraft", () => {
  // JPL Horizons 2026-01-01: 169.25, 141.71 และ 63.58 AU จากดวงอาทิตย์
  it.each([["voyager-1", 169.25], ["voyager-2", 141.71], ["new-horizons", 63.58]])("%s is where Horizons puts it", (id, au) => {
    expect(len(bodyPos(id, new Date("2026-01-01T00:00:00Z")))).toBeCloseTo(au, 1);
  });
  it("Voyager 1 was near Saturn (about 9.5 AU) when it left it in November 1980, and waits there before that", () => {
    const a = bodyPos("voyager-1", new Date("1980-11-14T00:00:00Z"));
    expect(len(a)).toBeGreaterThan(9); expect(len(a)).toBeLessThan(10.2);
    expect(bodyPos("voyager-1", new Date("1900-01-01"))).toEqual(a);
  });
  it("Voyager 2 left Neptune (about 30 AU) in August 1989", () => expect(len(bodyPos("voyager-2", new Date("1989-08-26T00:00:00Z")))).toBeCloseTo(30.2, 0));
});

describe("belts", () => {
  it("the main belt keeps out of the Kirkwood gaps and stays between Mars and Jupiter", () => {
    const { el } = beltElements("main", 4000);
    for (let i = 0; i < el.length; i += 6) { expect(inGap(el[i])).toBe(false); expect(el[i]).toBeGreaterThan(2); expect(el[i]).toBeLessThan(3.4); }
    expect(GAPS).toHaveLength(4);
  });
  it("trojans share Jupiter's orbit in two groups 60 degrees away", () => {
    const { el } = beltElements("trojan", 600), l0 = (34.4 * Math.PI) / 180;
    for (let i = 0; i < el.length; i += 6) {
      expect(el[i]).toBeCloseTo(JUP_A, 3);
      const d = Math.abs(Math.atan2(Math.sin(el[i + 3] + el[i + 4] + el[i + 5] - l0), Math.cos(el[i + 3] + el[i + 4] + el[i + 5] - l0))) * 57.2958;
      expect(d).toBeGreaterThan(15); expect(d).toBeLessThan(105);
    }
  });
  it("the Kuiper belt lies beyond Neptune", () => {
    const { el } = beltElements("kuiper", 3000);
    for (let i = 0; i < el.length; i += 6) expect(el[i] * (1 - el[i + 1])).toBeGreaterThan(26);
  });
  it("is a place to go: centred on the Sun, with its own distance and card", () => {
    const d = findDestination("kuiper-belt");
    expect(bodyPos(d.id, NOW)).toEqual({ x: 0, y: 0, z: 0 });
    expect(arrivalDist(d)).toBe(120);
    expect(cardInfo(d, NOW).rows[0]).toEqual({ key: "dist", label: "Where", value: d.span });
  });
});

describe("shapes and surfaces", () => {
  it("every solid body has its own look", () => {
    for (const d of SOLAR_MORE) if (["moon", "dwarf", "asteroid", "comet"].includes(d.kind)) expect(hasLook(d.id), d.id).toBe(true);
    for (const m of MOONS) expect(hasLook(m.id), m.id).toBe(true);
    expect(lookOf("nobody").mode).toBe(0);
  });
  it("Eros is long, Itokawa has a neck, spheres are spheres", () => {
    expect(shapeRadius("eros", 1, 0, 0) / shapeRadius("eros", 0, 0, 1)).toBeGreaterThan(2);
    expect(shapeRadius("sedna", 0.6, 0.8, 0)).toBe(1);
    for (const id of ["eros", "itokawa", "arrokoth", "67p", "ryugu", "haumea", "ida"]) for (let k = 0; k < 200; k++) {
      const z = 1 - (2 * k + 1) / 200, s = Math.sqrt(1 - z * z), a = k * 2.39996, r = shapeRadius(id, s * Math.cos(a), s * Math.sin(a), z);
      expect(r).toBeGreaterThan(0.15); expect(r).toBeLessThan(2.4);
    }
  });
});

describe("moons", () => {
  it("Saturn's moons circle in the plane of its rings, Uranus's moons almost upright", () => {
    const m = MOONS.find((x) => x.id === "rhea"), u = MOONS.find((x) => x.id === "titania");
    for (let k = 0; k < 8; k++) {
      const p = satOffset(m, new Date(NOW.getTime() + k * 5e7), 1), q = satOffset(u, new Date(NOW.getTime() + k * 9e7), 1);
      expect(len(p)).toBeCloseTo(1, 9); expect(len(q)).toBeCloseTo(1, 9);
      expect(-p.y * Math.sin(TILT.saturn) + p.z * Math.cos(TILT.saturn)).toBeCloseTo(0, 9);
      expect(-q.x * Math.sin(TILT.uranus) + q.z * Math.cos(TILT.uranus)).toBeCloseTo(0, 9);
    }
  });
  it("the camera arrives on the lit side", () => {
    for (let a = 0; a < 6.2; a += 0.4) for (let b = 0; b < 6.2; b += 0.4) {
      const az = moonAz({ x: Math.sin(a), z: Math.cos(a) }, { x: Math.sin(b), z: Math.cos(b) }, 0);
      expect(Math.cos(az - b)).toBeGreaterThan(0.1);
    }
  });
});

describe("finding the new places", () => {
  it.each([["voyager", "voyager-1"], ["asteroid belt", "asteroid-belt"], ["hale-bopp", "hale-bopp"], ["ultima thule", "arrokoth"], ["DART", "didymos"]])("%s", (q, id) =>
    expect(searchDestinations(q).map((d) => d.id)).toContain(id));
});
