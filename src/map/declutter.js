// ซ่อนป้ายชื่อที่ทับกัน ตามลำดับความสำคัญ: ดวงอาทิตย์ > ดาวเคราะห์ > ดวงจันทร์ > วัตถุระหว่างดาว
const PRI = { star: 0, planet: 1, moon: 2, visitor: 3 };

export const labelPriority = (kind) => PRI[kind] ?? 9;

const PAD = 2; // px เผื่อระหว่างป้าย
const hit = (a, b) =>
  a.x < b.x + b.w + PAD && b.x < a.x + a.w + PAD && a.y < b.y + b.h + PAD && b.y < a.y + a.h + PAD;
const inside = (r, W, H) => r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H;

// ตำแหน่งที่ลองวางป้ายรอบจุด (cx, cy) รัศมี r: ขวา ซ้าย บน ล่าง
export function labelSpots(cx, cy, r, w, h, gap = 6) {
  const d = Math.max(r, 3) + gap;
  return [
    { x: cx + d, y: cy - h / 2 },
    { x: cx - d - w, y: cy - h / 2 },
    { x: cx - w / 2, y: cy - d - h },
    { x: cx - w / 2, y: cy + d },
  ];
}

// items: [{ id, spots: [{x, y}], w, h, pri, show }] (x, y = มุมซ้ายบน px)
// คืน Map id → ตำแหน่งที่เลือก; ตัวที่เลือกอยู่ได้ก่อนเสมอ
// ลองทีละตำแหน่ง: ต้องไม่ทับป้ายอื่นหรือ blocks (เช่นจุดของดาวดวงอื่น) และถ้าให้ W, H ต้องอยู่ในจอ
export function declutter(items, selId = null, W = Infinity, H = Infinity, blocks = []) {
  const order = items
    .filter((i) => i.show !== false)
    .map((i, k) => ({ i, k }))
    .sort(
      (a, b) =>
        (b.i.id === selId) - (a.i.id === selId) || a.i.pri - b.i.pri || a.k - b.k,
    )
    .map((o) => o.i);
  const placed = [...blocks];
  const out = new Map();
  for (const it of order) {
    for (const s of it.spots) {
      const r = { x: s.x, y: s.y, w: it.w, h: it.h };
      if (!inside(r, W, H) || placed.some((p) => hit(p, r))) continue;
      placed.push(r);
      out.set(it.id, s);
      break;
    }
  }
  return out;
}
