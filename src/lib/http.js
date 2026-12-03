// สร้าง Error ตอน API ตอบไม่ ok: ใส่ข้อความจาก server (200 ตัวแรก) ให้ log อ่านรู้เรื่อง
export function httpError(status, body) {
  const text = String(body ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  return new Error(text ? `HTTP ${status}: ${text}` : `HTTP ${status}`);
}
