// คะแนน Top 10 ต่อเกมในเครื่องนี้ (localStorage) ใช้เสมอ แม้ตารางออนไลน์ปิดอยู่ (ดู online.js)
import { cleanName } from "./names.js";
export { cleanName };

const MAX = 10;
const key = (game) => `aw:scores:${game}`;

// หา localStorage อย่างปลอดภัย (บางเบราว์เซอร์โยน error ในโหมดส่วนตัว)
function defaultStore() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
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
