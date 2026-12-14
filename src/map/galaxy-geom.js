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

// มุมกล้องสูงสุดจากขั้วเหนือดาราจักร (เรเดียน, ~46°): ขั้วดาราจักรห่างขั้วเหนือ ecliptic 60.2°
// → กล้องห่างแกนขึ้นของโลก ≥ 14° เสมอ (lookAt ไม่หมุนภาพพลิก) และไม่มองดิสก์จากด้านข้าง/ด้านล่าง
export const GAL_MAX_POLAR = 0.8;

// ทิศกล้อง (เวกเตอร์หนึ่งหน่วย พิกัดโลกของ Three) เอียง tilt° จากขั้วเหนือดาราจักรไปฝั่งดวงอาทิตย์
// ระนาบดาราจักรเอียง ~60° กับ ecliptic → เล็งจากขั้วดาราจักร ไม่ใช่ dirFrom(az, el)
export function galView(tilt = 30) {
  const [X, , Z] = galBasis().map(toWorld);
  const t = (tilt * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const d = { x: c * Z.x - s * X.x, y: c * Z.y - s * X.y, z: c * Z.z - s * X.z };
  const l = Math.hypot(d.x, d.y, d.z);
  return { x: d.x / l, y: d.y / l, z: d.z / l };
}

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

// กลุ่มเมฆดาว n จุดรอบ c (ปีแสง): เกาส์ 3 แกน sd = radius / 2
export function cloudPoints(n, seed, c, radius) {
  const gauss = gaussOf(rng(seed));
  const sd = radius / 2;
  const out = [];
  for (let i = 0; i < n; i++) out.push({ x: c.x + gauss() * sd, y: c.y + gauss() * sd, z: c.z + gauss() * sd });
  return out;
}
