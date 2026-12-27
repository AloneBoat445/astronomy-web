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

// ---------- คุณภาพชั้นแผนที่ (ดาราจักร + หลุมดำ Sgr A*) ----------
// bloomRes = สเกลความละเอียด bloom, stars = จำนวนดาว, bhSteps = ก้าวแสง, bhScale = สเกล canvas หลุมดำ
// เครื่องเล็ก/อ่อน (จอ < 640 หรือ แกน ≤ 4 หรือไม่รู้ค่า) เริ่มต่ำ; กลางเริ่มกลาง; แรงเริ่มสูงสุด
const MAP_TOP = { bloomRes: 1, bloom: true, stars: 150000, bhSteps: 260, bhScale: 0.75, nebSteps: 72, nebScale: 0.75 };
const MAP_MID = { bloomRes: 0.75, bloom: true, stars: 100000, bhSteps: 180, bhScale: 0.6, nebSteps: 56, nebScale: 0.6 };
const MAP_LOW = { bloomRes: 0.5, bloom: true, stars: 60000, bhSteps: 120, bhScale: 0.5, nebSteps: 40, nebScale: 0.5 };
// ค่าต่ำสุดของแต่ละขั้น (stars ไม่ต่ำกว่า 60,000)
const MAP_FLOOR = { bloomRes: 0.5, bhSteps: 120, bhScale: 0.5, stars: 60000 };
// เนบิวลา: ลดทีละขั้น — ความละเอียดก่อน (เมฆนุ่ม แทบไม่เห็นต่าง) แล้วค่อยลดก้าวแสง (เริ่มเห็นเม็ด)
const NEB_DOWN = [["nebScale", 0.5], ["nebSteps", 40], ["nebSteps", 24], ["nebScale", 0.35], ["nebSteps", 16]];
const MAP_SLOW_MS = 33; // ≈ 30 fps

export function mapTier({ width = 0, cores = 4 } = {}) {
  if (width < 640 || cores <= 4) return { ...MAP_LOW };
  if (width >= 1024 && cores >= 8) return { ...MAP_TOP };
  return { ...MAP_MID };
}

// เฟรมช้า → ลดทีละขั้นตามลำดับ: bloomRes → bhSteps → bhScale → stars → ปิด bloom
// ขั้นที่อยู่ต่ำสุดแล้วข้ามไปขั้นถัดไป; ไม่มีอะไรให้ลด = คืนอ็อบเจกต์เดิม
// hasBh = false (ไม่มีหลุมดำให้วาด) → ข้ามขั้นของหลุมดำ (ลดไปก็ไม่ช่วยเฟรมของดาราจักร)
const BH_KEYS = new Set(["bhSteps", "bhScale"]);
export function stepDownMap(t, avgMs, { hasBh = true, neb = false, disc = true } = {}) {
  if (avgMs <= MAP_SLOW_MS) return t;
  // เนบิวลาใหญ่บนจอ = ตัวกินแรงหลัก → ลดของมันก่อน
  const d = neb ? NEB_DOWN.find(([k, v]) => t[k] > v) : null;
  if (d) return { ...t, [d[0]]: d[1] };
  for (const k of ["bloomRes", "bhSteps", "bhScale", "stars"]) {
    if (!hasBh && BH_KEYS.has(k)) continue;
    if (!disc && k === "stars") continue; // ชั้นนอก: ไม่มีดิสก์ดาวให้ลด
    if (t[k] > MAP_FLOOR[k]) return { ...t, [k]: MAP_FLOOR[k] };
  }
  if (t.bloom) return { ...t, bloom: false };
  return t;
}

// ---------- วัดความเร็วเฟรมของแผนที่ ----------
const AVG_N = 60; // เฉลี่ยราว 60 เฟรม
const SETTLE_MS = 1000; // 1 วินาทีแรกหลังเปลี่ยนชั้น/หลุมดำ ไม่วัด

// ring buffer: เพิ่ม ms แล้วคืน buf ใหม่ (ไม่แก้ของเดิม) + ค่าเฉลี่ย; ค่าเพี้ยนถูกข้าม
export function frameAvg(buf, ms, n = AVG_N) {
  const b = Number.isFinite(ms) && ms > 0 ? [...buf, ms].slice(-n) : buf;
  const avg = b.length ? b.reduce((s, x) => s + x, 0) / b.length : 0;
  return { buf: b, avg };
}

// วัดเมื่อ: แท็บเปิด, ไม่หยุดวาด, ชั้นดาราจักร/หลุมดำเห็นอยู่, และพ้นช่วงนิ่ง 1 วินาที
export function canMeasure({ hidden, paused, active, sinceMs }) {
  return !hidden && !paused && Boolean(active) && sinceMs >= SETTLE_MS;
}
