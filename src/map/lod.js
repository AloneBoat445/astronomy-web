// ระดับความละเอียดของดาวเคราะห์ตามระยะกล้อง (LOD = level of detail)
// ใกล้ = ละเอียด (low-poly แต่เนียนขึ้น), ไกล = หยาบ (เบาเครื่อง ไม่กระตุก)
const FINE = ["mars", "venus", "jupiter", "saturn"];

// คืน [{ detail, dist }]: detail = จำนวนแบ่งต่อขอบของ icosahedron (หน้า = 20 × (detail+1)²)
// dist = ระยะกล้องที่เริ่มใช้ระดับนั้น (หน่วยโลก, เทียบกับรัศมี r)
export function lodPlan(id, r) {
  const [near, mid, far] = id === "earth" ? [14, 8, 4] : FINE.includes(id) ? [10, 6, 3] : [7, 4, 2];
  return [
    { detail: near, dist: 0 },
    { detail: mid, dist: r * 30 },
    { detail: far, dist: r * 120 },
  ];
}
