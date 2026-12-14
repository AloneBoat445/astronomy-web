// รูปทรงดาราจักรในชั้น Milky Way — คณิตล้วน (ไม่ใช้ Three)
// ดิสก์จาก galaxyPoints (รัศมี 1) → ปีแสง รอบใจกลาง → กรอบ ecliptic เดียวกับ galToXyz
// ตำแหน่งดวงอาทิตย์จริง; แขนเป็นภาพประกอบ หมุนให้แขนหนึ่งผ่านดวงอาทิตย์
import { galaxyPoints, armAngle } from "../lib/sky.js";
import { galToXyz, CENTRE_LY } from "./galaxy.js";
import { rng } from "./rng.js";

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

// กลุ่มเมฆดาว n จุดรอบ c (ปีแสง): เกาส์ 3 แกน sd = radius / 2
export function cloudPoints(n, seed, c, radius) {
  const gauss = gaussOf(rng(seed));
  const sd = radius / 2;
  const out = [];
  for (let i = 0; i < n; i++) out.push({ x: c.x + gauss() * sd, y: c.y + gauss() * sd, z: c.z + gauss() * sd });
  return out;
}
