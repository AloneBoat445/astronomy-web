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

// ระยะภาพรวมทั้งระบบ พอดีกับพื้นที่ w×h ที่แผง (insets l,r,t,b) ไม่บัง; elDeg = มุมกล้องเหนือระนาบของวง
export function overviewDist(sysR, fov, w, h, ins, elDeg = 25) {
  const fw = Math.max(200, w - ins.l - ins.r), fh = Math.max(200, h - ins.t - ins.b);
  return fitDistance(sysR, fov * Math.min(1, fh / h), fw / fh, elDeg);
}

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

// มุม az ให้ดวงจันทร์อยู่ข้างโลกบนจอ (ไม่อยู่หน้า/หลังโลก)
// off = เวกเตอร์โลก→ดวงจันทร์ (พิกัดโลกของ Three), dist = ระยะกล้องจากโลก
// ลองทุก 5° เลือกที่ดวงจันทร์ห่างโลกบนจอมากสุด แต่ยังอยู่ในกรอบ (|x| < 0.45, |y| < 0.6 ของครึ่งจอ)
// sun = ทิศโลก→ดวงอาทิตย์ {x, z}: เลือกเฉพาะมุมฝั่งกลางวันก่อน ถ้าไม่มีเลยใช้กฎเดิม
export function moonSideAz(off, dist, aspect, fovDeg, el, sun = null) {
  if (sun) {
    const az = pickAz(off, dist, aspect, fovDeg, el, sun);
    if (az != null) return az;
  }
  return pickAz(off, dist, aspect, fovDeg, el, null) ?? Math.atan2(off.x, off.z) + Math.PI / 2;
}

function pickAz(off, dist, aspect, fovDeg, el, sun) {
  const t = Math.tan((fovDeg / 2) * RAD);
  const start = Math.atan2(off.x, off.z) + Math.PI / 2; // เริ่มที่มองตั้งฉากกับแนวโลก–ดวงจันทร์
  let best = null, top = -Infinity;
  for (let k = 0; k < 72; k++) {
    const az = start + k * 5 * RAD;
    const d = dirFrom(az, el);
    if (sun && d.x * sun.x + d.z * sun.z <= 0) continue; // ฝั่งกลางคืน
    const f = { x: -d.x, y: -d.y, z: -d.z };
    const rl = Math.hypot(d.x, d.z) || 1;
    const r = { x: d.z / rl, y: 0, z: -d.x / rl }; // f × ขึ้น
    const u = cross(r, f);
    const v = { x: off.x - d.x * dist, y: off.y - d.y * dist, z: off.z - d.z * dist };
    const depth = dot(v, f);
    if (depth <= 0) continue;
    const x = dot(v, r) / depth / (t * aspect);
    const y = dot(v, u) / depth / t;
    if (Math.abs(x) > 0.45 || Math.abs(y) > 0.6) continue;
    const sep = Math.hypot(x * aspect, y);
    if (sep > top) { top = sep; best = az; }
  }
  return best;
}

// มุม az ฝั่งกลางวันของดาวที่ p (ดวงอาทิตย์ที่ 0): ทิศไปดวงอาทิตย์ ±35°
// เลือกข้างที่ใกล้ az เดิม (หมุนน้อยกว่า)
export function litAz(p, az) {
  const base = Math.atan2(-p.x, -p.z);
  const gap = (a) => Math.abs(Math.atan2(Math.sin(a - az), Math.cos(a - az)));
  const a = base + 35 * RAD, b = base - 35 * RAD;
  return gap(a) <= gap(b) ? a : b;
}

// มุม az ที่เห็นวัตถุ off (เวกเตอร์จากเป้า, พิกัด Three) อยู่ด้านข้าง: ทิศกล้องทำมุม deg กับทิศไปวัตถุ
// (< 90° = ค่อนมาฝั่งวัตถุ เช่นฝั่งที่ดาวแม่ส่องแสง) เลือกข้างที่ใกล้ az เดิม
export function sideAz(off, az, deg = 75) {
  const base = Math.atan2(off.x, off.z);
  const gap = (a) => Math.abs(Math.atan2(Math.sin(a - az), Math.cos(a - az)));
  const a = base + deg * RAD, b = base - deg * RAD;
  return gap(a) <= gap(b) ? a : b;
}

export const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
