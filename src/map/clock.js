// นาฬิกาจำลอง — ฟังก์ชันล้วน ไม่แก้ค่าเดิม
export const RATES = [0, 1, 30, 365]; // วัน/วินาที
export const RATE_LABELS = ["Pause", "1 day/s", "1 month/s", "1 year/s"];

const DAY = 864e5;
const MIN = Date.UTC(1800, 0, 1); // ขอบล่าง (รวมค่า)
const MAX = Date.UTC(2050, 11, 31); // ขอบบน (รวมค่า)

// บีบเวลา (ms) ให้อยู่ในช่วง
const clampMs = (ms) => Math.min(MAX, Math.max(MIN, ms));

export function createClock(now) {
  return { date: new Date(clampMs(now.getTime())), rate: 0, stopAt: null };
}

export function setRate(clock, rate) {
  // เลือกเองระหว่างรีเพลย์ → เลิกหยุดอัตโนมัติ
  return { ...clock, rate, stopAt: null };
}

export function toNow(clock, now) {
  return { date: new Date(clampMs(now.getTime())), rate: 0, stopAt: null };
}

export function replay(clock, visitor) {
  const tp = new Date(visitor.tp).getTime();
  return {
    date: new Date(clampMs(tp - 120 * DAY)),
    rate: 30,
    stopAt: new Date(tp + 240 * DAY),
  };
}

export function tick(clock, dtMs) {
  if (!Number.isFinite(dtMs) || dtMs < 0 || clock.rate === 0) return clock;
  const raw = clock.date.getTime() + (dtMs / 1000) * clock.rate * DAY;
  const ms = clampMs(raw);
  // ชนขอบ → หยุด
  if (ms !== raw) return { date: new Date(ms), rate: 0, stopAt: null };
  // ถึงจุดหยุดของรีเพลย์
  if (clock.stopAt && ms >= clock.stopAt.getTime()) {
    return { date: new Date(clampMs(clock.stopAt.getTime())), rate: 0, stopAt: null };
  }
  return { ...clock, date: new Date(ms) };
}
