// ลิงก์ APOD ที่จะลองตามลำดับ: วันนี้ก่อน ถ้าใช้ไม่ได้ (ยังไม่ปล่อย/error/ข้อมูลเพี้ยน) ถอยทีละวัน
const BASE = "https://api.nasa.gov/planetary/apod";

export function apodUrls(key, now = new Date(), days = 4) {
  const urls = [`${BASE}?api_key=${key}`];
  for (let i = 1; i < days; i++) {
    const d = new Date(now.getTime() - i * 864e5).toISOString().slice(0, 10);
    urls.push(`${BASE}?api_key=${key}&date=${d}`);
  }
  return urls;
}
