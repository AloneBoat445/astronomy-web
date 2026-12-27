// หน่วยระยะทางของแผนที่อวกาศ
export const AU_KM = 149597870.7;
export const LY_KM = 9.4607304725808e12;
export const AU_PER_LY = LY_KM / AU_KM; // ≈ 63,241.077 AU ต่อปีแสง

const nf = (n, d = 0) =>
  n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

// ปีแสง: ตั้งแต่ 1,000 ไม่มีทศนิยม (ไม่แสร้งแม่น), ต่ำกว่านั้น 2 ตำแหน่ง
const lyText = (ly) => `${nf(ly, Math.round(ly * 100) >= 1e4 ? 0 : 2)} light-years`; // ปัดก่อนเทียบ (1000 × LY_KM / LY_KM ≈ 999.99…)

// แปลงกม. เป็นข้อความที่อ่านง่าย
export function formatDistance(km) {
  if (!Number.isFinite(km)) return "—";
  const ly = km / LY_KM;
  if (km < 0.1 * AU_KM) return `${nf(Math.round(km))} km`;
  if (ly < 0.05) return `${nf(km / AU_KM, 2)} AU`;
  if (ly < 1e6) return lyText(ly);
  return `${nf(ly / 1e6, ly < 1e8 ? 1 : 0)} million light-years`;
}

// ระยะตามชั้น: ชั้นดาวใกล้แสดงเป็นปีแสงเสมอ (ตัวบอกระยะสลับ AU → ly ตอนข้ามชั้น)
export function formatIn(km, layer) {
  if (layer !== "stars" || !Number.isFinite(km)) return formatDistance(km);
  return lyText(km / LY_KM);
}
