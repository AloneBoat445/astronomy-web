// กติกาเกม Meteor Typing (ฟังก์ชันล้วน: รับ state เก่า คืน state ใหม่ ไม่แก้ของเดิม)
import { short, medium, long } from "./words.js";

const MAX_DT = 1000;      // กันกรณีสลับแท็บนาน ๆ แล้วกลับมา
export const LEVEL_EVERY = 8;    // ทำลายครบ 8 คำ = ขึ้นเลเวล
export const SLOWEST = 0.85; // อุกกาบาตช้าสุด (เท่าของความเร็วเลเวล)

export function createState() {
  return { meteors: [], score: 0, lives: 3, level: 1, over: false, destroyed: 0, spawnIn: 0 };
}

// เลือกคำตามเลเวล และไม่ซ้ำกับคำที่อยู่บนจอ
export function pickWord(level, used, rng = Math.random) {
  const pool = level <= 2 ? short : level <= 4 ? [...short, ...medium] : [...medium, ...long];
  const free = pool.filter((w) => !used.has(w));
  const list = free.length ? free : pool;
  return list[Math.floor(rng() * list.length) % list.length];
}

// คะแนน: 10 ต่อตัวอักษร + โบนัสถ้าทำลายเร็ว
export function scoreForWord(word, msLeft) {
  return word.length * 10 + Math.floor(Math.max(0, msLeft) / 100);
}

export const spawnGap = (level) => Math.max(700, 2400 - (level - 1) * 220);
export const baseSpeed = (level) => 0.07 + 0.012 * (level - 1); // สัดส่วนความสูงจอต่อวินาที

// เดินเวลาไป dtMs: อุกกาบาตตก, เสียชีวิตเมื่อถึงพื้น, สร้างอุกกาบาตใหม่
export function step(state, dtMs, rng = Math.random) {
  if (state.over) return state;
  const dt = Math.min(Math.max(dtMs, 0), MAX_DT);
  const level = 1 + Math.floor(state.destroyed / LEVEL_EVERY);

  let lives = state.lives;
  const meteors = [];
  for (const m of state.meteors) {
    const y = m.y + (m.speed * dt) / 1000;
    if (y >= 1) lives -= 1;
    else meteors.push({ ...m, y });
  }

  let spawnIn = state.spawnIn - dt;
  if (spawnIn <= 0) {
    const used = new Set(meteors.map((m) => m.word));
    meteors.push({
      word: pickWord(level, used, rng),
      y: 0,
      typed: 0,
      x: 0.08 + rng() * 0.84,
      speed: baseSpeed(level) * (SLOWEST + rng() * 0.3),
    });
    spawnIn = spawnGap(level);
  }

  lives = Math.max(0, lives);
  return { ...state, meteors, lives, level, spawnIn, over: lives === 0 };
}

// รับตัวอักษร 1 ตัว: พิมพ์คำที่เริ่มไว้ต่อ หรือเลือกอุกกาบาตที่ใกล้พื้นที่สุดที่ขึ้นต้นด้วยตัวนี้
export function typeChar(state, ch) {
  if (state.over || typeof ch !== "string" || ch.length !== 1) return state;
  const c = ch.toLowerCase();
  if (c < "a" || c > "z") return state;

  let idx = state.meteors.findIndex((m) => m.typed > 0);
  if (idx === -1) {
    let best = -1;
    state.meteors.forEach((m, i) => {
      if (m.word[0] === c && (best === -1 || m.y > state.meteors[best].y)) best = i;
    });
    if (best === -1) return state;
    idx = best;
  } else if (state.meteors[idx].word[state.meteors[idx].typed] !== c) {
    return state; // พิมพ์ผิด: ไม่เปลี่ยนอะไร
  }

  const m = state.meteors[idx];
  const typed = m.typed + 1;
  if (typed < m.word.length) {
    const meteors = state.meteors.map((x, i) => (i === idx ? { ...x, typed } : x));
    return { ...state, meteors };
  }
  // พิมพ์ครบคำ: ระเบิด!
  const msLeft = ((1 - m.y) / m.speed) * 1000;
  return {
    ...state,
    meteors: state.meteors.filter((_, i) => i !== idx),
    score: state.score + scoreForWord(m.word, msLeft),
    destroyed: state.destroyed + 1,
  };
}

// ยกเลิกคำที่กำลังพิมพ์ (Backspace / Escape) เพื่อเลือกอุกกาบาตลูกอื่น
export function cancelTarget(state) {
  if (!state.meteors.some((m) => m.typed > 0)) return state;
  return { ...state, meteors: state.meteors.map((m) => (m.typed > 0 ? { ...m, typed: 0 } : m)) };
}
