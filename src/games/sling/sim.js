// ฟิสิกส์ของเกมเหวี่ยงยาน: แรงโน้มถ่วงแบบนิวตันจากดาวหลายดวง (ดาวเคลื่อนที่ตามวงที่กำหนด)
// ต้องได้ผลเหมือนกันทุกบิตบนทุกเบราว์เซอร์และบน server (server ยิงซ้ำเพื่อตรวจคะแนน)
// → ใช้แค่ + - * / และ sqrt ซึ่งทุกเครื่องคำนวณเท่ากันแน่นอน ห้ามใช้ Math.sin/cos/hypot ในไฟล์นี้
export const W = 1600, H = 900, DT = 1 / 120;
export const GRAB = 36; // ระยะเก็บละอองดาว
const MAX_STEPS = 120 * 14, MARGIN = 260, PROBE_R = 9;
const TAU = 6.283185307179586;

// sin/cos แบบคำนวณเอง: ย่อมุมให้อยู่ใน ±45° แล้วใช้อนุกรมเทย์เลอร์
export function sincos(a) {
  const q = Math.round(a / (TAU / 4));
  const x = a - q * (TAU / 4), z = x * x;
  const s = x * (1 - (z / 6) * (1 - (z / 20) * (1 - (z / 42) * (1 - (z / 72) * (1 - z / 110)))));
  const c = 1 - (z / 2) * (1 - (z / 12) * (1 - (z / 30) * (1 - (z / 56) * (1 - z / 90))));
  const k = ((q % 4) + 4) % 4;
  return k === 0 ? [s, c] : k === 1 ? [c, -s] : k === 2 ? [-s, -c] : [-c, s];
}
const dist = (x, y) => Math.sqrt(x * x + y * y);

// ตำแหน่งดาวที่ก้าวเวลา step
export function bodyAt(b, step) {
  if (!b.orbit) return b;
  const { x, y, r, period, phase, turn } = b.orbit;
  const [s, c] = sincos(phase + (turn * step * DT * TAU) / period);
  return { ...b, x: x + c * r, y: y + s * r };
}

// ยานที่เพิ่งยิง: angle (rad), speed (หน่วยต่อวินาที), step0 = เวลาของฉากตอนยิง
export function launch(level, angle, speed, step0) {
  const [s, c] = sincos(angle);
  return { x: level.from[0], y: level.from[1], vx: c * speed, vy: s * speed, step: step0, start: step0, got: [false, false, false], end: null };
}

// เดินหนึ่งก้าว (แก้ p ตรง ๆ เพราะเรียกพันครั้งต่อการยิง)
export function advance(level, p) {
  if (p.end) return p;
  let ax = 0, ay = 0;
  for (const still of level.bodies) {
    const b = bodyAt(still, p.step), dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy, d = Math.sqrt(d2);
    if (d < b.r + PROBE_R * 0.6) { p.end = b.kind === "hole" ? "swallowed" : "crash"; return p; }
    const g = b.mu / (d2 * d);
    ax += dx * g;
    ay += dy * g;
  }
  p.vx += ax * DT;
  p.vy += ay * DT;
  p.x += p.vx * DT;
  p.y += p.vy * DT;
  p.step++;
  level.stars.forEach((s, i) => { if (!p.got[i] && dist(s[0] - p.x, s[1] - p.y) < GRAB) p.got[i] = true; });
  if (dist(level.to[0] - p.x, level.to[1] - p.y) < level.toR) p.end = "home";
  else if (p.x < -MARGIN || p.x > W + MARGIN || p.y < -MARGIN || p.y > H + MARGIN) p.end = "lost";
  else if (p.step - p.start >= MAX_STEPS) p.end = "late";
  return p;
}

// บินจนจบ
export function fly(level, angle, speed, step0 = 0) {
  const p = launch(level, angle, speed, step0);
  while (!p.end) advance(level, p);
  return p;
}
