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
  // เพิ่ม 2026-12-28 — ก๊าซเรืองแสง: cav = โพรงกลาง, lane = ร่องฝุ่นสามแฉก, refl = ก้อนสะท้อนแสงสีฟ้า [x, y, z, รัศมี], web = เส้นใย
  "lagoon-nebula": { kind: "gas", r: 55, o3: 0.44, dust: 1.5, core: 1, seed: [5.2, 1.3, 8.8], squash: [0.95, 1.5, 1.2] },
  "trifid-nebula": { kind: "gas", r: 21, o3: 0.36, dust: 1.5, core: 1, seed: [1.7, 6.1, 3.3], squash: [1.05, 1.05, 1.1], cav: [0.02, 0.2], lane: 0.42, refl: [0.05, 0.62, 0, 0.55], look: [0, 0, 2.4] },
  "omega-nebula": { kind: "gas", r: 22, o3: 0.4, dust: 1.7, core: 1, seed: [6.4, 9.2, 4.1], squash: [0.95, 1.5, 1.3], cav: [0.08, 0.42] },
  "rosette-nebula": { kind: "gas", r: 65, o3: 0.4, dust: 0.9, core: 1, seed: [2.4, 8.3, 0.7], squash: [1, 1, 1.05], cav: [0.16, 0.5], look: [0, 0, 2.4] },
  "north-america-nebula": { kind: "gas", r: 70, o3: 0.34, dust: 2.4, core: 1, seed: [7.7, 3.9, 2.6], squash: [1.15, 0.95, 1.3] },
  "tarantula-nebula": { kind: "gas", r: 500, o3: 0.56, dust: 0.7, core: 1, seed: [4.6, 0.8, 6.2], squash: [1, 1.05, 1.1], web: 0.75 },
  // แบบเฉพาะ (nebula-more.js): par = พารามิเตอร์ของแบบ, col = สี cA cB cC
  "horsehead-nebula": { kind: "horse", r: 3.2, boost: 1.5, look: [0, 0, 2.4], seed: [1, 2, 3], col: [0xd8485c, 0xff9a80, 0x3a2018], bg: 40 },
  "helix-nebula": { kind: "pn", r: 1.9, look: [0.35, 0.2, 2.3], seed: [2, 5, 1], par: [0.5, 0.1, 0.9, 1.08], col: [0x4fb6d8, 0xf0a860, 0xe0402c], glow: [[0, 0, 0, 0.08, 0xdfeaff]] },
  "southern-ring-nebula": { kind: "pn", r: 0.45, look: [0.5, 0.35, 2.3], seed: [8, 3, 6], par: [0.46, 0.075, 0.35, 1.22], col: [0x59b8ea, 0xd8e6d8, 0xf07a3c], glow: [[0.012, 0, 0, 0.13, 0xe8f0ff], [-0.03, 0.012, 0, 0.06, 0xffb9a0]] },
  "dumbbell-nebula": { kind: "dumbbell", r: 1.5, look: [0.3, 0.2, 2.3], seed: [3, 7, 2], col: [0x4fcab0, 0xf0503c, 0x3a78c8], glow: [[0, 0, 0, 0.07, 0xdfeaff]] },
  "cats-eye-nebula": { kind: "cat", r: 0.35, boost: 1.4, look: [0.2, 0.15, 2], seed: [6, 1, 4], col: [0x55d0dc, 0xf08a96, 0xff7a3c], glow: [[0, 0, 0, 0.11, 0xf0f6ff]] },
  "butterfly-nebula": { kind: "wings", r: 1.6, look: [0.15, 0.3, 2.3], seed: [2, 9, 5], col: [0xe8eef8, 0xf0b088, 0xe04a30] },
  "eta-carinae": { kind: "homunculus", r: 0.35, boost: 1.5, look: [1.2, 0.9, 2], seed: [4, 4, 1], col: [0xffdcb8, 0xd89a86, 0x9ab8e8], glow: [[0, 0, 0, 0.3, 0xfff0dc]] },
  "veil-nebula": { kind: "shell", r: 62, boost: 1.3, look: [0.3, 0.2, 2.4], seed: [3, 1, 7], par: [0.76, 0.055, 0.32, 0.1], col: [0xe8543c, 0x4fc8d8, 0x4f90d8], bg: 60 },
  "cassiopeia-a": { kind: "shell", r: 5.5, boost: 1.2, look: [0.2, 0.3, 2.4], seed: [7, 2, 2], par: [0.62, 0.11, 0.26, 0.32], col: [0xff8a48, 0xf0dcc0, 0x6a8cff], glow: [[0.02, -0.02, 0, 0.05, 0xdfe8ff]] },
  "sn-1987a": { kind: "rings", r: 1.4, boost: 1.4, look: [0.4, 1.7, 1.8], seed: [1, 1, 1], col: [0xff9a78, 0xd86a78, 0xb8a0ff] },
  // วาดเฉพาะตอนเลือก (sel): ใหญ่ทั้งดาราจักร
  "fermi-bubbles": { kind: "fermi", r: 27000, sel: true, gal: true, seed: [2, 6, 3], col: [0xe890ff, 0x7a6cff, 0], boost: 0.7 },
  "dark-matter-halo": { kind: "halo", r: 230000, sel: true, gal: true, seed: [5, 5, 2], col: [0x9a90ff, 0x4a5cc8, 0], boost: 0.6 },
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
