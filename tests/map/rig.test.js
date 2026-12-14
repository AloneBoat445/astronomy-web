import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { createRig } from "../../src/map/view/rig.js";
import { galBasis, galView, GAL_MAX_POLAR } from "../../src/map/galaxy-geom.js";
import { toWorld } from "../../src/map/frame.js";

// canvas ปลอมพอให้ OrbitControls ผูกอีเวนต์ได้
const noop = () => {};
const fakeCanvas = () => ({
  addEventListener: noop, removeEventListener: noop, style: {},
  ownerDocument: { addEventListener: noop, removeEventListener: noop },
});
const renderer = { setSize: noop };
const AXIS = toWorld(galBasis()[2]);
const deg = (r) => (r * 180) / Math.PI;
const UP = new THREE.Vector3(0, 1, 0);
const fromUp = (rig) => deg(rig.camera.position.clone().sub(rig.controls.target).normalize().angleTo(UP));
const polar = (rig) => rig.camera.position.clone().sub(rig.controls.target).normalize().angleTo(new THREE.Vector3(AXIS.x, AXIS.y, AXIS.z));
const galRig = () => createRig(fakeCanvas(), renderer, "galaxy", undefined, { axis: AXIS, maxPolar: GAL_MAX_POLAR });

describe("rig", () => {
  it("keeps the default polar range and world up without options", () => {
    const r = createRig(fakeCanvas(), renderer, "stars");
    expect(r.controls.minPolarAngle).toBe(0.15);
    expect(r.controls.maxPolarAngle).toBeCloseTo(Math.PI - 0.15, 12);
    expect(r.camera.up.y).toBe(1);
  });
  it("galaxy: orbits the galactic pole with the polar range capped at GAL_MAX_POLAR", () => {
    const r = galRig();
    expect(r.controls.minPolarAngle).toBe(0.15);
    expect(r.controls.maxPolarAngle).toBe(GAL_MAX_POLAR);
    expect(r.camera.up.y).toBe(1); // ภาพไม่เอียง
  });
  it("galaxy: an arrival at galView(30) is not moved when the controls take over", () => {
    const r = galRig();
    const d = galView(30);
    r.place({ x: 0, y: 0, z: 0 }, 1e5, d);
    const before = r.camera.position.clone();
    r.rest(100, 1e6, false);
    r.track(new THREE.Vector3(), 1 / 60);
    expect(r.camera.position.distanceTo(before)).toBeLessThan(1e-6 * 1e5);
  });
  it("galaxy: idle spin stays 30° off the pole and ≥ 14° from the ecliptic pole", () => {
    const r = galRig();
    r.place({ x: 0, y: 0, z: 0 }, 1e5, galView(30));
    r.rest(100, 1e6, true);
    let min = 180;
    for (let i = 0; i < 200 * 30; i++) {
      r.track(new THREE.Vector3(), 1 / 30);
      min = Math.min(min, fromUp(r));
      expect(deg(polar(r))).toBeCloseTo(30, 6);
    }
    expect(min).toBeGreaterThanOrEqual(14);
  });
  it("galaxy: a drag towards the ecliptic pole is clamped clear of it", () => {
    const r = galRig();
    r.place({ x: 0, y: 0, z: 0 }, 1e5, { x: 0, y: 1, z: 1e-9 }); // ตรงขั้วเหนือ ecliptic
    r.rest(100, 1e6, false);
    for (let i = 0; i < 300; i++) r.track(new THREE.Vector3(), 1 / 60);
    expect(polar(r)).toBeLessThanOrEqual(GAL_MAX_POLAR + 1e-9);
    expect(fromUp(r)).toBeGreaterThanOrEqual(14);
  });
});
