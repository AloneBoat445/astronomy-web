// เลือกระดับความละเอียดของหลุมดำตามความแรงของเครื่อง
// scale = ตัวคูณความละเอียด canvas, steps = จำนวนก้าวของแสงใน shader
const LOW = { scale: 0.75, steps: 120 };
const MID = { scale: 0.9, steps: 170 };

export function chooseQuality({ width = 0, dpr = 1, cores = 4, reducedMotion = false } = {}) {
  const animate = !reducedMotion;
  if (width < 640 || cores <= 4) return { ...LOW, animate };
  if (width >= 1024 && cores >= 8) {
    return { scale: Math.min(Math.max(dpr, 1), 1.5), steps: 300, animate };
  }
  return { ...MID, animate };
}

// GPU แบบซอฟต์แวร์ (ใช้ CPU วาด) ช้ามาก -> ใช้ภาพนิ่งแทน
export function isSoftwareGpu(name) {
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(name ?? ""));
}

const SLOW_MS = 40;
const MIN = { scale: 0.5, steps: 90 };

// ถ้าเฟรมช้าเกิน: ลดจำนวนก้าวแสงก่อน (ภาพยังคม) แล้วค่อยลดความละเอียด
// ต่ำสุดแล้วยังช้า = หยุดอนิเมชัน ใช้ภาพนิ่งที่คมแทน (ไม่ยอมให้ภาพแตก)
export function adjustQuality(q, avgFrameMs) {
  if (avgFrameMs <= SLOW_MS) return q;
  if (q.steps > MIN.steps) return { ...q, steps: Math.max(MIN.steps, Math.round(q.steps * 0.75)) };
  if (q.scale > MIN.scale) return { ...q, scale: Math.max(MIN.scale, Math.round(q.scale * 0.8 * 100) / 100) };
  return { ...q, animate: false };
}

// วาดต่อเมื่อ: ยังเปิดอนิเมชัน, แท็บเปิดอยู่, และ hero อยู่บนจอ
export function shouldAnimate({ animate, tabHidden, onScreen }) {
  return Boolean(animate && !tabHidden && onScreen);
}

// หลังวัดความเร็ว: keep = เหมือนเดิม, resize = ลดความละเอียด, fallback = ใช้ภาพนิ่ง
export function nextAction(q, next) {
  if (next === q) return "keep";
  if (!next.animate) return "fallback";
  return "resize";
}
