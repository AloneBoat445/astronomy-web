// ซ่อนป้ายชื่อที่ทับกัน ตามลำดับความสำคัญ: ดวงอาทิตย์ > ดาวเคราะห์ > ดาวเคราะห์แคระ > ดวงจันทร์ > ดาวเคราะห์น้อย > ดาวหาง > วัตถุระหว่างดาว
// ชั้นดาวใกล้: ระบบสุริยะ > ดาวมีชื่อที่รวมมา (ไม่มีดาวเคราะห์) > ดาวที่มีดาวเคราะห์ (ชื่อเฉพาะก่อนเลขแคตตาล็อก) > ดาวเคราะห์นอกระบบ
// ในกลุ่มเดียวกัน: ดาวที่สว่างบนฟ้าเรากว่าได้ก่อน (ฟลักซ์ ∝ R²T⁴/d² จากค่าจริงในข้อมูล)
import { STARS } from "./data/stars.js";

const PRI = { star: 0, planet: 1, moon: 2, dwarf: 2.4, asteroid: 2.5, comet: 2.6, visitor: 3, craft: 2.2, ring: 12 };
const NAMED = new Set(STARS.map((s) => s.id));

// ความสว่างเทียบดวงอาทิตย์ที่ 1 ปีแสง (ไม่รู้ค่า = 0)
export function skyFlux(s) {
  const r = s?.star?.radiusSun, t = s?.star?.tempK, d = s?.distanceLy;
  if (!(r > 0 && t > 0 && d > 0)) return 0;
  return (r * r * (t / 5772) ** 4) / (d * d);
}

function starPri(d) {
  if (d.kind === "catalog") return 5 + 0.01 * (d.cat?.mag ?? 20); // หลังดาวที่รวมมาทุกดวง; สว่างกว่าก่อน
  if (d.kind === "anchor") return 0;
  if (d.kind === "exoplanet") return 4;
  const hosts = d.system?.planets?.length > 0;
  const tier = NAMED.has(d.id) && !hosts ? 1 // Sirius, Alpha Centauri, Betelgeuse
    : /\d/.test(d.name) ? 3 : 2; // ชื่อมีตัวเลข = ชื่อแคตตาล็อก (Lalande 21185, GJ 1061)
  return tier + 0.5 / (1 + 1000 * skyFlux(d.system)); // สว่างกว่า = เลขน้อยกว่า (ยังอยู่ในกลุ่มเดิม)
}

// ชั้นนอก: กาแล็กซีใหญ่ > กระจุก > บริวาร > แคระ (เด่นกว่าก่อน)
const OUT = { galaxy: 1, cluster: 1.5, void: 2.5, satellite: 3, dwarfgal: 5 };
const outPri = (d) => (d.kind === "ring" ? PRI.ring : (OUT[d.kind] ?? 9) + (d.minor ? 1.2 : 0) - 0.01 * (d.size ?? d.mass ?? 0));

// รับ kind (ข้อความ) หรือจุดหมายทั้งก้อน
export const labelPriority = (k) =>
  typeof k === "string" ? PRI[k] ?? 9
    : k?.layer === "galaxy" && k.kind === "catalog" ? 10 + 0.01 * (k.cat?.mag ?? 20) // ดาวสว่าง: หลังวัตถุของชั้น Milky Way
    : k?.layer === "group" || k?.layer === "cosmos" ? outPri(k)
    : k?.layer === "stars" ? starPri(k) : (PRI[k?.kind] ?? 9) + (k?.layer === "galaxy" && k.minor ? 0.5 : 0);

const PAD = 2; // px เผื่อระหว่างป้าย
const hit = (a, b) =>
  a.x < b.x + b.w + PAD && b.x < a.x + a.w + PAD && a.y < b.y + b.h + PAD && b.y < a.y + a.h + PAD;
const inside = (r, W, H) => r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H;

// ตำแหน่งที่ลองวางป้ายรอบจุด (cx, cy) รัศมี r: ขวา ซ้าย บน ล่าง
// diag = ลองมุมทแยงต่อท้ายด้วย (ชั้นดาว: ดาวหลายดวงอยู่ชิดกันบนจอมือถือ)
export function labelSpots(cx, cy, r, w, h, gap = 6, diag = false) {
  const d = Math.max(r, 3) + gap;
  const out = [
    { x: cx + d, y: cy - h / 2 },
    { x: cx - d - w, y: cy - h / 2 },
    { x: cx - w / 2, y: cy - d - h },
    { x: cx - w / 2, y: cy + d },
  ];
  if (!diag) return out;
  const k = d * 0.7;
  return [
    ...out,
    { x: cx + k, y: cy - k - h },
    { x: cx + k, y: cy + k },
    { x: cx - k - w, y: cy - k - h },
    { x: cx - k - w, y: cy + k },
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
