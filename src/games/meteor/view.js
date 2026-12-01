// ตัวช่วยเล็ก ๆ ของหน้าจอเกม (ฟังก์ชันล้วน ทดสอบได้)

// ตำแหน่งคำใต้อุกกาบาต แต่ถ้าใกล้ขอบล่าง ย้ายไปไว้ด้านบนเพื่อให้ยังมองเห็น
export function labelY(y, r, H) {
  const below = y + r + 20;
  if (below <= H - 8) return below;
  return Math.max(16, y - r - 10);
}

// เป้าหมายของปุ่มเป็นลิงก์/ปุ่ม/ช่องกรอกหรือไม่ (อย่าแย่ง Enter จากสิ่งเหล่านี้)
export function isInteractive(target) {
  return Boolean(target?.closest?.("a, button, input, textarea, select, summary"));
}

// แป้นมือถือบางแบบส่งข้อความสะสม ("e", "ec", "ecl") -> เอาเฉพาะตัวที่เพิ่มใหม่
export function newChars(prev, value) {
  return value.startsWith(prev) ? value.slice(prev.length) : value;
}

// เลขประจำคำ (คำเดิม = เลขเดิม) ใช้สร้างรูปทรงหินให้คงที่ทุกเฟรม
export function hashWord(word) {
  let h = 2166136261;
  for (const ch of word) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

// ขอบหินขรุขระ: คืนค่ารัศมีสัมพัทธ์ n จุด (0.72 - 1.08)
export function meteorShape(seed, n) {
  let s = seed || 1;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: n }, () => 0.72 + rnd() * 0.36);
}
