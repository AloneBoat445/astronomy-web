// เลือกระดับความละเอียดของหลุมดำตามความแรงของเครื่อง
// scale = ตัวคูณความละเอียด canvas, steps = จำนวนก้าวของแสงใน shader
const LOW = { scale: 0.5, steps: 140 };
const MID = { scale: 0.75, steps: 200 };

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
const MIN = { scale: 0.3, steps: 100 };

// ถ้าเฟรมช้าเกิน ลดความละเอียดลง ถ้าต่ำสุดแล้วยังช้า หยุดอนิเมชัน
export function adjustQuality(q, avgFrameMs) {
  if (avgFrameMs <= SLOW_MS) return q;
  if (q.scale <= MIN.scale && q.steps <= MIN.steps) return { ...q, animate: false };
  return {
    ...q,
    scale: Math.max(MIN.scale, Math.round(q.scale * 0.6 * 100) / 100),
    steps: Math.max(MIN.steps, Math.round(q.steps * 0.7)),
  };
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
