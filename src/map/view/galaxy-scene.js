// ฉาก Three.js ของชั้น Milky Way (หน่วย = ปีแสง, ดวงอาทิตย์ที่จุดกำเนิด)
// ดิสก์ = จุด 8,000 จุด (Points เดียว), เมฆแมเจลแลน = 600 จุดต่อก้อน, จุดหมาย = จุดขนาดคงที่ (ป้ายอยู่ใน app)
// รูปทรงทั้งหมดมาจาก galaxy-geom.js; ตำแหน่งแปลงด้วย toWorld ที่เดียว; ไม่มีงาน CPU ต่อเฟรม
import * as THREE from "three";
import { toWorld } from "../frame.js";
import { CENTRE, GALAXY_OV } from "../galaxy.js";
import { galaxyDisc, cloudPoints, galBasis, DISC_LY, GAL_MAX_POLAR } from "../galaxy-geom.js";
import { glowTex } from "./mesh.js";
import { createRig } from "./rig.js";

const N_DISC = 8000;
const N_CLOUD = 600;
const WARM = 0xffe2ba; // ใจกลาง (เหมือนภาพทางช้างเผือกหน้าแรก)
const COOL = 0xc4d4ff; // แขน
const BLUE = 0x8fb0db; // --blue ใน MASTER.md: ดวงอาทิตย์ "you are here" + จุดที่เลือก
const INK = 0xece6da; // --ink: จุดหมาย
const ALPHA = 0.5;
const CLOUD_R = { lmc: 7000, smc: 3500 }; // รัศมีเมฆแมเจลแลน (ly)
// รัศมีที่ควรเห็นในกรอบเมื่อไปถึง (ly); ไม่มีในตาราง = 5,000 ly รอบจุด; ภาพรวมเผื่อ 10% ไม่ให้ขอบดิสก์ชนแถบเวลา
const FRAME = { [GALAXY_OV]: DISC_LY * 1.1, "sgr-a-star": 10000, lmc: CLOUD_R.lmc * 1.5, smc: CLOUD_R.smc * 1.5 };
const FRAME_DEF = 5000;

const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);
const HOME = "solar-system";

export function createGalaxyScene(canvas, { dests }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x05060f, 1);

  const scene = new THREE.Scene();
  // near/far จาก clipFor(dist, "galaxy"); หมุน/ลากรอบขั้วดาราจักร → ดิสก์ไม่หันสันเข้ากล้องตอนหมุนช้า ๆ
  // มุมจากขั้วไม่เกิน GAL_MAX_POLAR → กล้องไม่เข้าใกล้ขั้ว ecliptic (ภาพไม่หมุนพลิก)
  const rig = createRig(canvas, renderer, "galaxy", undefined, { axis: toWorld(galBasis()[2]), maxPolar: GAL_MAX_POLAR });
  const { camera, controls, place, rest, pose, resize, setShift } = rig;

  const disposables = [];
  const keep = (...xs) => (disposables.push(...xs), xs[0]);
  const dotTex = keep(glowTex("rgba(255,255,255,1)", "rgba(255,255,255,0)"));

  // กลุ่มจุด (ecliptic ly) → Points ขนาดคงที่บนจอ, สีต่อจุด
  function cloud(pts, colorOf, px, opts = {}) {
    const pos = new Float32Array(pts.length * 3);
    const col = new Float32Array(pts.length * 3);
    const c = new THREE.Color();
    pts.forEach((p, i) => {
      const w = toWorld(p);
      pos[i * 3] = w.x; pos[i * 3 + 1] = w.y; pos[i * 3 + 2] = w.z;
      c.setHex(colorOf(p, i));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    });
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = keep(new THREE.PointsMaterial({
      size: px, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, ...opts,
    }));
    const pts3 = new THREE.Points(g, m);
    scene.add(pts3);
    return pts3;
  }
  const glowy = { opacity: ALPHA, blending: THREE.AdditiveBlending };

  // ดิสก์: ใจกลางอุ่น แขนเย็น (กฎสีเดียวกับภาพหน้าแรก)
  cloud(galaxyDisc(N_DISC, "mw"), (p) => (p.k < 0.35 ? WARM : COOL), 2, glowy);

  // เมฆแมเจลแลน: กลุ่มจุดรอบตำแหน่งจริงของจุดหมาย
  for (const d of dests) {
    if (CLOUD_R[d.id]) cloud(cloudPoints(N_CLOUD, d.id, d.pos, CLOUD_R[d.id]), () => COOL, 2, glowy);
  }

  // id → ตำแหน่ง (Vector3 คงที่, ไม่สร้างใหม่ทุกเฟรม); ภาพรวม = ใจกลาง
  const at = new Map();
  const ids = [];
  for (const d of dests) {
    at.set(d.id, v3(toWorld(d.pos)));
    ids.push(d.id);
  }
  at.set(GALAXY_OV, v3(toWorld(CENTRE)));

  // จุดหมาย: จุดสี ink ขนาดคงที่ วาดทับดิสก์
  const marks = cloud(dests.map((d) => d.pos), () => INK, 6, { map: dotTex });
  marks.renderOrder = 2;
  // ดวงอาทิตย์ "you are here"
  const sun = cloud([{ x: 0, y: 0, z: 0 }], () => BLUE, 8, { map: dotTex });
  sun.renderOrder = 3;

  const SUN = new THREE.Vector3();
  const posV = (id) => at.get(id) ?? SUN; // ไม่รู้จัก = ดวงอาทิตย์ (เหมือนชั้นดาว)
  const pos = (id) => {
    const p = posV(id);
    return { x: p.x, y: p.y, z: p.z };
  };
  const follow = (id, dt) => rig.track(posV(id), dt);

  const OFF = { x: 0, y: 0, r: 0, front: false };
  // HOME = ป้าย "You are here" ที่ดวงอาทิตย์ (ไม่ใช่จุดหมายของชั้นนี้ จึงไม่อยู่ใน ids/pick)
  const project = (id) => (at.has(id) ? rig.project(at.get(id), 0) : id === HOME ? rig.project(SUN, 0) : OFF);

  // คลิก: ไม่มี mesh → จุดที่ใกล้สุดบนจอ (14 px)
  const pick = (x, y) => rig.pick(x, y, [], ids, project);

  // จุดที่เลือกเป็นสี --blue
  const cAttr = marks.geometry.attributes.color;
  const ink = new THREE.Color(INK), blue = new THREE.Color(BLUE);
  function setSelected(id) {
    ids.forEach((x, i) => {
      const c = x === id ? blue : ink;
      cAttr.setXYZ(i, c.r, c.g, c.b);
    });
    cAttr.needsUpdate = true;
  }

  // ดิสก์ไม่หมุนเอง (แขนต้องผ่านดวงอาทิตย์ตลอด) — กล้องหมุนช้า ๆ ผ่าน rest()
  function spin() {}

  let shown = true;
  function render() {
    if (shown) renderer.render(scene, camera);
  }

  // ครอสเฟด: ฉากนี้ใช้ canvas ของตัวเอง → ซ้อน canvas แล้วปรับความทึบ
  function setVisible(v) {
    shown = !!v;
    canvas.style.visibility = shown ? "" : "hidden";
  }
  const setOpacity = (a) => { canvas.style.opacity = String(Math.min(1, Math.max(0, a))); };

  // รัศมี (ly) ที่ควรเห็นในกรอบเมื่อไปถึง id
  const extent = (id) => (at.has(id) ? FRAME[id] ?? FRAME_DEF : 0);

  function dispose() {
    controls.dispose();
    for (const x of disposables) x.dispose?.();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss(); // คืนบริบท WebGL ทันที (มีหลายฉาก)
  }

  return {
    camera, controls, renderer, ids,
    get fov() { return camera.fov; },
    setDate() {}, setScale() {}, pos, place, rest, follow, pose, resize, setShift, project, pick, setSelected, spin, render, dispose,
    setVisible, setOpacity, extent,
    get size() { return { w: rig.w, h: rig.h }; },
  };
}
