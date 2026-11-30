// ระบบคะแนน Top 10 ต่อเกม (v1 เก็บใน localStorage)
// เกมเรียกแค่ getTop / submitScore เท่านั้น -> อนาคตสลับเป็น backend ได้ที่ไฟล์นี้ไฟล์เดียว

const MAX = 10;
const NAME_LEN = 12;
const key = (game) => `aw:scores:${game}`;

// หา localStorage อย่างปลอดภัย (บางเบราว์เซอร์โยน error ในโหมดส่วนตัว)
function defaultStore() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// ทำความสะอาดชื่อ: ลบแท็ก HTML, ลบ < >, ตัดเหลือ 12 ตัวอักษร
export function cleanName(raw) {
  const text = String(raw ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .trim();
  const chars = Array.from(text).slice(0, NAME_LEN); // นับ emoji เป็น 1 ตัว
  const name = chars.join("").trim();
  return name || "Anon";
}

const validScore = (s) => typeof s === "number" && Number.isFinite(s) && s >= 0;

// อ่าน Top 10 ของเกม ถ้าข้อมูลเสียหรือเข้าถึงไม่ได้ คืน []
export function getTop(game, store) {
  const st = store === undefined ? defaultStore() : store;
  if (!st) return [];
  try {
    const list = JSON.parse(st.getItem(key(game)) ?? "[]");
    if (!Array.isArray(list)) return [];
    return list
      .filter((e) => e && validScore(e.score) && typeof e.name === "string")
      .map((e) => ({ name: cleanName(e.name), score: Math.floor(e.score) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX);
  } catch {
    return [];
  }
}

// บันทึกคะแนนใหม่ แล้วคืน Top 10 ล่าสุด
export function submitScore(game, name, score, store) {
  const st = store === undefined ? defaultStore() : store;
  const top = getTop(game, st);
  if (!validScore(score)) return top;
  const next = [...top, { name: cleanName(name), score: Math.floor(score) }]
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX);
  try {
    st?.setItem(key(game), JSON.stringify(next));
  } catch {
    // บันทึกไม่ได้ก็ไม่เป็นไร เกมเล่นต่อได้
  }
  return next;
}
