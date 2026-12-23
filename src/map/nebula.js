// เนบิวลาสามมิติ — คณิตล้วน (ขนาด, จาง, จำนวนก้าว) ไม่มี Three
// r = รัศมีภาพ (ly, ประมาณจากขนาดที่เห็น: Carina ~230 ly, Orion ~24 ly), o3 = สัดส่วนสี O-III,
// dust = ความเข้มเลนฝุ่น, core = O-III เฉพาะใกล้ใจกลาง (0 = ทั่วทั้งเมฆ), seed = เลื่อนลาย noise
export const NEBULA = {
  "carina-nebula": { r: 115, o3: 0.62, dust: 1.6, core: 0, seed: [3.1, 7.4, 1.9], squash: [1.0, 0.8, 1.05] },
  "orion-nebula": { r: 12, o3: 0.62, dust: 0.8, core: 1, seed: [0, 0, 0], squash: [1.0, 1.25, 1.1] },
};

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
