// ลิงก์ #/map/<id> — คณิตล้วน
// คืน id (ตัวพิมพ์เล็ก) หรือ null ถ้าไม่ใช่รูปแบบนี้
export function parseHash(hash) {
  const m = /^#\/map\/([a-z0-9-]+)\/?$/i.exec(String(hash ?? ""));
  return m ? m[1].toLowerCase() : null;
}

export const hashFor = (id) => `#/map/${id}`;
