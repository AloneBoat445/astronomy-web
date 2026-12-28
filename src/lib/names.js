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
// ANY = เจอตรงไหนก็ไม่เอา, WORD = ต้องเป็นคำเดี่ยว ๆ (ไม่งั้นชื่อปกติโดนด้วย เช่น Pornchai, Nazim, สัสดี)
const ANY = ["fuck", "cunt", "bitch", "nigger", "nigga", "faggot", "hitler", "ควย", "เหี้ย", "เย็ด"];
const WORD = ["shit", "porn", "nazi", "penis", "rape", "fag", "หี", "สัส", "สัตว์นรก", "มึง"];
const LOOKS = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "!": "i" };

export function publicName(raw) {
  const name = cleanName(raw);
  const plain = name.toLowerCase().replace(/[013457@$!]/g, (c) => LOOKS[c]);
  const flat = plain.replace(/[\s._\-*]/g, ""); // f.u c-k → fuck
  const words = [flat, ...plain.split(/[\s._\-*]+/)];
  return ANY.some((w) => flat.includes(w)) || WORD.some((w) => words.includes(w)) ? "Anon" : name;
}
