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
  // เพิ่มเมื่อ 2026-12-28 (หน้าเดียวกัน)
  { id: "mimas", name: "Mimas", parent: "saturn", aKm: 186000, e: 0.02, P: 0.942422, w: 160.4, M: 275.3, i: 1.6, node: 66.2, radiusKm: 198.2 },
  { id: "tethys", name: "Tethys", parent: "saturn", aKm: 295000, e: 0.001, P: 1.887802, w: 335.3, M: 0, i: 1.1, node: 273, radiusKm: 531.1 },
  { id: "dione", name: "Dione", parent: "saturn", aKm: 377700, e: 0.002, P: 2.736916, w: 116, M: 212, i: 0, node: 0, radiusKm: 561.4 },
  { id: "rhea", name: "Rhea", parent: "saturn", aKm: 527200, e: 0.001, P: 4.517503, w: 44.3, M: 31.5, i: 0.3, node: 133.7, radiusKm: 763.5 },
  { id: "hyperion", name: "Hyperion", parent: "saturn", aKm: 1481500, e: 0.105, P: 21.276658, w: 214, M: 122.9, i: 0.6, node: 87.1, radiusKm: 135 },
  { id: "iapetus", name: "Iapetus", parent: "saturn", aKm: 3561700, e: 0.028, P: 79.331002, w: 254.5, M: 74.8, i: 7.6, node: 86.5, radiusKm: 734.3 },
  { id: "miranda", name: "Miranda", parent: "uranus", aKm: 129846, e: 0.001, P: 1.413479, w: 154.8, M: 73, i: 4.4, node: 100.9, radiusKm: 235.8 },
  { id: "ariel", name: "Ariel", parent: "uranus", aKm: 190929, e: 0.001, P: 2.520379, w: 9.6, M: 193.5, i: 0, node: 0, radiusKm: 578.9 },
  { id: "umbriel", name: "Umbriel", parent: "uranus", aKm: 265986, e: 0.004, P: 4.144177, w: 183.4, M: 253, i: 0.1, node: 174.8, radiusKm: 584.7 },
  { id: "titania", name: "Titania", parent: "uranus", aKm: 436298, e: 0.002, P: 8.705869, w: 184, M: 68.1, i: 0.1, node: 29.5, radiusKm: 788.9 },
  { id: "oberon", name: "Oberon", parent: "uranus", aKm: 583511, e: 0.002, P: 13.463237, w: 132.2, M: 143.6, i: 0.1, node: 76.8, radiusKm: 761.4 },
  { id: "proteus", name: "Proteus", parent: "neptune", aKm: 117700, e: 0.001, P: 1.1229, w: 357.2, M: 297.4, i: 0.6, node: 355.5, radiusKm: 208 },
];
