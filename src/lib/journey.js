// คณิตศาสตร์ล้วนของแถบเลื่อน 3 มิติ (ไม่มี DOM)

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ซูมตอนเข้าจอ: pos = ขอบหน้า/บนของวัตถุ (px), size = กว้าง/สูงของจอ
// pos >= size → 2.4, pos <= 0.7*size → 1, ระหว่างนั้นนุ่มแบบ smoothstep
export function entryZoom(pos, size) {
  return 1 + 1.4 * (1 - smooth(size, 0.7 * size, pos));
}

// ไล่ค่าเข้าเป้าแบบนุ่ม ไม่เกินเป้า; ใกล้มากให้เกาะเป้าเลย
export function follow(cur, target, dt, rate = 9) {
  if (Math.abs(target - cur) < 1e-4) return target;
  return cur + (target - cur) * Math.min(1, dt * rate);
}
