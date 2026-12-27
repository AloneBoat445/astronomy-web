// ฉากกลุ่มท้องถิ่น: ทางช้างเผือก แอนโดรเมดา ไทรแองกูลัม (สามมิติ) + กาแล็กซีแคระ + วง 1/2/3 ล้านปีแสง
import * as THREE from "three";
import { toWorld } from "../frame.js";
import { galBasis } from "../galaxy-geom.js";
import { GALAXY_OV } from "../galaxy.js";
import { GROUP_OV, HOME_MLY, outerExtent } from "../outer.js";
import { screenPx } from "../nebula.js";
import { rng } from "../rng.js";
import { BLUE, at3, createOuterBase, v3 } from "./outer-base.js";
import { createSpiral } from "./spiral-view.js";

const MW = { r: 0.055, big: 3.6, look: { pitch: 4.6, bar: 1, bulge: 0.8, gain: 0.8 } }; // ทางช้างเผือก: รัศมีราว 55,000 ปีแสง
const g3 = (rnd) => rnd() + rnd() + rnd() - 1.5;

export function createGroupScene(canvas, { dests, tier, onFail } = {}) {
  const mid = at3(dests.find((d) => d.id === "local-group").pos);
  const b = createOuterBase(canvas, "group", { dests, ov: [GROUP_OV, mid], bloom: [0.3, 0.5, 0.35], extent: outerExtent, sky: [2200, 60], tier, onFail });
  const { scene, points, glow } = b;

  const add = (id, at, r, normal, look, opt) => {
    const s = createSpiral(at, r, normal, look, opt);
    Object.defineProperty(s, "id", { value: id });
    scene.add(s.root);
    b.spirals.push(s);
    return s;
  };
  b.at.set(GALAXY_OV, at3(HOME_MLY)); // ป้าย Milky Way
  const mw = add("milky-way", at3(HOME_MLY), MW.r, v3(toWorld(galBasis()[2])), MW.look, { big: MW.big });
  const by = {};
  for (const d of dests) if (d.normal) by[d.id] = add(d.id, b.at.get(d.id), d.r, v3(d.normal), d.look, { big: d.big, size: d.id === "andromeda-galaxy" && b.tier.nebSteps > 40 ? 2048 : 1024 });

  // ดาวในจานและรอบ ๆ (พิกัดกาแล็กซี): เห็นเมื่อเข้าใกล้
  const near = [];
  function stars(s, n, halo, seed) {
    const rnd = rng(seed), P = [], C = [];
    for (let i = 0; i < n; i++) {
      const r = -Math.log(1 - rnd() * 0.97) * 0.26, a = rnd() * 2 * Math.PI, k = 0.03 + rnd() ** 5 * 0.5, w = rnd();
      if (r > 1.05) continue;
      P.push(Math.cos(a) * r, g3(rnd) * 0.02, Math.sin(a) * r);
      C.push(k * (0.75 + w * 0.3), k * 0.88, k * (1.15 - w * 0.35));
    }
    for (let i = 0; i < halo; i++) {
      const r = 0.15 + rnd() ** 1.5 * 1.1, u = rnd() * 2 - 1, a = rnd() * 2 * Math.PI, q = Math.sqrt(1 - u * u), k = 0.05 + rnd() ** 3 * 0.3;
      P.push(q * Math.cos(a) * r, u * r, q * Math.sin(a) * r);
      C.push(k, k * 0.85, k * 0.65);
    }
    const p = points(P, C, 1.7, s.root);
    p.renderOrder = 4;
    near.push({ s, p });
  }
  stars(by["andromeda-galaxy"], 9000, 700, "m31-stars");
  stars(by["triangulum-galaxy"], 3000, 0, "m33-stars");

  // กาแล็กซีรี/แคระ: กลุ่มดาวฟุ้ง + แสงนวล (บริวารของแอนโดรเมดาขยายไปพร้อมกัน)
  const sats = [], fuzzy = [];
  function fuzz(at, r, n, col, seed, sat = false) {
    const rnd = rng(seed), P = [], C = [], ky = 0.5 + rnd() * 0.4, kz = 0.6 + rnd() * 0.4, g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const k = 0.1 + rnd() ** 3 * 0.8 + (sat ? 0.15 : 0), w = col ? rnd() : 0.15;
      P.push(g3(rnd) * 0.8, g3(rnd) * ky * 0.8, g3(rnd) * kz * 0.8);
      C.push(k * (1 - w * 0.35), k * 0.85, k * (0.65 + w * 0.6));
    }
    const p = points(P, C, 1.8, g), s = glow(col ? 0x9db8ff : 0xffd9b0, sat ? 3.2 : 4.5, new THREE.Vector3(), 0.5, g);
    p.renderOrder = s.renderOrder = 4; // วาดหลังกาแล็กซีใหญ่
    fuzzy.push({ g, p, s, dim: sat ? 0.1 : 0.42 }); // บริวารอยู่หน้าจานสว่าง ต้องไม่จาง
    g.position.copy(at);
    g.scale.setScalar(r);
    scene.add(g);
    return g;
  }
  for (const d of dests) {
    if (d.kind === "dwarfgal") fuzz(b.at.get(d.id), d.r, 420, d.blue, d.id);
    if (d.kind === "satellite") sats.push({ d, g: fuzz(b.at.get(d.id), d.r, 700, false, d.id, true), host: by[d.beside], from: b.at.get(d.beside), off: v3(toWorld(d.off)) });
  }
  glow(BLUE, 0.03, new THREE.Vector3(), 0.9); // เรา

  function render() {
    if (!b.on || !b.gl()) return;
    // บริวาร: ระยะห่างและขนาดขยายตามกาแล็กซีแม่ (มองไกลไม่จมหายในภาพของแม่)
    for (const s of sats) {
      const k = s.host.scale;
      b.at.get(s.d.id).copy(s.from).addScaledVector(s.off, k);
      s.g.position.copy(b.at.get(s.d.id));
      s.g.scale.setScalar(s.d.r * k);
      b.moveMark(s.d.id);
    }
    // ดาวหลายดวงซ้อนกันเมื่อเล็กบนจอ → หรี่ตามขนาด (ไม่กลายเป็นจุดขาวจ้า)
    for (const { g, p, s, dim } of fuzzy) {
      const px = screenPx(g.scale.x, b.api.camera.position.distanceTo(g.position), b.api.fov, b.rig.h);
      p.material.opacity = Math.min(1, Math.max(0.05, (px / 45) ** 1.4));
      s.material.opacity = 0.55 - dim * Math.min(1, px / 90); // ใกล้แล้วเห็นดาวแทนแสงฟุ้ง
    }
    b.radius.set(GALAXY_OV, mw.radius * 0.6);
    const big = Math.max(...b.spirals.map((s) => s.px));
    b.setRings(1 - Math.min(1, Math.max(0, (big - 90) / 120))); // เข้าใกล้กาแล็กซี = ไม่มีวงพาดหน้า
    for (const { s, p } of near) { p.material.opacity = Math.min(1, Math.max(0, (s.px - 60) / 160)); p.visible = p.material.opacity > 0; }
    b.draw();
  }
  return Object.defineProperties({ render }, Object.getOwnPropertyDescriptors(b.api));
}
