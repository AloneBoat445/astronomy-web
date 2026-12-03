// กรองข้อมูลสดตอน build: ไม่แสดงสิ่งที่ผ่านไปแล้ว (กันข้อมูลเก่าดูเหมือนใหม่)

export function upcomingOnly(list, now = new Date()) {
  return list.filter((l) => {
    const t = new Date(l.net).getTime();
    return Number.isFinite(t) && t > now.getTime();
  });
}

export function notPassed(list, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  return list.filter((a) => typeof a.date === "string" && a.date >= today);
}

// การ์ดหน้าแรก: ดาวเคราะห์ n ดวงที่ใกล้สุด (ใช้แค่ distanceLy -> ข้อมูลแบบเก่าก็ใช้ได้)
// ระยะเท่ากัน (ดาวแม่ดวงเดียวกัน) -> เรียงตามชื่อ b, c, d
export function nearestPlanets(list, n = 12) {
  const far = (d) => (typeof d === "number" ? d : Infinity);
  return [...list]
    .sort((a, b) => far(a.distanceLy) - far(b.distanceLy) || String(a.name).localeCompare(String(b.name)))
    .slice(0, n);
}
