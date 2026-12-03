// ตัวช่วยสร้าง mesh/texture ที่ใช้ร่วมกันระหว่างฉากชั้นสุริยะและชั้นดาว
import * as THREE from "three";
import { rng } from "../rng.js";

// สีต่อหน้า ±8% ให้ดู low-poly; bands > 0 = แถบตามละติจูด (ดาวแก๊ส)
export function faceColors(geo, hex, seed, bands = 0) {
  const base = new THREE.Color(hex);
  const rand = rng(seed);
  const pos = geo.attributes.position;
  const n = pos.count;
  geo.computeBoundingSphere();
  const R = geo.boundingSphere.radius || 1;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i += 3) {
    let f = 1 + (rand() * 2 - 1) * 0.08;
    if (bands) {
      const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3 / R;
      f *= 1 + 0.1 * Math.sin(y * bands * Math.PI);
    }
    c.setRGB(Math.min(1, base.r * f), Math.min(1, base.g * f), Math.min(1, base.b * f));
    for (let k = 0; k < 3; k++) arr.set([c.r, c.g, c.b], (i + k) * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

// ภาพวงกลมเรืองแสงสำหรับ sprite / จุด
export function glowTex(inner, outer) {
  const s = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = s;
  const g = cv.getContext("2d");
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.25, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
