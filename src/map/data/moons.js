// ดวงจันทร์บริวารสำคัญ — ธาตุเฉลี่ยจาก JPL Planetary Satellite Mean Elements
// https://ssd.jpl.nasa.gov/sats/elem/ (epoch 2000-01-01.5 TDB; ดึงเมื่อ 2026-12-21)
// รัศมีเฉลี่ย (km) จาก JPL Planetary Satellite Physical Parameters: https://ssd.jpl.nasa.gov/sats/phys_par/
// aKm = กึ่งแกนเอก (km), P = คาบ (วัน), e = ความเยื้องศูนย์, w/M/node = องศา (กรอบอ้างอิงของดาวแม่: Laplace/เส้นศูนย์สูตร)
// หน้า JPL เตือนว่าเป็นธาตุเฉลี่ย ไม่ใช่ ephemeris → วาดเป็นวงกลมบนระนาบ ecliptic เหมือนดวงจันทร์โลก
//   มุมเริ่มต้นที่ epoch = node + w + M (ภาพประกอบ ไม่ใช่ตำแหน่งจริง); i > 90° (Triton) = หมุนสวนทิศ
export const MOONS = [
  { id: "phobos", name: "Phobos", parent: "mars", aKm: 9375, e: 0.015, P: 0.3187, w: 216.3, M: 189.7, i: 1.1, node: 169.2, radiusKm: 11.08 },
  { id: "deimos", name: "Deimos", parent: "mars", aKm: 23457, e: 0, P: 1.2625, w: 0, M: 205.0, i: 1.8, node: 54.3, radiusKm: 6.2 },
  { id: "io", name: "Io", parent: "jupiter", aKm: 421800, e: 0.004, P: 1.762732, w: 49.1, M: 330.9, i: 0.0, node: 0, radiusKm: 1821.49 },
  { id: "europa", name: "Europa", parent: "jupiter", aKm: 671100, e: 0.009, P: 3.525463, w: 45.0, M: 345.4, i: 0.5, node: 184.0, radiusKm: 1560.8 },
  { id: "ganymede", name: "Ganymede", parent: "jupiter", aKm: 1070400, e: 0.001, P: 7.155588, w: 198.3, M: 324.8, i: 0.2, node: 58.5, radiusKm: 2631.2 },
  { id: "callisto", name: "Callisto", parent: "jupiter", aKm: 1882700, e: 0.007, P: 16.69044, w: 43.8, M: 87.4, i: 0.3, node: 309.1, radiusKm: 2410.3 },
  { id: "titan", name: "Titan", parent: "saturn", aKm: 1221900, e: 0.029, P: 15.945448, w: 78.3, M: 11.7, i: 0.3, node: 78.6, radiusKm: 2574.76 },
  { id: "enceladus", name: "Enceladus", parent: "saturn", aKm: 238400, e: 0.005, P: 1.370218, w: 119.5, M: 57.0, i: 0.0, node: 0, radiusKm: 252.1 },
  { id: "triton", name: "Triton", parent: "neptune", aKm: 354800, e: 0, P: 5.8792, w: 0, M: 63.0, i: 157.3, node: 177.7, radiusKm: 1352.6 },
  { id: "charon", name: "Charon", parent: "pluto", aKm: 19600, e: 0, P: 6.387222, w: 0, M: 304.1, i: 0.0, node: 0, radiusKm: 606 },
];
