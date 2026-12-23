// รูปทรงดาราจักรในชั้น Milky Way — คณิตล้วน (ไม่ใช้ Three)
// ดิสก์จาก galaxyPoints (รัศมี 1) → ปีแสง รอบใจกลาง → กรอบ ecliptic เดียวกับ galToXyz
// ตำแหน่งดวงอาทิตย์จริง; แขนเป็นภาพประกอบ หมุนให้แขนหนึ่งผ่านดวงอาทิตย์
import { galaxyPoints, armAngle } from "../lib/sky.js";
import { galToXyz, CENTRE_LY, CENTRE } from "./galaxy.js";
import { rng } from "./rng.js";
import { toWorld } from "./frame.js";

export const DISC_LY = 50000; // รัศมีดิสก์
export const SUN_R = CENTRE_LY / DISC_LY; // ดวงอาทิตย์ห่างใจกลาง 0.534 ของรัศมี
const H_DISC = 300; // ความหนาดิสก์ (ส่วนเบี่ยงเบน, ปีแสง)
const H_BULGE = 1000; // ใจกลางหนากว่า
const BULGE_R = 0.22; // รัศมีใจกลาง (หน่วยดิสก์)

// สุ่มแบบเกาส์โดยประมาณ: sd = 1, ไม่เกิน ±3
const gaussOf = (r) => () => (r() + r() + r() - 1.5) * 2;

// มุมหมุนดิสก์ให้แนวกลางแขน 0 ผ่านดวงอาทิตย์ (ดวงอาทิตย์อยู่ที่มุม π ของดิสก์)
export function sunArmRotation() {
  const t = Math.PI - armAngle(SUN_R);
  return Math.atan2(Math.sin(t), Math.cos(t));
}

// แกนดาราจักรหนึ่งหน่วยในกรอบ ecliptic: [ไปใจกลาง (l 0°), l 90°, ขั้วเหนือ (b 90°)] — คำนวณครั้งเดียว
export const galBasis = () => [galToXyz(0, 0, 1), galToXyz(90, 0, 1), galToXyz(0, 90, 1)];

// มุมกล้องสูงสุดจากขั้วเหนือดาราจักร (เรเดียน): หมุนได้รอบทิศ ทั้งด้านข้างและด้านล่างดิสก์
// กล้องใช้ขั้วดาราจักรเป็นแกนขึ้น (upIsAxis) → ไม่ต้องกันห่างขั้ว ecliptic; เว้นแค่ 0.15 จากขั้วใต้
export const GAL_MAX_POLAR = Math.PI - 0.15;

// ทิศกล้อง (เวกเตอร์หนึ่งหน่วย พิกัดโลกของ Three) เอียง tilt° จากขั้วเหนือดาราจักร
// side° = หมุนทิศที่เอียงรอบขั้ว: 0 = ฝั่งดวงอาทิตย์ (−X), 90 = ฝั่งเมฆแมเจลแลน (−Y)
// ระนาบดาราจักรเอียง ~60° กับ ecliptic → เล็งจากขั้วดาราจักร ไม่ใช่ dirFrom(az, el)
export function galView(tilt = 30, side = 0) {
  const [X, Y, Z] = galBasis().map(toWorld);
  const t = (tilt * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const a = (side * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
  const d = {
    x: c * Z.x - s * (ca * X.x + sa * Y.x),
    y: c * Z.y - s * (ca * X.y + sa * Y.y),
    z: c * Z.z - s * (ca * X.z + sa * Y.z),
  };
  const l = Math.hypot(d.x, d.y, d.z);
  return { x: d.x / l, y: d.y / l, z: d.z / l };
}

// ด้านที่กล้องเอียงตอนถึงชั้น galaxy (องศา): ขอบจอบน = ขั้วเหนือดาราจักร →
// เมฆแมเจลแลนอยู่ใต้ดิสก์ ดวงอาทิตย์อยู่ซ้ายใจกลาง (ป้ายชื่อเมฆไม่ชนขอบจอข้าง)
export const GAL_SIDE = 90;
export const GAL_TILT = 30; // มองเอียงจากขั้วดาราจักรกี่องศาตอนไปถึง

// จุดบนดิสก์ (u, v หน่วยรัศมี, ใจกลาง = 0; ดวงอาทิตย์ = (−SUN_R, 0)) + ความสูง h (ly) → ecliptic (ly)
// u, v, h เป็นมือขวา (h = ทิศขั้วเหนือ) → แขนก้นหอยของ galaxyPoints เป็นแขนตาม (trailing) เหมือนจริง
export function fromDisc(u, v, h, [X, Y, Z]) {
  const gx = CENTRE_LY + u * DISC_LY, gy = v * DISC_LY;
  return {
    x: gx * X.x + gy * Y.x + h * Z.x,
    y: gx * X.y + gy * Y.y + h * Z.y,
    z: gx * X.z + gy * Y.z + h * Z.z,
  };
}

// ดิสก์ n จุด (ปีแสง, ecliptic) + k (< 0.35 = โทนอุ่นของใจกลาง)
export function galaxyDisc(n, seed = "mw") {
  const B = galBasis();
  const gauss = gaussOf(rng(`${seed}-h`));
  return galaxyPoints(n, seed, { rotate: sunArmRotation() }).map((p) => {
    const r = Math.hypot(p.x, p.y);
    const sd = H_DISC + (H_BULGE - H_DISC) * Math.max(0, 1 - r / BULGE_R);
    const q = fromDisc(p.x, p.y, gauss() * sd, B);
    q.k = p.k;
    return q;
  });
}

// จุดที่ภาพรวมชั้นต้องเห็น (ecliptic ly เทียบใจกลาง): ขอบดิสก์ n จุด + จุดหมายที่อยู่นอกดิสก์ (เมฆแมเจลแลน)
export function ovPoints(dests, n = 24) {
  const B = galBasis();
  const rel = (p) => ({ x: p.x - CENTRE.x, y: p.y - CENTRE.y, z: p.z - CENTRE.z });
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    out.push(rel(fromDisc(Math.cos(a), Math.sin(a), 0, B)));
  }
  for (const d of dests) {
    const q = rel(d.pos);
    if (Math.hypot(q.x, q.y, q.z) > DISC_LY) out.push(q);
  }
  return out;
}

// ขอบซูมของภาพรวม Milky Way: disc = ระยะพอดีดิสก์, all = ระยะพอดีดิสก์ + เมฆแมเจลแลน
// ใน = 2% (ซูมทะลุเข้าชั้นดาว), นอก = 2.5× หรือไกลพอให้เห็นเมฆทั้งหมด
export function ovLimits(disc, all) {
  return [0.02 * disc, Math.max(2.5 * disc, all)];
}

// กลุ่มเมฆดาว n จุดรอบ c (ปีแสง): เกาส์ 3 แกน sd = radius / 2
export function cloudPoints(n, seed, c, radius) {
  const gauss = gaussOf(rng(seed));
  const sd = radius / 2;
  const out = [];
  for (let i = 0; i < n; i++) out.push({ x: c.x + gauss() * sd, y: c.y + gauss() * sd, z: c.z + gauss() * sd });
  return out;
}

// ---------- ดาราจักรแบบเต็ม (ภาพ) — พอร์ตจาก mockup galaxy-bloom, หน่วยรัศมีดิสก์ ----------
// mockup R = 10 หน่วย = 1 รัศมีดิสก์; r ในฟังก์ชันด้านล่างเป็นรัศมีดิสก์

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// จางขอบนุ่ม: 1 ที่ ≤ 0.55 → 0 ที่ ≥ 1.45 (ไม่มีขอบตัด)
export const edgeFade = (r) => 1 - sstep(0.55, 1.45, r);
// หรี่ใจกลางไม่ให้สว่างจ้า: 0.3 ที่ศูนย์กลาง → 1 ที่ ≥ 0.35 (mockup 0.8..3.5 หน่วย)
export const innerDim = (r) => 0.3 + 0.7 * sstep(0.08, 0.35, r);

// สี (rgb 0..1)
const hex = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const WARM = hex(0xffdcae), CREAM = hex(0xfff1dc), COOL = hex(0xb9ccff), WHITE = hex(0xf4f1ff), PINK = hex(0xff7fa6), DUST = hex(0x1c120c);
const HAZE = [hex(0x5a3a52), hex(0x4a3a5e), hex(0x6a4a3a)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const ARM_OFF = [0, Math.PI, Math.PI / 2, Math.PI * 1.5]; // 0,1 = แขนหลัก; 2,3 = แขนรอง
// ความหนา (ly) ตามรัศมี: ใจกลางหนากว่า
const thick = (r) => H_DISC + (H_BULGE - H_DISC) * Math.max(0, 1 - r / BULGE_R);

// ตัวสุ่มของชุดจุด: rnd, gauss, expR (เลขชี้กำลัง ตัดที่ max), onArm (วางบนแขน ใช้ armAngle + sunArmRotation)
function kit(seed) {
  const rnd = rng(seed), gauss = gaussOf(rnd), rot = sunArmRotation();
  const expR = (h, max) => { let r; do r = -Math.log(1 - rnd()) * h; while (r > max); return r; };
  const onArm = (arm, r, spread) => { // spread หน่วยรัศมี mockup (÷10 = ดิสก์)
    const th = ARM_OFF[arm] + armAngle(r) + rot + (gauss() * spread) / (r * 10);
    const rr = r + (gauss() * spread * 0.06);
    return [Math.cos(th) * rr, Math.sin(th) * rr];
  };
  return { rnd, gauss, expR, onArm, rot };
}

// เขียนจุดหนึ่งจุด (u, v หน่วยดิสก์, h ly, สี × ความสว่าง) ลงอาร์เรย์
function put(pos, col, i, B, u, v, h, c, b) {
  const q = fromDisc(u, v, h, B);
  pos[3 * i] = q.x; pos[3 * i + 1] = q.y; pos[3 * i + 2] = q.z;
  col[3 * i] = c[0] * b; col[3 * i + 1] = c[1] * b; col[3 * i + 2] = c[2] * b;
}

// ดิสก์เต็ม n จุด: แขนหลัก 2 + รอง 2, ดาวระหว่างแขน, ใจกลาง + คาน → { pos (ly ecliptic), col (rgb), count, parts }
export function richDisc(n, seed = "rich") {
  const { rnd, gauss, expR, onArm, rot } = kit(seed), B = galBasis();
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const nArm = Math.round(n * 0.577), nInter = Math.round(n * 0.256);
  for (let i = 0; i < n; i++) {
    if (i < nArm) {
      const major = rnd() < 0.72;
      const arm = major ? (rnd() * 2) | 0 : 2 + ((rnd() * 2) | 0);
      const r = 0.09 + expR(0.46, 1.5);
      const [u, v] = onArm(arm, r, (major ? 0.32 : 0.45) + r * 10 * 0.03);
      const c = mix(WARM, rnd() < 0.5 ? COOL : WHITE, Math.min(1, r * 1.6));
      const ra = Math.hypot(u, v); // รัศมีจริงหลังกระจาย → จางตามตำแหน่งจริง
      const col2 = rnd() < 0.025 && r > 0.25 ? PINK : c;
      put(pos, col, i, B, u, v, gauss() * thick(r), col2, (0.35 + rnd() * 0.65) * edgeFade(ra) * innerDim(ra));
    } else if (i < nArm + nInter) {
      const r = expR(0.38, 1.6), th = rnd() * Math.PI * 2;
      const c = mix(WARM, WHITE, Math.min(1, r));
      put(pos, col, i, B, Math.cos(th) * r, Math.sin(th) * r, gauss() * thick(r), c, (0.18 + rnd() * 0.3) * edgeFade(r) * innerDim(r));
    } else {
      const bar = rnd() < 0.45;
      let x = gauss() * (bar ? 0.19 : 0.09), y = gauss() * (bar ? 0.055 : 0.09);
      if (bar) { const a = rot + 0.5, ca = Math.cos(a), sa = Math.sin(a); [x, y] = [x * ca - y * sa, x * sa + y * ca]; }
      const c = mix(CREAM, WARM, rnd());
      put(pos, col, i, B, x, y, gauss() * H_BULGE * 0.45, c, 0.22 + rnd() * 0.38);
    }
  }
  // parts = จำนวนจุดของแต่ละส่วนตามลำดับในบัฟเฟอร์ (ฉากใช้ขนาดจุดต่างกัน)
  return { pos, col, count: n, parts: [nArm, nInter, n - nArm - nInter] };
}

// เลนฝุ่น (มืด ใช้ normal blending) ด้านในของแขนหลัก
export function dustLanes(n, seed = "dust") {
  const { rnd, gauss, onArm } = kit(seed), B = galBasis();
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const arm = (rnd() * 2) | 0, r = 0.16 + rnd() * (0.85 - 0.16);
    const [u, v] = onArm(arm, r * 0.97, 0.22);
    put(pos, col, i, B, u, v, gauss() * H_DISC * 0.7 + 100, DUST, 1);
  }
  return { pos, col, count: n };
}

// หมอกนวลก้อนใหญ่ตามแขนทั้ง 4 (ชมพู/ม่วง/น้ำตาล) จางตามขอบ
export function haze(n, seed = "haze") {
  const { rnd, gauss, expR, onArm } = kit(seed), B = galBasis();
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const arm = (rnd() * 4) | 0, r = 0.1 + expR(0.42, 1.4);
    const [u, v] = onArm(arm, r, 0.6);
    put(pos, col, i, B, u, v, gauss() * H_DISC * 2.5, HAZE[(rnd() * 3) | 0], edgeFade(Math.hypot(u, v)));
  }
  return { pos, col, count: n };
}

// สี sRGB (0..1) → linear ให้ตรงกับ THREE.Color ของ mockup; คืนอาร์เรย์ใหม่
// peak = รักษาช่องที่สว่างสุดของแต่ละจุดไว้ (สี × ความสว่าง ของดาว) แปลงแค่โทนสี
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export function toLinear(col, peak = false) {
  const out = new Float32Array(col.length);
  for (let i = 0; i < col.length; i += 3) {
    const m = peak ? Math.max(col[i], col[i + 1], col[i + 2]) : 1;
    if (!m) continue;
    for (let k = 0; k < 3; k++) out[i + k] = lin(col[i + k] / m) * m;
  }
  return out;
}
