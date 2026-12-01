// วัตถุระหว่างดาว (วงโคจรไฮเพอร์โบลา) — ธาตุวงโคจรจาก JPL SBDB
// ที่มา: https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=1I และ ?sstr=3I
// (หน้าเว็บ: https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html) ดึงเมื่อ 2026-12-01
// ค่าปัดเหลือ ~3 หลักนัยสำคัญ (ไม่ใช่ความละเอียดเต็มของ SBDB); i, node, peri = ecliptic J2000 (องศา)
// tp = JD (TDB) แปลงเป็น UTC ISO (ต่างกัน ~69 วินาที ไม่นับ)
//   1I: tp JD 2458006.007 ; 3I: tp JD 2460977.942
export const VISITORS = [
  {
    id: "oumuamua", name: "1I/'Oumuamua",
    q: 0.256, e: 1.2, i: 123, node: 24.6, peri: 242,
    tp: "2017-09-09T12:10:04.800Z", mu: "sun",
  },
  {
    id: "3i-atlas", name: "3I/ATLAS",
    q: 1.35, e: 6.12, i: 175, node: 323, peri: 129,
    tp: "2025-10-29T10:36:28.800Z", mu: "sun",
  },
];
