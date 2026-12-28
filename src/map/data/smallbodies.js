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
  // เพิ่มเมื่อ 2026-12-28: ธาตุจาก Minor Planet Center / JPL ผ่านไฟล์ ssystem_minor.ini ของ Stellarium
  //   https://github.com/Stellarium/stellarium/blob/master/data/ssystem_minor.ini (P = 360/mean motion)
  //   ยกเว้น Arrokoth และ Didymos: https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=486958  ?sstr=65803
  { id: "sedna", name: "Sedna", color: "#b5603c", epoch: 2460600.5, a: 552.153, e: 0.861806, i: 11.9277, node: 144.3947, peri: 310.874, M: 358.5944, P: 4.73871e6 },
  { id: "quaoar", name: "Quaoar", color: "#a98a78", epoch: 2460600.5, a: 43.1935, e: 0.037601, i: 7.9912, node: 189.0472, peri: 163.1505, M: 290.9551, P: 103687 },
  { id: "gonggong", name: "Gonggong", color: "#b06a4c", epoch: 2457800.5, a: 67.0618, e: 0.50649, i: 30.9039, node: 336.8203, peri: 207.0524, M: 104.4043, P: 200591 },
  { id: "orcus", name: "Orcus", color: "#9aa3ad", epoch: 2460600.5, a: 39.237, e: 0.224754, i: 20.5565, node: 268.3989, peri: 73.8294, M: 186.3685, P: 89772.4 },
  { id: "arrokoth", name: "486958 Arrokoth", color: "#a65a42", epoch: 2461200.5, a: 44.1, e: 0.0356, i: 2.45, node: 159, peri: 189, M: 311, P: 107000 },
  { id: "pallas", name: "2 Pallas", color: "#a7a9ac", epoch: 2461000.5, a: 2.76993, e: 0.230643, i: 34.9283, node: 172.8886, peri: 310.9334, M: 211.5298, P: 1683.84 },
  { id: "hygiea", name: "10 Hygiea", color: "#6d6a68", epoch: 2461000.5, a: 3.14759, e: 0.108224, i: 3.8329, node: 283.1216, peri: 312.6058, M: 216.6903, P: 2039.7 },
  { id: "psyche", name: "16 Psyche", color: "#a39a90", epoch: 2461000.5, a: 2.92331, e: 0.134346, i: 3.0973, node: 150.0099, peri: 229.7534, M: 40.6388, P: 1825.63 },
  { id: "ida", name: "243 Ida", color: "#9c8b78", epoch: 2460600.5, a: 2.86, e: 0.044687, i: 1.1301, node: 323.5849, peri: 114.1277, M: 286.6317, P: 1766.64 },
  { id: "eros", name: "433 Eros", color: "#a88868", epoch: 2461000.5, a: 1.458121, e: 0.222836, i: 10.8285, node: 304.2701, peri: 178.9298, M: 310.5543, P: 643.115 },
  { id: "didymos", name: "65803 Didymos", color: "#8a8580", epoch: 2461200.5, a: 1.64, e: 0.383, i: 3.41, node: 73, peri: 320, M: 261, P: 769 },
  { id: "apophis", name: "99942 Apophis", color: "#93877a", epoch: 2460600.5, a: 0.922382, e: 0.19115, i: 3.341, node: 203.9042, peri: 126.6724, M: 227.7639, P: 323.567 },
  { id: "ryugu", name: "162173 Ryugu", color: "#4f4d4c", epoch: 2460600.5, a: 1.191009, e: 0.191116, i: 5.8666, node: 251.2945, peri: 211.6104, M: 327.3279, P: 474.757 },
  { id: "itokawa", name: "25143 Itokawa", color: "#9a8a78", epoch: 2460600.5, a: 1.324137, e: 0.280255, i: 1.6212, node: 69.0769, peri: 162.8202, M: 142.5741, P: 556.542 },
  { id: "hale-bopp", name: "C/1995 O1 (Hale–Bopp)", color: "#cfe8ff", tp: 2450539.6373, a: 185.8645, e: 0.99508172, i: 89.43015, node: 282.47085, peri: 130.58949, P: 925518 },
  { id: "neowise", name: "C/2020 F3 (NEOWISE)", color: "#cfe8ff", tp: 2459034.1265, a: 339.7857, e: 0.999132, i: 128.9699, node: 61.0213, peri: 37.2926, P: 2287694 },
];
