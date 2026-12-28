// ส่วนที่ชั้นนอกทั้งสองใช้ร่วมกัน (กลุ่มท้องถิ่น / ลาเนียเคีย): กล้อง, bloom, จุดหมาย, วงระยะ, คลิก, คุณภาพ
// หน่วย = ล้านปีแสง, ดวงอาทิตย์ที่จุดกำเนิด; แกนขึ้น = ขั้วเหนือซูเปอร์กาแล็กติก
// ตัววาด (WebGL) สร้างเมื่อเห็นชั้นนี้ครั้งแรกเท่านั้น → คนที่ไม่ได้ออกมาถึงไม่เสียแรงเครื่อง
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mapTier } from "../../lib/quality.js";
import { toWorld } from "../frame.js";
import { OUTER_RINGS, OUT_UP, ringXyz } from "../outer.js";
import { rng } from "../rng.js";
import { createCloudPass } from "./cloud-pass.js";
import { GLOW_STOPS, softDot } from "./nebula-view.js";
import { createRig } from "./rig.js";

export const BLUE = 0x8fb0db; // --blue: เรา + จุดที่เลือก
const INK = 0xece6da; // --ink: จุดหมาย
const RING_A = 0.22;
const HOME = "solar-system";
export const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);
export const at3 = (p) => v3(toWorld(p)); // พิกัดข้อมูล (ecliptic) → พิกัดโลก

// dests = จุดหมายของชั้น, ov = [id ภาพรวม, ตำแหน่ง], bloom = [แรง, รัศมี, เกณฑ์], extent(id, dest), sky = [จำนวน, ระยะ]
export function createOuterBase(canvas, layer, { dests, ov, bloom, extent, sky, tier, onFail }) {
  let T = { ...mapTier({ width: Infinity, cores: Infinity }), ...tier };
  const pr = Math.min(globalThis.devicePixelRatio || 1, 1.5);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060f);

  let renderer = null, clouds = null, comp = null, blm = null, out = null;
  const proxy = { setSize: (w, h, s) => renderer?.setSize(w, h, s) };
  const rig = createRig(canvas, proxy, layer, undefined, { axis: OUT_UP, upIsAxis: true });
  const { camera, controls, place, rest, pose, setShift, setUp } = rig;
  let broken = false;
  // คืน true = พร้อมวาด; เปิด WebGL ไม่ได้ = แจ้งครั้งเดียว (แอปสลับเป็นแบบรายการ) ไม่โยน error ใส่ลูปวาด
  function gl() {
    if (renderer) return true;
    if (broken) return false;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    } catch {
      broken = true;
      setTimeout(() => onFail?.());
      return false;
    }
    renderer.setPixelRatio(pr);
    renderer.setClearColor(0x05060f, 1);
    renderer.setSize(rig.w, rig.h, false);
    clouds = createCloudPass(renderer, scene, camera);
    ensureComp();
    return true;
  }

  const trash = [];
  const keep = (x) => (trash.push(x), x);
  const DOT = keep(softDot([[0, 1], [0.25, 0.6], [1, 0]])), GLOW = keep(softDot(GLOW_STOPS));
  const lit = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending };

  // จุดเรืองขนาดคงที่บนจอ (px)
  function points(pos, col, px, parent = scene) {
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    const p = new THREE.Points(g, keep(new THREE.PointsMaterial({ size: px, map: DOT, vertexColors: true, sizeAttenuation: false, ...lit })));
    p.frustumCulled = false;
    parent.add(p);
    return p;
  }
  function glow(hex, size, at, op = 1, parent = scene) {
    const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: GLOW, color: hex, opacity: op, ...lit })));
    s.scale.setScalar(size);
    s.position.copy(at);
    parent.add(s);
    return s;
  }

  // กาแล็กซีไกลมากเป็นฉากหลัง (ภาพประกอบ จางมาก)
  {
    const rnd = rng(`sky-${layer}`), P = [], C = [];
    for (let i = 0; i < sky[0]; i++) {
      const u = rnd() * 2 - 1, a = rnd() * 2 * Math.PI, s = Math.sqrt(1 - u * u), b = 0.05 + rnd() ** 4 * 0.35, w = rnd();
      P.push(s * Math.cos(a) * sky[1], u * sky[1], s * Math.sin(a) * sky[1]);
      C.push(b * (0.8 + w * 0.4), b * 0.92, b * (1.2 - w * 0.4));
    }
    points(P, C, 2);
  }

  const at = new Map(dests.map((d) => [d.id, at3(d.pos)]));
  at.set(ov[0], ov[1].clone());
  const byId = new Map(dests.map((d) => [d.id, d]));
  const shown = dests.filter((d) => d.kind !== "region"); // บริเวณ = จุดชม ไม่มีจุดให้กด
  const ids = shown.map((d) => d.id);

  // จุดของจุดหมาย (หายเมื่อภาพสามมิติใหญ่พอ) + เรา
  const mPos = [], mCol = [], ink = new THREE.Color(INK), blue = new THREE.Color(BLUE);
  for (const d of shown) { at.get(d.id).toArray(mPos, mPos.length); mCol.push(ink.r, ink.g, ink.b, 1); }
  const mGeo = keep(new THREE.BufferGeometry());
  mGeo.setAttribute("position", new THREE.Float32BufferAttribute(mPos, 3));
  mGeo.setAttribute("color", new THREE.Float32BufferAttribute(mCol, 4));
  const marks = new THREE.Points(mGeo, keep(new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, map: DOT })));
  marks.frustumCulled = false;
  marks.renderOrder = 6;
  scene.add(marks);
  const cAttr = mGeo.attributes.color;
  function setMark(id, a) {
    const i = ids.indexOf(id);
    if (i >= 0 && Math.abs(cAttr.getW(i) - a) > 0.01) { cAttr.setW(i, a); cAttr.needsUpdate = true; }
  }
  // บริวารที่เลื่อนตามกาแล็กซีแม่: ย้ายจุดตามตำแหน่งใหม่
  function moveMark(id) {
    const p = at.get(id), a = mGeo.attributes.position;
    a.setXYZ(ids.indexOf(id), p.x, p.y, p.z);
    a.needsUpdate = true;
  }
  let sel = null;
  function setSelected(id) {
    sel = id;
    ids.forEach((x, i) => { const c = x === id ? blue : ink; cAttr.setXYZ(i, c.r, c.g, c.b); });
    cAttr.needsUpdate = true;
  }

  // วงบอกระยะ
  const rings = new THREE.Group(), ringMat = keep(new THREE.LineBasicMaterial({ color: BLUE, transparent: true, depthWrite: false, opacity: RING_A }));
  for (const { r } of OUTER_RINGS[layer]) {
    rings.add(new THREE.LineLoop(keep(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 180 }, (_, i) => at3(ringXyz(r, i * 2))))), ringMat));
  }
  scene.add(rings);
  const ringAt = new Map(OUTER_RINGS[layer].map((d) => [d.id, at3(d.pos)]));
  let ringA = 1;
  function setRings(a) { ringA = a; rings.visible = a > 0.01; ringMat.opacity = RING_A * a; }

  const SUN = new THREE.Vector3(), OFF = { x: 0, y: 0, r: 0, front: false };
  const posV = (id) => at.get(id) ?? SUN;
  const pos = (id) => { const p = posV(id); return { x: p.x, y: p.y, z: p.z }; };
  const hide = new Set(); // ป้าย/จุดที่ไม่แสดงในมุมมองนี้ (เว้นตัวที่เลือก)
  const radius = new Map(); // รัศมีที่วาดอยู่ (ล้านปีแสง) → ป้ายไม่ทับตัวกาแล็กซี
  function project(id) {
    if (id === HOME) return rig.project(SUN, 0);
    if (ringAt.has(id)) return ringA > 0.4 ? rig.project(ringAt.get(id), 0) : OFF;
    if (hide.has(id) && id !== sel) return OFF;
    return at.has(id) ? rig.project(at.get(id), radius.get(id) ?? 0) : OFF;
  }
  const pick = (x, y, far) => rig.pick(x, y, [], ids, project, undefined, far);

  function ensureComp() {
    if (comp) return;
    comp = new EffectComposer(renderer);
    comp.addPass(new RenderPass(scene, camera));
    blm = new UnrealBloomPass(new THREE.Vector2(rig.w, rig.h), ...bloom);
    blm.enabled = T.bloom; // ปิด bloom แล้วยังผสมแสงแบบเดิม (สีไม่เพี้ยนบนเครื่องช้า)
    comp.addPass(blm);
    out = new OutputPass();
    comp.addPass(out);
    sizeComp();
  }
  function dropComp() {
    if (!comp) return;
    blm.dispose(); out.dispose(); comp.dispose();
    comp = blm = out = null;
  }
  function sizeComp() {
    if (!comp) return;
    comp.setSize(rig.w, rig.h);
    const k = pr * T.bloomRes;
    blm.setSize(Math.max(1, Math.round(rig.w * k)), Math.max(1, Math.round(rig.h * k)));
  }
  function resize(w, h) { rig.resize(w, h); sizeComp(); }
  function setTier(t) {
    const prev = T;
    T = { ...T, ...t };
    if (!renderer) return;
    blm.enabled = T.bloom;
    if (T.bloomRes !== prev.bloomRes) sizeComp();
  }

  let on = false;
  function setVisible(v) {
    on = !!v;
    canvas.style.visibility = on ? "" : "hidden";
  }
  setVisible(false);
  const spirals = []; // กาแล็กซีสามมิติ (createSpiral + id)
  function draw() {
    let can = true;
    for (const s of spirals) {
      if (s.update(camera, rig.h, T, renderer, can)) can = false;
      setMark(s.id, hide.has(s.id) && s.id !== sel ? 0 : 1 - Math.min(1, Math.max(0, (s.px - 4) / 14)));
      radius.set(s.id, s.radius * Math.min(0.5, 60 / Math.max(1, s.px))); // ไม่เกิน 60 px: กาแล็กซีเต็มจอแล้วไม่ไล่ป้ายอื่น
    }
    clouds.render(spirals, rig.w * pr, rig.h * pr, T.nebScale);
    comp.render();
  }

  const redo = () => { for (const s of spirals) s.reset(); };
  canvas.addEventListener("webglcontextrestored", redo);

  function dispose() {
    canvas.removeEventListener("webglcontextrestored", redo);
    controls.dispose();
    for (const x of trash) x.dispose?.();
    for (const s of spirals) s.dispose();
    clouds?.dispose();
    dropComp();
    if (!renderer) return;
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
  }

  return {
    scene, spirals, at, byId, hide, radius, points, glow, keep, setMark, moveMark, setRings, gl, draw, GLOW, lit, pr, rig, setBloom: (x) => { if (blm) blm.strength = x; },
    get on() { return on; }, get sel() { return sel; }, get tier() { return T; },
    api: {
      camera, controls, ids,
      get renderer() { return renderer; },
      get fov() { return camera.fov; },
      setDate() {}, setScale() {}, spin() {}, setCatalog() {},
      pos, place, rest, pose, resize, setShift, project, pick, setSelected, setUp, setVisible, setTier,
      follow: (id, dt) => rig.track(posV(id), dt),
      setOpacity(a) { canvas.style.opacity = String(Math.min(1, Math.max(0, a))); },
      extent: (id) => extent(id, byId.get(id)),
      get nebBig() { return spirals.some((s) => s.big); }, // กาแล็กซีใหญ่บนจอ = ตัวกินแรงหลัก
      get size() { return { w: rig.w, h: rig.h }; },
      dispose,
    },
  };
}
