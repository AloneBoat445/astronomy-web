// หน่วยระยะทางของแผนที่อวกาศ
export const AU_KM = 149597870.7;
export const LY_KM = 9.4607304725808e12;
export const AU_PER_LY = LY_KM / AU_KM; // ≈ 63,241.077 AU ต่อปีแสง

const nf = (n, d = 0) =>
  n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

// แปลงกม. เป็นข้อความที่อ่านง่าย
export function formatDistance(km) {
  if (!Number.isFinite(km)) return "—";
  const ly = km / LY_KM;
  if (km < 0.1 * AU_KM) return `${nf(Math.round(km))} km`;
  if (ly < 0.05) return `${nf(km / AU_KM, 2)} AU`;
  if (ly < 1e6) return `${nf(ly, 2)} light-years`;
  return `${nf(ly / 1e6, 1)} million light-years`;
}

// ระยะตามชั้น: ชั้นดาวใกล้แสดงเป็นปีแสงเสมอ (ตัวบอกระยะสลับ AU → ly ตอนข้ามชั้น)
export function formatIn(km, layer) {
  if (layer !== "stars" || !Number.isFinite(km)) return formatDistance(km);
  return `${nf(km / LY_KM, 2)} light-years`;
}
