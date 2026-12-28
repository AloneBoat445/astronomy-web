// เลื่อนหน้า → ตำแหน่งในเรื่อง (ใช้ร่วมกันทุกบทความแบบเลื่อน) — คณิตล้วน
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (f) => f * f * (3 - 2 * f);
const HOLD = 0.12; // ช่วงนิ่งรอบกลางตอน ให้มีเวลาอ่าน

// mid = กลางจอ (px), centers = กลางของแต่ละตอน (px เรียงจากบนลงล่าง)
// คืน { i, f }: อยู่ระหว่างตอน i กับ i+1 ไปแล้ว f (0..1)
export function storyAt(mid, centers) {
  let i = 0;
  while (i < centers.length - 2 && mid > centers[i + 1]) i++;
  const f = clamp01((mid - centers[i]) / (centers[i + 1] - centers[i]));
  return { i, f: ease(clamp01((f - HOLD) / (1 - 2 * HOLD))) };
}

// ค่าที่ต้องเปลี่ยนเป็นเท่า ๆ กัน (ระยะ ขนาด) ใช้ log
export const mixLog = (a, b, f) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * f);

// ความมืดหลังตอนสุดท้าย 0..1
export const veilAt = (mid, last, vh) => clamp01((mid - last - vh * 0.3) / (vh * 0.55));
