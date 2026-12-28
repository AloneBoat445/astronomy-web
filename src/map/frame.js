// แปลงพิกัด + มุมกล้อง — คณิตล้วน (ไม่ใช้ Three)
// ecliptic: ระนาบ x–y, z = เหนือ  →  โลกของ Three: y = ขึ้น
// ใช้ toWorld ที่เดียวทั้งแอป: (x, y, z) → (x, z, -y)
export const toWorld = (p) => ({ x: p.x, y: p.z, z: -p.y });

const RAD = Math.PI / 180;

// มุม → เวกเตอร์หนึ่งหน่วยจากเป้าไปกล้อง (az รอบแกนขึ้น, el เหนือระนาบ ecliptic) เรเดียน
// กันกล้อง p ไม่ให้อยู่ในทรงกลม (c, r): คืนจุดบนผิวทิศเดิม หรือ null ถ้าอยู่ข้างนอกแล้ว
export function outside(p, c, r) {
  const x = p.x - c.x, y = p.y - c.y, z = p.z - c.z, d = Math.hypot(x, y, z);
  if (d >= r) return null;
  const k = d > 1e-12 * r ? r / d : 0;
  return k ? { x: c.x + x * k, y: c.y + y * k, z: c.z + z * k } : { x: c.x, y: c.y + r, z: c.z };
}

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

// มุม az ตอนถึงบริวาร: ดาวแม่อยู่ข้างหลังเยื้องข้าง และด้านที่เห็นถูกแสง (off = ทิศไปดาวแม่, sun = ทิศไปดวงอาทิตย์)
// ให้คะแนนหลายมุม: แสงสำคัญกว่า ดาวแม่ในภาพเป็นรอง; เสมอกัน = ใกล้ az เดิม
export function moonAz(off, sun, az) {
  const base = Math.atan2(off.x, off.z), light = Math.atan2(sun.x, sun.z);
  let best = az, top = -Infinity;
  for (const deg of [153, 135, 110, 80]) for (const s of [1, -1]) {
    const a = base + s * deg * RAD;
    const v = 1.3 * Math.cos(a - light) + (deg > 145 ? 0.9 : deg > 130 ? 0.55 : 0) + 0.05 * Math.cos(a - az);
    if (v > top) { top = v; best = a; }
  }
  return best;
}

export const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// ระยะกล้อง + การเลื่อนภาพ (px) ให้ทุกจุดอยู่ในกรอบว่างพอดี (คิดมุมมองแบบ perspective)
// pts = พิกัดโลกเทียบเป้า, dir = ทิศเป้า→กล้อง (กล้อง lookAt ด้วยแกนขึ้น up, ปกติ = ขึ้นของโลก), fovDeg = มุมมองแนวตั้ง
// box = ขอบที่ห้ามวาง {l, r, t, b} px; คืน { dist, x, y } — x, y แบบ setShift (บวก = ภาพเลื่อนขวา/ลง)
// centre = เป้าอยู่กลางจอเสมอ (ไม่เลื่อนภาพ): ถอยกล้องจนทุกจุดอยู่ในกรอบว่าง → x = y = 0
export function fitPoints(pts, dir, fovDeg, w, h, box, up = { x: 0, y: 1, z: 0 }, centre = false) {
  const f = { x: -dir.x, y: -dir.y, z: -dir.z };
  const rr = { x: f.y * up.z - f.z * up.y, y: f.z * up.x - f.x * up.z, z: f.x * up.y - f.y * up.x }; // f × ขึ้น
  const rl = Math.hypot(rr.x, rr.y, rr.z) || 1;
  const r = { x: rr.x / rl, y: rr.y / rl, z: rr.z / rl };
  const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x }; // r × f
  const ty = Math.tan((fovDeg / 2) * RAD), tx = (ty * w) / h;
  const fw = Math.max(1, w - box.l - box.r), fh = Math.max(1, h - box.t - box.b);
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  // กรอบ px ของจุดทั้งหมดเมื่อกล้องห่าง D (กลางจอ = เป้า, y ลง)
  const span = (D) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) {
      const dep = D - dot(p, dir);
      const x = (dot(p, r) / (dep * tx)) * (w / 2), y = (-dot(p, u) / (dep * ty)) * (h / 2);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { x0, x1, y0, y1 };
  };
  // ครึ่งกรอบว่างแต่ละด้านจากกลางจอ (อย่างน้อย 1 px กันค้นไม่จบ)
  const hl = Math.max(1, w / 2 - box.l), hr = Math.max(1, w / 2 - box.r);
  const ht = Math.max(1, h / 2 - box.t), hb = Math.max(1, h / 2 - box.b);
  const fits = (D) => {
    const s = span(D);
    if (centre) return s.x0 >= -hl && s.x1 <= hr && s.y0 >= -ht && s.y1 <= hb;
    return s.x1 - s.x0 <= fw && s.y1 - s.y0 <= fh;
  };
  // ค้นแบบแบ่งครึ่ง (log) ระหว่างจุดที่ใกล้สุดที่ยังอยู่หน้ากล้อง กับระยะที่พอดีแน่
  const front = Math.max(0, ...pts.map((p) => dot(p, dir)));
  let lo = front + 1e-9 * (front || 1), hi = Math.max(2 * lo, 1e-6);
  while (!fits(hi)) hi *= 2;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (fits(m)) hi = m;
    else lo = m;
  }
  if (centre) return { dist: hi, x: 0, y: 0 };
  const s = span(hi);
  return {
    dist: hi,
    x: box.l + fw / 2 - w / 2 - (s.x0 + s.x1) / 2,
    y: box.t + fh / 2 - h / 2 - (s.y0 + s.y1) / 2,
  };
}

// ---- warp: ทิศกล้อง + แกนขึ้น ----
const unit = (v) => {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};
const vdot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const vcross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
// หมุน v รอบแกนหนึ่งหน่วย n เป็นมุม t (Rodrigues)
function rot(v, n, t) {
  const c = Math.cos(t), s = Math.sin(t), d = vdot(n, v) * (1 - c), x = vcross(n, v);
  return { x: v.x * c + x.x * s + n.x * d, y: v.y * c + x.y * s + n.y * d, z: v.z * c + x.z * s + n.z * d };
}
// เวกเตอร์หนึ่งหน่วยใด ๆ ที่ตั้งฉาก u
function perp(u) {
  const t = Math.abs(u.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: 1 };
  const k = vdot(t, u);
  return unit({ x: t.x - u.x * k, y: t.y - u.y * k, z: t.z - u.z * k });
}
// การหมุนที่พา A ไป B: แกน n + มุม th (ตรงข้ามกัน = หมุนรอบแกนตั้งฉากใด ๆ)
function turn(A, B) {
  const x = vcross(A, B), s = Math.hypot(x.x, x.y, x.z), c = vdot(A, B);
  if (s > 1e-9) return { n: { x: x.x / s, y: x.y / s, z: x.z / s }, th: Math.atan2(s, c) };
  return c > 0 ? { n: perp(A), th: 0 } : { n: perp(A), th: Math.PI };
}

// แกนขึ้นของกล้องระหว่างสองชั้น: หมุนจาก a ไป b ตาม k (0..1) บนวงกลมใหญ่ (เวกเตอร์หนึ่งหน่วย)
export function upMix(a, b, k) {
  const t = Math.min(1, Math.max(0, k));
  const A = unit(a), B = unit(b), r = turn(A, B);
  return unit(rot(A, r.n, r.th * t));
}

// ทิศกล้อง (เป้า→กล้อง) + แกนขึ้นที่ k (0..1) ระหว่าง warp
// คิดเป็นมุมจากแกนขึ้น (polar) + มุมราบรอบแกนขึ้น ในกรอบที่หมุนตามแกนขึ้น → ทางอ้อมรอบขั้ว ไม่ข้ามขั้ว
// (แกนขึ้นเดียวกันทั้งสองข้าง = เท่ากับไล่ az/el แบบเดิม: el เส้นตรง, az ทางสั้น)
export function warpView(d0, d1, u0, u1, k) {
  const t = Math.min(1, Math.max(0, k));
  const A = unit(u0), B = unit(u1), r = turn(A, B);
  const e0 = perp(A), f0 = vcross(A, e0); // ฐานที่ k = 0
  const e1 = unit(rot(e0, r.n, r.th)), f1 = vcross(B, e1); // ฐานเดียวกันที่หมุนไปถึง k = 1
  const D0 = unit(d0), D1 = unit(d1);
  const p0 = Math.acos(Math.max(-1, Math.min(1, vdot(D0, A))));
  const p1 = Math.acos(Math.max(-1, Math.min(1, vdot(D1, B))));
  const a0 = Math.atan2(vdot(D0, f0), vdot(D0, e0));
  const a1 = Math.atan2(vdot(D1, f1), vdot(D1, e1));
  const da = ((((a1 - a0 + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
  const up = unit(rot(A, r.n, r.th * t));
  const e = unit(rot(e0, r.n, r.th * t)), f = vcross(up, e);
  const p = p0 + (p1 - p0) * t, a = a0 + da * t;
  const c = Math.cos(a) * Math.sin(p), s = Math.sin(a) * Math.sin(p), u = Math.cos(p);
  const dir = { x: up.x * u + e.x * c + f.x * s, y: up.y * u + e.y * c + f.y * s, z: up.z * u + e.z * c + f.z * s };
  return { dir, up };
}

// เลือกจุดจากคลิกบนจอ: items = [{ id, x, y, r, front }]; ใกล้สุดภายใน px (วัดจากขอบจุด)
// บริวาร (parents: id → ดาวแม่) ที่ดาวแม่ก็อยู่ในระยะคลิก → เลือกดาวแม่ ยกเว้นคลิกอยู่ในจุดบริวารเอง
export function pickDot(items, x, y, px, parents = new Map()) {
  const dist = new Map();
  for (const s of items) {
    if (!s.front) continue;
    const d = Math.hypot(s.x - x, s.y - y) - s.r;
    if (d < px) dist.set(s.id, d);
  }
  let best = null, bd = Infinity;
  for (const [id, d] of dist) if (d < bd) { bd = d; best = id; }
  const par = best && parents.get(best);
  if (par && dist.has(par) && bd >= 0) return par;
  return best;
}
