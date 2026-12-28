// รูปทรงและสีของวัตถุแข็งในระบบสุริยะ (ดวงจันทร์ ดาวเคราะห์แคระ ดาวเคราะห์น้อย แกนดาวหาง) — ฟังก์ชันล้วน ไม่พึ่ง three
// สีและลายวาดตามลักษณะเด่นในภาพถ่ายของยานสำรวจ (ภาพประกอบ ไม่ใช่แผนที่ผิวจริง)

// mode ใน shader (view/rock-mat.js)
export const MODE = {
  plain: 0, moon: 1, io: 2, europa: 3, ganymede: 4, callisto: 5, titan: 6, enceladus: 7, triton: 8, pluto: 9, charon: 10,
  iapetus: 11, ceres: 12, mimas: 13, miranda: 14, umbriel: 15,
};

// [สีสว่าง, สีมืด, ความแรงของหลุม 0..1, ความถี่ของหลุม, mode]
const LOOK = {
  moon: [0xb9b6b0, 0x77736e, 1, 5, "moon"],
  phobos: [0x8d8276, 0x5e554c, 1, 3.2], deimos: [0xa09383, 0x776b5d, 0.45, 3],
  io: [0xe9d77a, 0xb98a3a, 0, 4, "io"], europa: [0xe8e2d4, 0xb9a68c, 0.05, 6, "europa"],
  ganymede: [0xb3aa9d, 0x6e655b, 0.6, 7, "ganymede"], callisto: [0x7b7066, 0x4a423b, 0.9, 8, "callisto"],
  titan: [0xe0a94f, 0xb9762c, 0, 4, "titan"], enceladus: [0xf6fafc, 0xd3e2ec, 0.25, 6, "enceladus"],
  mimas: [0xc8c6c2, 0x918e8a, 1, 4.5, "mimas"], tethys: [0xdedbd5, 0xb4b0a9, 0.85, 5], dione: [0xd3cfc8, 0x8f8a82, 0.75, 5.5],
  rhea: [0xc9c4bb, 0x928c83, 0.95, 6], hyperion: [0xb59a78, 0x6a543e, 1, 3], iapetus: [0xe0d8c8, 0x3a2d22, 0.8, 5, "iapetus"],
  miranda: [0xc3c5c8, 0x83868a, 0.55, 6, "miranda"], ariel: [0xcfccc8, 0x97938f, 0.6, 6], umbriel: [0x7d7c7d, 0x565557, 0.9, 5.5, "umbriel"],
  titania: [0xb8aaa0, 0x82766e, 0.8, 6], oberon: [0xa99a92, 0x6f625c, 0.9, 5.5], proteus: [0x6f6b67, 0x4a4744, 1, 3.5],
  triton: [0xf0e2dc, 0xb99f97, 0.05, 6, "triton"],
  ceres: [0x7f7a74, 0x57534e, 0.9, 6, "ceres"], pluto: [0xe3d2b8, 0x9a6d50, 0.14, 6, "pluto"], charon: [0xaaa6a2, 0x7b7672, 0.6, 6, "charon"],
  eris: [0xe6ebef, 0xc3ccd4, 0.2, 5], haumea: [0xe9edf0, 0xbcc4ca, 0.15, 5], makemake: [0xd9b394, 0x9d6f52, 0.25, 5],
  sedna: [0xc06a45, 0x7d3a24, 0.4, 5], quaoar: [0xb1927e, 0x7a5f50, 0.4, 5], gonggong: [0xb56a4b, 0x74392a, 0.4, 5], orcus: [0xa3abb4, 0x737b85, 0.4, 5],
  arrokoth: [0xb0634a, 0x75392a, 0.3, 3],
  vesta: [0xaea69b, 0x6c655d, 1, 4.5], pallas: [0xa5a7aa, 0x72757a, 1, 4], hygiea: [0x6f6c6a, 0x4b4947, 0.9, 5], psyche: [0xada296, 0x75695e, 0.9, 4],
  ida: [0xa39079, 0x6d5e4d, 1, 3], eros: [0xb79471, 0x7f6047, 0.9, 3], bennu: [0x6b6764, 0x444241, 0.35, 5], ryugu: [0x5a5755, 0x3a3837, 0.35, 5],
  itokawa: [0xa79681, 0x74664f, 0.15, 4], didymos: [0x959089, 0x625e58, 0.4, 5], apophis: [0xa3937f, 0x6d5f4f, 0.4, 4],
  halley: [0x4a4540, 0x2b2825, 0.5, 3], "67p": [0x4d4843, 0x2c2926, 0.4, 3], "hale-bopp": [0x4a4540, 0x2b2825, 0.5, 3], neowise: [0x4a4540, 0x2b2825, 0.5, 3],
};
export function lookOf(id) {
  const [a, b, craters, scale, mode = "plain"] = LOOK[id] ?? [0xa8a39c, 0x6e6963, 0.7, 5];
  return { a, b, craters, scale, mode: MODE[mode] };
}
export const hasLook = (id) => id in LOOK;

// รูปทรง: ก้อนรี [x, y, z, rx, ry, rz] หลายก้อนรวมกัน (หน่วย = รัศมีเฉลี่ย) + ความขรุขระ bump
// จากมิติที่ยานหรือเรดาร์วัดได้ เช่น Eros 34 × 11 × 11 กม., Itokawa สองก้อนติดกัน, Arrokoth สองแผ่นแบน
const SHAPE = {
  eros: { bump: 0.1, lobes: [[-0.75, 0, 0.1, 1.15, 0.66, 0.62], [0.75, 0, 0.1, 1.15, 0.6, 0.6], [0, 0, -0.05, 0.9, 0.62, 0.55]] },
  itokawa: { bump: 0.05, lobes: [[-0.35, 0, 0, 1.15, 0.62, 0.52], [0.95, 0.1, 0.05, 0.62, 0.5, 0.45]] },
  arrokoth: { bump: 0.03, lobes: [[-0.55, 0, 0, 0.82, 0.74, 0.32], [0.72, 0, 0, 0.62, 0.56, 0.38]] },
  "67p": { bump: 0.13, lobes: [[-0.3, -0.1, 0, 0.98, 0.72, 0.62], [0.62, 0.5, 0.1, 0.6, 0.52, 0.5]] },
  halley: { bump: 0.14, lobes: [[-0.4, 0, 0, 1.15, 0.62, 0.6], [0.6, 0.05, 0, 0.8, 0.5, 0.5]] },
  "hale-bopp": { bump: 0.12, lobes: [[0, 0, 0, 1.15, 0.95, 0.9]] },
  neowise: { bump: 0.12, lobes: [[0, 0, 0, 1.2, 0.92, 0.88]] },
  ida: { bump: 0.12, lobes: [[-0.7, 0.08, 0, 1.15, 0.72, 0.62], [0.7, -0.08, 0, 1.1, 0.66, 0.6]] },
  apophis: { bump: 0.08, lobes: [[-0.3, 0, 0, 0.98, 0.84, 0.8], [0.45, 0, 0, 0.8, 0.7, 0.68]] },
  phobos: { bump: 0.1, lobes: [[0, 0, 0, 1.17, 1.01, 0.82]] },
  deimos: { bump: 0.06, lobes: [[0, 0, 0, 1.2, 0.97, 0.82]] },
  hyperion: { bump: 0.13, lobes: [[0, 0, 0, 1.33, 0.98, 0.76]] },
  proteus: { bump: 0.06, lobes: [[0, 0, 0, 1.04, 1.01, 0.96]] },
  haumea: { bump: 0.01, lobes: [[0, 0, 0, 1.45, 1.06, 0.64]] },
  vesta: { bump: 0.05, lobes: [[0, 0, 0, 1.09, 1.06, 0.86]] },
  pallas: { bump: 0.04, lobes: [[0, 0, 0, 1.08, 1.03, 0.9]] },
  psyche: { bump: 0.07, lobes: [[0, 0, 0, 1.24, 1.03, 0.78]] },
  // ลูกข่าง: หมุนเร็วจนเศษหินไหลไปกองที่เส้นศูนย์สูตร
  bennu: { bump: 0.05, top: 1 }, ryugu: { bump: 0.05, top: 1 }, didymos: { bump: 0.05, top: 0.8 },
};
export const isLumpy = (id) => id in SHAPE;

// ความขรุขระเรียบ ๆ จากคลื่นหลายทิศ (ค่า −1..1 โดยประมาณ) คงที่ต่อ id
function lumps(id, x, y, z) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const a = (h >>> 0) / 6.8e8; // 0..2π
  return 0.5 * Math.sin(3.1 * x + 2.3 * y + a) * Math.cos(2.7 * z - 1.9 * x + a * 2) + 0.3 * Math.sin(5.3 * y - 4.1 * z + a * 3) * Math.cos(4.7 * x + a) + 0.2 * Math.sin(8.7 * x + 7.9 * z + a) * Math.sin(8.3 * y - a);
}

// ระยะผิวจากจุดกลางในทิศหนึ่งหน่วย (x, y, z), z = ขั้วเหนือ; ทรงกลม = 1
export function shapeRadius(id, x, y, z) {
  const s = SHAPE[id];
  if (!s) return 1;
  let r = 0;
  if (s.top) {
    const p = 2 - 0.55 * s.top; // 2 = กลม, น้อยลง = เหลี่ยมแบบลูกข่าง
    r = 1.08 / Math.pow(Math.pow(Math.hypot(x, y), p) + Math.pow(Math.abs(z) * 1.08, p), 1 / p);
  } else {
    // รังสีจากจุดกลางตัดก้อนรีแต่ละก้อนที่ไกลสุด แล้วเชื่อมรอยต่อให้มน
    let sum = 0;
    for (const [cx, cy, cz, a, b, c] of s.lobes) {
      const A = (x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2, B = (x * cx) / a ** 2 + (y * cy) / b ** 2 + (z * cz) / c ** 2;
      const C = (cx / a) ** 2 + (cy / b) ** 2 + (cz / c) ** 2 - 1, d = B * B - A * C;
      if (d <= 0) continue;
      const t = (B + Math.sqrt(d)) / A;
      if (t > 0) sum += t ** 9;
    }
    r = Math.pow(sum, 1 / 9);
  }
  return Math.max(0.2, r) * (1 + s.bump * lumps(id, x, y, z));
}
