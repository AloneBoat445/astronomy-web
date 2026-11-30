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
