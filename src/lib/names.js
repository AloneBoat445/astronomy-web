// ทำความสะอาดชื่อผู้เล่น (ใช้ทั้งในเครื่องและบน server)
const NAME_LEN = 12;

// ลบแท็ก HTML, < >, อักขระควบคุม/ตัวกลับทิศข้อความ แล้วตัดเหลือ 12 ตัวอักษร
export function cleanName(raw) {
  const text = String(raw ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(/[\p{Cc}\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu, "")
    .trim();
  const chars = Array.from(text).slice(0, NAME_LEN); // นับ emoji เป็น 1 ตัว
  return chars.join("").trim() || "Anon";
}

// คำหยาบที่พบบ่อย: ตารางสาธารณะแสดงเป็น Anon แทน (กันได้บางส่วน ไม่ใช่ทั้งหมด)
const RUDE = ["fuck", "shit", "cunt", "bitch", "nigg", "fagg", "nazi", "hitler", "penis", "porn", "ควย", "เหี้ย", "เย็ด", "หี", "สัส", "มึง"];
const LOOKS = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "!": "i" };

export function publicName(raw) {
  const name = cleanName(raw);
  const flat = name.toLowerCase().replace(/[013457@$!]/g, (c) => LOOKS[c]).replace(/[\s._\-*]/g, "");
  return RUDE.some((w) => flat.includes(w)) ? "Anon" : name;
}
