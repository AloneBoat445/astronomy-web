// ลิงก์ APOD ที่จะลองตามลำดับ: วันนี้ก่อน ถ้าไม่ได้ (NASA ยังไม่ปล่อย/เซิร์ฟเวอร์ error) ใช้ของเมื่อวาน
const BASE = "https://api.nasa.gov/planetary/apod";

export function apodUrls(key, now = new Date()) {
  const yesterday = new Date(now.getTime() - 864e5).toISOString().slice(0, 10);
  return [`${BASE}?api_key=${key}`, `${BASE}?api_key=${key}&date=${yesterday}`];
}
