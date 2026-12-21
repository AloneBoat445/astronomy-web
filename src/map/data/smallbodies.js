// วัตถุเล็กในระบบสุริยะ (ดาวเคราะห์แคระ ดาวเคราะห์น้อย ดาวหาง) — ธาตุวงโคจรจาก JPL SBDB
// ที่มา (ดึงเมื่อ 2026-12-21): https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=Ceres  ?sstr=Pluto  ?sstr=Eris
//   ?sstr=Haumea  ?sstr=Makemake  ?sstr=Vesta  ?sstr=Bennu  ?sstr=1P  ?sstr=67P
// รัศมี (km) จาก NASA Science หรือ SBDB phys-par (diameter/2) ของวัตถุนั้น:
//   https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=Vesta&phys-par=1  (และ Bennu, 1P, 67P)
// หน้าเว็บ: https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html
// ค่าเป็นตามที่ได้จากการดึง (~3 หลักนัยสำคัญ ไม่ใช่ความละเอียดเต็มของ SBDB) → ตำแหน่งคลาดได้ระดับองศา
// หน่วย: a เป็น AU, มุม (i, node, peri, M) เป็นองศา ecliptic J2000, epoch/tp = JD (TDB ≈ UTC)
//   P = คาบ (วัน) ใช้หา mean motion = 360/P; M = มุมกลางที่ epoch; ดาวหางใช้ tp (เวลาผ่านจุดใกล้ดวงอาทิตย์) แทน M
//   ไม่มีค่าจาก SBDB = ไม่ใส่ (ห้ามแต่งตัวเลข)
export const SMALL = [
  { id: "ceres", name: "Ceres", color: "#8c8378", epoch: 2461200.5, a: 2.77, e: 0.0797, i: 10.6, node: 80.2, peri: 73.3, M: 274, P: 1680 },
  { id: "pluto", name: "Pluto", color: "#b79f86", epoch: 2457588.5, a: 39.6, e: 0.252, i: 17.1, node: 110, peri: 114, M: 38.7, P: 91000 },
  { id: "eris", name: "Eris", color: "#d6e3ee", epoch: 2461200.5, a: 67.9, e: 0.438, i: 43.9, node: 36, peri: 151, M: 212, P: 205000 },
  { id: "haumea", name: "Haumea", color: "#e4ecf2", epoch: 2461200.5, a: 43.1, e: 0.194, i: 28.2, node: 122, peri: 241, M: 223, P: 103000 },
  { id: "makemake", name: "Makemake", color: "#c9a586", epoch: 2461200.5, a: 45.6, e: 0.159, i: 29, node: 79.3, peri: 297, M: 170, P: 112000 },
  { id: "vesta", name: "4 Vesta", color: "#9a9188", epoch: 2461200.5, a: 2.36, e: 0.0902, i: 7.14, node: 104, peri: 151, M: 81.2, P: 1330 },
  { id: "bennu", name: "101955 Bennu", color: "#6f6a66", epoch: 2455562.5, a: 1.13, e: 0.204, i: 6.03, node: 2.06, peri: 66.2, M: 102, P: 437 },
  { id: "halley", name: "1P/Halley", color: "#cfe8ff", tp: 2446469.974, a: 17.9, e: 0.968, i: 162, node: 59.1, peri: 112, P: 27700 },
  { id: "67p", name: "67P/Churyumov–Gerasimenko", color: "#cfe8ff", tp: 2457247.589, a: 3.46, e: 0.641, i: 7.04, node: 50.1, peri: 12.8, P: 2350 },
];
