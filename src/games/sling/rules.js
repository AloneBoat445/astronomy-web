// คะแนน และการตรวจคะแนนทั้งเกมโดยยิงซ้ำ (ใช้ทั้งในเกมและบน server) — คณิตล้วน
import { DT, fly } from "./sim.js";
import { LEVELS } from "./levels.js";

const MIN_SPEED = 0.2; // กำลังต่ำสุด (เท่าของ level.max)
export const speedOf = (level, power) => level.max * (MIN_SPEED + (1 - MIN_SPEED) * power);

// ผ่านด่าน 1000 หักครั้งละ 100 (ไม่ต่ำกว่า 400) + ละอองดาวชิ้นละ 200 + ถึงเร็วกว่า 10 วินาทีได้เพิ่ม 10 ต่อวินาที
// (โบนัสเวลาทำให้คะแนนเต็มไม่เท่ากันทุกคน ตารางจึงไม่ค้างที่คะแนนเดียว)
const QUICK = 1200; // ก้าว = 10 วินาที
export const levelScore = (tries, stars, steps) => Math.max(400, 1100 - 100 * tries) + 200 * stars + Math.floor(Math.max(0, QUICK - steps) / 12);

const okShot = (s) => s && Number.isFinite(s.a) && Math.abs(s.a) < 100 && Number.isFinite(s.p) && s.p >= 0 && s.p <= 1
  && Number.isInteger(s.s) && s.s >= 0 && s.s < 1e8 && Number.isInteger(s.n) && s.n >= 1;

// shots = การยิงที่ผ่านของแต่ละด่าน { a: มุม, p: กำลัง 0..1, s: เวลาฉาก, n: ครั้งที่ } หรือ null (ข้ามด่าน)
// คืน { score, ms } (ms = เวลาบินรวม) หรือ null ถ้าไม่ผ่านจริง
export function replay(shots) {
  if (!Array.isArray(shots) || shots.length !== LEVELS.length) return null;
  let score = 0, steps = 0;
  for (const [i, s] of shots.entries()) {
    if (s === null) continue;
    if (!okShot(s)) return null;
    const p = fly(LEVELS[i], s.a, speedOf(LEVELS[i], s.p), s.s);
    if (p.end !== "home") return null;
    const took = p.step - p.start;
    score += levelScore(s.n, p.got.filter(Boolean).length, took);
    steps += took;
  }
  return { score, ms: steps * DT * 1000 };
}
