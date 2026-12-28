// คะแนนสูงสุดที่เป็นไปได้ในเวลาที่เล่น (ใช้กันคะแนนปลอมบน server) — คณิตล้วน
import { short, medium, long } from "./words.js";
import { LEVEL_EVERY, SLOWEST, baseSpeed, scoreForWord, spawnGap } from "./logic.js";

const longest = (list) => list.reduce((a, b) => (b.length > a.length ? b : a), "");
const WORD = { early: longest(short), middle: longest([...short, ...medium]), late: longest([...medium, ...long]) };
const wordAt = (level) => (level <= 2 ? WORD.early : level <= 4 ? WORD.middle : WORD.late);

// ผู้เล่นในอุดมคติ: ทุกลูกเป็นคำยาวสุด ตกช้าสุด และถูกทำลายทันทีที่โผล่
export function maxScore(ms) {
  let t = 0, score = 0, destroyed = 0;
  while (t <= ms) {
    const level = 1 + Math.floor(destroyed / LEVEL_EVERY);
    score += scoreForWord(wordAt(level), 1000 / (baseSpeed(level) * SLOWEST));
    destroyed++;
    t += spawnGap(level);
  }
  return score;
}
