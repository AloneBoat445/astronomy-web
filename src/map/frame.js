// แปลงพิกัด + มุมกล้อง — คณิตล้วน (ไม่ใช้ Three)
// ecliptic: ระนาบ x–y, z = เหนือ  →  โลกของ Three: y = ขึ้น
// ใช้ toWorld ที่เดียวทั้งแอป: (x, y, z) → (x, z, -y)
export const toWorld = (p) => ({ x: p.x, y: p.z, z: -p.y });

const RAD = Math.PI / 180;

// มุม → เวกเตอร์หนึ่งหน่วยจากเป้าไปกล้อง (az รอบแกนขึ้น, el เหนือระนาบ ecliptic) เรเดียน
export function dirFrom(az, el) {
  const c = Math.cos(el);
  return { x: c * Math.sin(az), y: Math.sin(el), z: c * Math.cos(az) };
}

// เวกเตอร์ → มุม (กลับของ dirFrom)
export function azEl(d) {
  const r = Math.hypot(d.x, d.y, d.z) || 1;
  return { az: Math.atan2(d.x, d.z), el: Math.asin(Math.max(-1, Math.min(1, d.y / r))) };
}

// ระยะกล้องที่เห็นวงกลมรัศมี R (บนระนาบ ecliptic) ครบทั้งวง
// fovDeg = มุมมองแนวตั้ง, aspect = กว้าง/สูง, elDeg = มุมกล้องเหนือระนาบ
export function fitDistance(R, fovDeg, aspect, elDeg, margin = 1.08) {
  const hv = (fovDeg / 2) * RAD;
  const hh = Math.atan(Math.tan(hv) * Math.max(aspect, 0.01));
  const el = elDeg * RAD;
  const dh = R / Math.tan(hh); // ด้านข้างของวง
  const dv = (R * Math.sin(el)) / Math.tan(hv) + R * Math.cos(el); // ขอบใกล้กล้อง
  return Math.max(dh, dv) * margin;
}

// ระยะภาพรวมทั้งระบบ พอดีกับพื้นที่ w×h ที่แผง (insets l,r,t,b) ไม่บัง
export function overviewDist(sysR, fov, w, h, ins) {
  const fw = Math.max(200, w - ins.l - ins.r), fh = Math.max(200, h - ins.t - ins.b);
  return fitDistance(sysR, fov * Math.min(1, fh / h), fw / fh, 25);
}

export const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
