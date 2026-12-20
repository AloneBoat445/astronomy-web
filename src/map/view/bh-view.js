// มุมมองหลุมดำ Sagittarius A* — canvas ของตัวเอง + renderer ของตัวเอง
// ใช้ shader เดียวกับหน้าแรก (blackhole.frag.glsl) ในโหมด SGR + bloom (EffectComposer)
// ระยะกล้องเก็บเป็น AU; ส่งเข้า shader เป็น Rs (auToRs); กล้องป้ายชื่อ = bhBasis/bhProject (ตรงกับ shader)
// ข้อตกลง:
// - canvas ต้องมีขนาดจาก CSS (เช่น position:fixed; inset:0 หรือ width/height 100%)
//   ถ้าไม่มี จะใช้ขนาดของ parent แล้วตั้ง style width/height = 100% ให้เอง (กันภาพหดทุกครั้งที่ resize)
// - dispose() เป็นครั้งสุดท้ายของ canvas นั้น (บังคับปล่อยบริบท WebGL) → view ใหม่ต้องใช้ canvas ใหม่
//   ซ่อนชั่วคราวให้ใช้ show(0) แทน; หลัง dispose ทุกเมธอดไม่ทำอะไร
// - lost = true เมื่อบริบท WebGL หลุด หรือ shader คอมไพล์/ลิงก์ไม่ผ่าน → แอปถอยกลับไปดาราจักร
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import frag from "../../shaders/blackhole.frag.glsl?raw";
import { withMode, auToRs, BH_MIN, BH_MAX, BH_START, S_STARS, sStarPos, bhAz, bhEl, bhBasis, bhProject, bhLens, BH_AIM } from "../bh.js";
import { mapTier } from "../../lib/quality.js";

// three ใส่ #version เอง → ตัดบรรทัดแรกทิ้ง (เก็บ #define SGR ไว้)
const FRAG = withMode(frag, "sgr").replace(/^#version[^\n]*\n/, "");
const VERT = "in vec3 position;\nvoid main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";
const TOP = mapTier({ width: Infinity, cores: Infinity });
const BLOOM = [0.45, 0.32, 0.7]; // strength, radius, threshold (mockup)
const LOOK_X = 0.005, LOOK_Y = 0.004; // เรเดียนต่อ px ที่ลาก
const AIM_Y = BH_AIM; // มุมเงยเพิ่ม/ลดได้ทั้งช่วงของ bhEl (เหนือ–ใต้จาน)
const NARROW = 760; // จอแคบ: หลุมดำเลื่อนขึ้นแทนเลื่อนซ้าย

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ขนาด CSS ของ canvas (px) — ไม่มีขนาด CSS = ใช้ parent (fill: ต้องตั้ง style 100%)
// canvas ไม่มี CSS: clientWidth = width ของบัฟเฟอร์ → ถ้าใช้ตรง ๆ ภาพจะหดทุกครั้ง
export function bhSize(c) {
  const w = c.clientWidth, h = c.clientHeight;
  const styled = c.style?.width || c.style?.height;
  const intrinsic = w === c.width && h === c.height;
  if (w > 0 && h > 0 && (styled || !intrinsic)) return { w, h, fill: false };
  const p = c.parentElement;
  return { w: p?.clientWidth || globalThis.innerWidth || 1, h: p?.clientHeight || globalThis.innerHeight || 1, fill: true };
}

export function createBhView(canvas, { tier } = {}) {
  let T = { ...TOP, ...tier };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  let lost = false, disposed = false;
  // shader คอมไพล์/ลิงก์ไม่ผ่าน: three เรียกตัวนี้แทน console.error → ตั้ง lost (ไม่ปล่อยจอดำเงียบ ๆ)
  renderer.debug.checkShaderErrors = true;
  renderer.debug.onShaderError = (gl, prog) => {
    lost = true;
    console.warn("black hole shader failed:", gl.getProgramInfoLog(prog) || "compile error");
  };

  const S = S_STARS.map(() => new THREE.Vector3());
  const U = {
    uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uSteps: { value: T.bhSteps },
    uMouse: { value: new THREE.Vector2() },
    uShift: { value: new THREE.Vector2(-0.12, 0) },
    uLens: { value: new THREE.Vector3() },
    uCam: { value: new THREE.Vector3(0, bhEl(0), auToRs(BH_START)) },
    uS: { value: S },
  };
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: U, depthTest: false, depthWrite: false });
  const geo = new THREE.PlaneGeometry(2, 2);
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(geo, mat);
  quad.frustumCulled = false;
  scene.add(quad);
  const cam = new THREE.Camera();

  // bloom เสมอผ่าน composer (OutputPass แปลง linear → sRGB); ปิด bloom = ปิดแค่ pass
  const comp = new EffectComposer(renderer);
  comp.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), ...BLOOM);
  comp.addPass(bloom);
  const out = new OutputPass();
  comp.addPass(out);

  let W = 1, H = 1;
  function resize() {
    if (disposed) return;
    const sz = bhSize(canvas);
    if (sz.fill) { canvas.style.width = "100%"; canvas.style.height = "100%"; }
    W = sz.w;
    H = sz.h;
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 1.5); // อ่านใหม่ทุกครั้ง (ย้ายจอ/ซูมเบราว์เซอร์)
    const pr = dpr * T.bhScale; // เรนเดอร์เล็กกว่าจอ แล้วให้ CSS ขยาย
    renderer.setPixelRatio(pr);
    renderer.setSize(W, H, false);
    comp.setPixelRatio(pr);
    comp.setSize(W, H);
    const k = pr * (T.bloomRes ?? 1);
    bloom.setSize(Math.max(1, Math.round(W * k)), Math.max(1, Math.round(H * k)));
    renderer.getDrawingBufferSize(U.uRes.value);
    const narrow = W < NARROW;
    U.uShift.value.set(narrow ? 0 : -0.12, narrow ? 0.12 : 0);
  }

  function setTier(t) {
    if (disposed) return;
    const prev = T;
    T = { ...T, ...t };
    U.uSteps.value = T.bhSteps;
    bloom.enabled = T.bloom !== false;
    if (T.bhScale !== prev.bhScale || T.bloomRes !== prev.bloomRes) resize();
  }
  setTier({});
  resize();
  // คอมไพล์ตอนสร้าง: shader พังจะรู้ทันที (lost) ก่อนเฟดเข้า
  try { renderer.compile(scene, cam); } catch (e) { lost = true; }

  // สถานะกล้อง: aim = เป้าที่ลาก, look = ค่าที่ค่อย ๆ ตาม; ระยะ AU: target / cur
  const aim = { x: 0, y: 0 }, look = { x: 0, y: 0 };
  let target = BH_START, cur = BH_START, time = 0;
  let alpha = 0;
  let basis = bhBasis(bhAz(0, 0), bhEl(0), auToRs(cur));

  function setDist(au) { if (!disposed) target = clamp(au, BH_MIN, BH_MAX); }
  function look2(dx, dy) {
    if (disposed) return;
    aim.x += dx * LOOK_X;
    aim.y = clamp(aim.y + dy * LOOK_Y, AIM_Y[0], AIM_Y[1]);
  }

  function show(a) {
    alpha = clamp(+a || 0, 0, 1);
    canvas.style.opacity = String(alpha);
    canvas.style.visibility = alpha > 0 ? "" : "hidden"; // 0 = ซ่อน + ไม่วาด
  }
  show(0);

  // อัปเดตกล้อง + ดาว S (ใช้ทั้ง render และ labels)
  const tmp = { x: 0, y: 0, z: 0 };
  function update(dt, reduced) {
    if (!reduced) time += dt; // ลดการเคลื่อนไหว = เวลาหยุด (ไม่หมุนเอง)
    const k = reduced ? 1 : 1 - Math.exp(-dt * 5);
    look.x += (aim.x - look.x) * k;
    look.y += (aim.y - look.y) * k;
    // ซูมแบบ log ให้นุ่ม; ลดการเคลื่อนไหว = ทันที
    const kz = reduced ? 1 : 1 - Math.exp(-dt * 8);
    cur = Math.exp(Math.log(cur) + (Math.log(target) - Math.log(cur)) * kz);
    const rs = auToRs(cur);
    U.uTime.value = time;
    U.uCam.value.set(look.x, bhEl(look.y), rs);
    basis = bhBasis(bhAz(time, look.x), bhEl(look.y), rs);
    const ro = basis.ro;
    S_STARS.forEach((o, i) => {
      sStarPos(o, time, tmp);
      S[i].set(tmp.x - ro.x, tmp.y - ro.y, tmp.z - ro.z).normalize();
    });
  }

  function render(dt = 0, reduced = false) {
    if (disposed || lost || alpha <= 0) return; // ซ่อนอยู่ = ไม่วาดเลย
    update(Math.min(0.05, Math.max(0, dt)), reduced);
    comp.render();
  }

  // ป้ายชื่อ: พิกัด CSS ของใจกลางหลุมดำ + ดาว S (กล้องเดียวกับ shader)
  // ดาว S: ใช้ตำแหน่งหลังแสงโค้ง (bhLens) ให้ป้ายตรงกับภาพหลักของดาว
  function labels() {
    if (disposed) return [];
    const sh = U.uShift.value;
    const vis = alpha > 0 && !lost;
    const c = { x: -basis.ro.x, y: -basis.ro.y, z: -basis.ro.z };
    const rs = auToRs(cur);
    const list = [{ id: "sgr-a-star", d: c }, ...S_STARS.map((o, i) => ({ id: o.n, d: bhLens(S[i], basis, rs) }))];
    return list.map(({ id, d }) => {
      const p = d && bhProject(d, basis, W, H, sh);
      const inView = p && p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H; // นอกจอ = ไม่แสดง
      return p ? { id, x: p.x, y: p.y, on: vis && inView } : { id, x: 0, y: 0, on: false };
    });
  }

  const onLost = () => { lost = true; };
  canvas.addEventListener("webglcontextlost", onLost);

  // ครั้งสุดท้าย: canvas นี้ใช้ WebGL ไม่ได้อีก (view ใหม่ = canvas ใหม่)
  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener("webglcontextlost", onLost);
    mat.dispose();
    geo.dispose();
    bloom.dispose();
    out.dispose();
    comp.dispose();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss(); // คืนบริบท WebGL ทันที
  }

  return {
    show, setDist, look: look2, render, setTier, resize, dispose, labels,
    get dist() { return target; }, // ระยะเป้าหมาย (AU) — ภาพค่อย ๆ ตามไป
    get el() { return bhEl(look.y); }, // มุมเงยที่วาดอยู่ (เรเดียน)
    get yaw() { return look.x; }, // มุมราบที่ลากเอง (เรเดียน) ไม่รวมการหมุนตามเวลา
    get turnPx() { return (2 * Math.PI) / LOOK_X; }, // px ที่ลากครบหนึ่งรอบ
    get lost() { return lost; },
    get disposed() { return disposed; },
    get tier() { return { ...T }; },
  };
}
