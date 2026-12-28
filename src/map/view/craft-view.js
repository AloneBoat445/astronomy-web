// ยานสำรวจแบบย่อ: จานเสาอากาศ ตัวยาน แขนเครื่องมือ และเครื่องกำเนิดไฟฟ้า (รูปทรงตามยานจริงแบบง่าย)
import * as THREE from "three";

export function createCraft(id, r, keep) {
  const g = new THREE.Group();
  const mat = (color, rough = 0.6, metal = 0.2) => keep(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: THREE.DoubleSide }));
  const white = mat(0xe9e6df, 0.7, 0), gold = mat(0xb98f3e, 0.45, 0.5), dark = mat(0x3c3f45, 0.7, 0.2), grey = mat(0x9a9da3, 0.5, 0.4);
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(keep(geo), m); o.position.set(x, y, z); o.userData.id = id; g.add(o); return o; };
  const rod = (len, w, m, x, y, z, rx, rz) => { const o = add(new THREE.CylinderGeometry(w, w, len, 8), m, x, y, z); o.rotation.set(rx, 0, rz); return o; };
  const dish = (R, y) => {
    const pts = Array.from({ length: 16 }, (_, i) => { const k = i / 15; return new THREE.Vector2(R * k, 0.28 * R * k * k); });
    add(new THREE.LatheGeometry(pts, 48), white, 0, y, 0);
    add(new THREE.CylinderGeometry(R * 0.1, R * 0.16, R * 0.14, 24), grey, 0, y + R * 0.52, 0); // ตัวรับกลางจาน
    for (let k = 0; k < 3; k++) { const a = (k * 2 * Math.PI) / 3, o = rod(R * 0.62, R * 0.012, grey, Math.cos(a) * R * 0.3, y + R * 0.34, Math.sin(a) * R * 0.3, 0, 0); o.rotation.set(Math.sin(a) * 0.75, 0, -Math.cos(a) * -0.75); }
  };
  if (id === "new-horizons") { // ตัวยานสามเหลี่ยม จานใหญ่ด้านบน แท่งไฟฟ้าข้างเดียว
    dish(0.62, 0.2);
    add(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 3), gold, 0, 0, 0);
    rod(0.7, 0.12, dark, 0.85, -0.02, 0, 0, Math.PI / 2);
    add(new THREE.BoxGeometry(0.2, 0.22, 0.2), grey, -0.4, 0.05, 0.25);
  } else { // วอยเอเจอร์: จาน 3.7 ม., ตัวยานสิบเหลี่ยม, แขนสนามแม่เหล็กยาว 13 ม., แขนกล้อง, แขนเครื่องกำเนิดไฟฟ้า
    dish(0.62, 0.14);
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 10), gold, 0, 0.02, 0);
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 32), mat(0xd8b04a, 0.25, 0.9), 0.02, 0.02, 0.305).rotation.x = Math.PI / 2; // แผ่นเสียงทองคำ
    rod(2.4, 0.012, grey, -1.4, -0.12, 0.25, 0, Math.PI / 2 - 0.08);
    rod(0.75, 0.02, grey, 0.62, -0.02, 0, 0, Math.PI / 2);
    add(new THREE.BoxGeometry(0.2, 0.2, 0.16), dark, 1.02, -0.02, 0);
    add(new THREE.CylinderGeometry(0.05, 0.06, 0.24, 16), white, 1.05, 0.02, 0.16).rotation.x = Math.PI / 2;
    rod(0.55, 0.02, grey, -0.42, -0.06, -0.34, Math.PI / 2, 0.9);
    for (let k = 0; k < 3; k++) rod(0.22, 0.065, dark, -0.58 - k * 0.17, -0.1, -0.5 - k * 0.14, Math.PI / 2, 0.9);
    for (const s of [1, -1]) { const o = rod(1.7, 0.007, grey, 0.35 * s, -0.55, -0.35, 0.5, 0.42 * s); o.userData.id = id; } // เสาอากาศรูปตัววี
  }
  g.scale.setScalar(r);
  g.rotation.set(0.35, 0.9, 0.3);
  return g;
}
