// ตรวจสไตล์ที่เลิกใช้แล้ว (ตัวพิมพ์ใหญ่ทั้งคำ, ลูกศร, ฟอนต์/สีเก่า, hex ฝังในไฟล์)
const OLD_COLORS = [
  "#7c6cff", "#38bdf8", "#05060f", "#9aa0c3", "#e8eaf6", "#0c0f22", "#121634",
  // ธีมม่วงเนบิวลา (เฟส 2.5) ที่เลิกใช้แล้ว
  "#0e0830", "#3a2a7a", "#ff6fb5", "#7b5cff", "#1c1250", "#c9bfe8", "#b3a8d9",
];

// ลบคอมเมนต์ทิ้ง (// ต้องอยู่ต้นบรรทัดหรือหลังช่องว่าง เพื่อไม่ตัด https://)
function stripComments(t) {
  return t
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/(^|\s)\/\/[^\n]*/g, "$1");
}

// เนื้อในแท็ก <style> ทั้งหมด
function styleBlocks(t) {
  return [...t.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
}

export function scanStyle(text, { file = "" } = {}) {
  const t = stripComments(text);
  const out = [];
  const add = (rule, re, src = t) => {
    const m = src.match(re);
    if (m) out.push({ rule, match: m[0] });
  };
  add("caps", /text-transform:\s*uppercase/i);
  add("arrow", /→/);
  add("oldFont", /Space Grotesk|["']Inter["']/);
  const lower = t.toLowerCase();
  const old = OLD_COLORS.find((c) => lower.includes(c));
  if (old) out.push({ rule: "oldColor", match: old });
  add("gradText", /grad-text/);
  if (!file.endsWith(".css")) add("hex", /#[0-9a-f]{3,8}\b/i, styleBlocks(t));
  return out;
}
