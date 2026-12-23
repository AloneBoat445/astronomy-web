// เนบิวลาสามมิติ — คณิตล้วน (ขนาด, จาง, จำนวนก้าว) ไม่มี Three
// r = รัศมีภาพ (ly, ประมาณจากขนาดที่เห็น: Carina ~230 ly, Orion ~24 ly), o3 = สัดส่วนสี O-III,
// dust = ความเข้มเลนฝุ่น, core = O-III เฉพาะใกล้ใจกลาง (0 = ทั่วทั้งเมฆ), seed = เลื่อนลาย noise
export const NEBULA = {
  "carina-nebula": { kind: "gas", r: 115, o3: 0.62, dust: 1.6, core: 0, seed: [3.1, 7.4, 1.9], squash: [1.0, 0.8, 1.05] },
  "orion-nebula": { kind: "gas", r: 12, o3: 0.62, dust: 0.8, core: 1, seed: [0, 0, 0], squash: [1.0, 1.25, 1.1] },
  // แบบจาก mockup 2026-12-23: look = ทิศกล้องในพิกัดเมฆตอนไปถึง (y = ขึ้น), glow = ดาวเรือง [x, y, z, ขนาด, สี]
  "pillars-of-creation": { kind: "pillars", r: 3.4, boost: 1.6, look: [0, 0.05, 2.5], bg: 70,
    glow: [[0.42, 0.82, 0.2, 0.16, 0xbfd4ff], [0.55, 0.74, 0, 0.135, 0xbfd4ff], [0.3, 0.9, -0.1, 0.11, 0xbfd4ff], [0.62, 0.86, 0.1, 0.085, 0xbfd4ff]] },
  "crab-nebula": { kind: "crab", r: 6, look: [0.4, 0.3, 2.5], glow: [[0, 0, 0, 0.12, 0xcfe0ff]] },
  "ring-nebula": { kind: "ring", r: 1.2, look: [0.45, 0.3, 2.3], glow: [[0, 0, 0, 0.09, 0xe4ecff]] },
  pleiades: { kind: "pleiades", r: 7.4, look: [0, 0.1, 2.1], bg: 260 },
};

// ดาวหลักของดาวลูกไก่: [ชื่อ, RA°, Dec°, ความสว่าง, ความลึก (ภาพประกอบ)] ตำแหน่ง/ความสว่างจาก HYG v4.2
export const PLEIADES = [
  ["Alcyone", 56.871, 24.105, 2.85, 0.05], ["Atlas", 57.291, 24.053, 3.62, -0.22], ["Electra", 56.219, 24.113, 3.72, 0.2],
  ["Maia", 56.457, 24.368, 3.87, -0.12], ["Merope", 56.582, 23.948, 4.14, 0.16], ["Taygeta", 56.302, 24.467, 4.3, 0.02],
  ["Pleione", 57.297, 24.137, 5.05, -0.1], ["Celaeno", 56.201, 24.289, 5.45, 0.25], ["Asterope", 56.477, 24.555, 5.76, -0.2],
];
// → พิกัดเมฆ (รัศมี 1): เหนือ = บน, ตะวันออก = ซ้าย (เหมือนมองจากโลก) + แสงเทียบ Alcyone
export function pleiadesStars() {
  return PLEIADES.map(([name, ra, dec, mag, z]) => ({
    name, lum: 10 ** (-0.4 * (mag - 2.85)),
    x: -(ra - 56.75) * Math.cos((24.2 * Math.PI) / 180) * 1.05, y: (dec - 24.2) * 1.05, z: z * 1.05,
  }));
}

export const PX_MIN = 4; // เล็กกว่านี้บนจอ = ไม่วาด volume (เหลือจุดเรืองเดิม)
const PX_FULL = 60; // ใหญ่ตั้งแต่นี้ = ทึบเต็ม

// รัศมีบนจอ (px) ของทรงกลมรัศมี r ที่ระยะ dist (fov แนวตั้ง องศา, h = ความสูงจอ px)
export function screenPx(r, dist, fov, h) {
  if (dist <= r) return Infinity; // อยู่ข้างใน
  return (r / Math.sqrt(dist * dist - r * r)) * (h / 2) / Math.tan((fov * Math.PI) / 360);
}

// ความทึบตามขนาดบนจอ: 0 (ไม่วาด) → 1
export function fadeFor(px) {
  if (!(px > PX_MIN)) return 0;
  const k = Math.min(1, (px - PX_MIN) / (PX_FULL - PX_MIN));
  return k * k * (3 - 2 * k);
}

export const NEB_BIG = 80; // รัศมีบนจอ (px) ที่เมฆกินแรงเครื่องพอให้ลดก้าวก่อนอย่างอื่น

// จำนวนก้าว ray march: ตามระดับเครื่อง (nebSteps ของ mapTier) และขนาดบนจอ; สูงสุด 72 ตาม mockup
export const MAX_STEPS = 72;
export function stepsFor(px, tier = {}) {
  const top = Math.min(MAX_STEPS, tier.nebSteps ?? MAX_STEPS);
  if (px < 120) return Math.max(12, Math.round(top * 0.4));
  if (px < 300) return Math.round(top * 0.7);
  return top;
}

// ขอบซูม [min, max] ของจุดหมายเนบิวลา: เข้าไปได้ถึง 40% ของรัศมี (ในเนื้อเมฆ ก่อนถึงโพรงมืดรอบดาวกลาง), ถอยได้ 4 เท่าระยะถึง
export function nebulaLimits(r, arrive) {
  return [0.4 * r, 4 * arrive];
}
