// กล้อง + การหมุนรอบเป้า + การฉายลงจอ ที่ใช้ร่วมกันทุกชั้น (หน่วยตามชั้น: solar = AU, stars = ly)
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { clipFor } from "../layers.js";
import { pickDot } from "../frame.js";

const FOV = 50;
const HFOV_MIN = (36 * Math.PI) / 180;
const PICK_PX = 14;

// onClip(): เรียกทุกครั้งที่ปรับระยะตัดภาพ (เช่น ให้ดาวพื้นหลังตามกล้อง)
// axis: แกนหมุนรอบเป้า (พิกัดโลก) ถ้าไม่ใช่แกนขึ้น — OrbitControls จำแกนจาก camera.up ตอนสร้าง
// upIsAxis: true = camera.up คงเป็น axis (ขอบจอบน = ขั้วของ axis) → หมุนได้รอบทิศ ไม่หมุนภาพใกล้ขั้วโลก
//           false = คืน camera.up เป็นแกนขึ้นของโลก (ต้องกันกล้องห่างแกนขึ้นของโลกด้วย maxPolar)
// maxPolar: มุมสูงสุดจาก axis
export function createRig(canvas, renderer, layer, onClip, { axis, maxPolar, upIsAxis = false } = {}) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.001, 5000);

  if (axis) camera.up.set(axis.x, axis.y, axis.z).normalize();
  const controls = new OrbitControls(camera, canvas);
  if (!(axis && upIsAxis)) camera.up.set(0, 1, 0);
  const home = camera.up.clone(); // แกนขึ้นของชั้นนี้ตอนพัก

  // แกนขึ้นชั่วคราว (เช่น ไล่ระหว่างชั้นตอน warp); null = คืนแกนของชั้น
  function setUp(v) {
    if (v) camera.up.set(v.x, v.y, v.z).normalize();
    else camera.up.copy(home);
  }
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.6;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = maxPolar ?? Math.PI - 0.15;
  controls.autoRotateSpeed = 1 / 3; // = 2°/วินาที เมื่อส่ง dt
  controls.enabled = false;

  // ระยะ near/far ตามระยะกล้อง (กันภาพกระพริบ/โดนตัด) เปลี่ยนเมื่อต่างเกิน 5%
  function fit(dist) {
    onClip?.();
    const { near, far } = clipFor(dist, layer);
    if (Math.abs(near - camera.near) / camera.near > 0.05 || Math.abs(far - camera.far) / camera.far > 0.05) {
      camera.near = near;
      camera.far = far;
      camera.updateProjectionMatrix();
    }
  }

  // วางกล้องที่ target + dir·dist
  function place(t, dist, dir) {
    controls.target.set(t.x, t.y, t.z);
    camera.position.set(t.x + dir.x * dist, t.y + dir.y * dist, t.z + dir.z * dist);
    camera.lookAt(controls.target);
    fit(dist);
  }

  // พักที่เป้า: เปิดการลาก/ซูม และหมุนช้า ๆ
  function rest(min, max, spin) {
    controls.minDistance = min;
    controls.maxDistance = max;
    controls.autoRotate = spin;
    controls.enabled = true;
  }

  // ตามเป้าที่เคลื่อนที่ไปที่ p (Vector3) + อัปเดตการควบคุม
  function track(p, dt) {
    const delta = p.clone().sub(controls.target);
    camera.position.add(delta);
    controls.target.copy(p);
    controls.update(dt);
    fit(camera.position.distanceTo(controls.target));
  }

  // ทิศจากเป้าไปกล้อง + ระยะ (ท่ากล้องปัจจุบัน)
  function pose() {
    const t = controls.target;
    const d = camera.position.clone().sub(t);
    const dist = d.length() || 1;
    d.divideScalar(dist);
    return { target: { x: t.x, y: t.y, z: t.z }, dist, dir: { x: d.x, y: d.y, z: d.z } };
  }

  let W = 1, H = 1, sx = 0, sy = 0;
  // เครื่องช้า: ลดความละเอียดภาพทีละขั้น (ไม่ต่ำกว่า 0.6) คืน false = ลดไม่ได้แล้ว
  function ease() {
    const k = renderer.getPixelRatio(), n = Math.max(0.6, k * 0.8);
    if (n >= k) return false;
    renderer.setPixelRatio(n);
    renderer.setSize(W, H, false);
    return true;
  }
  function resize(w, h) {
    W = Math.max(1, w); H = Math.max(1, h);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // จอแนวตั้ง: ขยาย fov แนวตั้งให้มุมแนวนอนไม่แคบกว่า 36°
    camera.fov = Math.max(FOV, (2 * Math.atan(Math.tan(HFOV_MIN / 2) / camera.aspect) * 180) / Math.PI);
    applyShift();
  }
  // เลื่อนภาพ (px) ไปกลางพื้นที่ที่แผงไม่บัง
  function setShift(x, y) {
    if (x === sx && y === sy) return;
    sx = x; sy = y;
    applyShift();
  }
  function applyShift() {
    if (sx || sy) camera.setViewOffset(W, H, -sx, -sy, W, H);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  // ฉายจุด p (Vector3) รัศมีวาด rad ลงจอ: { x, y (px), r (px), front }
  const tmp = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  function project(p, rad) {
    camera.getWorldDirection(camDir);
    const depth = tmp.copy(p).sub(camera.position).dot(camDir);
    tmp.copy(p).project(camera);
    const front = depth > 0 && Math.abs(tmp.x) < 1.2 && Math.abs(tmp.y) < 1.2;
    const scale = H / 2 / Math.tan((camera.fov * Math.PI) / 360);
    const r = depth > 0 ? (rad * scale) / depth : 0;
    return { x: ((tmp.x + 1) / 2) * W, y: ((1 - tmp.y) / 2) * H, r, front };
  }

  // คลิกเลือก: raycast ก่อน ถ้าไม่โดนใช้จุดที่ใกล้ที่สุดบนจอ (ภายใน 14 px; far = เผื่อเพิ่มสำหรับนิ้ว)
  const ray = new THREE.Raycaster();
  function pick(x, y, meshes, ids, proj, parents, far = 0) {
    ray.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, -(y / H) * 2 + 1), camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (hit) return hit.object.userData.id;
    return pickDot(ids.map((id) => ({ id, ...proj(id) })), x, y, PICK_PX + far, parents);
  }

  return {
    camera, controls, fit, place, rest, track, pose, resize, setShift, project, pick, setUp, ease,
    get w() { return W; },
    get h() { return H; },
  };
}
