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
  {
    // JPL SBDB (2I): tp JD 2458826.055
    id: "borisov", name: "2I/Borisov",
    q: 2.0066, e: 3.3565, i: 44.0526, node: 308.1477, peri: 209.1236,
    tp: "2019-12-08T13:18:55.000Z", mu: "sun",
  },
];

// ยานที่กำลังออกจากระบบสุริยะ: คิดธาตุวงโคจรจากตำแหน่ง+ความเร็วของ JPL Horizons ณ 2026-01-01 (ดึงเมื่อ 2026-12-28)
//   https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND='-31'&EPHEM_TYPE='VECTORS'&CENTER='500@10'&TLIST='2461041.5'  (-32, -98)
// ใช้ได้ตั้งแต่วันที่ผ่านดาวเคราะห์ดวงสุดท้าย (from) เป็นต้นไป: ก่อนหน้านั้นเส้นทางโค้งไปตามแรงของดาวเคราะห์
export const CRAFT = [
  { id: "voyager-1", name: "Voyager 1", q: 8.67042, e: 3.69553, i: 35.7861, node: 179.0656, peri: 338.0565, tp: "1979-12-23T23:11:06Z", from: "1980-11-14T00:00:00Z" },
  { id: "voyager-2", name: "Voyager 2", q: 21.24898, e: 6.28332, i: 79.0027, node: 101.8247, peri: 130.0378, tp: "1983-04-27T03:13:04Z", from: "1989-08-26T00:00:00Z" },
  { id: "new-horizons", name: "New Horizons", q: 2.30583, e: 1.4088, i: 2.263, node: 226.5487, peri: 291.4496, tp: "2006-02-04T18:37:52Z", from: "2007-03-01T00:00:00Z" },
];
