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
const galRig = () => createRig(fakeCanvas(), renderer, "galaxy", undefined, { axis: AXIS, maxPolar: GAL_MAX_POLAR, upIsAxis: true });
const AX = new THREE.Vector3(AXIS.x, AXIS.y, AXIS.z).normalize();
// ทิศที่ห่างแกนดาราจักร a เรเดียน (เอียงไปทาง v ใด ๆ ที่ตั้งฉากแกน)
const atPolar = (a) => {
  const side = new THREE.Vector3(1, 0, 0).sub(AX.clone().multiplyScalar(AX.x)).normalize();
  return AX.clone().multiplyScalar(Math.cos(a)).add(side.multiplyScalar(Math.sin(a)));
};

describe("rig", () => {
  it("keeps the default polar range and world up without options", () => {
    const r = createRig(fakeCanvas(), renderer, "stars");
    expect(r.controls.minPolarAngle).toBe(0.15);
    expect(r.controls.maxPolarAngle).toBeCloseTo(Math.PI - 0.15, 12);
    expect(r.camera.up.y).toBe(1);
  });
  it("galaxy: GAL_MAX_POLAR is π − 0.15 (orbit all the way round)", () => {
    expect(GAL_MAX_POLAR).toBeCloseTo(Math.PI - 0.15, 12);
  });
  it("galaxy: orbits the galactic pole with camera.up = the axis (screen top = galactic north)", () => {
    const r = galRig();
    expect(r.controls.minPolarAngle).toBe(0.15);
    expect(r.controls.maxPolarAngle).toBe(GAL_MAX_POLAR);
    expect(r.camera.up.distanceTo(AX)).toBeLessThan(1e-12);
  });
  it("galaxy: a pose at polar π − 0.2 (from below) is kept and up stays the axis", () => {
    const r = galRig();
    r.place({ x: 0, y: 0, z: 0 }, 1e5, atPolar(Math.PI - 0.2));
    r.rest(100, 1e6, false);
    for (let i = 0; i < 120; i++) r.track(new THREE.Vector3(), 1 / 60);
    expect(polar(r)).toBeGreaterThan(2.9);
    expect(r.camera.up.distanceTo(AX)).toBeLessThan(1e-12);
  });
  it("galaxy: edge-on (polar 90°) keeps the disc level: screen right lies in the disc plane", () => {
    const r = galRig();
    r.place({ x: 0, y: 0, z: 0 }, 1e5, atPolar(Math.PI / 2));
    r.rest(100, 1e6, false);
    r.track(new THREE.Vector3(), 1 / 60);
    r.camera.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(r.camera.matrixWorld, 0);
    expect(Math.abs(right.dot(AX))).toBeLessThan(1e-9); // ขอบจอล่าง/บนขนานดิสก์
  });
  it("setUp(v) changes camera.up for a warp; setUp(null) puts back the rig's own up", () => {
    const r = galRig();
    r.setUp({ x: 0, y: 1, z: 0 });
    expect(r.camera.up.y).toBeCloseTo(1, 12);
    r.setUp(null);
    expect(r.camera.up.distanceTo(AX)).toBeLessThan(1e-12);
    const s = createRig(fakeCanvas(), renderer, "stars");
    s.setUp(AX);
    s.setUp(null);
    expect(s.camera.up.y).toBe(1);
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
  it("galaxy: idle spin never comes within 0.15 rad of either galactic pole", () => {
    for (const a of [0.15, Math.PI / 6, Math.PI / 2, Math.PI - 0.15]) {
      const r = galRig();
      r.place({ x: 0, y: 0, z: 0 }, 1e5, atPolar(a));
      r.rest(100, 1e6, true);
      for (let i = 0; i < 200 * 30; i += 7) {
        r.track(new THREE.Vector3(), 7 / 30);
        const p = polar(r);
        expect(p).toBeGreaterThanOrEqual(0.15 - 1e-9);
        expect(p).toBeLessThanOrEqual(Math.PI - 0.15 + 1e-9);
        expect(p).toBeCloseTo(a, 6); // หมุนรอบแกนเท่านั้น
      }
    }
  });
  it("galaxy: placed straight over the ecliptic pole, the view does not spin (up = axis)", () => {
    const r = galRig();
    r.place({ x: 0, y: 0, z: 0 }, 1e5, { x: 0, y: 1, z: 1e-9 }); // ตรงขั้วเหนือ ecliptic (ห่างแกนดาราจักร ~60°)
    r.rest(100, 1e6, false);
    for (let i = 0; i < 300; i++) r.track(new THREE.Vector3(), 1 / 60);
    expect(polar(r)).toBeCloseTo(UP.angleTo(AX), 6); // ไม่ถูกบีบ
    expect(fromUp(r)).toBeLessThan(1e-3 + 0.01);
    expect(r.camera.up.distanceTo(AX)).toBeLessThan(1e-12);
  });
});
