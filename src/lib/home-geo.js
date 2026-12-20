// เดาตำแหน่งบ้านจากเขตเวลา (ไม่ถามพิกัดจริง) — ฟังก์ชันล้วน ผู้เรียกอ่าน Intl/Date เอง

// เขตเวลา → [ละติจูด, ลองจิจูด]
export const ZONES = {
  "Asia/Bangkok": [13.75, 100.5], "Asia/Ho_Chi_Minh": [10.8, 106.7], "Asia/Jakarta": [-6.2, 106.8], "Asia/Singapore": [1.35, 103.8],
  "Asia/Kuala_Lumpur": [3.1, 101.7], "Asia/Manila": [14.6, 121], "Asia/Shanghai": [31.2, 121.5], "Asia/Hong_Kong": [22.3, 114.2],
  "Asia/Taipei": [25, 121.5], "Asia/Tokyo": [35.7, 139.7], "Asia/Seoul": [37.6, 127], "Asia/Kolkata": [22.6, 88.4], "Asia/Calcutta": [22.6, 88.4],
  "Asia/Dubai": [25.2, 55.3], "Asia/Karachi": [24.9, 67], "Asia/Dhaka": [23.8, 90.4], "Asia/Yangon": [16.8, 96.2], "Asia/Vientiane": [18, 102.6],
  "Asia/Phnom_Penh": [11.6, 104.9], "Asia/Riyadh": [24.7, 46.7], "Asia/Tehran": [35.7, 51.4], "Asia/Jerusalem": [31.8, 35.2],
  "Europe/London": [51.5, -0.1], "Europe/Paris": [48.9, 2.35], "Europe/Berlin": [52.5, 13.4], "Europe/Madrid": [40.4, -3.7],
  "Europe/Rome": [41.9, 12.5], "Europe/Amsterdam": [52.4, 4.9], "Europe/Stockholm": [59.3, 18.1], "Europe/Moscow": [55.8, 37.6],
  "Europe/Istanbul": [41, 29], "Africa/Cairo": [30, 31.2], "Africa/Lagos": [6.5, 3.4], "Africa/Nairobi": [-1.3, 36.8], "Africa/Johannesburg": [-26.2, 28],
  "America/New_York": [40.7, -74], "America/Chicago": [41.9, -87.6], "America/Denver": [39.7, -105], "America/Los_Angeles": [34, -118.2],
  "America/Toronto": [43.7, -79.4], "America/Vancouver": [49.3, -123.1], "America/Mexico_City": [19.4, -99.1], "America/Sao_Paulo": [-23.5, -46.6],
  "America/Argentina/Buenos_Aires": [-34.6, -58.4], "America/Bogota": [4.7, -74.1], "America/Lima": [-12, -77], "America/Santiago": [-33.4, -70.7],
  "Australia/Sydney": [-33.9, 151.2], "Australia/Melbourne": [-37.8, 145], "Australia/Perth": [-31.95, 115.9], "Pacific/Auckland": [-36.85, 174.8],
  "Pacific/Honolulu": [21.3, -157.9],
};
// ไม่รู้เมือง → เดาละติจูดจากชื่อภูมิภาค
export const REGION_LAT = { Europe: 50, Asia: 25, Africa: 5, America: 25, Australia: -28, Pacific: -15, Atlantic: 30, Indian: -10, Antarctica: -75 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// tz = ชื่อเขตเวลา, offsetMin = Date#getTimezoneOffset() (นาที, ตะวันตกเป็นบวก)
export function guessHome(tz, offsetMin) {
  if (ZONES[tz]) return ZONES[tz];
  const lon = clamp((-offsetMin / 60) * 15, -180, 180);
  return [REGION_LAT[String(tz).split("/")[0]] ?? 20, lon];
}

// lat/lon → เวกเตอร์หน่วย ตามแบบ UV ของ SphereGeometry
export function latLonToUnit(lat, lon) {
  const u = (lon + 180) / 360;
  const v = (90 - lat) / 180;
  return {
    x: -Math.cos(u * 2 * Math.PI) * Math.sin(v * Math.PI),
    y: Math.cos(v * Math.PI),
    z: Math.sin(u * 2 * Math.PI) * Math.sin(v * Math.PI),
  };
}
