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
