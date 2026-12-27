// การ์ด "where" มุมซ้ายล่าง: ความกว้างของภาพที่เห็น (View spans …) — คณิตล้วน
import { BH_FOCAL } from "./bh.js";

// ความกว้างที่เห็นที่ระยะ dist (หน่วยของชั้น) กล้อง perspective: fov = มุมแนวตั้ง (องศา), w×h = px
export function viewSpan(dist, fov, w, h) {
  if (!(dist > 0) || !(fov > 0) || !(w > 0) || !(h > 0)) return NaN;
  return 2 * dist * Math.tan((fov * Math.PI) / 360) * (w / h);
}

// หลุมดำ: กว้างตามโฟกัสของ shader (สเกลเดียวกับ bhProject) — dist เป็น AU
export function bhSpan(dist, W, H) {
  if (!(dist > 0) || !(W > 0) || !(H > 0)) return NaN;
  const base = W < H ? W * 0.85 : Math.min(H, W * 0.5625);
  return (dist * W) / (BH_FOCAL * base);
}

// หน่วยของชั้น: สุริยะ/หลุมดำ = AU, ดาวใกล้/Milky Way = ly, ชั้นนอก = ล้านปีแสง
export const SPAN_UNIT = { solar: "AU", stars: "ly", galaxy: "ly", group: "million ly", cosmos: "million ly", bh: "AU" };

// ข้อความ (ตัวเลขสองหลักสำคัญ ไม่แสร้งแม่น); ไม่มีค่า = null (ไม่แสดงบรรทัด)
export function spanText(v, unit) {
  if (!Number.isFinite(v) || v <= 0 || !unit) return null;
  if (unit === "million ly" && v < 1) return spanText(v * 1e6, "ly");
  return `View spans ${v.toLocaleString("en-US", { maximumSignificantDigits: 2 })} ${unit}`;
}
